package app.swipe.services;

import app.swipe.common.ApiException;
import app.swipe.ledger.Ledger;
import app.swipe.ledger.Ledger.Posting;
import app.swipe.security.Roles;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/**
 * Orders that a store and a courier move on, after they are placed: placed, accepted, ready, picked_up, delivered. The
 * store can end one as rejected, the courier as undelivered. A pickup order goes from ready to delivered at the counter.
 * Every change locks the order row first, so of two people acting at once the second sees what the first did.
 * What the customer does (placing, cancelling, help) is in {@link ServiceOrders}.
 */
@Service
public class StoreOrders {
  /** The services with this flow. Rides are still timed. */
  private static final Set<String> SERVICES = Set.of("food", "express", "water", "flowers", "market");
  private static final String IN_FLOW = "o.svc in ('food', 'express', 'water', 'flowers', 'market')";
  /** Whose order it is: the owner of the store, in the market the owner of the seller. Owning the market itself gives nothing. */
  private static final String STORE = "join stores s on s.id = o.store_id left join market_sellers ms on ms.id = o.seller_id",
      OWNER = "case when o.svc = 'market' then ms.owner_id else s.owner_id end";
  private static final Set<String> STATUSES = Set.of("placed", "accepted", "ready", "picked_up", "delivered", "undelivered", "rejected", "cancelled");
  /** Why a courier could not deliver. Kept as the note of the event; the pages have the words. */
  private static final Set<String> UNDELIVERED = Set.of("nobody_home", "no_id", "wrong_address");
  /** [K2] How many packages a courier may have at once, being prepared, taken or on the way. */
  public static final int MAX_PACKAGES = 2;
  /** [D1] Wrong codes before the courier has to call support. */
  public static final int CODE_TRIES = 5;
  /** [T1] The note of an order no store answered in time. The customer reads it as the reason. */
  public static final String NO_ANSWER = "The store did not answer in time.";
  /** Open for the store: still to answer, make or hand over. */
  private static final String SELLER_OPEN = "('placed', 'accepted', 'ready')";
  /** Open for the courier: taken and not over. */
  private static final String COURIER_OPEN = "('accepted', 'ready', 'picked_up')";
  /** [T2] Minutes from the store to the door, added to the time the store asked for. */
  static final int RIDE_MINUTES = 15;

  private final JdbcClient db;
  private final Ledger ledger;
  private final OrderEvents events;
  private final ObjectMapper json;
  private final Roles roles;

  public StoreOrders(JdbcClient db, Ledger ledger, OrderEvents events, ObjectMapper json, Roles roles) {
    this.db = db;
    this.ledger = ledger;
    this.events = events;
    this.json = json;
    this.roles = roles;
  }

  static boolean handles(String svc) { return SERVICES.contains(svc); }

  private record Order(UUID ref, UUID customer, String id, String title, String mode, String pay, String status, BigDecimal total,
                       BigDecimal refunded, UUID courier, BigDecimal sub, BigDecimal off, int empties, BigDecimal deposit) {}

  // ── seller ──

  /**
   * [E2] open: every order still to answer, make or hand over, with no limit. Else the past ones, newest first, a page of
   * {@code limit} (1-100) placed before {@code before}. Without either, as before: open ones first, at most 200.
   */
  public List<Map<String, Object>> forSeller(UUID seller, String status, boolean open, java.time.Instant before, Integer limit) {
    if (status != null && !STATUSES.contains(status)) throw ApiException.invalid("status", "This status is not known.");
    if (open) return db.sql(SELLER_VIEW + " and o.status in " + SELLER_OPEN + " order by o.placed_at desc").param(seller).query((rs, i) -> sellerView(rs)).list();
    if (before != null || limit != null) {
      return db.sql(SELLER_VIEW + " and o.status not in " + SELLER_OPEN + " and o.placed_at < coalesce(?, 'infinity'::timestamptz) order by o.placed_at desc limit ?")
          .params(seller, before == null ? null : java.sql.Timestamp.from(before), page(limit)).query((rs, i) -> sellerView(rs)).list();
    }
    return db.sql(SELLER_VIEW + " and (?::text is null or o.status = ?) order by (o.status in " + SELLER_OPEN + ") desc, o.placed_at desc limit 200")
        .params(seller, status, status).query((rs, i) -> sellerView(rs)).list();
  }

  static int page(Integer limit) {
    if (limit == null) return 50;
    if (limit < 1 || limit > 100) throw ApiException.invalid("limit", "Ask for 1 to 100 orders.");
    return limit;
  }

  /** [T2] The store says how many minutes it needs: the customer gets a time from that, and the order is late after it. */
  @Transactional
  public Map<String, Object> accept(UUID seller, UUID ref, Integer prepMinutes) {
    if (prepMinutes == null || prepMinutes < 5 || prepMinutes > 60) throw ApiException.invalid("prepMinutes", "Choose how long it takes: 5 to 60 minutes.");
    Order o = ofSeller(seller, ref);
    step(o, seller, "seller", Set.of("placed"), "accepted", null);
    db.sql("update service_orders set prep_minutes = ?, accepted_at = now() where ref = ?").params(prepMinutes, ref).update();
    return sellerOrder(seller, ref);
  }

  @Transactional
  public Map<String, Object> ready(UUID seller, UUID ref) {
    Order o = ofSeller(seller, ref);
    return move(o, seller, Set.of("accepted"), "ready");
  }

  /** The customer collects the order at the counter, so there is no courier. */
  @Transactional
  public Map<String, Object> handOver(UUID seller, UUID ref) {
    Order o = ofSeller(seller, ref);
    if (!"pickup".equals(o.mode)) throw ApiException.conflict("needs_courier", "A courier delivers this order.");
    return move(o, seller, Set.of("ready"), "delivered");
  }

  /** The store can not make the order. What was paid from the balance goes back in this same transaction. */
  @Transactional
  public Map<String, Object> reject(UUID seller, UUID ref, String reason) {
    String why = reason == null ? "" : reason.trim();
    if (why.isEmpty() || why.length() > 200) throw ApiException.invalid("reason", "Give a reason of up to 200 characters.");
    Order o = ofSeller(seller, ref);
    step(o, seller, "seller", Set.of("placed", "accepted"), "rejected", why);
    payBack(o, o.total.subtract(o.refunded), "rejected"); // a part may have gone back already
    return sellerOrder(seller, ref);
  }

  /**
   * Takes an item the store does not have out of an accepted order. The customer gets back what they paid for it: less its share
   * of the store offer or the promo code, plus the bottle deposit that was paid and is no longer needed. The item counts as refunded, so help
   * does not pay for it again.
   */
  @Transactional
  public Map<String, Object> outOfStock(UUID seller, UUID ref, String line) {
    Order o = ofSeller(seller, ref);
    if (!"accepted".equals(o.status)) throw wrongStatus(o.status);
    record Item(String key, String name, int qty, BigDecimal price, boolean carboy, boolean out) {}
    List<Item> items = db.sql("""
        select l.line_key, i.name, l.qty, l.unit_price * l.qty, i.data->>'carboy' is not null, l.out_refund is not null
        from service_order_lines l join items i on i.id = l.item_id where l.user_id = ? and l.order_id = ?""").params(o.customer, o.id)
        .query((rs, i) -> new Item(rs.getString(1), rs.getString(2), rs.getInt(3), rs.getBigDecimal(4), rs.getBoolean(5), rs.getBoolean(6))).list();
    Item it = items.stream().filter(x -> x.key.equals(line)).findFirst().orElseThrow(() -> ApiException.invalid("line", "That item is not in this order."));
    if (it.out) throw ApiException.conflict("already_out", it.name + " is already marked as out of stock.");
    if (items.stream().filter(x -> !x.out).count() < 2) throw ApiException.conflict("last_item", "This is the last item left. Reject the order instead.");

    int bottles = items.stream().filter(x -> x.carboy && !x.out).mapToInt(Item::qty).sum(), left = bottles - (it.carboy ? it.qty : 0);
    BigDecimal deposit = Pricing.depositLeft(o.deposit, bottles, o.empties).subtract(Pricing.depositLeft(o.deposit, left, o.empties));
    BigDecimal back = ServiceOrders.paidFor(it.price, o.sub, o.off).add(deposit).min(o.total.subtract(o.refunded)).max(BigDecimal.ZERO);
    db.sql("update service_order_lines set out_refund = ?, refunded = true where user_id = ? and order_id = ? and line_key = ?")
        .params(back, o.customer, o.id, line).update();
    db.sql("update service_orders set refunded = refunded + ?, empties = ? where ref = ?")
        .params(back, it.carboy ? Math.min(o.empties, left) : o.empties, ref).update();
    events.add(ref, o.status, o.status, seller, "seller", "Out of stock: " + it.name);
    payBack(o, back, "item out of stock");
    return sellerOrder(seller, ref);
  }

  private Map<String, Object> move(Order o, UUID seller, Set<String> from, String to) {
    step(o, seller, "seller", from, to, null);
    return sellerOrder(seller, o.ref);
  }

  // ── courier ──

  /**
   * [K1, K3] Packages anyone on shift may take: being prepared or ready. Nothing about the customer: that is only for the courier
   * who takes the package. Off shift the list is empty.
   */
  public List<Map<String, Object>> available(UUID courier) {
    if (!online(courier)) return List.of();
    return db.sql(PACKAGE_VIEW + " and o.status in ('accepted', 'ready') and o.mode = 'delivery' and o.courier_id is null order by o.placed_at limit 200")
        .query((rs, i) -> packageView(rs)).list();
  }

  /** [E2] Like {@link #forSeller}: open ones all, or a page of past ones; without either, open ones first, at most 200. */
  public List<Map<String, Object>> forCourier(UUID courier, boolean open, java.time.Instant before, Integer limit) {
    if (open) return db.sql(PACKAGE_VIEW + " and o.courier_id = ? and o.status in " + COURIER_OPEN + " order by o.placed_at desc").param(courier).query((rs, i) -> courierView(rs)).list();
    if (before != null || limit != null) {
      return db.sql(PACKAGE_VIEW + " and o.courier_id = ? and o.status not in " + COURIER_OPEN + " and o.placed_at < coalesce(?, 'infinity'::timestamptz) order by o.placed_at desc limit ?")
          .params(courier, before == null ? null : java.sql.Timestamp.from(before), page(limit)).query((rs, i) -> courierView(rs)).list();
    }
    return db.sql(PACKAGE_VIEW + " and o.courier_id = ? order by (o.status in " + COURIER_OPEN + ") desc, o.placed_at desc limit 200").param(courier)
        .query((rs, i) -> courierView(rs)).list();
  }

  private boolean online(UUID courier) {
    return db.sql("select courier_online from users where id = ?").param(courier).query(Boolean.class).optional().orElse(false);
  }

  /** [K1] On or off shift. Off only with no package left, so none waits for a courier who went home. */
  @Transactional
  public Map<String, Object> shift(UUID courier, boolean on) {
    roles.hold(courier, Roles.COURIER);
    db.sql("select id from users where id = ? for no key update").param(courier).query(UUID.class).single(); // one change at a time, with claim
    if (!on) {
      long n = held(courier);
      if (n > 0) throw ApiException.conflict("open_packages", "You still have " + (n == 1 ? "1 package" : n + " packages") + ". Deliver them or give them back first.");
    }
    db.sql("update users set courier_online = ? where id = ?").params(on, courier).update();
    return shiftView(courier);
  }

  public Map<String, Object> shiftView(UUID courier) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("online", online(courier)); m.put("packages", held(courier)); m.put("max", MAX_PACKAGES);
    return m;
  }

  private long held(UUID courier) {
    return db.sql("select count(*) from service_orders where courier_id = ? and status in " + COURIER_OPEN).param(courier).query(Long.class).single();
  }

  /** [K2, K3] A courier on shift takes a package while it is made or once it is ready, and has at most {@link #MAX_PACKAGES}. */
  @Transactional
  public Map<String, Object> claim(UUID courier, UUID ref) {
    roles.hold(courier, Roles.COURIER); // the role may be taken back at this moment
    // the courier's row first: two claims of one courier at once can not both pass the limit, and going off shift waits for this
    boolean on = db.sql("select courier_online from users where id = ? for no key update").param(courier).query(Boolean.class).single();
    Order o = lock(ref);
    if (!"delivery".equals(o.mode)) throw notFound();
    if (o.courier != null && !o.courier.equals(courier)) throw ApiException.conflict("already_taken", "Another courier has taken this package.");
    if (!Set.of("accepted", "ready").contains(o.status)) throw wrongStatus(o.status);
    if (o.courier == null && !on) throw ApiException.conflict("off_shift", "Start your shift to take packages.");
    if (o.courier == null && held(courier) >= MAX_PACKAGES) {
      throw ApiException.conflict("too_many", "You already have " + MAX_PACKAGES + " packages. Deliver one or give one back first.");
    }
    if (o.courier == null) { // asking again for a package that is already yours changes nothing
      db.sql("update service_orders set courier_id = ? where ref = ?").params(courier, ref).update();
      events.add(ref, o.status, o.status, courier, "courier", "claimed");
    }
    return courierOrder(ref);
  }

  /** Gives the package back before it is collected, so another courier can take it. */
  @Transactional
  public Map<String, Object> release(UUID courier, UUID ref) {
    Order o = ofCourier(courier, ref);
    if (!Set.of("accepted", "ready").contains(o.status)) throw wrongStatus(o.status);
    db.sql("update service_orders set courier_id = null where ref = ?").param(ref).update();
    events.add(ref, o.status, o.status, courier, "courier", "released");
    return db.sql(PACKAGE_VIEW + " and o.ref = ?").param(ref).query((rs, i) -> packageView(rs)).single();
  }

  @Transactional
  public Map<String, Object> pickUp(UUID courier, UUID ref) {
    step(ofCourier(courier, ref), courier, "courier", Set.of("ready"), "picked_up", null);
    return courierOrder(ref);
  }

  /**
   * [D1] The customer tells the courier the code; a package left at the door needs none. After {@value #CODE_TRIES} wrong codes
   * it waits for support. [D2] Something for 18 and over needs a seen ID, and is never left at the door. [M3] What was taken
   * at the door is kept with the order.
   */
  @Transactional(noRollbackFor = WrongCode.class)
  public Map<String, Object> deliver(UUID courier, UUID ref, String code, Boolean idChecked) {
    Order o = ofCourier(courier, ref);
    if (!"picked_up".equals(o.status)) throw wrongStatus(o.status);
    var d = db.sql("""
        select o.delivery_code, o.code_tries, o.leave_at_door, exists (select 1 from service_order_lines l join items i on i.id = l.item_id
          where l.user_id = o.user_id and l.order_id = o.id and l.out_refund is null and i.data->>'age' is not null)
        from service_orders o where o.ref = ?""").param(ref)
        .query((rs, i) -> new Object[] {rs.getString(1), rs.getInt(2), rs.getBoolean(3), rs.getBoolean(4)}).single();
    String want = (String) d[0];
    int tries = (int) d[1];
    if ((boolean) d[3] && !Boolean.TRUE.equals(idChecked)) throw ApiException.invalid("idChecked", "Check the customer's ID first: something in this package is for 18 and over.");
    if (want != null && !(boolean) d[2]) {
      if (tries >= CODE_TRIES) throw ApiException.conflict("code_locked", "Too many wrong codes. Call support to hand this package over.");
      if (code == null || !want.equals(code.trim())) {
        db.sql("update service_orders set code_tries = code_tries + 1 where ref = ?").param(ref).update();
        int left = CODE_TRIES - tries - 1;
        // the try counts although the answer is an error: WrongCode does not roll the transaction back
        throw new WrongCode(left);
      }
    }
    BigDecimal cash = "door".equals(o.pay) ? o.total.subtract(o.refunded).max(BigDecimal.ZERO) : null;
    db.sql("update service_orders set id_checked = ?, cash_collected = ? where ref = ?").params(Boolean.TRUE.equals(idChecked), cash, ref).update();
    step(o, courier, "courier", Set.of("picked_up"), "delivered", cash == null ? null : "collected " + cash.toPlainString());
    return courierOrder(ref);
  }

  /** A wrong code: the transaction still commits, so the try is counted. */
  public static class WrongCode extends ApiException {
    public WrongCode(int left) {
      super(org.springframework.http.HttpStatus.UNPROCESSABLE_CONTENT, "wrong_code", "code",
          left > 0 ? "That code is wrong. " + left + (left == 1 ? " try" : " tries") + " left." : "That code is wrong. Call support to hand this package over.");
    }
  }

  /** The courier was there but could not hand it over. The customer gets the rest of the money back, as with a rejection. */
  @Transactional
  public Map<String, Object> undelivered(UUID courier, UUID ref, String reason) {
    if (reason == null || !UNDELIVERED.contains(reason)) throw ApiException.invalid("reason", "Choose why it could not be delivered.");
    Order o = ofCourier(courier, ref);
    step(o, courier, "courier", Set.of("picked_up"), "undelivered", reason);
    payBack(o, o.total.subtract(o.refunded), "not delivered");
    return courierOrder(ref);
  }

  // ── deadlines ──

  /**
   * [T1] Cancels the orders no store accepted in time and pays back what was paid from the balance; a SWIPE50 code can be used
   * again. For now: {@code within} after placing. For a later time: an hour before that time starts. Also covers a store
   * nobody owns. At most 50 a call; orders someone is moving on right now are skipped, so two app servers never take the same one.
   */
  @Transactional
  public int cancelUnanswered(java.time.Duration within) {
    List<UUID> refs = db.sql("select o.ref from service_orders o where o.status = 'placed' and " + IN_FLOW + " and " + DEADLINE
        + " < now() order by o.placed_at limit 50 for update skip locked").param(within.toSeconds()).query(UUID.class).list();
    for (UUID ref : refs) {
      Order o = lock(ref);
      step(o, null, "system", Set.of("placed"), "cancelled", NO_ANSWER);
      payBack(o, o.total.subtract(o.refunded), "cancelled");
    }
    return refs.size();
  }

  /** When a placed order must be answered by. A delivery time is kept as "day-hour", the day counted from the day of the order in Istanbul. */
  static final String DEADLINE = """
      (case when o.scheduled ~ '^\\d{1,2}-\\d{1,2}$' then
        ((date_trunc('day', o.placed_at at time zone 'Europe/Istanbul') + make_interval(days => split_part(o.scheduled, '-', 1)::int, hours => split_part(o.scheduled, '-', 2)::int))
          at time zone 'Europe/Istanbul') - interval '1 hour'
       else o.placed_at + make_interval(secs => ?) end)""";

  // ── admin ──

  /**
   * [T4] Orders that wait longer than they should: no store answer after 5 minutes, made later than the store said, or ready
   * for 10 minutes with no courier. Only to look at: the admin calls the store or a courier.
   */
  public List<Map<String, Object>> stuck() {
    return db.sql("""
        select x.* from (
          select o.ref, o.id, o.svc, o.title, o.status, o.placed_at,
            case when o.status = 'placed' then 'no_answer' when\s""" + LATE + """
         then 'late' else 'no_courier' end as why,
            coalesce((select u.email from users u where u.id = case when o.svc = 'market' then ms.owner_id else s.owner_id end), '') as owner,
            (select e.created_at from order_events e where e.order_ref = o.ref and e.to_status = o.status order by e.id desc limit 1) as since
          from service_orders o\s""" + STORE + """
         where\s""" + IN_FLOW + """
         and o.status in ('placed', 'accepted', 'ready') and coalesce(trim(o.scheduled), '') = '') x
        where (x.why = 'no_answer' and x.since < now() - interval '5 minutes') or x.why = 'late'
           or (x.why = 'no_courier' and x.status = 'ready' and x.since < now() - interval '10 minutes'
               and exists (select 1 from service_orders o2 where o2.ref = x.ref and o2.courier_id is null and o2.mode = 'delivery'))
        order by x.since limit 200""").query((rs, i) -> {
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("ref", rs.getString("ref")); m.put("id", rs.getString("id")); m.put("svc", rs.getString("svc")); m.put("title", rs.getString("title"));
      m.put("status", rs.getString("status")); m.put("why", rs.getString("why")); m.put("owner", rs.getString("owner"));
      m.put("placedAt", rs.getTimestamp("placed_at").toInstant()); m.put("since", rs.getTimestamp("since").toInstant());
      return m;
    }).list();
  }

  // ── stores ──

  /** [O4, C3] The seller's stores and market sellers: whether they take orders, and their rating. */
  public List<Map<String, Object>> stores(UUID seller) {
    return db.sql("""
        select x.kind, x.id, x.name, x.paused,
          (select round(avg(r.store_stars), 1) from order_ratings r where case when x.kind = 'market' then r.seller_id = x.id else r.store_id = x.id and r.seller_id is null end),
          (select count(*) from order_ratings r where case when x.kind = 'market' then r.seller_id = x.id else r.store_id = x.id and r.seller_id is null end)
        from (select 'store' as kind, id, name, paused, owner_id from stores where svc <> 'market'
              union all select 'market', id, name, paused, owner_id from market_sellers) x
        where x.owner_id = ? order by x.name""").param(seller).query((rs, i) -> {
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("kind", rs.getString(1)); m.put("id", rs.getString(2)); m.put("ref", rs.getString(2)); m.put("name", rs.getString(3)); m.put("paused", rs.getBoolean(4));
      m.put("rating", rs.getBigDecimal(5)); m.put("ratings", rs.getLong(6));
      return m;
    }).list();
  }

  /** [O4] Paused: no new orders. Those already placed are still to be answered. */
  @Transactional
  public List<Map<String, Object>> pause(UUID seller, String id, boolean paused) {
    int n = db.sql("update stores set paused = ? where id = ? and owner_id = ? and svc <> 'market'").params(paused, id, seller).update()
        + db.sql("update market_sellers set paused = ? where id = ? and owner_id = ?").params(paused, id, seller).update();
    if (n == 0) throw ApiException.notFound("Store");
    return stores(seller);
  }

  // ── shared ──

  private void step(Order o, UUID actor, String role, Set<String> from, String to, String note) {
    if (!from.contains(o.status)) throw wrongStatus(o.status);
    db.sql("update service_orders set status = ? where ref = ?").params(to, o.ref).update();
    events.add(o.ref, o.status, to, actor, role, note);
  }

  /** Card payments are only recorded, and at the door the courier collects less or nothing: the balance is all that moves here. */
  private void payBack(Order o, BigDecimal back, String why) {
    if ("balance".equals(o.pay) && back.signum() > 0) {
      ledger.post(o.customer, Posting.main("TRY"), back, "Refunds", o.title + " " + why, "service_order", o.id, null, null);
    }
  }

  private Order lock(UUID ref) {
    return db.sql("""
        select o.ref, o.user_id, o.id, o.title, o.mode, o.pay, o.status, o.total, o.refunded, o.courier_id, o.subtotal, o.promo + o.discount, o.empties, o.deposit
        from service_orders o where o.ref = ? and\s""" + IN_FLOW + " for update").param(ref)
        .query((rs, i) -> new Order(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4), rs.getString(5),
            rs.getString(6), rs.getString(7), rs.getBigDecimal(8), rs.getBigDecimal(9), rs.getObject(10, UUID.class),
            rs.getBigDecimal(11), rs.getBigDecimal(12), rs.getInt(13), rs.getBigDecimal(14)))
        .optional().orElseThrow(StoreOrders::notFound);
  }

  /** Someone else's order answers like one that does not exist. */
  private Order ofSeller(UUID seller, UUID ref) {
    Order o = lock(ref);
    long mine = db.sql("select count(*) from service_orders o " + STORE + " where o.ref = ? and " + OWNER + " = ?")
        .params(ref, seller).query(Long.class).single();
    if (mine == 0) throw notFound();
    return o;
  }

  private Order ofCourier(UUID courier, UUID ref) {
    Order o = lock(ref);
    if (!courier.equals(o.courier)) throw notFound();
    return o;
  }

  private static ApiException notFound() { return ApiException.notFound("Order"); }

  private static ApiException wrongStatus(String status) {
    return ApiException.conflict("wrong_status", "This order is " + status.replace('_', ' ') + ", so this can not be done now.");
  }

  // ── what each side sees ──

  /** [T3] Accepted, for now, and the minutes the store asked for are over. */
  static final String LATE = """
      (o.status = 'accepted' and o.accepted_at is not null and coalesce(trim(o.scheduled), '') = ''
        and now() > o.accepted_at + make_interval(mins => o.prep_minutes))""";

  /** [T2, T3] When the order should be there: the store's minutes and the ride. When the store is late, from now on. */
  static final String ETA = "(case when o.status in ('accepted', 'ready', 'picked_up') and o.accepted_at is not null and coalesce(trim(o.scheduled), '') = '' then"
      + " greatest(o.accepted_at + make_interval(mins => o.prep_minutes + case when o.mode = 'delivery' then " + RIDE_MINUTES + " else 0 end),"
      + " case when " + LATE + " then now() + make_interval(mins => case when o.mode = 'delivery' then " + (RIDE_MINUTES + 5) + " else 5 end) end) end)";

  /** Why an order ended early: the store's words, or the courier's reason. */
  static final String REASON = """
      case when o.status in ('rejected', 'undelivered', 'cancelled') then
        (select e.note from order_events e where e.order_ref = o.ref and e.to_status = o.status order by e.id desc limit 1) end""";

  /** The sender's name is left out here, in the query, when the flowers are anonymous. */
  private static final String SELLER_VIEW = """
      select o.ref, o.id, o.svc, o.store_id, o.title, o.status, o.mode, o.pay, o.total, o.refunded, o.scheduled, o.placed_at, o.anonymous, o.card_message,
        o.prep_minutes, o.accepted_at, o.delivery_note, o.cutlery, o.leave_at_door, (select split_part(trim(c.display_name), ' ', 1) from users c where c.id = o.courier_id) as courier_name,
        """ + LATE + """
       as late, (select avg(r.store_stars) from order_ratings r where r.order_ref = o.ref) as stars,
        case when not o.anonymous then u.display_name end as customer,
        (select coalesce(jsonb_agg(jsonb_build_object('k', l.line_key, 'item', l.item_id, 'name', i.name, 'qty', l.qty, 'opts', l.opts, 'note', l.note,
            'repl', l.repl, 'out', l.out_refund) order by l.line_key), '[]')::text
         from service_order_lines l join items i on i.id = l.item_id where l.user_id = o.user_id and l.order_id = o.id) as lines,
      """ + REASON + """
       as reason
      from service_orders o\s""" + STORE + " join users u on u.id = o.user_id where " + IN_FLOW + " and " + OWNER + " = ?";

  /** Flowers go to the recipient, so for them the sender is not even read. */
  private static final String PACKAGE_VIEW = """
      select o.ref, o.id, o.svc, o.store_id, o.title, case when o.svc = 'market' then ms.address else s.data->>'addr' end as store_address, o.status, o.pay, o.total - o.refunded as due, o.scheduled, o.placed_at,
        o.delivery_note, o.leave_at_door, o.cash_collected, o.code_tries,
        (select e.created_at from order_events e where e.order_ref = o.ref and e.to_status = o.status order by e.id desc limit 1) as status_at,
        l.items, l.check_id, o.empties, o.address, o.recipient_phone,
        case when o.svc = 'flowers' then o.recipient_name else u.display_name end as customer,
      """ + REASON + """
       as reason
      from service_orders o\s""" + STORE + """
       join users u on u.id = o.user_id
      cross join lateral (select coalesce(sum(l.qty), 0) as items, coalesce(bool_or(i.data->>'age' is not null), false) as check_id
        from service_order_lines l join items i on i.id = l.item_id where l.user_id = o.user_id and l.order_id = o.id and l.out_refund is null) l
      where\s""" + IN_FLOW;

  private Map<String, Object> sellerOrder(UUID seller, UUID ref) {
    return db.sql(SELLER_VIEW + " and o.ref = ?").params(seller, ref).query((rs, i) -> sellerView(rs)).single();
  }

  private Map<String, Object> courierOrder(UUID ref) {
    return db.sql(PACKAGE_VIEW + " and o.ref = ?").param(ref).query((rs, i) -> courierView(rs)).single();
  }

  private Map<String, Object> sellerView(ResultSet rs) throws SQLException {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("ref", rs.getString("ref")); m.put("id", rs.getString("id")); m.put("svc", rs.getString("svc")); m.put("store", rs.getString("store_id"));
    m.put("title", rs.getString("title")); m.put("status", rs.getString("status")); m.put("mode", rs.getString("mode")); m.put("pay", rs.getString("pay"));
    m.put("total", rs.getBigDecimal("total")); m.put("refunded", rs.getBigDecimal("refunded")); m.put("scheduled", rs.getString("scheduled"));
    m.put("placedAt", rs.getTimestamp("placed_at").toInstant()); m.put("customer", rs.getString("customer")); m.put("anonymous", rs.getBoolean("anonymous"));
    m.put("cardMessage", rs.getString("card_message")); m.put("reason", rs.getString("reason")); m.put("lines", json.readTree(rs.getString("lines")));
    m.put("prepMinutes", rs.getObject("prep_minutes")); java.sql.Timestamp acc = rs.getTimestamp("accepted_at"); m.put("acceptedAt", acc == null ? null : acc.toInstant());
    m.put("late", rs.getBoolean("late")); m.put("note", rs.getString("delivery_note")); m.put("cutlery", rs.getBoolean("cutlery"));
    m.put("leaveAtDoor", rs.getBoolean("leave_at_door")); m.put("courier", rs.getString("courier_name")); m.put("stars", rs.getObject("stars") == null ? null : rs.getBigDecimal("stars").intValue());
    return m;
  }

  private static Map<String, Object> packageView(ResultSet rs) throws SQLException {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("ref", rs.getString("ref")); m.put("svc", rs.getString("svc")); m.put("store", rs.getString("store_id")); m.put("title", rs.getString("title"));
    m.put("storeAddress", rs.getString("store_address")); m.put("status", rs.getString("status")); m.put("items", rs.getInt("items"));
    m.put("checkId", rs.getBoolean("check_id")); m.put("placedAt", rs.getTimestamp("placed_at").toInstant());
    return m;
  }

  /** The courier's own package. Who it is for, the phone and the address are there only until it is over. */
  private static Map<String, Object> courierView(ResultSet rs) throws SQLException {
    Map<String, Object> m = packageView(rs);
    String status = rs.getString("status");
    boolean open = Set.of("accepted", "ready", "picked_up").contains(status);
    m.put("id", rs.getString("id"));
    m.put("scheduled", rs.getString("scheduled"));
    m.put("collect", "door".equals(rs.getString("pay")) && !"undelivered".equals(status) ? rs.getBigDecimal("due") : BigDecimal.ZERO); // to be paid at the door
    m.put("empties", rs.getInt("empties"));
    m.put("reason", rs.getString("reason"));
    m.put("customer", open ? rs.getString("customer") : null);
    m.put("note", open ? rs.getString("delivery_note") : null);
    m.put("leaveAtDoor", rs.getBoolean("leave_at_door"));
    m.put("cashCollected", rs.getBigDecimal("cash_collected"));
    m.put("codeLocked", rs.getInt("code_tries") >= CODE_TRIES);
    java.sql.Timestamp t = rs.getTimestamp("status_at");
    m.put("statusAt", t == null ? null : t.toInstant());
    m.put("phone", open ? rs.getString("recipient_phone") : null);
    m.put("address", open ? rs.getString("address") : null);
    return m;
  }
}
