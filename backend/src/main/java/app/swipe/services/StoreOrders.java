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

  /** Open orders first, so the limit only ever cuts off old ones. */
  public List<Map<String, Object>> forSeller(UUID seller, String status) {
    if (status != null && !STATUSES.contains(status)) throw ApiException.invalid("status", "This status is not known.");
    return db.sql(SELLER_VIEW + " and (?::text is null or o.status = ?) order by (o.status in ('placed', 'accepted', 'ready')) desc, o.placed_at desc limit 200")
        .params(seller, status, status).query((rs, i) -> sellerView(rs)).list();
  }

  @Transactional
  public Map<String, Object> accept(UUID seller, UUID ref) {
    Order o = ofSeller(seller, ref);
    return move(o, seller, Set.of("placed"), "accepted");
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

  /** Packages anyone may take. Nothing about the customer: that is only for the courier who takes the package. */
  public List<Map<String, Object>> available() {
    return db.sql(PACKAGE_VIEW + " and o.status = 'ready' and o.mode = 'delivery' and o.courier_id is null order by o.placed_at limit 200")
        .query((rs, i) -> packageView(rs)).list();
  }

  /** Packages still to deliver first, for the same reason as {@link #forSeller}. */
  public List<Map<String, Object>> forCourier(UUID courier) {
    return db.sql(PACKAGE_VIEW + " and o.courier_id = ? order by (o.status not in ('delivered', 'undelivered')) desc, o.placed_at desc limit 200").param(courier)
        .query((rs, i) -> courierView(rs)).list();
  }

  @Transactional
  public Map<String, Object> claim(UUID courier, UUID ref) {
    roles.hold(courier, Roles.COURIER); // the role may be taken back at this moment
    Order o = lock(ref);
    if (!"delivery".equals(o.mode)) throw notFound();
    if (o.courier != null && !o.courier.equals(courier)) throw ApiException.conflict("already_taken", "Another courier has taken this package.");
    if (!"ready".equals(o.status)) throw wrongStatus(o.status);
    if (o.courier == null) { // asking again for a package that is already yours changes nothing
      db.sql("update service_orders set courier_id = ? where ref = ?").params(courier, ref).update();
      events.add(ref, "ready", "ready", courier, "courier", "claimed");
    }
    return courierOrder(ref);
  }

  /** Gives the package back before it is collected, so another courier can take it. */
  @Transactional
  public Map<String, Object> release(UUID courier, UUID ref) {
    Order o = ofCourier(courier, ref);
    if (!"ready".equals(o.status)) throw wrongStatus(o.status);
    db.sql("update service_orders set courier_id = null where ref = ?").param(ref).update();
    events.add(ref, "ready", "ready", courier, "courier", "released");
    return db.sql(PACKAGE_VIEW + " and o.ref = ?").param(ref).query((rs, i) -> packageView(rs)).single();
  }

  @Transactional
  public Map<String, Object> pickUp(UUID courier, UUID ref) {
    step(ofCourier(courier, ref), courier, "courier", Set.of("ready"), "picked_up", null);
    return courierOrder(ref);
  }

  @Transactional
  public Map<String, Object> deliver(UUID courier, UUID ref) {
    step(ofCourier(courier, ref), courier, "courier", Set.of("picked_up"), "delivered", null);
    return courierOrder(ref);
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

  /** Why an order ended early: the store's words, or the courier's reason. */
  static final String REASON = """
      case when o.status in ('rejected', 'undelivered') then
        (select e.note from order_events e where e.order_ref = o.ref and e.to_status = o.status order by e.id desc limit 1) end""";

  /** The sender's name is left out here, in the query, when the flowers are anonymous. */
  private static final String SELLER_VIEW = """
      select o.ref, o.id, o.svc, o.store_id, o.title, o.status, o.mode, o.pay, o.total, o.refunded, o.scheduled, o.placed_at, o.anonymous, o.card_message,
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
    boolean open = !Set.of("delivered", "undelivered").contains(status);
    m.put("id", rs.getString("id"));
    m.put("scheduled", rs.getString("scheduled"));
    m.put("collect", "door".equals(rs.getString("pay")) && !"undelivered".equals(status) ? rs.getBigDecimal("due") : BigDecimal.ZERO); // to be paid at the door
    m.put("empties", rs.getInt("empties"));
    m.put("reason", rs.getString("reason"));
    m.put("customer", open ? rs.getString("customer") : null);
    m.put("phone", open ? rs.getString("recipient_phone") : null);
    m.put("address", open ? rs.getString("address") : null);
    return m;
  }
}
