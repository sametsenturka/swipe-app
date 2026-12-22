package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** End-to-end tests for courier role enforcement, claiming, releasing, strict one-step phase transitions, and customer tracking. */
@ExtendWith(RequiresPostgres.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class CourierFlowTest {
  @LocalServerPort int port;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient db;
  final HttpClient http = HttpClient.newHttpClient();

  record Res(int status, JsonNode body) {}

  @BeforeAll
  static void cleanDb(@Autowired Flyway flyway) {
    flyway.clean();
    flyway.migrate();
  }

  Res call(String token, String method, String path, Object body) throws Exception {
    var b = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
        .header("Content-Type", "application/json");
    if (token != null) b.header("Authorization", "Bearer " + token);
    b.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
    HttpResponse<String> r = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
    return new Res(r.statusCode(), r.body().isEmpty() ? json.createObjectNode() : json.readTree(r.body()));
  }

  record Account(String token, UUID id) {}

  Account register(String name, String email, String password, boolean courier) throws Exception {
    Res r = call(null, "POST", "/api/auth/register", Map.of("name", name, "email", email, "password", password));
    assertEquals(200, r.status(), r.body().toString());
    UUID id = UUID.fromString(r.body().path("user").path("id").asString());
    if (courier) {
      db.sql("update users set role = 'COURIER' where id = ?").param(id).update();
      Res login = call(null, "POST", "/api/auth/login", Map.of("email", email, "password", password));
      assertEquals(200, login.status(), login.body().toString());
      assertEquals("COURIER", login.body().path("user").path("role").asString());
      return new Account(login.body().path("token").asString(), id);
    }
    assertEquals("USER", r.body().path("user").path("role").asString());
    return new Account(r.body().path("token").asString(), id);
  }

  @Test
  void onlyCouriersCanAccessAndModifyCourierPanel() throws Exception {
    String guestTok = call(null, "POST", "/api/auth/guest", null).body().path("token").asString();
    Account customer = register("Customer One", "cust1." + System.nanoTime() + "@example.com", "password123", false);
    Account courier1 = register("Courier One", "cour1." + System.nanoTime() + "@example.com", "password123", true);
    Account courier2 = register("Courier Two", "cour2." + System.nanoTime() + "@example.com", "password123", true);

    // Unauthenticated, guest, and regular user are refused.
    assertEquals(401, call(null, "GET", "/api/courier/orders?tab=pool", null).status());
    assertEquals(403, call(guestTok, "GET", "/api/courier/orders?tab=pool", null).status());
    assertEquals(403, call(customer.token(), "GET", "/api/courier/orders?tab=pool", null).status());
    assertEquals(403, call(customer.token(), "POST", "/api/courier/orders/" + customer.id() + "/F-900001/claim", Map.of()).status());

    // Customer places a food order (4 phases) and a ride order (excluded from courier pool).
    Res placed = call(customer.token(), "POST", "/api/services/orders", Map.of(
        "id", "F-900001", "store", "b-burger", "mode", "delivery", "tip", 0, "pay", "card",
        "extra", Map.of("addr", "Home, Moda Caddesi 41, Kadikoy"),
        "lines", List.of(Map.of("k", "a", "item", "f1", "q", 1, "opts", Map.of("Side", "Fries")))));
    assertEquals(200, placed.status(), placed.body().toString());
    assertEquals(0, placed.body().path("stageIndex").asInt());

    Res ride = call(customer.token(), "POST", "/api/services/rides", Map.of(
        "id", "R-900001", "type", "swipe", "from", "Home", "to", "Work", "stops", List.of(), "pay", "card"));
    assertEquals(200, ride.status(), ride.body().toString());

    // Courier pool contains food order, never ride order.
    Res pool = call(courier1.token(), "GET", "/api/courier/orders?tab=pool", null);
    assertEquals(200, pool.status(), pool.body().toString());
    boolean sawFood = false, sawRide = false;
    for (JsonNode o : pool.body().path("orders")) {
      if ("F-900001".equals(o.path("id").asString())) sawFood = true;
      if ("R-900001".equals(o.path("id").asString())) sawRide = true;
    }
    assertTrue(sawFood);
    assertFalse(sawRide);

    String base = "/api/courier/orders/" + customer.id() + "/F-900001";

    // Cannot advance before claiming.
    assertEquals(409, call(courier1.token(), "POST", base + "/phase", Map.of("stageIndex", 1, "note", "Starting")).status());

    // Courier 1 claims order; courier 2 cannot claim or release it.
    Res claim = call(courier1.token(), "POST", base + "/claim", Map.of());
    assertEquals(200, claim.status(), claim.body().toString());
    assertTrue(claim.body().path("claimedByMe").asBoolean());
    assertEquals(409, call(courier2.token(), "POST", base + "/claim", Map.of()).status());
    assertEquals(403, call(courier2.token(), "POST", base + "/release", Map.of()).status());

    // Customer cannot cancel once claimed by a courier.
    assertEquals(409, call(customer.token(), "POST", "/api/services/orders/F-900001/cancel", null).status());

    // Release back to pool, then courier 2 claims it.
    assertEquals(200, call(courier1.token(), "POST", base + "/release", Map.of()).status());
    assertEquals(200, call(courier2.token(), "POST", base + "/claim", Map.of()).status());

    // Strict forward one-step transitions: skipping (0 -> 2) and reverting (1 -> 0) are refused.
    assertEquals(422, call(courier2.token(), "POST", base + "/phase", Map.of("stageIndex", 2, "note", "Skip")).status());
    Res p1 = call(courier2.token(), "POST", base + "/phase", Map.of("stageIndex", 1, "note", "Kitchen started"));
    assertEquals(200, p1.status(), p1.body().toString());
    assertEquals(1, p1.body().path("stageIndex").asInt());
    assertEquals("Preparing", p1.body().path("stageLabel").asString());
    assertEquals(422, call(courier2.token(), "POST", base + "/phase", Map.of("stageIndex", 0, "note", "Revert")).status());

    // Finish remaining phases: 2 (On the way) -> 3 (Delivered).
    assertEquals(200, call(courier2.token(), "POST", base + "/phase", Map.of("stageIndex", 2, "note", "Picked up")).status());
    Res p3 = call(courier2.token(), "POST", base + "/phase", Map.of("stageIndex", 3, "note", "Left at door"));
    assertEquals(200, p3.status(), p3.body().toString());

    // Verify customer detail endpoint reflects live courier state and full phase history.
    Res detail = call(customer.token(), "GET", "/api/services/orders/F-900001", null);
    assertEquals(200, detail.status(), detail.body().toString());
    assertEquals(3, detail.body().path("stageIndex").asInt());
    assertEquals("Delivered", detail.body().path("stageLabel").asString());
    assertEquals("Courier Two", detail.body().path("courierName").asString());
    assertEquals("Left at door", detail.body().path("courierNote").asString());
    assertFalse(detail.body().path("deliveredAt").isNull());
    assertEquals(4, detail.body().path("phases").size());

    // Order now appears in courier history tab.
    Res hist = call(courier2.token(), "GET", "/api/courier/orders?tab=history", null);
    assertEquals(200, hist.status());
    boolean inHistory = false;
    for (JsonNode o : hist.body().path("orders")) {
      if ("F-900001".equals(o.path("id").asString())) {
        inHistory = true;
        assertFalse(o.path("deliveredAt").isMissingNode());
        assertFalse(o.path("deliveredAt").isNull());
      }
    }
    assertTrue(inHistory);
  }
}
