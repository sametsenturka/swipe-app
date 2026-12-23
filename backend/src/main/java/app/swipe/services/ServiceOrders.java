package app.swipe.services;

import app.swipe.common.ApiException;
import app.swipe.common.Money;
import app.swipe.ledger.Ledger;
import app.swipe.ledger.Ledger.Posting;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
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
  private final OrderEvents events;
  private final ObjectMapper json;

  public ServiceOrders(JdbcClient db, Catalog catalog, Pricing pricing, Ledger ledger, OrderEvents events, ObjectMapper json) {
    this.db = db;
    this.catalog = catalog;
    this.pricing = pricing;
    this.ledger = ledger;
    this.events = events;
    this.json = json;
  }

  /**
   * address: where to deliver, for the courier; optional. extra: what only one service asks, water the empties and flowers
   * the recipient (to, ph, ad), the card message (msg) and anon.
   */
  public record Place(String id, String store, List<Pricing.Line> lines, String mode, BigDecimal tip, String promoCode,
                      String pay, String sched, BigDecimal total, Map<String, Object> extra, String address) {}

  public record Ride(String id, String type, String from, String to, List<String> stops, String pay, String sched,
                     BigDecimal fare, Map<String, Object> extra) {}

  @Transactional
  public Map<String, Object> place(UUID user, Place p) {
    Catalog.Store st = catalog.store(p.store());
    Catalog.Config cfg = catalog.config(st.svc());
    // One order at a time per customer: the number and the code are checked and used without another basket in between. "no key"
    // leaves room for rows that only point at the customer, such as order events and idempotency keys.
    boolean plus = db.sql("select plus from users where id = ? for no key update").param(user).query(Boolean.class).single();
    checkId(user, p.id(), cfg.prefix());
    String mode = "pickup".equals(p.mode()) || st.pickup() ? "pickup" : "delivery";
    if (st.closed() != null && p.sched() == null) throw ApiException.invalid("slot", st.name() + " is closed now. Choose a time.");
    if (StoreOrders.handles(st.svc())) takingOrders(st, p.lines());
    BigDecimal promo = null;
    if (p.promoCode() != null && !p.promoCode().isBlank()) {
      if (!"SWIPE50".equals(p.promoCode().trim().toUpperCase())) throw ApiException.invalid("promo", "This code is not valid or has expired.");
      // an order the store rejected, or that no store answered in time, gives its code back
      long used = db.sql("""
          select count(*) from service_orders o where o.user_id = ? and o.svc = ? and o.promo > 0 and o.status <> 'rejected'
            and not (o.status = 'cancelled' and exists (select 1 from order_events e where e.order_ref = o.ref and e.to_status = 'cancelled' and e.actor_role = 'system'))""")
          .params(user, st.svc()).query(Long.class).single();
      if (used > 0) throw ApiException.invalid("promo", "This code is for your first order in this service.");
      promo = new BigDecimal("50");
    }
    Map<String, Object> extra = p.extra() == null ? Map.of() : p.extra();
    int empties = "water".equals(st.svc()) ? empties(extra.get("empties")) : 0;
    Gift gift = "flowers".equals(st.svc()) ? gift(extra) : new Gift(null, null, null, null, false);
    Pricing.Quote q = pricing.quote(cfg, st, p.lines(), mode, p.tip(), promo, plus, empties);
    if (p.total() != null && q.total().subtract(p.total()).abs().compareTo(new BigDecimal("0.01")) > 0) {
      throw new ApiException(HttpStatus.CONFLICT, "price_changed", "pay",
          "Prices changed. The total is now " + Money.tl(q.total()) + ". Check your basket and try again.");
    }
    String pay = payMethod(p.pay(), cfg.payAtDoor());
    String address = !"delivery".equals(mode) ? null : gift.address != null ? gift.address : text(p.address(), 300, "address", "The address");
    Door door = door(extra, mode, pay, st.svc(), p.lines());
    if ("market".equals(st.svc())) return placeMarket(user, p, cfg, st, q, mode, pay, extra, address, door);
    UUID ref = insert(user, p.id(), cfg, st, st.name(), null, null, q, mode, pay, p.sched(), extra, address, empties, gift, door);
    if ("balance".equals(pay)) {
      ledger.post(user, Posting.main("TRY"), q.total().negate(), category(st.svc()), "swipe " + cfg.name().toLowerCase() + " · " + st.name(),
          "service_order", p.id(), "pay", NO_BALANCE);
    }
    return Map.of("id", p.id(), "ref", ref, "total", q.total(), "sub", q.sub(), "delivery", q.delivery(), "fees", q.fees(), "promo", q.promo(),
        "discount", q.discount(), "deposit", q.deposit(), "balances", ledger.balances(user));
  }

  /**
   * A market basket becomes one order per seller, all in this transaction, and is paid once. The first package has the number the
   * page asked for; the others get a free one that says nothing about it, as each seller sees only their own.
   */
  private Map<String, Object> placeMarket(UUID user, Place p, Catalog.Config cfg, Catalog.Store st, Pricing.Quote q, String mode, String pay,
                                          Map<String, Object> extra, String address, Door door) {
    UUID group = UUID.randomUUID();
    List<Map<String, Object>> packages = new ArrayList<>();
    BigDecimal promo = BigDecimal.ZERO;
    for (Pricing.Package pk : Pricing.packages(cfg, q)) {
      Pricing.Quote own = pk.quote();
      String id = packages.isEmpty() ? p.id() : freeId(user, cfg.prefix()), name = catalog.seller(pk.seller());
      UUID ref = insert(user, id, cfg, st, name, pk.seller(), group, own, mode, pay, p.sched(), extra, address, 0, new Gift(null, null, null, null, false), door);
      promo = promo.add(own.promo());
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("id", id); m.put("ref", ref); m.put("seller", pk.seller()); m.put("title", name); m.put("total", own.total()); m.put("sub", own.sub());
      m.put("delivery", own.delivery()); m.put("promo", own.promo()); m.put("discount", own.discount());
      m.put("items", own.lines().stream().map(l -> l.item().id()).distinct().toList());
      packages.add(m);
    }
    if ("balance".equals(pay)) {
      String from = packages.size() == 1 ? (String) packages.get(0).get("title") : packages.size() + " sellers";
      ledger.post(user, Posting.main("TRY"), q.total().negate(), category(st.svc()), "swipe market · " + from, "service_order_group", group.toString(), "pay", NO_BALANCE);
    }
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", p.id()); m.put("ref", packages.get(0).get("ref")); m.put("group", group); m.put("total", q.total()); m.put("sub", q.sub());
    m.put("delivery", q.delivery()); m.put("fees", q.fees()); m.put("promo", promo); m.put("discount", q.discount()); m.put("deposit", q.deposit());
    m.put("packages", packages); m.put("balances", ledger.balances(user));
    return m;
  }

  /** A random number this customer has not used. Safe because {@link #place} holds the customer's row. */
  private String freeId(UUID user, String prefix) {
    for (int i = 0; i < 50; i++) {
      String id = prefix + "-" + String.format("%06d", ThreadLocalRandom.current().nextInt(1_000_000));
      if (!used(user, id)) return id;
    }
    throw new IllegalStateException("no free order number");
  }

  /** One order with its items and its first event. seller and group are only there for market. */
  private UUID insert(UUID user, String id, Catalog.Config cfg, Catalog.Store st, String title, String seller, UUID group, Pricing.Quote q, String mode,
                      String pay, String sched, Map<String, Object> extra, String address, int empties, Gift gift, Door door) {
    UUID ref = db.sql("""
        insert into service_orders (user_id, id, svc, store_id, title, mode, pay, subtotal, delivery, fees, tip, promo, discount, total, scheduled, stage_ms, extra, address,
          deposit, empties, recipient_name, recipient_phone, card_message, anonymous, seller_id, group_id, delivery_note, leave_at_door, cutlery, delivery_code)
        values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning ref""")
        .params(user, id, st.svc(), st.id(), title, mode, pay, q.sub(), q.delivery(), q.fees(), q.tip(), q.promo(), q.discount(), q.total(),
            sched, cfg.stageMs(), json.writeValueAsString(extra), address,
            q.deposit(), empties, gift.name, gift.phone, gift.message, gift.anonymous, seller, group, door.note, door.leave, door.cutlery,
            "delivery".equals(mode) && !door.leave ? String.format("%04d", RANDOM.nextInt(10_000)) : null).query(UUID.class).single();
    events.add(ref, null, "placed", user, "customer", null);
    int n = 0;
    for (Pricing.PricedLine l : q.lines()) {
      String key = l.line().k() != null ? l.line().k() : l.item().id() + "#" + (n++);
      db.sql("insert into service_order_lines (user_id, order_id, line_key, item_id, qty, opts, unit_price, note, repl) values (?, ?, ?, ?, ?, ?::jsonb, ?, ?, ?)")
          .params(user, id, key, l.item().id(), l.line().q(), json.writeValueAsString(l.line().opts() == null ? Map.of() : l.line().opts()), l.unit(),
              text(l.line().note(), 200, "cart", "The note for " + l.item().name()), "express".equals(st.svc()) ? repl(l.line().repl()) : null).update();
    }
    return ref;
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
    if (!"placed".equals(o.status)) {
      throw ApiException.conflict("not_cancellable", switch (o.status) {
        case "cancelled" -> "This order is already cancelled.";
        case "rejected" -> "The store rejected this order, so there is nothing to cancel.";
        case "undelivered" -> "This order could not be delivered, so there is nothing to cancel.";
        case "delivered" -> "This order is already delivered. Use help instead.";
        default -> "The store has started on your order, so it can not be cancelled now. Use help instead.";
      });
    }
    // Orders a store moves on go by their real status, checked above. Rides are still timed.
    long age = Instant.now().toEpochMilli() - o.placedAt.toEpochMilli();
    BigDecimal fee = BigDecimal.ZERO;
    if ("ride".equals(o.svc) && o.sched == null && age > RIDE_FREE_CANCEL_MS + 5000) fee = RIDE_CANCEL_FEE.min(o.total);
    db.sql("update service_orders set status = 'cancelled' where user_id = ? and id = ?").params(user, id).update();
    if (StoreOrders.handles(o.svc)) events.add(o.ref, "placed", "cancelled", user, "customer", null);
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
    if ("rejected".equals(o.status)) throw ApiException.conflict("rejected", "The store rejected this order and it was refunded.");
    if ("undelivered".equals(o.status)) throw ApiException.conflict("undelivered", "This order could not be delivered and it was refunded.");
    // With a real status a problem can only be reported once the order is there. Before that the store can still reject it.
    if (StoreOrders.handles(o.svc) && !"delivered".equals(o.status)) {
      throw new ApiException(HttpStatus.CONFLICT, "not_delivered", "help", "You can report a problem once your order is delivered.");
    }
    BigDecimal amt;
    if ("late".equals(kind)) {
      // once per order: the flag flips in the same statement that checks it
      int first = db.sql("update service_orders set late_refunded = true where user_id = ? and id = ? and not late_refunded").params(user, id).update();
      amt = first == 1 ? o.delivery.min(o.total) : BigDecimal.ZERO;
    } else if (Set.of("missing", "wrong", "quality", "damaged").contains(kind)) {
      if (lineKeys == null || lineKeys.isEmpty()) throw ApiException.invalid("help", "Choose at least one item.");
      BigDecimal lines = BigDecimal.ZERO, before = depositLeft(o.ref);
      for (String k : lineKeys) {
        var row = db.sql("select unit_price * qty, refunded from service_order_lines where user_id = ? and order_id = ? and line_key = ? for update")
            .params(user, id, k).query((rs, i) -> new Object[] {rs.getBigDecimal(1), rs.getBoolean(2)}).optional()
            .orElseThrow(() -> ApiException.invalid("help", "That item is not in this order."));
        if ((boolean) row[1]) continue;
        lines = lines.add((BigDecimal) row[0]);
        db.sql("update service_order_lines set refunded = true, missing = ? where user_id = ? and order_id = ? and line_key = ?").params("missing".equals(kind), user, id, k).update();
      }
      // a bottle that never came needs no deposit; a damaged one is still at the customer's
      amt = paidFor(lines, o.sub, o.off).add(before.subtract(depositLeft(o.ref)));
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

  /** Flowers: another address for the recipient, until the courier has picked them up. The row lock settles who was first. */
  @Transactional
  public Map<String, Object> changeAddress(UUID user, String id, String address) {
    var o = order(user, id);
    if (!"flowers".equals(o.svc)) throw ApiException.conflict("fixed_address", "The address of this order can not be changed.");
    if (!Set.of("placed", "accepted", "ready").contains(o.status)) {
      throw ApiException.conflict("too_late", "picked_up".equals(o.status) ? "The courier has already picked up the flowers, so the address can not be changed."
          : "This order is over, so the address can not be changed.");
    }
    db.sql("update service_orders set address = ? where ref = ?").params(giftAddress(address, "address"), o.ref).update();
    events.add(o.ref, o.status, o.status, user, "customer", "address changed"); // not the address itself: the history is kept
    return one(user, id);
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

  /** What the customer really paid for these items: their price less their share of the store offer or the promo code. */
  static BigDecimal paidFor(BigDecimal lines, BigDecimal sub, BigDecimal discount) {
    if (discount.signum() == 0 || sub.signum() == 0) return lines;
    return Money.r2(lines.subtract(discount.multiply(lines).divide(sub, 6, java.math.RoundingMode.HALF_UP)));
  }

  /** The part of the paid deposit for the bottles the customer has: not those taken out by the store or reported missing. */
  private BigDecimal depositLeft(UUID ref) {
    return db.sql("""
        select o.deposit, o.empties, coalesce(sum(l.qty) filter (where i.data->>'carboy' is not null and l.out_refund is null and not l.missing), 0)
        from service_orders o left join service_order_lines l on l.user_id = o.user_id and l.order_id = o.id left join items i on i.id = l.item_id
        where o.ref = ? group by o.ref, o.deposit, o.empties""").param(ref)
        .query((rs, i) -> Pricing.depositLeft(rs.getBigDecimal(1), rs.getInt(3), rs.getInt(2))).single();
  }

  static String rideName(String type) {
    return switch (type) { case "comfort" -> "Comfort"; case "xl" -> "XL"; case "taxi" -> "Taxi"; case "wait" -> "Wait and save"; case "assist" -> "Assist"; default -> "Ride"; };
  }

  /**
   * What the customer sees of an order. When a store and a courier move it on, also why it ended early, the first name of the
   * courier who has it, when it was delivered and what the store took out; empty for rides. group is shared
   * by the packages of one market basket, seller is whose package it is. Orders closed by the V7, V8 and V9 migrations have no known delivery time.
   */
  private static final String CUSTOMER_VIEW = """
      select o.id, o.svc, o.title, o.total, o.refunded, o.status, o.pay, o.placed_at, o.ref,
      """ + StoreOrders.REASON + """
      ,
        (select split_part(trim(c.display_name), ' ', 1) from users c where c.id = o.courier_id),
        case when o.status = 'delivered' then (select e.created_at from order_events e where e.order_ref = o.ref and e.to_status = 'delivered'
          and e.note is distinct from 'Placed before the order flow' order by e.id desc limit 1) end,
        (select coalesce(jsonb_agg(jsonb_build_object('k', l.line_key, 'amount', l.out_refund) order by l.line_key), '[]')::text
         from service_order_lines l where l.user_id = o.user_id and l.order_id = o.id and l.out_refund is not null),
        o.empties, case when o.svc = 'flowers' then o.address end, o.group_id, o.seller_id,
        case when o.status in ('placed', 'accepted', 'ready', 'picked_up') and not o.leave_at_door then o.delivery_code end,
      """ + StoreOrders.ETA + """
      , """ + StoreOrders.LATE + """
      , o.leave_at_door, exists (select 1 from order_ratings r where r.order_ref = o.ref), o.prep_minutes
      from service_orders o where o.user_id = ?""";

  public List<Map<String, Object>> list(UUID user) {
    return db.sql(CUSTOMER_VIEW + " order by o.placed_at desc limit 200").param(user).query((rs, i) -> customerView(rs)).list();
  }

  public Map<String, Object> one(UUID user, String id) {
    return db.sql(CUSTOMER_VIEW + " and o.id = ?").params(user, id).query((rs, i) -> customerView(rs)).optional()
        .orElseThrow(() -> ApiException.notFound("Order " + id));
  }

  private Map<String, Object> customerView(java.sql.ResultSet rs) throws java.sql.SQLException {
    Map<String, Object> m = new java.util.LinkedHashMap<>();
    m.put("id", rs.getString(1)); m.put("svc", rs.getString(2)); m.put("title", rs.getString(3)); m.put("total", rs.getBigDecimal(4));
    m.put("refunded", rs.getBigDecimal(5)); m.put("status", rs.getString(6)); m.put("pay", rs.getString(7));
    m.put("placedAt", rs.getTimestamp(8).toInstant()); m.put("ref", rs.getString(9)); m.put("reason", rs.getString(10));
    m.put("courier", rs.getString(11));
    Timestamp at = rs.getTimestamp(12);
    m.put("deliveredAt", at == null ? null : at.toInstant());
    m.put("out", json.readTree(rs.getString(13))); m.put("empties", rs.getInt(14)); m.put("address", rs.getString(15));
    m.put("group", rs.getString(16)); m.put("seller", rs.getString(17));
    m.put("code", rs.getString(18));
    Timestamp eta = rs.getTimestamp(19);
    m.put("eta", eta == null ? null : eta.toInstant()); m.put("late", rs.getBoolean(20)); m.put("leaveAtDoor", rs.getBoolean(21));
    m.put("rated", rs.getBoolean(22)); m.put("prepMinutes", rs.getObject(23));
    return m;
  }

  private record Order(String svc, String title, String pay, String status, BigDecimal total, BigDecimal delivery,
                       BigDecimal tip, BigDecimal refunded, String sched, long stageMs, Instant placedAt,
                       BigDecimal sub, BigDecimal off, UUID ref) {}

  private Order order(UUID user, String id) {
    return db.sql("select svc, title, pay, status, total, delivery, tip, refunded, scheduled, stage_ms, placed_at, subtotal, promo + discount, ref from service_orders where user_id = ? and id = ? for update")
        .params(user, id).query((rs, i) -> new Order(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
            rs.getBigDecimal(5), rs.getBigDecimal(6), rs.getBigDecimal(7), rs.getBigDecimal(8), rs.getString(9), rs.getLong(10),
            rs.getTimestamp(11).toInstant(), rs.getBigDecimal(12), rs.getBigDecimal(13), rs.getObject(14, UUID.class))).optional().orElseThrow(() -> ApiException.notFound("Order " + id));
  }

  private void checkId(UUID user, String id, String prefix) {
    if (id == null || !id.matches("[A-Z]-\\d{6}") || !id.startsWith(prefix + "-")) throw ApiException.invalid("id", "Order number is not valid.");
    if (used(user, id)) throw ApiException.conflict("duplicate", "This order was already placed.");
  }

  private boolean used(UUID user, String id) {
    return db.sql("select count(*) from service_orders where user_id = ? and id = ?").params(user, id).query(Long.class).single() > 0;
  }

  /** Optional free text: blank becomes null, too long is refused rather than cut (a note may be about an allergy). */
  private static String text(String s, int max, String field, String what) {
    if (s == null || s.isBlank()) return null;
    if (s.trim().length() > max) throw ApiException.invalid(field, what + " can be up to " + max + " characters.");
    return s.trim();
  }

  private record Gift(String name, String phone, String address, String message, boolean anonymous) {}

  private static final java.security.SecureRandom RANDOM = new java.security.SecureRandom();

  /** [C1, D3] What the customer asks for at the door. */
  private record Door(String note, boolean leave, boolean cutlery) {}

  /**
   * A note for the store and the courier (extra.dnote), leave it at the door (extra.door), cutlery (extra.cutlery, food only).
   * [D2] Not at the door when it is paid there, when it is flowers (a gift is handed over) or when an item is for 18 and over.
   */
  private Door door(Map<String, Object> e, String mode, String pay, String svc, List<Pricing.Line> lines) {
    String note = text(str(e.get("dnote")), 200, "dnote", "The note for the courier");
    boolean leave = "delivery".equals(mode) && Boolean.TRUE.equals(e.get("door"));
    if (leave && "door".equals(pay)) throw ApiException.invalid("door", "An order paid at the door can not be left there.");
    if (leave && "flowers".equals(svc)) throw ApiException.invalid("door", "Flowers are handed to the recipient.");
    if (leave && lines != null) {
      for (Pricing.Line l : lines) {
        if (l.item() != null && db.sql("select count(*) from items where id = ? and data->>'age' is not null").param(l.item()).query(Long.class).single() > 0) {
          throw ApiException.invalid("door", "Something in your basket is for 18 and over, so the courier has to see your ID.");
        }
      }
    }
    return new Door(note, leave, "food".equals(svc) && Boolean.TRUE.equals(e.get("cutlery")));
  }

  /** [O3, O4] Only a store, or a market seller, that someone runs and that has not paused takes orders. */
  private void takingOrders(Catalog.Store st, List<Pricing.Line> lines) {
    if ("market".equals(st.svc())) {
      for (Pricing.Line l : lines == null ? List.<Pricing.Line>of() : lines) {
        var row = db.sql("select ms.name, ms.owner_id is not null and not ms.paused from items i join market_sellers ms on ms.id = i.seller where i.id = ?")
            .param(l.item()).query((rs, i) -> new Object[] {rs.getString(1), rs.getBoolean(2)}).optional();
        if (row.isPresent() && !(boolean) row.get()[1]) throw unavailable((String) row.get()[0]);
      }
      return;
    }
    boolean open = db.sql("select owner_id is not null and not paused from stores where id = ?").param(st.id()).query(Boolean.class).optional().orElse(false);
    if (!open) throw unavailable(st.name());
  }

  private static ApiException unavailable(String name) {
    return ApiException.conflict("store_unavailable", name + " is not taking orders right now. Try again later or choose another store.");
  }

  /** [O4] Stores and market sellers that do not take orders now, for the customer's pages. */
  public Map<String, Object> closedNow() {
    List<String> stores = db.sql("select id from stores where svc <> 'market' and (owner_id is null or paused) order by id").query(String.class).list();
    List<String> sellers = db.sql("select id from market_sellers where owner_id is null or paused order by id").query(String.class).list();
    return Map.of("stores", stores, "sellers", sellers);
  }

  /**
   * [C3] Stars for the store and, for a delivery, the courier, once per order and only once it was delivered.
   * The store sees the stars of an order and its average; the comment is kept for support.
   */
  @Transactional
  public Map<String, Object> rate(UUID user, String id, Integer store, Integer courier, String comment) {
    var o = db.sql("select ref, svc, status, store_id, seller_id, courier_id from service_orders where user_id = ? and id = ? for update").params(user, id)
        .query((rs, i) -> new Object[] {rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getObject(6, UUID.class)})
        .optional().orElseThrow(() -> ApiException.notFound("Order " + id));
    if (!StoreOrders.handles((String) o[1])) throw ApiException.conflict("not_rateable", "This order can not be rated here.");
    if (!"delivered".equals(o[2])) throw ApiException.conflict("not_delivered", "You can rate an order once it is delivered.");
    if (store == null || store < 1 || store > 5) throw ApiException.invalid("store", "Choose 1 to 5 stars for the store.");
    if (courier != null && (courier < 1 || courier > 5)) throw ApiException.invalid("courier", "Choose 1 to 5 stars for the courier.");
    if (courier != null && o[5] == null) throw ApiException.invalid("courier", "No courier brought this order.");
    String c = text(comment, 300, "comment", "The comment");
    int n = db.sql("""
        insert into order_ratings (order_ref, user_id, store_id, seller_id, courier_id, store_stars, courier_stars, comment) values (?, ?, ?, ?, ?, ?, ?, ?)
        on conflict (order_ref) do nothing""").params(o[0], user, o[3], o[4], o[5], store, courier, c).update();
    if (n == 0) throw ApiException.conflict("already_rated", "You have already rated this order.");
    return one(user, id);
  }

  /** Who the flowers are for. The same rules as the page (flowers.js); a courier can not deliver without these. */
  private static Gift gift(Map<String, Object> e) {
    String name = text(str(e.get("to")), 80, "fTo", "The recipient's name"), phone = text(str(e.get("ph")), 20, "fPh", "The phone number");
    if (name == null || name.length() < 2) throw ApiException.invalid("fTo", "Enter the recipient’s name.");
    if (phone == null || !phone.matches("0?5\\d{2}\\s?\\d{3}\\s?\\d{2}\\s?\\d{2}")) throw ApiException.invalid("fPh", "Enter a mobile number like 0532 123 45 67.");
    return new Gift(name, phone, giftAddress(str(e.get("ad")), "fAd"), text(str(e.get("msg")), 200, "fMsg", "The card message"), Boolean.TRUE.equals(e.get("anon")));
  }

  private static String giftAddress(String s, String field) {
    String a = text(s, 300, field, "The address");
    if (a == null || a.length() < 8) throw ApiException.invalid(field, "Enter the full address.");
    return a;
  }

  private static String str(Object o) { return o == null ? null : String.valueOf(o); }

  private static int empties(Object o) {
    if (o == null) return 0;
    if (o instanceof Integer n) return n; // the range is checked with the bottles in the basket
    throw ApiException.invalid("empties", "Check the number of empty bottles.");
  }

  /** What to do when the item is out of stock; not every client asks. */
  private static String repl(String r) {
    if (r != null && !Set.of("best", "refund").contains(r)) throw ApiException.invalid("cart", "Choose what to do when an item is out of stock.");
    return r;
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
