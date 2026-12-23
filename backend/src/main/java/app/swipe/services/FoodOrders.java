package app.swipe.services;

import app.swipe.common.ApiException;
import app.swipe.ledger.Ledger;
import app.swipe.ledger.Ledger.Posting;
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
 * Food orders after they are placed: placed, accepted, ready, picked_up, delivered, or rejected by the store.
 * A pickup order goes from ready to delivered at the counter. Every change locks the order row first, so of two
 * people acting at once the second sees what the first did. Cancelling by the customer is in {@link ServiceOrders}.
 */
@Service
public class FoodOrders {
  private static final Set<String> STATUSES = Set.of("placed", "accepted", "ready", "picked_up", "delivered", "rejected", "cancelled");

  private final JdbcClient db;
  private final Ledger ledger;
  private final OrderEvents events;
  private final ObjectMapper json;

  public FoodOrders(JdbcClient db, Ledger ledger, OrderEvents events, ObjectMapper json) {
    this.db = db;
    this.ledger = ledger;
    this.events = events;
    this.json = json;
  }

  private record Order(UUID ref, UUID customer, String id, String title, String mode, String pay, String status,
                       BigDecimal total, BigDecimal refunded, UUID courier) {}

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
    BigDecimal back = o.total.subtract(o.refunded); // help may have returned a part already
    if ("balance".equals(o.pay) && back.signum() > 0) {
      ledger.post(o.customer, Posting.main("TRY"), back, "Refunds", o.title + " rejected", "service_order", o.id, null, null);
    }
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
    return db.sql(PACKAGE_VIEW + " and o.courier_id = ? order by (o.status <> 'delivered') desc, o.placed_at desc limit 200").param(courier)
        .query((rs, i) -> courierView(rs)).list();
  }

  @Transactional
  public Map<String, Object> claim(UUID courier, UUID ref) {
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

  // ── shared ──

  private void step(Order o, UUID actor, String role, Set<String> from, String to, String note) {
    if (!from.contains(o.status)) throw wrongStatus(o.status);
    db.sql("update service_orders set status = ? where ref = ?").params(to, o.ref).update();
    events.add(o.ref, o.status, to, actor, role, note);
  }

  private Order lock(UUID ref) {
    return db.sql("""
        select ref, user_id, id, title, mode, pay, status, total, refunded, courier_id
        from service_orders where ref = ? and svc = 'food' for update""").param(ref)
        .query((rs, i) -> new Order(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4), rs.getString(5),
            rs.getString(6), rs.getString(7), rs.getBigDecimal(8), rs.getBigDecimal(9), rs.getObject(10, UUID.class)))
        .optional().orElseThrow(FoodOrders::notFound);
  }

  /** Someone else's order answers like one that does not exist. */
  private Order ofSeller(UUID seller, UUID ref) {
    Order o = lock(ref);
    long mine = db.sql("select count(*) from stores s join service_orders o on o.store_id = s.id where o.ref = ? and s.owner_id = ?")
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

  private static final String SELLER_VIEW = """
      select o.ref, o.id, o.store_id, o.title, o.status, o.mode, o.pay, o.total, o.scheduled, o.placed_at, u.display_name,
        (select coalesce(jsonb_agg(jsonb_build_object('item', l.item_id, 'name', i.name, 'qty', l.qty, 'opts', l.opts, 'note', l.note) order by l.line_key), '[]')::text
         from service_order_lines l join items i on i.id = l.item_id where l.user_id = o.user_id and l.order_id = o.id)
      from service_orders o join stores s on s.id = o.store_id join users u on u.id = o.user_id
      where o.svc = 'food' and s.owner_id = ?""";

  private static final String PACKAGE_VIEW = """
      select o.ref, o.id, o.store_id, o.title, s.data->>'addr', o.status, o.pay, o.total, o.placed_at,
        (select coalesce(sum(l.qty), 0) from service_order_lines l where l.user_id = o.user_id and l.order_id = o.id),
        u.display_name, o.address
      from service_orders o join stores s on s.id = o.store_id join users u on u.id = o.user_id
      where o.svc = 'food'""";

  private Map<String, Object> sellerOrder(UUID seller, UUID ref) {
    return db.sql(SELLER_VIEW + " and o.ref = ?").params(seller, ref).query((rs, i) -> sellerView(rs)).single();
  }

  private Map<String, Object> courierOrder(UUID ref) {
    return db.sql(PACKAGE_VIEW + " and o.ref = ?").param(ref).query((rs, i) -> courierView(rs)).single();
  }

  private Map<String, Object> sellerView(ResultSet rs) throws SQLException {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("ref", rs.getString(1)); m.put("id", rs.getString(2)); m.put("store", rs.getString(3)); m.put("title", rs.getString(4));
    m.put("status", rs.getString(5)); m.put("mode", rs.getString(6)); m.put("pay", rs.getString(7)); m.put("total", rs.getBigDecimal(8));
    m.put("scheduled", rs.getString(9)); m.put("placedAt", rs.getTimestamp(10).toInstant()); m.put("customer", rs.getString(11));
    m.put("lines", json.readTree(rs.getString(12)));
    return m;
  }

  private static Map<String, Object> packageView(ResultSet rs) throws SQLException {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("ref", rs.getString(1)); m.put("store", rs.getString(3)); m.put("title", rs.getString(4)); m.put("storeAddress", rs.getString(5));
    m.put("status", rs.getString(6)); m.put("items", rs.getInt(10)); m.put("placedAt", rs.getTimestamp(9).toInstant());
    return m;
  }

  /** The courier's own package. The customer's name and address are there only until it is delivered. */
  private static Map<String, Object> courierView(ResultSet rs) throws SQLException {
    Map<String, Object> m = packageView(rs);
    boolean open = !"delivered".equals(rs.getString(6));
    m.put("id", rs.getString(2));
    m.put("collect", "door".equals(rs.getString(7)) ? rs.getBigDecimal(8) : BigDecimal.ZERO); // to be paid at the door
    m.put("customer", open ? rs.getString(11) : null);
    m.put("address", open ? rs.getString(12) : null);
    return m;
  }
}
