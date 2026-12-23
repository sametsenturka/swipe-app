package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import app.swipe.services.StoreOrders;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

/** The standards of docs/ORDER-STANDARDS.md that the server keeps, one test or more per id. */
class OrderStandardsTest extends OrderFlowBase {
  @Autowired StoreOrders orders;

  void age(String ref, int minutes) {
    db.sql("update service_orders set placed_at = now() - make_interval(mins => ?) where ref = ?::uuid").params(minutes, ref).update();
  }

  /** order_events only grows (V20); a test that moves one back in time says so in the same statement. */
  void backdate(String ref, int minutes, String status) {
    db.sql("update order_events set created_at = now() - make_interval(mins => ?) where order_ref = ?::uuid and to_status = ?"
        + " and (select set_config('swipe.edit_history', 'on', true)) is not null").params(minutes, ref, status).update();
  }

  JsonNode mine(String ref) throws Exception {
    return find(call(customer, "GET", "/api/services/orders", null).body(), ref);
  }

  Map<String, Object> withExtra(Map<String, Object> order, Map<String, Object> extra) {
    var e = new HashMap<String, Object>(order.get("extra") == null ? Map.of() : extra(order));
    e.putAll(extra);
    order.put("extra", e);
    return order;
  }

  // ── T1 ──

  @Test
  void t1_anOrderNoStoreAnswersIsCancelledAndPaidBack() throws Exception {
    double before = balance();
    String late = place(burger("delivery", "balance")), recent = place(burger("delivery", "balance")), taken = place(burger("delivery", "balance"));
    ok("accepted", sell(seller, taken, "accept"));
    for (String r : List.of(late, taken)) age(r, 10);
    age(recent, 5);
    double each = (before - balance()) / 3;

    assertTrue(orders.cancelUnanswered(Duration.ofMinutes(8)) >= 1); // orders other tests left may be old enough too
    assertEquals(List.of("cancelled", "placed", "accepted"), List.of(status(late), status(recent), status(taken)));
    assertEquals(List.of("customer placed", "system cancelled"), history(late));
    assertEquals(before - 2 * each, balance(), 0.001);
    assertEquals(StoreOrders.NO_ANSWER, mine(late).path("reason").asString());
    refused(409, sell(seller, late, "accept"));
    assertEquals(0, orders.cancelUnanswered(Duration.ofMinutes(8))); // never twice
  }

  @Test
  void t1_aPlannedOrderWaitsUntilAnHourBeforeItsTime() throws Exception {
    String soon = place(burger("delivery", "balance")), later = place(burger("delivery", "balance"));
    // placed 3 days ago for "day 3, 23:00" (tonight) and for "day 4, 10:00" (tomorrow)
    db.sql("update service_orders set placed_at = now() - interval '3 days', scheduled = ? where ref = ?::uuid").params("3-0", soon).update();
    db.sql("update service_orders set placed_at = now() - interval '3 days', scheduled = ? where ref = ?::uuid").params("5-10", later).update();
    orders.cancelUnanswered(Duration.ofMinutes(8));
    assertEquals("cancelled", status(soon)); // its time started today at midnight
    assertEquals("placed", status(later));
  }

  @Test
  void t1_aCodeComesBackWhenNoStoreAnswered() throws Exception {
    var first = two("food", "balance"); first.put("promoCode", "SWIPE50");
    String ref = place(first);
    age(ref, 10);
    orders.cancelUnanswered(Duration.ofMinutes(8));
    var second = two("food", "balance"); second.put("promoCode", "SWIPE50");
    place(second);
  }

  // ── O3, O4 ──

  @Test
  void o3_aStoreNobodyRunsTakesNoOrders() throws Exception {
    db.sql("update stores set owner_id = null where id = 'b-burger'").update();
    Res r = call(customer, "POST", "/api/services/orders", burger("delivery", "balance"));
    refused(409, r);
    assertEquals("store_unavailable", r.body().path("code").asString());
    assertTrue(call(customer, "GET", "/api/catalog/closed", null).body().path("stores").toString().contains("b-burger"));
  }

  @Test
  void o4_aPausedStoreTakesNoOrdersUntilItResumes() throws Exception {
    JsonNode list = call(seller, "POST", "/api/seller/stores/b-burger/pause", null).body();
    boolean paused = false;
    for (JsonNode s : list) if (s.path("id").asString().equals("b-burger")) paused = s.path("paused").asBoolean();
    assertTrue(paused);
    refused(409, call(customer, "POST", "/api/services/orders", burger("delivery", "balance")));
    refused(404, call(otherSeller, "POST", "/api/seller/stores/b-burger/resume", null)); // not theirs
    refused(403, call(courier, "POST", "/api/seller/stores/b-burger/resume", null));
    assertEquals(200, call(seller, "POST", "/api/seller/stores/b-burger/resume", null).status());
    place(burger("delivery", "balance"));
  }

  // ── T2, T3, T4 ──

  @Test
  void t2_acceptingNeedsMinutesAndGivesTheCustomerATime() throws Exception {
    String ref = place(burger("delivery", "balance"));
    refused(422, call(seller, "POST", "/api/seller/orders/" + ref + "/accept", null));
    refused(422, call(seller, "POST", "/api/seller/orders/" + ref + "/accept", Map.of("prepMinutes", 90)));
    ok("accepted", call(seller, "POST", "/api/seller/orders/" + ref + "/accept", Map.of("prepMinutes", 20)));
    JsonNode o = mine(ref);
    Instant eta = Instant.parse(o.path("eta").asString());
    long min = Duration.between(Instant.now(), eta).toMinutes();
    assertTrue(min >= 33 && min <= 35, "20 to make and 15 to ride: " + min);
    assertFalse(o.path("late").asBoolean());
    assertEquals(20, atSeller(ref).path("prepMinutes").asInt());
  }

  @Test
  void t3_aStoreLaterThanItSaidIsLateForEveryone() throws Exception {
    String ref = place(burger("delivery", "balance"));
    ok("accepted", sell(seller, ref, "accept"));
    db.sql("update service_orders set accepted_at = now() - interval '20 minutes' where ref = ?::uuid").param(ref).update(); // asked for 15
    assertTrue(atSeller(ref).path("late").asBoolean());
    JsonNode o = mine(ref);
    assertTrue(o.path("late").asBoolean());
    long min = Duration.between(Instant.now(), Instant.parse(o.path("eta").asString())).toMinutes();
    assertTrue(min >= 18 && min <= 20, "a new time from now on: " + min);
  }

  @Test
  void t4_theAdminSeesWhatWaitsTooLong() throws Exception {
    User admin = user("admin");
    String waiting = place(burger("delivery", "balance")), late = place(burger("delivery", "balance")), alone = readyPackage(), fine = place(burger("delivery", "balance"));
    backdate(waiting, 6, "placed");
    ok("accepted", sell(seller, late, "accept"));
    db.sql("update service_orders set accepted_at = now() - interval '30 minutes' where ref = ?::uuid").param(late).update();
    backdate(alone, 11, "ready");
    JsonNode stuck = call(admin, "GET", "/api/admin/stuck", null).body();
    assertEquals("no_answer", find(stuck, waiting).path("why").asString());
    assertEquals("late", find(stuck, late).path("why").asString());
    assertEquals("no_courier", find(stuck, alone).path("why").asString());
    assertEquals(null, find(stuck, fine));
    refused(403, call(seller, "GET", "/api/admin/stuck", null));
  }

  // ── C1, D3 ──

  @Test
  void c1_theNoteCutleryAndDoorReachTheRightPeople() throws Exception {
    var order = withExtra(burger("delivery", "balance"), Map.of("dnote", "Ring twice, 3rd floor", "door", true, "cutlery", true));
    String ref = place(order);
    JsonNode s = atSeller(ref);
    assertEquals("Ring twice, 3rd floor", s.path("note").asString());
    assertTrue(s.path("cutlery").asBoolean());
    assertTrue(s.path("leaveAtDoor").asBoolean());
    upTo("claimed", ref);
    JsonNode c = atCourier(ref);
    assertEquals("Ring twice, 3rd floor", c.path("note").asString());
    assertTrue(c.path("leaveAtDoor").asBoolean());
    assertTrue(mine(ref).path("code").isNull()); // [D1] left at the door: no code
    ok("picked_up", carry(courier, ref, "pick-up"));
    ok("delivered", call(courier, "POST", "/api/courier/orders/" + ref + "/deliver", Map.of()));
    assertTrue(atCourier(ref).path("note").isNull()); // gone once it is over
  }

  @Test
  void d3_somethingPaidAtTheDoorOrForAdultsIsHandedOver() throws Exception {
    refused(422, call(customer, "POST", "/api/services/orders", withExtra(burger("delivery", "door"), Map.of("door", true))));
    var wine = two("express", "balance");
    wine.put("lines", List.of(line("a", "x32", 1), line("b", "x10", 1)));
    refused(422, call(customer, "POST", "/api/services/orders", withExtra(wine, Map.of("door", true))));
  }

  // ── D1, D2 ──

  @Test
  void d1_theCourierNeedsTheCustomersCode() throws Exception {
    String ref = place(burger("delivery", "balance"));
    String code = mine(ref).path("code").asString();
    assertTrue(code.matches("\\d{4}"), code);
    upTo("picked_up", ref);
    String wrong = code.equals("0000") ? "1111" : "0000";
    Res r = call(courier, "POST", "/api/courier/orders/" + ref + "/deliver", Map.of("code", wrong));
    refused(422, r);
    assertEquals("wrong_code", r.body().path("code").asString());
    ok("delivered", call(courier, "POST", "/api/courier/orders/" + ref + "/deliver", Map.of("code", code)));
    assertTrue(mine(ref).path("code").isNull()); // over
  }

  @Test
  void d1_fiveWrongCodesSendItToSupport() throws Exception {
    String ref = place(burger("delivery", "balance"));
    String code = mine(ref).path("code").asString(), wrong = code.equals("0000") ? "1111" : "0000";
    upTo("picked_up", ref);
    for (int i = 0; i < StoreOrders.CODE_TRIES; i++) refused(422, call(courier, "POST", "/api/courier/orders/" + ref + "/deliver", Map.of("code", wrong)));
    Res r = call(courier, "POST", "/api/courier/orders/" + ref + "/deliver", Map.of("code", code));
    refused(409, r);
    assertEquals("code_locked", r.body().path("code").asString());
    assertTrue(atCourier(ref).path("codeLocked").asBoolean());
    ok("undelivered", undelivered(courier, ref, "nobody_home"));
  }

  @Test
  void d2_somethingForAdultsNeedsASeenId() throws Exception {
    var wine = two("express", "balance");
    wine.put("lines", List.of(line("a", "x32", 1), line("b", "x10", 1)));
    String ref = place(wine);
    upTo("picked_up", ref);
    Res r = call(courier, "POST", "/api/courier/orders/" + ref + "/deliver", Map.of("code", code(ref)));
    refused(422, r);
    assertEquals("idChecked", r.body().path("field").asString());
    ok("delivered", call(courier, "POST", "/api/courier/orders/" + ref + "/deliver", Map.of("code", code(ref), "idChecked", true)));
  }

  // ── M3 ──

  @Test
  void m3_whatWasTakenAtTheDoorIsKept() throws Exception {
    String ref = place(burger("delivery", "door"));
    upTo("delivered", ref);
    JsonNode c = atCourier(ref);
    assertTrue(c.path("cashCollected").asDouble() > 0);
    assertEquals(c.path("collect").asDouble(), c.path("cashCollected").asDouble(), 0.001);
    assertNotNull(c.path("statusAt").asString());
    String paid = place(burger("delivery", "balance"));
    upTo("delivered", paid);
    assertTrue(atCourier(paid).path("cashCollected").isNull());
  }

  // ── K1, K2, K3 ──

  @Test
  void k1_offShiftACourierSeesAndTakesNothing() throws Exception {
    String ref = readyPackage();
    assertEquals(200, call(courier, "POST", "/api/courier/shift", Map.of("on", false)).status());
    assertEquals(0, call(courier, "GET", "/api/courier/orders/available", null).body().size());
    Res r = carry(courier, ref, "claim");
    refused(409, r);
    assertEquals("off_shift", r.body().path("code").asString());
    assertTrue(call(courier, "POST", "/api/courier/shift", Map.of("on", true)).body().path("online").asBoolean());
    ok("ready", carry(courier, ref, "claim"));
    Res off = call(courier, "POST", "/api/courier/shift", Map.of("on", false));
    refused(409, off); // not with a package
    assertEquals("open_packages", off.body().path("code").asString());
  }

  @Test
  void k2_aCourierHasAtMostTwoPackages() throws Exception {
    for (int i = 0; i < StoreOrders.MAX_PACKAGES; i++) ok("ready", carry(courier, readyPackage(), "claim"));
    String next = readyPackage();
    Res r = carry(courier, next, "claim");
    refused(409, r);
    assertEquals("too_many", r.body().path("code").asString());
    ok("ready", carry(courier2, next, "claim")); // still there for another courier
  }

  @Test
  void k3_aCourierCanTakeAPackageWhileItIsMadeButCollectsItOnceReady() throws Exception {
    String ref = place(burger("delivery", "balance"));
    ok("accepted", sell(seller, ref, "accept"));
    assertNotNull(find(call(courier, "GET", "/api/courier/orders/available", null).body(), ref));
    ok("accepted", carry(courier, ref, "claim"));
    refused(409, carry(courier, ref, "pick-up"));
    ok("ready", sell(seller, ref, "ready"));
    ok("picked_up", carry(courier, ref, "pick-up"));
  }

  @Test
  void k3_aRejectedPackageLeavesTheCourier() throws Exception {
    String ref = place(burger("delivery", "balance"));
    ok("accepted", sell(seller, ref, "accept"));
    ok("accepted", carry(courier, ref, "claim"));
    ok("rejected", sell(seller, ref, "reject"));
    assertEquals(0, call(courier, "GET", "/api/courier/orders?open=1", null).body().size());
    assertEquals(200, call(courier, "POST", "/api/courier/shift", Map.of("on", false)).status());
  }

  // ── C3 ──

  @Test
  void c3_aDeliveredOrderIsRatedOnce() throws Exception {
    var order = burger("delivery", "balance");
    String ref = place(order), id = (String) order.get("id");
    refused(409, call(customer, "POST", "/api/services/orders/" + id + "/rating", Map.of("store", 5))); // not there yet
    upTo("delivered", ref);
    refused(422, call(customer, "POST", "/api/services/orders/" + id + "/rating", Map.of("store", 6)));
    assertTrue(call(customer, "POST", "/api/services/orders/" + id + "/rating", Map.of("store", 4, "courier", 5, "comment", "Hot and fast")).body().path("rated").asBoolean());
    refused(409, call(customer, "POST", "/api/services/orders/" + id + "/rating", Map.of("store", 1)));
    assertEquals(4, atSeller(ref).path("stars").asInt());
    JsonNode stores = call(seller, "GET", "/api/seller/stores", null).body();
    for (JsonNode s : stores) if (s.path("id").asString().equals("b-burger")) {
      assertEquals(4.0, s.path("rating").asDouble(), 0.001);
      assertEquals(1, s.path("ratings").asInt());
    }
  }

  // ── E2 ──

  @Test
  void e2_openOrdersAllAndThePastInPages() throws Exception {
    String open = place(burger("delivery", "balance"));
    for (int i = 0; i < 3; i++) { String r = place(burger("delivery", "balance")); ok("rejected", sell(seller, r, "reject")); }
    JsonNode o = call(seller, "GET", "/api/seller/orders?open=1", null).body(); // other tests leave open orders at this store too
    assertNotNull(find(o, open));
    for (JsonNode x : o) assertTrue(List.of("placed", "accepted", "ready").contains(x.path("status").asString()));
    JsonNode page1 = call(seller, "GET", "/api/seller/orders?limit=2", null).body();
    assertEquals(2, page1.size());
    for (JsonNode x : page1) assertFalse(List.of("placed", "accepted", "ready").contains(x.path("status").asString()));
    String last = page1.get(1).path("placedAt").asString();
    JsonNode page2 = call(seller, "GET", "/api/seller/orders?limit=2&before=" + last, null).body();
    assertTrue(page2.size() >= 1);
    for (JsonNode x : page2) assertTrue(Instant.parse(x.path("placedAt").asString()).isBefore(Instant.parse(last)));
    refused(422, call(seller, "GET", "/api/seller/orders?limit=500", null));
  }
}
