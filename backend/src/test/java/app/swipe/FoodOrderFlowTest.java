package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** The food order flow over HTTP against a real Postgres (swipe_test): customer, seller and couriers. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class FoodOrderFlowTest {
  static final double START = 12480.50, TOTAL = 488; // 385 + 65 fries + 29 delivery + 9 service

  @LocalServerPort int port;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient db;
  final HttpClient http = HttpClient.newHttpClient();
  int no = 100;
  User customer, seller, otherSeller, courier, courier2;

  record Res(int status, JsonNode body) {}

  record User(UUID id, String token) {}

  @BeforeAll
  static void cleanDb(@Autowired Flyway flyway) {
    flyway.clean();
    flyway.migrate();
  }

  @BeforeEach
  void people() throws Exception {
    customer = user("customer"); seller = user("seller"); otherSeller = user("seller"); courier = user("courier"); courier2 = user("courier");
    own("b-burger", seller);
    own("b-doner", otherSeller);
  }

  User user(String role) throws Exception {
    JsonNode b = call(null, "POST", "/api/auth/guest", null).body();
    User u = new User(UUID.fromString(b.path("user").path("id").asString()), b.path("token").asString());
    db.sql("update users set role = ? where id = ?").params(role, u.id()).update();
    return u;
  }

  void own(String store, User u) { db.sql("update stores set owner_id = ? where id = ?").params(u.id(), store).update(); }

  Res call(User u, String method, String path, Object body) throws Exception {
    var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("Content-Type", "application/json");
    if (u != null) b.header("Authorization", "Bearer " + u.token());
    b.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
    HttpResponse<String> r = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
    return new Res(r.statusCode(), r.body().isEmpty() ? json.createObjectNode() : json.readTree(r.body()));
  }

  Map<String, Object> burger(String mode, String pay) {
    return new HashMap<>(Map.of("id", "F-" + (100000 + no++), "store", "b-burger", "mode", mode, "tip", 0, "pay", pay, "address", "Moda Caddesi 5, Kadıköy",
        "lines", List.of(Map.of("k", "a", "item", "f1", "q", 1, "opts", Map.of("Side", "Fries"), "note", "no onions"))));
  }

  String place(Map<String, Object> order) throws Exception {
    Res r = call(customer, "POST", "/api/services/orders", order);
    assertEquals(200, r.status(), r.body().toString());
    return r.body().path("ref").asString();
  }

  Res sell(User u, String ref, String action) throws Exception {
    return call(u, "POST", "/api/seller/orders/" + ref + "/" + action, "reject".equals(action) ? Map.of("reason", "Out of buns") : null);
  }

  Res carry(User u, String ref, String action) throws Exception { return call(u, "POST", "/api/courier/orders/" + ref + "/" + action, null); }

  String readyPackage() throws Exception {
    String ref = place(burger("delivery", "balance"));
    ok("accepted", sell(seller, ref, "accept"));
    ok("ready", sell(seller, ref, "ready"));
    return ref;
  }

  static void ok(String status, Res r) {
    assertEquals(200, r.status(), r.body().toString());
    assertEquals(status, r.body().path("status").asString());
  }

  static void refused(int status, Res r) { assertEquals(status, r.status(), r.body().toString()); }

  double balance() throws Exception { return call(customer, "GET", "/api/wallet", null).body().path("main").path("TRY").asDouble(); }

  String status(String ref) { return db.sql("select status from service_orders where ref = ?::uuid").param(ref).query(String.class).single(); }

  List<String> history(String ref) {
    return db.sql("select actor_role || ' ' || to_status from order_events where order_ref = ?::uuid order by id").param(ref).query(String.class).list();
  }

  static JsonNode find(JsonNode list, String ref) {
    for (JsonNode o : list) if (o.path("ref").asString().equals(ref)) return o;
    return null;
  }

  /** Starts both calls at the same moment and returns their answers. */
  List<Res> together(Callable<Res> a, Callable<Res> b) throws Exception {
    CyclicBarrier go = new CyclicBarrier(2);
    try (var pool = Executors.newFixedThreadPool(2)) {
      var x = pool.submit(() -> { go.await(); return a.call(); });
      var y = pool.submit(() -> { go.await(); return b.call(); });
      return List.of(x.get(), y.get());
    }
  }

  // ── the flow ──

  @Test
  void deliveryGoesThroughEveryStep() throws Exception {
    var order = burger("delivery", "balance");
    String ref = place(order);
    JsonNode seen = find(call(seller, "GET", "/api/seller/orders?status=placed", null).body(), ref);
    assertEquals("no onions", seen.path("lines").path(0).path("note").asString());
    refused(409, sell(seller, ref, "ready"));
    ok("accepted", sell(seller, ref, "accept"));
    refused(409, sell(seller, ref, "accept"));
    refused(409, carry(courier, ref, "claim"));
    ok("ready", sell(seller, ref, "ready"));
    refused(409, sell(seller, ref, "hand-over"));
    refused(409, sell(seller, ref, "reject"));
    ok("ready", carry(courier, ref, "claim"));
    refused(409, carry(courier, ref, "deliver"));
    ok("picked_up", carry(courier, ref, "pick-up"));
    refused(409, carry(courier, ref, "release"));
    ok("delivered", carry(courier, ref, "deliver"));
    assertEquals(List.of("customer placed", "seller accepted", "seller ready", "courier ready", "courier picked_up", "courier delivered"), history(ref));

    JsonNode mine = find(call(customer, "GET", "/api/services/orders", null).body(), ref);
    assertEquals("delivered", mine.path("status").asString());
    assertEquals(order.get("id"), mine.path("id").asString());
    assertEquals(START - TOTAL, balance(), 0.001);
  }

  @Test
  void pickupHasNoCourier() throws Exception {
    String ref = place(burger("pickup", "balance"));
    ok("accepted", sell(seller, ref, "accept"));
    refused(409, sell(seller, ref, "hand-over"));
    ok("ready", sell(seller, ref, "ready"));
    assertEquals(null, find(call(courier, "GET", "/api/courier/orders/available", null).body(), ref));
    refused(404, carry(courier, ref, "claim"));
    ok("delivered", sell(seller, ref, "hand-over"));
  }

  // ── who may do what ──

  @Test
  void rolesAreKeptApart() throws Exception {
    String ref = place(burger("delivery", "balance"));
    for (User u : List.of(customer, courier)) {
      refused(403, call(u, "GET", "/api/seller/orders", null));
      for (String a : List.of("accept", "reject", "ready", "hand-over")) refused(403, sell(u, ref, a));
    }
    for (User u : List.of(customer, seller)) {
      refused(403, call(u, "GET", "/api/courier/orders", null));
      refused(403, call(u, "GET", "/api/courier/orders/available", null));
      for (String a : List.of("claim", "release", "pick-up", "deliver")) refused(403, carry(u, ref, a));
    }
    refused(401, sell(null, ref, "accept"));
    assertEquals("placed", status(ref));
    // a role that is taken away stops working at once, with the same token
    db.sql("update users set role = 'customer' where id = ?").param(seller.id()).update();
    refused(403, sell(seller, ref, "accept"));
  }

  @Test
  void aSellerOnlyReachesTheirOwnStore() throws Exception {
    String ref = place(burger("delivery", "balance"));
    assertEquals(null, find(call(otherSeller, "GET", "/api/seller/orders", null).body(), ref));
    for (String a : List.of("accept", "reject", "ready", "hand-over")) refused(404, sell(otherSeller, ref, a));
    refused(404, sell(seller, UUID.randomUUID().toString(), "accept"));
    assertEquals("placed", status(ref));
    assertEquals(START - TOTAL, balance(), 0.001);
  }

  @Test
  void aCourierOnlyMovesTheirOwnPackage() throws Exception {
    String ref = readyPackage();
    refused(404, carry(courier, ref, "pick-up"));
    ok("ready", carry(courier, ref, "claim"));
    ok("ready", carry(courier, ref, "claim"));
    for (String a : List.of("release", "pick-up", "deliver")) refused(404, carry(courier2, ref, a));
    ok("ready", carry(courier, ref, "release"));
    refused(404, carry(courier, ref, "pick-up"));
    ok("ready", carry(courier2, ref, "claim"));
    ok("picked_up", carry(courier2, ref, "pick-up"));
    refused(404, carry(courier, ref, "deliver"));
  }

  @Test
  void customerDetailsAreOnlyForTheCourierWhoTookThePackage() throws Exception {
    db.sql("update users set display_name = 'Zerrin Gizli' where id = ?").param(customer.id()).update();
    String ref = readyPackage();
    JsonNode open = find(call(courier, "GET", "/api/courier/orders/available", null).body(), ref);
    assertEquals(java.util.Set.of("ref", "store", "title", "storeAddress", "status", "items", "placedAt"), new java.util.HashSet<>(open.propertyNames()));
    Res mine = carry(courier, ref, "claim");
    assertEquals("Zerrin Gizli", mine.body().path("customer").asString());
    assertEquals("Moda Caddesi 5, Kadıköy", mine.body().path("address").asString());
    String lost = carry(courier2, ref, "claim").body().toString();
    String back = carry(courier, ref, "release").body().toString();
    for (String s : List.of(lost, back)) assertFalse(s.contains("Zerrin") || s.contains("Moda Caddesi 5"), s);
    carry(courier, ref, "claim"); carry(courier, ref, "pick-up"); carry(courier, ref, "deliver");
    assertTrue(find(call(courier, "GET", "/api/courier/orders", null).body(), ref).path("address").isNull());
  }

  @Test
  void registeringCanNotChooseARole() throws Exception {
    String email = UUID.randomUUID() + "@example.com";
    Res r = call(null, "POST", "/api/auth/register", Map.of("name", "Sly", "email", email, "password", "long-enough-1", "role", "seller"));
    assertEquals(200, r.status(), r.body().toString());
    assertEquals("customer", db.sql("select role from users where email = ?").param(email).query(String.class).single());
    refused(403, call(new User(null, r.body().path("token").asString()), "GET", "/api/seller/orders", null));
  }

  // ── money ──

  @Test
  void rejectingPaysTheBalanceBackOnce() throws Exception {
    var order = burger("delivery", "balance");
    String ref = place(order);
    assertEquals(START - TOTAL, balance(), 0.001);
    refused(422, call(seller, "POST", "/api/seller/orders/" + ref + "/reject", Map.of("reason", " ")));
    ok("rejected", sell(seller, ref, "reject"));
    assertEquals(START, balance(), 0.001);
    refused(409, sell(seller, ref, "reject"));
    refused(409, sell(seller, ref, "accept"));
    refused(409, call(customer, "POST", "/api/services/orders/" + order.get("id") + "/cancel", null));
    refused(409, call(customer, "POST", "/api/services/orders/" + order.get("id") + "/refund", Map.of("kind", "missing", "lines", List.of("a"))));
    assertEquals(START, balance(), 0.001);
    assertEquals("Out of buns", db.sql("select note from order_events where order_ref = ?::uuid and to_status = 'rejected'").param(ref).query(String.class).single());
  }

  /** Help could refund undelivered food before it needed "delivered", so an open order may already have ₺29 back. */
  @Test
  void rejectingAfterAPartialRefundReturnsOnlyTheRest() throws Exception {
    String ref = place(burger("delivery", "balance"));
    ok("accepted", sell(seller, ref, "accept"));
    db.sql("update service_orders set refunded = 29 where ref = ?::uuid").param(ref).update();
    ok("rejected", sell(seller, ref, "reject"));
    assertEquals(START - 29, balance(), 0.001); // the ₺29 itself was paid back earlier, outside this test
  }

  @Test
  void helpRefundsFoodOnlyOnceItIsDelivered() throws Exception {
    var order = burger("delivery", "balance");
    String ref = place(order);
    noRefundYet(order);
    sell(seller, ref, "accept"); noRefundYet(order);
    sell(seller, ref, "ready"); noRefundYet(order);
    carry(courier, ref, "claim"); carry(courier, ref, "pick-up"); noRefundYet(order);
    assertEquals(START - TOTAL, balance(), 0.001);
    ok("delivered", carry(courier, ref, "deliver"));
    Res r = call(customer, "POST", "/api/services/orders/" + order.get("id") + "/refund", Map.of("kind", "missing", "lines", List.of("a")));
    assertEquals(450, r.body().path("refunded").asDouble(), 0.001);
    assertEquals(START - TOTAL + 450, balance(), 0.001);
    // the others have no real status, so help stays open to them
    var water = basket("water", "W-000021");
    place(water);
    assertEquals(200, call(customer, "POST", "/api/services/orders/W-000021/refund", Map.of("kind", "missing", "lines", List.of("a"))).status());
  }

  void noRefundYet(Map<String, Object> order) throws Exception {
    for (var body : List.of(Map.of("kind", "late"), Map.of("kind", "missing", "lines", List.of("a")), Map.of("kind", "other"))) {
      Res r = call(customer, "POST", "/api/services/orders/" + order.get("id") + "/refund", body);
      refused(409, r);
      assertEquals("not_delivered", r.body().path("code").asString());
    }
  }

  // ── what the customer sees ──

  @Test
  void theCustomerSeesCourierDeliveryTimeAndReason() throws Exception {
    db.sql("update users set display_name = 'Kemal Soyadı' where id = ?").param(courier.id()).update();
    var order = burger("delivery", "balance");
    String ref = place(order);
    JsonNode o = seen(order, ref);
    for (String k : List.of("reason", "courier", "deliveredAt")) assertTrue(o.has(k) && o.path(k).isNull(), k);
    sell(seller, ref, "accept"); sell(seller, ref, "ready");
    carry(courier, ref, "claim"); carry(courier, ref, "pick-up");
    o = seen(order, ref);
    assertEquals("Kemal", o.path("courier").asString(), "only the first name");
    assertTrue(o.path("deliveredAt").isNull());
    carry(courier, ref, "deliver");
    var at = java.time.Instant.parse(seen(order, ref).path("deliveredAt").asString());
    assertTrue(java.time.Duration.between(at, java.time.Instant.now()).abs().toSeconds() < 30, at.toString());

    var no = burger("delivery", "card");
    String noRef = place(no);
    sell(seller, noRef, "reject");
    assertEquals("Out of buns", seen(no, noRef).path("reason").asString());

    refused(404, call(courier, "GET", "/api/services/orders/" + order.get("id"), null)); // someone else's order
    refused(404, call(customer, "GET", "/api/services/orders/F-999999", null));
  }

  @Test
  void anOrderClosedByTheMigrationHasNoDeliveryTime() throws Exception {
    var order = burger("delivery", "card");
    String ref = place(order);
    db.sql("update service_orders set status = 'delivered' where ref = ?::uuid").param(ref).update();
    db.sql("insert into order_events (order_ref, from_status, to_status, actor_role, note) values (?::uuid, 'placed', 'delivered', 'system', 'Placed before the order flow')").param(ref).update();
    assertTrue(seen(order, ref).path("deliveredAt").isNull());
  }

  /** The list and the single order say the same. */
  JsonNode seen(Map<String, Object> order, String ref) throws Exception {
    JsonNode one = call(customer, "GET", "/api/services/orders/" + order.get("id"), null).body();
    assertEquals(find(call(customer, "GET", "/api/services/orders", null).body(), ref), one);
    return one;
  }

  @Test
  void rejectingACardOrDoorOrderLeavesTheBalanceAlone() throws Exception {
    for (String pay : List.of("card", "door")) {
      ok("rejected", sell(seller, place(burger("delivery", pay)), "reject"));
      assertEquals(START, balance(), 0.001);
    }
  }

  /** The refund and the status are one transaction: when the refund fails, the order is not rejected either. */
  @Test
  void aFailedRefundUndoesTheRejection() throws Exception {
    String ref = place(burger("delivery", "balance"));
    db.sql("alter table ledger_entries add constraint test_no_refunds check (category <> 'Refunds') not valid").update();
    try {
      assertTrue(sell(seller, ref, "reject").status() >= 400);
    } finally {
      db.sql("alter table ledger_entries drop constraint test_no_refunds").update();
    }
    assertEquals("placed", status(ref));
    assertEquals(List.of("customer placed"), history(ref));
    assertEquals(START - TOTAL, balance(), 0.001);
  }

  @Test
  void aRejectedOrderGivesThePromoCodeBack() throws Exception {
    var first = burger("delivery", "balance"); first.put("promoCode", "SWIPE50");
    String ref = place(first);
    var second = burger("delivery", "balance"); second.put("promoCode", "SWIPE50");
    refused(422, call(customer, "POST", "/api/services/orders", second));
    ok("rejected", sell(seller, ref, "reject"));
    Res r = call(customer, "POST", "/api/services/orders", second);
    assertEquals(200, r.status(), r.body().toString());
    assertEquals(50, r.body().path("promo").asDouble(), 0.001);
    var third = burger("delivery", "balance"); third.put("promoCode", "SWIPE50");
    refused(422, call(customer, "POST", "/api/services/orders", third));
  }

  // ── two at once ──

  @Test
  void twoCouriersCanNotTakeTheSamePackage() throws Exception {
    for (int i = 0; i < 10; i++) {
      String ref = readyPackage();
      List<Res> r = together(() -> carry(courier, ref, "claim"), () -> carry(courier2, ref, "claim"));
      assertEquals(List.of(200, 409), r.stream().map(Res::status).sorted().toList());
      UUID winner = r.get(0).status() == 200 ? courier.id() : courier2.id();
      assertEquals(winner, db.sql("select courier_id from service_orders where ref = ?::uuid").param(ref).query(UUID.class).single());
      Res lost = r.get(0).status() == 409 ? r.get(0) : r.get(1);
      assertEquals("already_taken", lost.body().path("code").asString());
    }
  }

  @Test
  void cancelAndRejectAtOncePayBackOnce() throws Exception {
    for (int i = 0; i < 10; i++) {
      var order = burger("delivery", "balance");
      String ref = place(order);
      List<Res> r = together(() -> sell(seller, ref, "reject"), () -> call(customer, "POST", "/api/services/orders/" + order.get("id") + "/cancel", null));
      assertEquals(List.of(200, 409), r.stream().map(Res::status).sorted().toList());
      assertEquals(START, balance(), 0.001);
    }
  }

  // ── cancelling ──

  @Test
  void foodCanBeCancelledOnlyWhilePlaced() throws Exception {
    var order = burger("delivery", "balance");
    String ref = place(order), cancel = "/api/services/orders/" + order.get("id") + "/cancel";
    ok("accepted", sell(seller, ref, "accept"));
    refused(409, call(customer, "POST", cancel, null));
    assertEquals(START - TOTAL, balance(), 0.001);

    // the time does not matter any more, only the status
    var slow = burger("delivery", "balance");
    String slowRef = place(slow);
    db.sql("update service_orders set placed_at = now() - interval '1 hour' where ref = ?::uuid").param(slowRef).update();
    assertEquals(200, call(customer, "POST", "/api/services/orders/" + slow.get("id") + "/cancel", null).status());
    refused(409, sell(seller, slowRef, "accept"));
    assertEquals(List.of("customer placed", "customer cancelled"), history(slowRef));

    // a planned order that the store has accepted can not be cancelled either
    var later = burger("delivery", "card"); later.put("sched", "1-19");
    ok("accepted", sell(seller, place(later), "accept"));
    refused(409, call(customer, "POST", "/api/services/orders/" + later.get("id") + "/cancel", null));
  }

  @Test
  void otherServicesStayAsTheyWere() throws Exception {
    var row = db.sql("select i.id, i.store_id from items i join stores s on s.id = i.store_id where s.svc = 'water' and not i.sold_out and s.closed is null order by i.price desc limit 1")
        .query((rs, i) -> new String[] {rs.getString(1), rs.getString(2)}).single();
    own(row[1], seller);
    List<String> ids = new ArrayList<>();
    for (String id : List.of("W-000001", "W-000002")) {
      Res r = call(customer, "POST", "/api/services/orders", Map.of("id", id, "store", row[1], "mode", "delivery", "tip", 0, "pay", "card",
          "lines", List.of(Map.of("k", "a", "item", row[0], "q", 1))));
      assertEquals(200, r.status(), r.body().toString());
      ids.add(r.body().path("ref").asString());
    }
    refused(404, sell(seller, ids.get(0), "accept"));
    assertEquals(null, find(call(seller, "GET", "/api/seller/orders", null).body(), ids.get(0)));
    assertEquals(List.of(), history(ids.get(0)));
    assertEquals(200, call(customer, "POST", "/api/services/orders/W-000001/cancel", null).status());
    db.sql("update service_orders set placed_at = now() - interval '1 minute' where ref = ?::uuid").param(ids.get(1)).update();
    refused(409, call(customer, "POST", "/api/services/orders/W-000002/cancel", null)); // still timed
    org.junit.jupiter.api.Assertions.assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
        () -> db.sql("update service_orders set status = 'accepted' where ref = ?::uuid").param(ids.get(1)).update());
  }

  // ── the timed rules of the other services ──

  /** An open store of this service and an item that meets its minimum. */
  Map<String, Object> basket(String svc, String id) {
    var row = db.sql("""
        select i.id, i.store_id from items i join stores s on s.id = i.store_id
        where s.svc = ? and not i.sold_out and s.closed is null and i.price >= coalesce(s.min, 0) and i.price < 3000 order by i.id limit 1""")
        .param(svc).query((rs, i) -> new String[] {rs.getString(1), rs.getString(2)}).single();
    return new HashMap<>(Map.of("id", id, "store", row[1], "mode", "delivery", "tip", 0, "pay", "balance",
        "lines", List.of(Map.of("k", "a", "item", row[0], "q", 1))));
  }

  void age(String id, long ms) {
    db.sql("update service_orders set placed_at = now() - make_interval(secs => ?) where user_id = ? and id = ?").params(ms / 1000.0, customer.id(), id).update();
  }

  Res cancel(String id) throws Exception { return call(customer, "POST", "/api/services/orders/" + id + "/cancel", null); }

  @Test
  void marketExpressAndFlowersCancelOnlyInTheFirstStage() throws Exception {
    for (var e : Map.of("market", "M", "express", "X", "flowers", "C").entrySet()) {
      String svc = e.getKey(), early = e.getValue() + "-000001", late = e.getValue() + "-000002", planned = e.getValue() + "-000003";
      long stage = db.sql("select stage_ms from service_configs where svc = ?").param(svc).query(Long.class).single();
      double before = balance();

      place(basket(svc, early));
      assertTrue(balance() < before, svc);
      age(early, stage - 5000);
      assertEquals(200, cancel(early).status(), svc);
      assertEquals(before, balance(), 0.001, svc);

      place(basket(svc, late));
      double paid = balance();
      age(late, stage + 1000);
      Res no = cancel(late);
      assertEquals(409, no.status(), svc);
      assertEquals("not_cancellable", no.body().path("code").asString(), svc);
      assertEquals(paid, balance(), 0.001, svc);

      var later = basket(svc, planned);
      later.put("sched", "1-19");
      place(later);
      age(planned, stage + 1000);
      assertEquals(200, cancel(planned).status(), svc + ": a planned order has no time limit");
      assertEquals(paid, balance(), 0.001, svc);
    }
  }

  @Test
  void aRideIsFreeToCancelAtFirstThenCostsForty() throws Exception {
    // free for 2 minutes, with 5 seconds to spare
    Object[][] cases = {{"R-000001", null, 115_000L, 0.0}, {"R-000002", null, 130_000L, 40.0}, {"R-000003", "1-19", 130_000L, 0.0}};
    for (Object[] c : cases) {
      String id = (String) c[0];
      double before = balance(), fee = (double) c[3];
      var ride = new HashMap<String, Object>(Map.of("id", id, "type", "taxi", "from", "Home", "to", "Work", "pay", "balance"));
      ride.put("sched", c[1]);
      Res r = call(customer, "POST", "/api/services/rides", ride);
      assertEquals(200, r.status(), r.body().toString());
      double fare = r.body().path("total").asDouble();
      assertTrue(fare > 40, id);
      assertEquals(before - fare, balance(), 0.001, id);
      age(id, (long) c[2]);
      Res done = cancel(id);
      assertEquals(200, done.status(), done.body().toString());
      assertEquals(fee, done.body().path("fee").asDouble(), 0.001, id);
      assertEquals(fare - fee, done.body().path("refunded").asDouble(), 0.001, id);
      assertEquals(before - fee, balance(), 0.001, id);
    }
  }

  // ── note and address ──

  @Test
  void noteAndAddressHaveALengthLimit() throws Exception {
    for (var e : Map.of("food", "F", "express", "X").entrySet()) {
      String svc = e.getKey(), prefix = e.getValue();
      double before = balance();
      refusedText("cart", withNote(basket(svc, prefix + "-000011"), "n".repeat(201)));
      var far = basket(svc, prefix + "-000012");
      far.put("address", "a".repeat(301));
      refusedText("address", far);
      assertEquals(before, balance(), 0.001, svc);
      assertEquals(0, db.sql("select count(*) from service_orders where user_id = ? and svc = ?").params(customer.id(), svc).query(Long.class).single(), svc);

      var fits = withNote(basket(svc, prefix + "-000013"), "n".repeat(200));
      fits.put("address", "a".repeat(300));
      String ref = place(fits);
      assertEquals(300, db.sql("select length(address) from service_orders where ref = ?::uuid").param(ref).query(Integer.class).single(), svc);
      assertEquals(200, db.sql("select length(note) from service_order_lines where user_id = ? and order_id = ?").params(customer.id(), fits.get("id")).query(Integer.class).single(), svc);
    }
  }

  @SuppressWarnings("unchecked")
  Map<String, Object> withNote(Map<String, Object> order, String note) {
    var line = new HashMap<String, Object>((Map<String, Object>) ((List<?>) order.get("lines")).get(0));
    line.put("note", note);
    order.put("lines", List.of(line));
    return order;
  }

  void refusedText(String field, Map<String, Object> order) throws Exception {
    Res r = call(customer, "POST", "/api/services/orders", order);
    refused(422, r);
    assertEquals(field, r.body().path("field").asString());
  }

  // ── panels ──

  @Test
  void openOrdersAreNotCutOffByNewerPastOnes() throws Exception {
    String waiting = place(burger("delivery", "balance")), carried = readyPackage();
    ok("ready", carry(courier, carried, "claim"));
    db.sql("update service_orders set placed_at = now() - interval '1 day' where ref in (?::uuid, ?::uuid)").params(waiting, carried).update();
    db.sql("""
        insert into service_orders (user_id, id, svc, store_id, title, mode, pay, subtotal, total, status, stage_ms, courier_id)
        select ?, 'F-' || (900000 + n), 'food', 'b-burger', 'Burger Yard', 'delivery', 'card', 1, 1, 'delivered', 1000, ? from generate_series(1, 201) n""")
        .params(customer.id(), courier.id()).update();
    JsonNode sold = call(seller, "GET", "/api/seller/orders", null).body(), taken = call(courier, "GET", "/api/courier/orders", null).body();
    assertEquals(200, sold.size());
    assertEquals(200, taken.size());
    assertTrue(find(sold, waiting) != null && find(sold, carried) != null);
    assertTrue(find(taken, carried) != null);
  }

  @Test
  void panelPagesOpenWithoutASession() throws Exception {
    for (String p : List.of("seller", "courier")) {
      HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/" + p + "/")).build(), HttpResponse.BodyHandlers.ofString());
      assertEquals(200, r.statusCode());
      assertTrue(r.body().contains("<title>swipe " + p + "</title>"));
      assertFalse(r.body().contains("api.js")); // that one uses the customer's session
    }
  }

  // ── deleting people ──

  @Test
  void deletingPeopleStillWorks() throws Exception {
    String ref = readyPackage();
    ok("ready", carry(courier, ref, "claim"));
    db.sql("delete from users where id = ?").param(courier.id()).update();
    assertEquals(1, db.sql("select count(*) from service_orders where ref = ?::uuid and courier_id is null").param(ref).query(Long.class).single());
    ok("ready", carry(courier2, ref, "claim")); // the package is free again
    db.sql("delete from users where id = ?").param(seller.id()).update();
    assertEquals(1, db.sql("select count(*) from stores where id = 'b-burger' and owner_id is null").query(Long.class).single());
    assertEquals(5, history(ref).size());
    assertEquals(3, db.sql("select count(*) from order_events where order_ref = ?::uuid and actor_id is null").param(ref).query(Long.class).single());
    db.sql("delete from users where id = ?").param(customer.id()).update();
    assertEquals(0, db.sql("select count(*) from service_orders where ref = ?::uuid").param(ref).query(Long.class).single());
    assertEquals(0, history(ref).size());
  }
}
