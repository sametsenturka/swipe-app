package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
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
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** The order flow over HTTP against a real Postgres (swipe_test): a customer, two sellers, two couriers, and what the tests share. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
abstract class OrderFlowBase {
  static final double START = 12480.50;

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
    for (String s : List.of("x-swipe", "w-erikli", "c-flora")) own(s, seller);
  }

  User user(String role) throws Exception {
    JsonNode b = call(null, "POST", "/api/auth/guest", null).body();
    User u = new User(UUID.fromString(b.path("user").path("id").asString()), b.path("token").asString());
    db.sql("update users set role = ?, courier_online = ? where id = ?").params(role, "courier".equals(role), u.id()).update(); // [K1] couriers start on shift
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
    return call(u, "POST", "/api/seller/orders/" + ref + "/" + action,
        "reject".equals(action) ? Map.of("reason", "Out of buns") : "accept".equals(action) ? Map.of("prepMinutes", 15) : null);
  }

  /** "deliver" gives the code the customer would say, and a seen ID. */
  Res carry(User u, String ref, String action) throws Exception {
    return call(u, "POST", "/api/courier/orders/" + ref + "/" + action, "deliver".equals(action) ? Map.of("code", code(ref), "idChecked", true) : null);
  }

  String code(String ref) {
    return db.sql("select coalesce(delivery_code, '') from service_orders where ref = ?::uuid").param(ref).query(String.class).optional().orElse("");
  }

  String readyPackage() throws Exception {
    String ref = place(burger("delivery", "balance"));
    ok("accepted", sell(seller, ref, "accept"));
    ok("ready", sell(seller, ref, "ready"));
    return ref;
  }

  static final Map<String, String> PREFIX = Map.of("food", "F", "express", "X", "water", "W", "flowers", "C"),
      STORE = Map.of("food", "b-burger", "express", "x-swipe", "water", "w-erikli", "flowers", "c-flora");

  static Map<String, Object> line(String key, String item, int q) { return new HashMap<>(Map.of("k", key, "item", item, "q", q)); }

  /** Two different items (a and b) from a store of this service. Totals: food 668.60, express 215.30, water 834, flowers 2230. */
  Map<String, Object> two(String svc, String pay) {
    var order = new HashMap<String, Object>(Map.of("id", PREFIX.get(svc) + "-" + (100000 + no++), "store", STORE.get(svc), "mode", "delivery", "tip", 0, "pay", pay,
        "address", "Moda Caddesi 5, Kadıköy"));
    switch (svc) {
      case "food" -> order.put("lines", List.of(line("a", "f1", 1), line("b", "f4", 1))); // 385 + 395 + 29 delivery + 15.60 service - 156 store offer
      case "express" -> order.put("lines", List.of(line("a", "x1", 2), line("b", "x10", 1))); // 149.80 + 42.50 + 19 delivery + 4 bags
      case "water" -> { // 435 + 99 + 2 deposits
        order.put("lines", List.of(line("a", "w1", 3), line("b", "w3", 1)));
        order.put("extra", new HashMap<>(Map.of("empties", 1)));
      }
      default -> { // 1490 + 740
        order.put("lines", List.of(line("a", "c3", 1), line("b", "c5", 1)));
        order.put("extra", new HashMap<>(Map.of("to", "Ayşe Alıcı", "ph", "0532 123 45 67", "ad", "Bağdat Caddesi 210, Suadiye", "msg", "Happy birthday!", "anon", false)));
      }
    }
    return order;
  }

  static final Map<String, Double> TWO = Map.of("food", 668.60, "express", 215.30, "water", 834.0, "flowers", 2230.0);

  @SuppressWarnings("unchecked")
  static Map<String, Object> extra(Map<String, Object> order) { return (Map<String, Object>) order.get("extra"); }

  Res outOfStock(User u, String ref, String line) throws Exception { return call(u, "POST", "/api/seller/orders/" + ref + "/out-of-stock", Map.of("line", line)); }

  Res undelivered(User u, String ref, String reason) throws Exception { return call(u, "POST", "/api/courier/orders/" + ref + "/undelivered", Map.of("reason", reason)); }

  /** Moves an order that was just placed up to this status. */
  void upTo(String status, String ref) throws Exception {
    for (String s : List.of("accepted", "ready", "claimed", "picked_up", "delivered")) {
      switch (s) {
        case "accepted" -> ok(s, sell(seller, ref, "accept"));
        case "ready" -> ok(s, sell(seller, ref, "ready"));
        case "claimed" -> ok("ready", carry(courier, ref, "claim"));
        case "picked_up" -> ok(s, carry(courier, ref, "pick-up"));
        default -> ok(s, carry(courier, ref, "deliver"));
      }
      if (s.equals(status)) return;
    }
  }

  Res help(Map<String, Object> order, String... lines) throws Exception {
    return call(customer, "POST", "/api/services/orders/" + order.get("id") + "/refund", Map.of("kind", "missing", "lines", List.of(lines)));
  }

  JsonNode atSeller(String ref) throws Exception { return find(call(seller, "GET", "/api/seller/orders", null).body(), ref); }

  JsonNode atCourier(String ref) throws Exception { return find(call(courier, "GET", "/api/courier/orders", null).body(), ref); }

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

  /** An open store of this service and an item that meets its minimum. */
  Map<String, Object> basket(String svc, String id) {
    var row = db.sql("""
        select i.id, i.store_id from items i join stores s on s.id = i.store_id
        where s.svc = ? and not i.sold_out and s.closed is null and i.price >= coalesce(s.min, 0) and i.price < 3000 order by i.id limit 1""")
        .param(svc).query((rs, i) -> new String[] {rs.getString(1), rs.getString(2)}).single();
    var order = new HashMap<String, Object>(Map.of("id", id, "store", row[1], "mode", "delivery", "tip", 0, "pay", "balance",
        "lines", List.of(Map.of("k", "a", "item", row[0], "q", 1))));
    if ("flowers".equals(svc)) order.put("extra", new HashMap<>(Map.of("to", "Ayşe Alıcı", "ph", "0532 123 45 67", "ad", "Bağdat Caddesi 210, Suadiye", "msg", "Happy birthday!", "anon", false)));
    return order;
  }

  void age(String id, long ms) {
    db.sql("update service_orders set placed_at = now() - make_interval(secs => ?) where user_id = ? and id = ?").params(ms / 1000.0, customer.id(), id).update();
  }

  Res cancel(String id) throws Exception { return call(customer, "POST", "/api/services/orders/" + id + "/cancel", null); }

  /** The list and the single order say the same. */
  JsonNode seen(Map<String, Object> order, String ref) throws Exception {
    JsonNode one = call(customer, "GET", "/api/services/orders/" + order.get("id"), null).body();
    assertEquals(find(call(customer, "GET", "/api/services/orders", null).body(), ref), one);
    return one;
  }
}
