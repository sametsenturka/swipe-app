package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;

/** Applications and the admin panel's API: who may do what, one transaction per decision, two admins at once, what an admin never sees. */
class AdminTest extends OrderFlowBase {
  @Autowired TransactionTemplate tx;
  User admin, admin2;

  record Named(User user, String email) {}

  @BeforeEach
  void admins() throws Exception {
    db.sql("update stores set owner_id = null").update();
    db.sql("update market_sellers set owner_id = null").update();
    db.sql("delete from service_orders").update();
    db.sql("delete from role_applications").update();
    tx.executeWithoutResult(s -> { // the log is only added to, see docs/TRIGGERS.md
      db.sql("select set_config('swipe.edit_history', 'on', true)").query(String.class).single();
      db.sql("delete from admin_actions").update();
    });
    admin = named("admin").user;
    admin2 = named("admin").user;
  }

  /** An account with an email; OrderFlowBase.user makes guests, and those have no place here. */
  Named named(String role) throws Exception {
    String email = role + "-" + UUID.randomUUID() + "@example.com";
    JsonNode b = call(null, "POST", "/api/auth/register", Map.of("name", "Test " + role, "email", email, "password", "a-long-password")).body();
    User u = new User(UUID.fromString(b.path("user").path("id").asString()), b.path("token").asString());
    setRole(u, role);
    return new Named(u, email);
  }

  void setRole(User u, String role) { db.sql("update users set role = ?, courier_online = ? where id = ?").params(role, "courier".equals(role), u.id()).update(); } // [K1] couriers start on shift

  String role(User u) { return db.sql("select role from users where id = ?").param(u.id()).query(String.class).single(); }

  Res apply(User u, String kind) throws Exception { return call(u, "POST", "/api/applications", Map.of("kind", kind, "wanted", "Burger Yard, Moda", "note", "I run the kitchen")); }

  String applied(User u, String kind) throws Exception {
    refused(200, apply(u, kind));
    return db.sql("select id::text from role_applications where user_id = ? and status = 'pending'").param(u.id()).query(String.class).single();
  }

  Res post(User u, String path, Object... kv) throws Exception {
    Map<String, Object> body = new HashMap<>();
    for (int i = 0; i < kv.length; i += 2) body.put((String) kv[i], kv[i + 1]);
    return call(u, "POST", "/api/admin/" + path, body);
  }

  JsonNode get(String list) throws Exception {
    Res r = call(admin, "GET", "/api/admin/" + list, null);
    refused(200, r);
    return r.body();
  }

  static void code(int status, String code, Res r) {
    refused(status, r);
    assertEquals(code, r.body().path("code").asString());
  }

  static void field(String field, Res r) {
    refused(422, r);
    assertEquals(field, r.body().path("field").asString());
  }

  String owner(String table, String id) { return db.sql("select owner_id::text from " + table + " where id = ?").param(id).query((rs, i) -> String.valueOf(rs.getString(1))).single(); }

  long logged() { return db.sql("select count(*) from admin_actions").query(Long.class).single(); }

  void makeSeller(Named s, String... stores) {
    setRole(s.user, "seller");
    for (String id : stores) own(id, s.user);
  }

  // ── who may ──

  @Test
  void onlyAnAdminGetsInAndTheRoleIsReadOnEveryRequest() throws Exception {
    Named p = named("customer");
    String app = applied(p.user, "courier"), id = p.user.id().toString();
    List<Object[]> calls = List.of(new Object[] {"GET", "applications", null}, new Object[] {"GET", "stores", null}, new Object[] {"GET", "people", null}, new Object[] {"GET", "log", null},
        new Object[] {"POST", "applications/" + app + "/approve", Map.of()}, new Object[] {"POST", "applications/" + app + "/reject", Map.of("reason", "no")},
        new Object[] {"POST", "stores/store:b-burger/assign", Map.of("email", p.email)}, new Object[] {"POST", "stores/store:b-burger/remove", Map.of()},
        new Object[] {"POST", "people/search", Map.of("email", p.email)}, new Object[] {"POST", "people/" + id + "/revoke", Map.of()});
    for (User u : List.of(p.user, customer, seller, courier))
      for (Object[] c : calls) code(403, "wrong_role", call(u, (String) c[0], "/api/admin/" + c[1], c[2]));
    for (Object[] c : calls) refused(401, call(null, (String) c[0], "/api/admin/" + c[1], c[2]));
    assertEquals("customer", role(p.user));
    assertEquals(0, logged());

    get("log");
    setRole(admin, "customer"); // the same token, one request later
    code(403, "wrong_role", call(admin, "GET", "/api/admin/log", null));
    code(403, "wrong_role", post(admin, "applications/" + app + "/approve"));
    // an admin is not a seller or a courier
    code(403, "wrong_role", call(admin2, "GET", "/api/seller/orders", null));
    code(403, "wrong_role", call(admin2, "GET", "/api/courier/orders", null));
  }

  @Test
  void nobodyBecomesAnAdminThroughTheApp() throws Exception {
    Res r = call(null, "POST", "/api/auth/register", Map.of("name", "Eve", "email", "eve-" + UUID.randomUUID() + "@example.com", "password", "a-long-password", "role", "admin"));
    if (r.status() == 200) assertEquals("customer", db.sql("select role from users where id = ?::uuid").param(r.body().path("user").path("id").asString()).query(String.class).single());
    Named p = named("customer");
    field("kind", apply(p.user, "admin"));
    // approving gives what was applied for, whatever else is sent
    String app = applied(p.user, "courier");
    refused(200, post(admin, "applications/" + app + "/approve", "kind", "admin", "role", "admin"));
    assertEquals("courier", role(p.user));
    // and the panel takes no admin's role, not one's own either
    code(403, "admin_role", post(admin, "people/" + admin.id() + "/revoke", "confirm", true));
    code(403, "admin_role", post(admin, "people/" + admin2.id() + "/revoke", "confirm", true));
    assertEquals("admin", role(admin));
    assertEquals("admin", role(admin2));
  }

  // ── applying ──

  @Test
  void aCustomerAppliesOnceAndSeesTheAnswer() throws Exception {
    code(403, "sign_in_first", apply(customer, "courier")); // a guest
    refused(401, call(null, "POST", "/api/applications", Map.of("kind", "courier")));
    Named p = named("customer");
    assertTrue(call(p.user, "GET", "/api/applications", null).body().path("application").isNull());
    field("wanted", call(p.user, "POST", "/api/applications", Map.of("kind", "seller", "wanted", "  ", "note", "x")));
    field("note", call(p.user, "POST", "/api/applications", Map.of("kind", "seller", "wanted", "x")));
    field("wanted", call(p.user, "POST", "/api/applications", Map.of("kind", "seller", "wanted", "x".repeat(81), "note", "x")));
    field("note", call(p.user, "POST", "/api/applications", Map.of("kind", "courier", "note", "x".repeat(301))));

    String app = applied(p.user, "seller");
    code(409, "already_applied", apply(p.user, "courier"));
    JsonNode mine = call(p.user, "GET", "/api/applications", null).body();
    assertEquals("pending", mine.path("application").path("status").asString());
    assertEquals("Burger Yard, Moda", mine.path("application").path("wanted").asString());

    field("reason", post(admin, "applications/" + app + "/reject", "reason", " "));
    refused(200, post(admin, "applications/" + app + "/reject", "reason", "No papers <b>yet</b>"));
    mine = call(p.user, "GET", "/api/applications", null).body();
    assertEquals("customer", mine.path("role").asString());
    assertEquals("rejected", mine.path("application").path("status").asString());
    assertEquals("No papers <b>yet</b>", mine.path("application").path("reason").asString());
    assertFalse(mine.toString().contains(admin.id().toString()), "the person does not learn who decided");
    applied(p.user, "courier"); // and may try again

    for (String r : List.of("seller", "courier", "admin")) code(409, "has_role", apply(named(r).user, "courier"));
  }

  @Test
  void twoApplicationsAtOnceMakeOne() throws Exception {
    for (int i = 0; i < 5; i++) {
      Named p = named("customer");
      List<Res> r = together(() -> apply(p.user, "seller"), () -> apply(p.user, "courier"));
      assertEquals(Set.of(200, 409), Set.of(r.get(0).status(), r.get(1).status()));
      assertEquals(1, db.sql("select count(*) from role_applications where user_id = ?").param(p.user.id()).query(Long.class).single());
    }
  }

  // ── deciding ──

  @Test
  void approvingGivesRoleAndStoreTogetherOrNothing() throws Exception {
    Named p = named("customer"), has = named("seller");
    makeSeller(has, "b-doner");
    String app = applied(p.user, "seller");
    field("place", post(admin, "applications/" + app + "/approve"));
    // the role is written before the store turns out to be taken: all of it goes back
    code(409, "store_taken", post(admin, "applications/" + app + "/approve", "place", "store:b-doner"));
    for (String bad : List.of("store:nope", "store:m-market", "market:b-burger", "users:x", "b-burger")) refused(404, post(admin, "applications/" + app + "/approve", "place", bad));
    assertEquals("customer", role(p.user));
    assertEquals(has.user.id().toString(), owner("stores", "b-doner"));
    assertEquals(1, get("applications").size());
    assertEquals(0, logged());

    code(403, "wrong_role", call(p.user, "GET", "/api/seller/orders", null));
    refused(200, post(admin, "applications/" + app + "/approve", "place", "store:b-burger"));
    assertEquals("seller", role(p.user));
    assertEquals(p.user.id().toString(), owner("stores", "b-burger"));
    String ref = place(burger("delivery", "balance"));
    ok("accepted", sell(p.user, ref, "accept")); // with the token from before
    assertEquals(0, get("applications").size());

    Named m = named("customer");
    refused(200, post(admin, "applications/" + applied(m.user, "seller") + "/approve", "place", "market:nw"));
    assertEquals(m.user.id().toString(), owner("market_sellers", "nw"));
    Named c = named("customer");
    refused(200, post(admin2, "applications/" + applied(c.user, "courier") + "/approve"));
    refused(200, call(c.user, "GET", "/api/courier/orders", null));

    JsonNode log = get("log");
    assertEquals(3, log.size());
    assertEquals(c.email, log.get(0).path("person").asString());
    assertEquals("Northwind Audio", log.get(1).path("place").asString());
    assertEquals("approved", log.get(2).path("action").asString());
    assertEquals(db.sql("select email from users where id = ?").param(admin.id()).query(String.class).single(), log.get(2).path("admin").asString());
    assertFalse(log.get(2).path("at").asString().isEmpty());
  }

  @Test
  void aRoleThatCameInTheMeantimeIsNotWrittenOver() throws Exception {
    for (String now : List.of("courier", "seller", "admin")) {
      Named p = named("customer");
      String app = applied(p.user, "seller");
      setRole(p.user, now);
      code(409, "not_customer", post(admin, "applications/" + app + "/approve", "place", "store:b-burger"));
      assertEquals(now, role(p.user));
      assertEquals("null", owner("stores", "b-burger"));
      refused(200, post(admin, "applications/" + app + "/reject", "reason", "You already have a role"));
      assertEquals(now, role(p.user));
    }
  }

  /** The role changes in a transaction that is still open when the admin approves: approving has to wait and then read it again. */
  @Test
  void approvingWaitsForTheAccount() throws Exception {
    Named p = named("customer");
    String app = applied(p.user, "seller");
    Res r = whileOpen("update users set role = 'courier' where id = ?", p.user, () -> post(admin, "applications/" + app + "/approve", "place", "store:b-burger"));
    code(409, "not_customer", r);
    assertEquals("courier", role(p.user));
    assertEquals("null", owner("stores", "b-burger"));
  }

  /** Runs the call while a transaction that changed this person is open, checks that it waits, commits, and returns its answer. */
  Res whileOpen(String change, User u, Callable<Res> call) throws Exception {
    try (var pool = Executors.newSingleThreadExecutor()) {
      var answer = tx.execute(s -> {
        db.sql(change).param(u.id()).update();
        var f = pool.submit(call);
        try { Thread.sleep(700); } catch (InterruptedException e) { throw new IllegalStateException(e); }
        assertFalse(f.isDone(), "the call waits for the account");
        return f;
      });
      return answer.get();
    }
  }

  @Test
  void ofTwoAdminsOneIsTold() throws Exception {
    for (int i = 0; i < 6; i++) {
      Named p = named("customer");
      String app = applied(p.user, "courier");
      boolean mixed = i % 2 == 1;
      List<Res> r = together(() -> post(admin, "applications/" + app + "/approve"),
          () -> mixed ? post(admin2, "applications/" + app + "/reject", "reason", "No") : post(admin2, "applications/" + app + "/approve"));
      Res lost = r.get(r.get(0).status() == 200 ? 1 : 0);
      assertEquals(Set.of(200, 409), Set.of(r.get(0).status(), r.get(1).status()));
      code(409, "already_decided", lost);
      assertEquals(r.get(0).status() == 200 || !mixed ? "courier" : "customer", role(p.user));
      assertEquals(i + 1, logged());
    }
  }

  // ── stores ──

  @Test
  void storesWithoutAnOwnerComeFirstWithTheirWaitingOrders() throws Exception {
    Named s = named("seller");
    makeSeller(s, "b-doner");
    String first = place(burger("delivery", "balance"));
    place(burger("delivery", "balance"));
    JsonNode list = get("stores");
    assertEquals(16, list.size(), "11 stores and 5 market sellers; the market itself is not one of them");
    assertFalse(list.toString().contains("m-market"));
    assertEquals("store:b-burger", list.get(0).path("ref").asString());
    assertEquals(2, list.get(0).path("waiting").asInt());
    assertTrue(list.get(0).path("ownerId").isNull());
    assertEquals("store:b-doner", list.get(15).path("ref").asString(), "the only one with an owner is last");
    assertEquals(s.email, list.get(15).path("ownerEmail").asString());

    own("b-burger", s.user);
    ok("accepted", sell(s.user, first, "accept"));
    JsonNode b = find(get("stores"), "store:b-burger");
    assertEquals(1, b.path("waiting").asInt());
    assertEquals(2, b.path("open").asInt());
  }

  @Test
  void ownersAreAssignedChangedAndRemoved() throws Exception {
    Named a = named("seller"), b = named("seller"), c = named("customer");
    String path = "stores/store:b-burger/";
    field("email", post(admin, path + "assign", "email", "nobody@example.com"));
    field("email", post(admin, path + "assign", "email", c.email));
    field("email", post(admin, path + "assign"));
    assertEquals("customer", role(c.user));
    Res r = post(admin, path + "assign", "email", " " + a.email.toUpperCase(java.util.Locale.ROOT) + " ");
    refused(200, r);
    assertEquals(a.email, r.body().path("ownerEmail").asString());

    code(409, "owner_changed", post(admin2, path + "assign", "email", b.email)); // still saw it without an owner
    field("email", post(admin, path + "assign", "email", a.email, "was", a.user.id()));
    String ref = place(burger("delivery", "balance"));
    Res w = post(admin, path + "assign", "email", b.email, "was", a.user.id());
    code(409, "open_orders", w);
    assertTrue(w.body().path("detail").asString().contains("1 open order"), w.body().toString());
    assertEquals(a.user.id().toString(), owner("stores", "b-burger"));
    refused(200, post(admin, path + "assign", "email", b.email, "was", a.user.id(), "confirm", true));
    refused(404, sell(a.user, ref, "accept"));
    ok("accepted", sell(b.user, ref, "accept"));

    code(409, "owner_changed", post(admin, path + "remove", "was", a.user.id(), "confirm", true));
    code(409, "open_orders", post(admin, path + "remove", "was", b.user.id()));
    refused(200, post(admin, path + "remove", "was", b.user.id(), "confirm", true));
    assertEquals("null", owner("stores", "b-burger"));
    assertEquals("seller", role(b.user));
    code(409, "no_owner", post(admin, path + "remove"));
    refused(200, post(admin, "stores/market:ka/assign", "email", a.email));
    refused(200, post(admin, "stores/market:ka/remove", "was", a.user.id())); // nothing open, no warning

    List<String> done = new ArrayList<>();
    get("log").forEach(l -> done.add(l.path("action").asString()));
    assertEquals(List.of("owner_removed", "owner_set", "owner_removed", "owner_changed", "owner_set"), done);
    assertEquals("before: " + a.email, get("log").get(3).path("detail").asString());
  }

  // ── people ──

  @Test
  void customersAreFoundOnlyByTheirWholeEmail() throws Exception {
    Named c = named("customer"), k = named("courier");
    assertFalse(get("people").toString().contains(c.email));
    assertNotNull(find(get("people"), k.user.id().toString()));
    for (String part : List.of(c.email.substring(0, 12), "%", "customer%", "@example.com")) assertEquals(0, post(admin, "people/search", "email", part).body().size(), part);
    assertEquals(c.user.id().toString(), post(admin, "people/search", "email", c.email).body().get(0).path("ref").asString());
    field("email", post(admin, "people/search", "email", " "));
  }

  @Test
  void aCourierWithAPackageKeepsTheRole() throws Exception {
    Named k = named("courier");
    makeSeller(named("seller"));
    own("b-burger", seller);
    String ref = readyPackage(), path = "people/" + k.user.id() + "/revoke";
    ok("ready", carry(k.user, ref, "claim"));
    code(409, "open_packages", post(admin, path, "confirm", true));
    ok("picked_up", carry(k.user, ref, "pick-up"));
    code(409, "open_packages", post(admin, path));
    assertEquals("courier", role(k.user));
    ok("delivered", carry(k.user, ref, "deliver"));
    refused(200, post(admin, path));

    // the open panel's next question, then a new application
    code(403, "wrong_role", call(k.user, "GET", "/api/courier/orders", null));
    JsonNode mine = call(k.user, "GET", "/api/applications", null).body();
    assertEquals("customer", mine.path("role").asString());
    refused(200, post(admin, "applications/" + applied(k.user, "courier") + "/approve"));
    refused(200, call(k.user, "GET", "/api/courier/orders", null));
    refused(200, post(admin, path));
    code(409, "no_role", post(admin, path));
    refused(404, post(admin, "people/" + UUID.randomUUID() + "/revoke"));
  }

  @Test
  void aSellersStoresAreFreeAgain() throws Exception {
    Named s = named("seller"), other = named("seller");
    makeSeller(s, "b-burger", "b-doner");
    makeSeller(other, "x-swipe");
    db.sql("update market_sellers set owner_id = ? where id = 'nw'").param(s.user.id()).update();
    place(burger("delivery", "balance"));
    String path = "people/" + s.user.id() + "/revoke";
    code(409, "open_orders", post(admin, path));
    assertEquals("seller", role(s.user));
    assertEquals(s.user.id().toString(), owner("stores", "b-doner"));
    refused(200, post(admin, path, "confirm", true));
    assertEquals("customer", role(s.user));
    for (String id : List.of("b-burger", "b-doner")) assertEquals("null", owner("stores", id));
    assertEquals("null", owner("market_sellers", "nw"));
    assertEquals(other.user.id().toString(), owner("stores", "x-swipe"));
    assertEquals("seller; stores without an owner now: Northwind Audio, Burger Yard, Ocakbaşı Kadıköy", get("log").get(0).path("detail").asString());
    code(403, "wrong_role", call(s.user, "GET", "/api/seller/orders", null));
    refused(200, post(admin, "applications/" + applied(s.user, "seller") + "/approve", "place", "store:b-burger"));
    assertEquals(1, call(s.user, "GET", "/api/seller/orders", null).body().size());
  }

  /** The role goes while the courier is taking a package: the claim waits, reads the role again and is refused. */
  @Test
  void aClaimWaitsForTheRole() throws Exception {
    Named k = named("courier");
    own("b-burger", seller);
    String ref = readyPackage();
    code(403, "wrong_role", whileOpen("update users set role = 'customer' where id = ?", k.user, () -> carry(k.user, ref, "claim")));
    assertNull(db.sql("select courier_id::text from service_orders where ref = ?::uuid").param(ref).query((rs, i) -> new String[] {rs.getString(1)}).single()[0]);
    for (int i = 0; i < 12; i++) {
      Named c = named("courier");
      String o = readyPackage();
      List<Res> r = together(() -> carry(c.user, o, "claim"), () -> post(admin, "people/" + c.user.id() + "/revoke"));
      long has = db.sql("select count(*) from service_orders where courier_id = ?").param(c.user.id()).query(Long.class).single();
      assertEquals("courier".equals(role(c.user)) ? 1 : 0, has, "claim " + r.get(0).status() + ", revoke " + r.get(1).status());
    }
  }

  // ── what an admin sees ──

  @Test
  void anAdminSeesNoAddressOrderOrBalance() throws Exception {
    Named p = named("customer"), k = named("courier");
    applied(p.user, "seller");
    own("b-burger", seller);
    ok("ready", carry(k.user, readyPackage(), "claim"));
    setRole(k.user, "courier");
    applied(named("customer").user, "courier");
    refused(200, post(admin, "applications/" + get("applications").get(1).path("ref").asString() + "/approve"));
    Map<String, Set<String>> keys = Map.of("applications", Set.of("ref", "kind", "wanted", "note", "name", "email", "createdAt"),
        "stores", Set.of("ref", "svc", "name", "owner", "ownerEmail", "ownerId", "waiting", "open"),
        "people", Set.of("ref", "name", "email", "role", "stores", "packages"), "log", Set.of("ref", "admin", "action", "person", "place", "detail", "at"));
    for (var e : keys.entrySet()) {
      JsonNode list = get(e.getKey());
      assertFalse(list.isEmpty(), e.getKey());
      for (JsonNode x : list) assertEquals(new TreeSet<>(e.getValue()), new TreeSet<>(x.propertyNames()), e.getKey());
      assertFalse(list.toString().contains("Moda Caddesi"), e.getKey());
    }
    assertEquals(new TreeSet<>(keys.get("people")), new TreeSet<>(post(admin, "people/search", "email", p.email).body().get(0).propertyNames()));
  }
}
