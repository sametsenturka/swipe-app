package app.swipe.services;

import app.swipe.common.ApiException;
import app.swipe.common.Money;
import app.swipe.ledger.Ledger;
import app.swipe.ledger.Ledger.Posting;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/** Orders for food, express, market, water, flowers and rides: price check, payment, cancel, refunds. */
@Service
public class ServiceOrders {
  static final String NO_BALANCE = "Not enough balance. Choose the card or add money in SwipeFinance.";
  private static final Map<String, Double> RIDE_MULT = Map.of("swipe", 1.0, "comfort", 1.35, "xl", 1.7, "taxi", 0.95, "wait", 0.82, "assist", 1.0);
  private static final long RIDE_SEARCH_MS = 6000, RIDE_FREE_CANCEL_MS = 120000;
  private static final BigDecimal RIDE_CANCEL_FEE = new BigDecimal("40");
  private static final Set<Integer> RIDE_TIPS = Set.of(20, 40, 60);

  private final JdbcClient db;
  private final Catalog catalog;
  private final Pricing pricing;
  private final Ledger ledger;
  private final ObjectMapper json;

  public ServiceOrders(JdbcClient db, Catalog catalog, Pricing pricing, Ledger ledger, ObjectMapper json) {
    this.db = db;
    this.catalog = catalog;
    this.pricing = pricing;
    this.ledger = ledger;
    this.json = json;
  }

  public record Place(String id, String store, List<Pricing.Line> lines, String mode, BigDecimal tip, String promoCode,
                      String pay, String sched, BigDecimal total, Map<String, Object> extra) {}

  public record Ride(String id, String type, String from, String to, List<String> stops, String pay, String sched,
                     BigDecimal fare, Map<String, Object> extra) {}

  @Transactional
  public Map<String, Object> place(UUID user, Place p) {
    Catalog.Store st = catalog.store(p.store());
    Catalog.Config cfg = catalog.config(st.svc());
    checkId(user, p.id(), cfg.prefix());
    String mode = "pickup".equals(p.mode()) || st.pickup() ? "pickup" : "delivery";
    if (st.closed() != null && p.sched() == null) throw ApiException.invalid("slot", st.name() + " is closed now. Choose a time.");
    BigDecimal promo = null;
    if (p.promoCode() != null && !p.promoCode().isBlank()) {
      if (!"SWIPE50".equals(p.promoCode().trim().toUpperCase())) throw ApiException.invalid("promo", "This code is not valid or has expired.");
      long used = db.sql("select count(*) from service_orders where user_id = ? and svc = ? and promo > 0").params(user, st.svc()).query(Long.class).single();
      if (used > 0) throw ApiException.invalid("promo", "This code is for your first order in this service.");
      promo = new BigDecimal("50");
    }
    boolean plus = db.sql("select plus from users where id = ?").param(user).query(Boolean.class).single();
    Pricing.Quote q = pricing.quote(cfg, st, p.lines(), mode, p.tip(), promo, plus);
    if (p.total() != null && q.total().subtract(p.total()).abs().compareTo(new BigDecimal("0.01")) > 0) {
      throw new ApiException(HttpStatus.CONFLICT, "price_changed", "pay",
          "Prices changed. The total is now " + Money.tl(q.total()) + ". Check your basket and try again.");
    }
    String pay = payMethod(p.pay(), cfg.payAtDoor());
    db.sql("""
        insert into service_orders (user_id, id, svc, store_id, title, mode, pay, subtotal, delivery, fees, tip, promo, discount, total, scheduled, stage_ms, extra)
        values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb)""")
        .params(user, p.id(), st.svc(), st.id(), st.name(), mode, pay, q.sub(), q.delivery(), q.fees(), q.tip(), q.promo(), q.discount(), q.total(),
            p.sched(), cfg.stageMs(), json.writeValueAsString(p.extra() == null ? Map.of() : p.extra())).update();
    int n = 0;
    for (Pricing.PricedLine l : q.lines()) {
      String key = l.line().k() != null ? l.line().k() : l.item().id() + "#" + (n++);
      db.sql("insert into service_order_lines (user_id, order_id, line_key, item_id, qty, opts, unit_price) values (?, ?, ?, ?, ?, ?::jsonb, ?)")
          .params(user, p.id(), key, l.item().id(), l.line().q(), json.writeValueAsString(l.line().opts() == null ? Map.of() : l.line().opts()), l.unit()).update();
    }
    if (OrderStages.isCourierService(st.svc())) {
      db.sql("insert into service_order_phases (user_id, order_id, stage_index, stage_label, note, courier_id) values (?, ?, 0, ?, ?, null)")
          .params(user, p.id(), OrderStages.label(st.svc(), 0), "Order placed by customer").update();
    }
    if ("balance".equals(pay)) {
      ledger.post(user, Posting.main("TRY"), q.total().negate(), category(st.svc()), "swipe " + cfg.name().toLowerCase() + " · " + st.name(),
          "service_order", p.id(), "pay", NO_BALANCE);
    }
    Map<String, Object> res = new java.util.LinkedHashMap<>();
    res.put("id", p.id());
    res.put("total", q.total());
    res.put("sub", q.sub());
    res.put("delivery", q.delivery());
    res.put("fees", q.fees());
    res.put("promo", q.promo());
    res.put("discount", q.discount());
    res.put("stageIndex", 0);
    res.put("stageLabel", OrderStages.label(st.svc(), 0));
    res.put("stages", OrderStages.forService(st.svc()));
    res.put("balances", ledger.balances(user));
    return res;
  }

  @Transactional
  public Map<String, Object> ride(UUID user, Ride r) {
    checkId(user, r.id(), "R");
    Double mult = RIDE_MULT.get(r.type());
    if (mult == null) throw ApiException.invalid("ride", "Choose a ride type.");
    if (r.from() == null || r.to() == null || r.to().isBlank()) throw ApiException.invalid("ride", "Choose where to go.");
    if (r.from().equals(r.to())) throw ApiException.invalid("ride", "Pick-up and drop-off are the same place.");
    List<String> stops = r.stops() == null ? List.of() : r.stops();
    if (stops.size() > 3) throw ApiException.invalid("ride", "Up to 3 stops.");
    if ("cash".equals(r.pay()) && !"taxi".equals(r.type())) throw ApiException.invalid("ride", "Cash is for taxis only. Choose another way to pay.");
    BigDecimal fare = rideFare(Places.route(r.from(), stops, r.to()), stops.size(), mult, false);
    String title = rideName(r.type()) + " to " + r.to();
    if (r.fare() != null && fare.compareTo(r.fare()) != 0) {
      throw new ApiException(HttpStatus.CONFLICT, "price_changed", "ride", "The price changed to " + Money.tl(fare) + ". Check it and request again.");
    }
    String pay = "cash".equals(r.pay()) ? "cash" : payMethod(r.pay(), false);
    db.sql("""
        insert into service_orders (user_id, id, svc, title, mode, pay, subtotal, total, scheduled, stage_ms, extra, placed_at)
        values (?, ?, 'ride', ?, 'ride', ?, ?, ?, ?, 15000, ?::jsonb, ?)""")
        .params(user, r.id(), title, pay, fare, fare, r.sched(),
            json.writeValueAsString(Map.of("type", r.type(), "from", r.from(), "to", r.to(), "stops", stops)),
            Timestamp.from(Instant.now().plusMillis(RIDE_SEARCH_MS))).update();
    if ("balance".equals(pay)) {
      ledger.post(user, Posting.main("TRY"), fare.negate(), "Transport", "swipe ride", "service_order", r.id(), "ride", "Not enough balance. Choose the card.");
    }
    return Map.of("id", r.id(), "total", fare, "balances", ledger.balances(user));
  }

  /** The cheapest ride there is: the shortest priced distance in the cheapest ride type. */
  static BigDecimal minRideFare() {
    return rideFare(Places.km("Home", "Home"), 0, java.util.Collections.min(RIDE_MULT.values()), false);
  }

  /** Same formula as fare() in ride.js: base + distance + time + stops, times the ride type, rounded to ₺5. */
  static BigDecimal rideFare(double km, int stops, double mult, boolean surge) {
    double t = km * 3.2 + 6;
    double base = 45 + km * 24 + t * 3.5 + stops * 25;
    return BigDecimal.valueOf(Math.round(base * mult * (surge ? 1.4 : 1) / 5) * 5L);
  }

  @Transactional
  public Map<String, Object> cancel(UUID user, String id) {
    var o = order(user, id);
    if (!"placed".equals(o.status)) throw ApiException.conflict("not_cancellable", "This order is already cancelled.");
    long age = Instant.now().toEpochMilli() - o.placedAt.toEpochMilli();
    BigDecimal fee = BigDecimal.ZERO;
    if ("ride".equals(o.svc)) {
      if (o.sched == null && age > RIDE_FREE_CANCEL_MS + 5000) fee = RIDE_CANCEL_FEE.min(o.total);
    } else if (o.courierId != null || o.stageIndex > 0) {
      throw ApiException.conflict("not_cancellable", "A courier has already started handling your order, so it can not be cancelled now. Use help instead.");
    }
    db.sql("update service_orders set status = 'cancelled' where user_id = ? and id = ?").params(user, id).update();
    BigDecimal back = o.total.subtract(o.refunded).subtract(fee);
    if ("balance".equals(o.pay) && back.signum() > 0) {
      ledger.post(user, Posting.main("TRY"), back, "Refunds", o.title + " cancelled", "service_order", id, null, null);
    }
    return Map.of("refunded", back.max(BigDecimal.ZERO), "fee", fee, "balances", ledger.balances(user));
  }

  /** Help: refund chosen lines (missing, wrong, damaged) or the delivery fee (very late) to the balance at once. */
  @Transactional
  public Map<String, Object> refund(UUID user, String id, String kind, List<String> lineKeys) {
    var o = order(user, id);
    if ("cancelled".equals(o.status)) throw ApiException.conflict("cancelled", "This order was cancelled and refunded.");
    BigDecimal amt;
    if ("late".equals(kind)) {
      // once per order: the flag flips in the same statement that checks it
      int first = db.sql("update service_orders set late_refunded = true where user_id = ? and id = ? and not late_refunded").params(user, id).update();
      amt = first == 1 ? o.delivery.min(o.total) : BigDecimal.ZERO;
    } else if (Set.of("missing", "wrong", "quality", "damaged").contains(kind)) {
      if (lineKeys == null || lineKeys.isEmpty()) throw ApiException.invalid("help", "Choose at least one item.");
      BigDecimal lines = BigDecimal.ZERO;
      for (String k : lineKeys) {
        var row = db.sql("select unit_price * qty, refunded from service_order_lines where user_id = ? and order_id = ? and line_key = ? for update")
            .params(user, id, k).query((rs, i) -> new Object[] {rs.getBigDecimal(1), rs.getBoolean(2)}).optional()
            .orElseThrow(() -> ApiException.invalid("help", "That item is not in this order."));
        if ((boolean) row[1]) continue;
        lines = lines.add((BigDecimal) row[0]);
        db.sql("update service_order_lines set refunded = true where user_id = ? and order_id = ? and line_key = ?").params(user, id, k).update();
      }
      amt = paidFor(lines, o.sub, o.discount);
    } else {
      amt = BigDecimal.ZERO;
    }
    amt = amt.min(o.total.subtract(o.refunded)).max(BigDecimal.ZERO);
    // Money goes back where it came from: the balance, or the card. Cash at the door is refunded by support.
    String to = "balance".equals(o.pay) ? "balance" : "card".equals(o.pay) ? "card" : "support";
    if (amt.signum() > 0) {
      db.sql("update service_orders set refunded = refunded + ? where user_id = ? and id = ?").params(amt, user, id).update();
      if ("balance".equals(to)) ledger.post(user, Posting.main("TRY"), amt, "Refunds", o.title + " refund", "service_order", id, null, null);
    }
    return Map.of("refunded", amt, "to", to, "balances", ledger.balances(user));
  }

  /** Ride after it started: change destination (the server prices the new route) or add a tip once. */
  @Transactional
  public Map<String, Object> rideChange(UUID user, String id, String newTo, BigDecimal tip) {
    var o = order(user, id);
    if (!"ride".equals(o.svc) || !"placed".equals(o.status)) throw ApiException.conflict("not_ride", "This ride can not be changed.");
    BigDecimal extra = BigDecimal.ZERO, fare = o.total;
    if (newTo != null && !newTo.isBlank()) {
      var x = db.sql("select extra::text from service_orders where user_id = ? and id = ?").params(user, id).query(String.class).single();
      var e = json.readTree(x);
      List<String> stops = new java.util.ArrayList<>();
      e.path("stops").forEach(s -> stops.add(s.asString()));
      Double mult = RIDE_MULT.get(e.path("type").asString());
      if (mult == null) throw ApiException.conflict("not_ride", "This ride can not be changed.");
      fare = rideFare(Places.route(e.path("from").asString(), stops, newTo), stops.size(), mult, false);
      BigDecimal diff = fare.subtract(o.total);
      db.sql("update service_orders set total = ?, title = ?, extra = jsonb_set(extra, '{to}', to_jsonb(?::text)) where user_id = ? and id = ?")
          .params(fare, rideName(e.path("type").asString()) + " to " + newTo, newTo, user, id).update();
      extra = diff.max(BigDecimal.ZERO);
      if (diff.signum() < 0 && "balance".equals(o.pay)) {
        ledger.post(user, Posting.main("TRY"), diff.negate(), "Transport", "swipe ride", "service_order", id, null, null);
      }
    }
    if (tip != null && tip.signum() > 0) {
      if (!RIDE_TIPS.contains(tip.intValue()) || o.tip.signum() > 0) throw ApiException.invalid("tip", "Choose one of the tip amounts.");
      db.sql("update service_orders set tip = ? where user_id = ? and id = ?").params(tip, user, id).update();
      extra = extra.add(tip);
    }
    if ("balance".equals(o.pay) && extra.signum() > 0) {
      ledger.post(user, Posting.main("TRY"), extra.negate(), "Transport", "swipe ride", "service_order", id, "ride", NO_BALANCE);
    }
    return Map.of("charged", extra, "fare", fare, "balances", ledger.balances(user));
  }

  /** What the customer really paid for these items: their price less their share of the store offer. */
  static BigDecimal paidFor(BigDecimal lines, BigDecimal sub, BigDecimal discount) {
    if (discount.signum() == 0 || sub.signum() == 0) return lines;
    return Money.r2(lines.subtract(discount.multiply(lines).divide(sub, 6, java.math.RoundingMode.HALF_UP)));
  }

  static String rideName(String type) {
    return switch (type) { case "comfort" -> "Comfort"; case "xl" -> "XL"; case "taxi" -> "Taxi"; case "wait" -> "Wait and save"; case "assist" -> "Assist"; default -> "Ride"; };
  }

  public List<Map<String, Object>> list(UUID user) {
    return db.sql("""
        select o.id, o.svc, o.title, o.total, o.refunded, o.status, o.pay, o.placed_at,
               o.stage_index, u.display_name, o.claimed_at, o.delivered_at, o.courier_note
        from service_orders o
        left join users u on u.id = o.courier_id
        where o.user_id = ?
        order by o.placed_at desc limit 200""")
        .param(user).query((rs, i) -> {
          String svc = rs.getString(2);
          int stageIndex = rs.getInt(9);
          var m = new java.util.LinkedHashMap<String, Object>();
          m.put("id", rs.getString(1));
          m.put("svc", svc);
          m.put("title", rs.getString(3));
          m.put("total", rs.getBigDecimal(4));
          m.put("refunded", rs.getBigDecimal(5));
          m.put("status", rs.getString(6));
          m.put("pay", rs.getString(7));
          m.put("placedAt", rs.getTimestamp(8).toInstant());
          m.put("stageIndex", stageIndex);
          m.put("stageLabel", OrderStages.label(svc, stageIndex));
          m.put("stages", OrderStages.forService(svc));
          m.put("courierName", rs.getString(10));
          m.put("claimedAt", rs.getTimestamp(11) == null ? null : rs.getTimestamp(11).toInstant());
          m.put("deliveredAt", rs.getTimestamp(12) == null ? null : rs.getTimestamp(12).toInstant());
          m.put("courierNote", rs.getString(13));
          return (Map<String, Object>) m;
        }).list();
  }

  public Map<String, Object> detail(UUID user, String id) {
    var m = db.sql("""
        select o.id, o.svc, o.title, o.total, o.refunded, o.status, o.pay, o.placed_at, o.scheduled,
               o.stage_index, u.display_name, o.claimed_at, o.delivered_at, o.courier_note, o.mode
        from service_orders o
        left join users u on u.id = o.courier_id
        where o.user_id = ? and o.id = ?""")
        .params(user, id).query((rs, i) -> {
          String svc = rs.getString(2);
          int stageIndex = rs.getInt(10);
          var out = new java.util.LinkedHashMap<String, Object>();
          out.put("id", rs.getString(1));
          out.put("svc", svc);
          out.put("title", rs.getString(3));
          out.put("total", rs.getBigDecimal(4));
          out.put("refunded", rs.getBigDecimal(5));
          out.put("status", rs.getString(6));
          out.put("pay", rs.getString(7));
          out.put("placedAt", rs.getTimestamp(8).toInstant());
          out.put("scheduled", rs.getString(9));
          out.put("stageIndex", stageIndex);
          out.put("stageLabel", OrderStages.label(svc, stageIndex));
          out.put("stages", OrderStages.forService(svc));
          out.put("courierName", rs.getString(11));
          out.put("claimedAt", rs.getTimestamp(12) == null ? null : rs.getTimestamp(12).toInstant());
          out.put("deliveredAt", rs.getTimestamp(13) == null ? null : rs.getTimestamp(13).toInstant());
          out.put("courierNote", rs.getString(14));
          out.put("mode", rs.getString(15));
          return out;
        }).optional().orElseThrow(() -> ApiException.notFound("Order " + id));
    m.put("phases", phases(user, id));
    return m;
  }

  public List<Map<String, Object>> phases(UUID user, String id) {
    return db.sql("""
        select p.stage_index, p.stage_label, p.note, u.display_name, p.created_at
        from service_order_phases p
        left join users u on u.id = p.courier_id
        where p.user_id = ? and p.order_id = ?
        order by p.id asc""")
        .params(user, id).query((rs, i) -> {
          var out = new java.util.LinkedHashMap<String, Object>();
          out.put("stageIndex", rs.getInt(1));
          out.put("stageLabel", rs.getString(2));
          out.put("note", rs.getString(3));
          out.put("courierName", rs.getString(4));
          out.put("createdAt", rs.getTimestamp(5).toInstant());
          return (Map<String, Object>) out;
        }).list();
  }

  private record Order(String svc, String title, String pay, String status, BigDecimal total, BigDecimal delivery,
                       BigDecimal tip, BigDecimal refunded, String sched, long stageMs, Instant placedAt,
                       BigDecimal sub, BigDecimal discount, int stageIndex, UUID courierId) {}

  private Order order(UUID user, String id) {
    return db.sql("""
        select svc, title, pay, status, total, delivery, tip, refunded, scheduled, stage_ms, placed_at,
               subtotal, discount, stage_index, courier_id
        from service_orders where user_id = ? and id = ? for update""")
        .params(user, id).query((rs, i) -> new Order(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
            rs.getBigDecimal(5), rs.getBigDecimal(6), rs.getBigDecimal(7), rs.getBigDecimal(8), rs.getString(9), rs.getLong(10),
            rs.getTimestamp(11).toInstant(), rs.getBigDecimal(12), rs.getBigDecimal(13), rs.getInt(14),
            (UUID) rs.getObject(15))).optional().orElseThrow(() -> ApiException.notFound("Order " + id));
  }

  private void checkId(UUID user, String id, String prefix) {
    if (id == null || !id.matches("[A-Z]-\\d{6}") || !id.startsWith(prefix + "-")) throw ApiException.invalid("id", "Order number is not valid.");
    if (db.sql("select count(*) from service_orders where user_id = ? and id = ?").params(user, id).query(Long.class).single() > 0) {
      throw ApiException.conflict("duplicate", "This order was already placed.");
    }
  }

  private static String payMethod(String pay, boolean doorAllowed) {
    if ("door".equals(pay) && !doorAllowed) throw ApiException.invalid("pay", "Pay at the door is not available here.");
    if (!Set.of("balance", "card", "door").contains(pay)) throw ApiException.invalid("pay", "Choose how to pay.");
    return pay;
  }

  private static String category(String svc) {
    return switch (svc) {
      case "food" -> "Eating out";
      case "express", "water" -> "Groceries";
      case "flowers" -> "Gifts";
      default -> "Shopping";
    };
  }

}
