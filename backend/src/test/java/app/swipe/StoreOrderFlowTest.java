package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

/** What food, express, water and flowers have in common: the steps, cancel, reject, help, SWIPE50, out of stock, undelivered. */
class StoreOrderFlowTest extends OrderFlowBase {

  // ── the flow, for the services that are new to it (food: FoodOrderFlowTest) ──

  @ParameterizedTest
  @ValueSource(strings = {"express", "water", "flowers"})
  void goesThroughEveryStep(String svc) throws Exception {
    db.sql("update users set display_name = 'Kemal Soyadı' where id = ?").param(courier.id()).update();
    var order = two(svc, "balance");
    String ref = place(order);
    assertEquals(START - TWO.get(svc), balance(), 0.001);
    db.sql("update service_orders set placed_at = now() - interval '1 hour' where ref = ?::uuid").param(ref).update(); // no timer any more
    assertEquals("placed", seen(order, ref).path("status").asString());
    assertEquals(svc, atSeller(ref).path("svc").asString());
    refused(409, sell(seller, ref, "ready"));
    ok("accepted", sell(seller, ref, "accept"));
    refused(409, sell(seller, ref, "accept"));
    refused(409, carry(courier, ref, "claim"));
    ok("ready", sell(seller, ref, "ready"));
    refused(409, sell(seller, ref, "hand-over"));
    JsonNode free = find(call(courier, "GET", "/api/courier/orders/available", null).body(), ref);
    assertEquals(java.util.Set.of("ref", "svc", "store", "title", "storeAddress", "status", "items", "checkId", "placedAt"), new java.util.HashSet<>(free.propertyNames()));
    assertEquals(svc, free.path("svc").asString());
    ok("ready", carry(courier, ref, "claim"));
    refused(409, carry(courier2, ref, "claim"));
    ok("picked_up", carry(courier, ref, "pick-up"));
    assertEquals("Kemal", seen(order, ref).path("courier").asString());
    ok("delivered", carry(courier, ref, "deliver"));
    assertFalse(seen(order, ref).path("deliveredAt").isNull());
    for (String k : List.of("customer", "phone", "address")) assertTrue(atCourier(ref).path(k).isNull(), k);
    assertEquals(List.of("customer placed", "seller accepted", "seller ready", "courier ready", "courier picked_up", "courier delivered"), history(ref));
    assertEquals(START - TWO.get(svc), balance(), 0.001);
  }

  @ParameterizedTest
  @ValueSource(strings = {"express", "water", "flowers"})
  void cancelOnlyWhilePlacedAndRejectPaysBackOnce(String svc) throws Exception {
    var a = two(svc, "balance");
    String ref = place(a);
    age((String) a.get("id"), 3_600_000);
    assertEquals(TWO.get(svc), cancel((String) a.get("id")).body().path("refunded").asDouble(), 0.001);
    assertEquals(START, balance(), 0.001);
    refused(409, sell(seller, ref, "accept"));

    var b = two(svc, "balance");
    ref = place(b);
    upTo("accepted", ref);
    refused(409, cancel((String) b.get("id")));
    refused(404, sell(otherSeller, ref, "reject"));
    ok("rejected", sell(seller, ref, "reject"));
    assertEquals(START, balance(), 0.001);
    refused(409, sell(seller, ref, "reject"));
    refused(409, help(b, "a"));
    assertEquals(START, balance(), 0.001);
    assertEquals("Out of buns", seen(b, ref).path("reason").asString());

    ok("rejected", sell(seller, place(two(svc, "card")), "reject"));
    assertEquals(START, balance(), 0.001);
  }

  @ParameterizedTest
  @ValueSource(strings = {"express", "water", "flowers"})
  void helpOpensOnDelivery(String svc) throws Exception {
    var o = two(svc, "balance");
    String ref = place(o);
    assertEquals("not_delivered", help(o, "b").body().path("code").asString());
    upTo("delivered", ref);
    double price = Map.of("express", 42.5, "water", 99.0, "flowers", 740.0).get(svc);
    assertEquals(price, help(o, "b").body().path("refunded").asDouble(), 0.001);
    assertEquals(0, help(o, "b").body().path("refunded").asDouble(), 0.001);
    assertEquals(START - TWO.get(svc) + price, balance(), 0.001);
  }

  @ParameterizedTest
  @ValueSource(strings = {"express", "water", "flowers"})
  void aRejectedOrderGivesSwipe50Back(String svc) throws Exception {
    var first = two(svc, "balance"); first.put("promoCode", "SWIPE50");
    String ref = place(first);
    assertEquals(START - TWO.get(svc) + 50, balance(), 0.001);
    var second = two(svc, "balance"); second.put("promoCode", "SWIPE50");
    refused(422, call(customer, "POST", "/api/services/orders", second));
    ok("rejected", sell(seller, ref, "reject"));
    assertEquals(START, balance(), 0.001);
    place(second);
  }

  // ── out of stock ──

  @ParameterizedTest
  @ValueSource(strings = {"food", "express", "water", "flowers"})
  void anItemOutOfStockIsPaidBackOnce(String svc) throws Exception {
    // food less its fifth of the store offer; water with the two deposits, as no bottle is left
    double back = Map.of("food", 308.0, "express", 149.8, "water", 735.0, "flowers", 1490.0).get(svc);
    var o = two(svc, "balance");
    String ref = place(o);
    refused(409, outOfStock(seller, ref, "a")); // not accepted yet
    upTo("accepted", ref);
    refused(422, outOfStock(seller, ref, "nope"));
    Res r = outOfStock(seller, ref, "a");
    ok("accepted", r);
    assertEquals(back, r.body().path("refunded").asDouble(), 0.001);
    assertEquals(back, r.body().path("lines").path(0).path("out").asDouble(), 0.001);
    assertTrue(r.body().path("lines").path(1).path("out").isNull());
    assertEquals(START - TWO.get(svc) + back, balance(), 0.001);

    Res again = outOfStock(seller, ref, "a");
    refused(409, again);
    assertEquals("already_out", again.body().path("code").asString());
    Res last = outOfStock(seller, ref, "b");
    refused(409, last);
    assertEquals("last_item", last.body().path("code").asString());
    assertEquals(START - TWO.get(svc) + back, balance(), 0.001);

    JsonNode mine = seen(o, ref);
    assertEquals("a", mine.path("out").path(0).path("k").asString());
    assertEquals(back, mine.path("out").path(0).path("amount").asDouble(), 0.001);
    assertEquals(1, mine.path("out").size());

    // help does not pay for it again; for the rest it still works
    ok("ready", sell(seller, ref, "ready"));
    refused(409, outOfStock(seller, ref, "b")); // too late now
    ok("ready", carry(courier, ref, "claim"));
    assertEquals(1, atCourier(ref).path("items").asInt(), "only what is in the package");
    carry(courier, ref, "pick-up"); carry(courier, ref, "deliver");
    assertEquals(0, help(o, "a").body().path("refunded").asDouble(), 0.001);
    assertTrue(help(o, "b").body().path("refunded").asDouble() > 0);
    double all = db.sql("select total - refunded from service_orders where ref = ?::uuid").param(ref).query(Double.class).single();
    assertTrue(all >= 0);
    assertEquals(START - all, balance(), 0.001);
  }

  @ParameterizedTest
  @ValueSource(strings = {"food", "express", "water", "flowers"})
  void afterAnItemIsOutOnlyTheRestComesBack(String svc) throws Exception {
    for (String end : List.of("reject", "undelivered")) {
      String ref = place(two(svc, "balance"));
      upTo("accepted", ref);
      ok("accepted", outOfStock(seller, ref, "b"));
      if (end.equals("reject")) ok("rejected", sell(seller, ref, "reject"));
      else {
        ok("ready", sell(seller, ref, "ready")); carry(courier, ref, "claim"); carry(courier, ref, "pick-up");
        ok("undelivered", undelivered(courier, ref, "nobody_home"));
      }
      assertEquals(START, balance(), 0.001, end);
    }
  }

  /** Everything the customer got for the items adds up to what they paid for them, whatever the rounding. */
  @Test
  void swipe50IsSharedOverTheItems() throws Exception {
    var o = two("express", "balance"); o.put("promoCode", "SWIPE50");
    String ref = place(o);
    upTo("accepted", ref);
    double back = outOfStock(seller, ref, "b").body().path("refunded").asDouble();
    assertEquals(42.5 - 50 * 42.5 / 192.3, back, 0.005);
    assertEquals(START - 165.30 + back, balance(), 0.001);
  }

  @Test
  void anItemOutOfACardOrDoorOrderLeavesTheBalanceAlone() throws Exception {
    for (String pay : List.of("card", "door")) {
      String ref = place(two("food", pay));
      upTo("accepted", ref);
      ok("accepted", outOfStock(seller, ref, "a"));
      assertEquals(START, balance(), 0.001);
      ok("ready", sell(seller, ref, "ready")); carry(courier, ref, "claim");
      assertEquals(pay.equals("door") ? 668.60 - 308 : 0, atCourier(ref).path("collect").asDouble(), 0.001, "less to collect");
    }
  }

  @Test
  void onlyTheStoresOwnerTakesItemsOut() throws Exception {
    String ref = place(two("express", "balance"));
    upTo("accepted", ref);
    refused(404, outOfStock(otherSeller, ref, "a"));
    refused(403, outOfStock(customer, ref, "a"));
    refused(403, outOfStock(courier, ref, "a"));
    refused(401, outOfStock(null, ref, "a"));
    assertEquals(START - TWO.get("express"), balance(), 0.001);
  }

  @Test
  void aFailedRefundLeavesTheItemIn() throws Exception {
    String ref = place(two("express", "balance"));
    upTo("accepted", ref);
    db.sql("alter table ledger_entries add constraint test_no_refunds check (category <> 'Refunds') not valid").update();
    try {
      assertTrue(outOfStock(seller, ref, "a").status() >= 400);
    } finally {
      db.sql("alter table ledger_entries drop constraint test_no_refunds").update();
    }
    assertTrue(atSeller(ref).path("lines").path(0).path("out").isNull());
    assertEquals(0, atSeller(ref).path("refunded").asDouble(), 0.001);
    assertEquals(START - TWO.get("express"), balance(), 0.001);
  }

  /** The same key is one tap sent twice; another key is a second tap. Neither pays twice. */
  @Test
  void aRepeatedTapPaysOnce() throws Exception {
    String ref = place(two("express", "balance"));
    upTo("accepted", ref);
    String out = "/api/seller/orders/" + ref + "/out-of-stock", key = UUID.randomUUID().toString();
    for (int i = 0; i < 2; i++) assertEquals(200, keyed(seller, out, "{\"line\":\"a\"}", key));
    assertEquals(409, keyed(seller, out, "{\"line\":\"a\"}", UUID.randomUUID().toString()));
    assertEquals(START - 215.30 + 149.80, balance(), 0.001);

    ok("ready", sell(seller, ref, "ready")); carry(courier, ref, "claim"); carry(courier, ref, "pick-up");
    String not = "/api/courier/orders/" + ref + "/undelivered";
    key = UUID.randomUUID().toString();
    for (int i = 0; i < 2; i++) assertEquals(200, keyed(courier, not, "{\"reason\":\"no_id\"}", key));
    assertEquals(409, keyed(courier, not, "{\"reason\":\"no_id\"}", UUID.randomUUID().toString()));
    assertEquals(START, balance(), 0.001);
  }

  int keyed(User u, String path, String body, String key) throws Exception {
    return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("Content-Type", "application/json").header("Authorization", "Bearer " + u.token())
        .header("Idempotency-Key", key).POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString()).statusCode();
  }

  @Test
  void twoItemsAtOnceNeverEmptyTheOrder() throws Exception {
    for (int i = 0; i < 10; i++) {
      String ref = place(two("express", "balance"));
      upTo("accepted", ref);
      double before = balance();
      List<Res> r = together(() -> outOfStock(seller, ref, "a"), () -> outOfStock(seller, ref, "b"));
      assertEquals(List.of(200, 409), r.stream().map(Res::status).sorted().toList());
      assertEquals(before + (r.get(0).status() == 200 ? 149.80 : 42.50), balance(), 0.001);
      ok("rejected", sell(seller, ref, "reject"));
      assertEquals(START, balance(), 0.001);
    }
  }

  @Test
  void theSameItemAtOnceAndARejectionAtOncePayOnce() throws Exception {
    for (int i = 0; i < 10; i++) {
      String ref = place(two("water", "balance"));
      upTo("accepted", ref);
      List<Res> r = together(() -> outOfStock(seller, ref, "a"), () -> outOfStock(seller, ref, "a"));
      assertEquals(List.of(200, 409), r.stream().map(Res::status).sorted().toList());
      ok("rejected", sell(seller, ref, "reject"));
      assertEquals(START, balance(), 0.001);

      String other = place(two("water", "balance"));
      upTo("accepted", other);
      together(() -> outOfStock(seller, other, "a"), () -> sell(seller, other, "reject"));
      assertEquals("rejected", status(other));
      assertEquals(START, balance(), 0.001);
    }
  }

  // ── undelivered ──

  @ParameterizedTest
  @ValueSource(strings = {"food", "express", "water", "flowers"})
  void undeliveredPaysTheRestBackOnce(String svc) throws Exception {
    var o = two(svc, "balance"); o.put("promoCode", "SWIPE50");
    String ref = place(o);
    for (String s : List.of("accepted", "ready", "claimed")) {
      switch (s) { case "accepted" -> sell(seller, ref, "accept"); case "ready" -> sell(seller, ref, "ready"); default -> carry(courier, ref, "claim"); }
      assertTrue(undelivered(courier, ref, "nobody_home").status() >= 400, s); // only once it was picked up
    }
    carry(courier, ref, "pick-up");
    refused(422, undelivered(courier, ref, "bored"));
    refused(422, call(courier, "POST", "/api/courier/orders/" + ref + "/undelivered", Map.of()));
    refused(404, undelivered(courier2, ref, "nobody_home"));
    refused(403, undelivered(seller, ref, "nobody_home"));
    refused(403, undelivered(customer, ref, "nobody_home"));
    assertEquals("picked_up", status(ref));

    Res r = undelivered(courier, ref, "wrong_address");
    ok("undelivered", r);
    for (String k : List.of("customer", "phone", "address")) assertTrue(r.body().path(k).isNull(), k);
    assertEquals(START, balance(), 0.001);
    refused(409, undelivered(courier, ref, "wrong_address"));
    refused(409, carry(courier, ref, "deliver"));
    refused(409, cancel((String) o.get("id")));
    Res help = help(o, "a");
    refused(409, help);
    assertEquals("undelivered", help.body().path("code").asString());
    assertEquals(START, balance(), 0.001);
    assertEquals("wrong_address", seen(o, ref).path("reason").asString());
    assertEquals("wrong_address", atSeller(ref).path("reason").asString());
    assertEquals("undelivered", atSeller(ref).path("status").asString());

    // unlike a rejection, the code stays used. Food's store offer beats the code, so there it was never used.
    var next = two(svc, "balance"); next.put("promoCode", "SWIPE50");
    assertEquals(svc.equals("food") ? 200 : 422, call(customer, "POST", "/api/services/orders", next).status());
  }

  @Test
  void undeliveredFoodKeepsTheCodeUsedToo() throws Exception {
    var first = burger("delivery", "balance"); first.put("promoCode", "SWIPE50");
    String ref = place(first);
    upTo("picked_up", ref);
    ok("undelivered", undelivered(courier, ref, "nobody_home"));
    var second = burger("delivery", "balance"); second.put("promoCode", "SWIPE50");
    refused(422, call(customer, "POST", "/api/services/orders", second));
  }

  @Test
  void undeliveredCollectsNothingAtTheDoor() throws Exception {
    for (String pay : List.of("door", "card")) {
      String ref = place(two("water", pay));
      upTo("picked_up", ref);
      assertEquals(pay.equals("door") ? 834 : 0, atCourier(ref).path("collect").asDouble(), 0.001);
      Res r = undelivered(courier, ref, "nobody_home");
      assertEquals(0, r.body().path("collect").asDouble(), 0.001);
      assertEquals(START, balance(), 0.001);
    }
  }

  @Test
  void deliveredAndUndeliveredAtOnceIsOneOfThem() throws Exception {
    for (int i = 0; i < 10; i++) {
      double before = balance();
      String ref = place(two("express", "balance"));
      upTo("picked_up", ref);
      List<Res> r = together(() -> carry(courier, ref, "deliver"), () -> undelivered(courier, ref, "nobody_home"));
      assertEquals(List.of(200, 409), r.stream().map(Res::status).sorted().toList());
      assertEquals(status(ref).equals("delivered") ? before - 215.30 : before, balance(), 0.001);
    }
  }

  // ── express ──

  @Test
  void theSellerSeesWhatToDoPerItemAndTheCourierTheAgeCheck() throws Exception {
    var o = two("express", "balance");
    Map<String, Object> a = line("a", "x1", 3), b = line("b", "x32", 1), c = line("c", "x10", 1);
    a.put("repl", "best"); b.put("repl", "refund");
    o.put("lines", List.of(a, b, c));
    String ref = place(o);
    JsonNode l = atSeller(ref).path("lines");
    assertEquals("best", l.path(0).path("repl").asString());
    assertEquals("refund", l.path(1).path("repl").asString());
    assertTrue(l.path(2).path("repl").isNull());
    upTo("ready", ref);
    assertTrue(find(call(courier, "GET", "/api/courier/orders/available", null).body(), ref).path("checkId").asBoolean());
    assertTrue(carry(courier, ref, "claim").body().path("checkId").asBoolean());

    String plain = place(two("express", "balance"));
    upTo("claimed", plain);
    assertFalse(atCourier(plain).path("checkId").asBoolean());

    o = two("express", "balance"); // the wine is taken out: nothing left to check
    o.put("lines", List.of(a, b));
    String dry = place(o);
    upTo("accepted", dry);
    outOfStock(seller, dry, "b"); sell(seller, dry, "ready");
    assertFalse(carry(courier, dry, "claim").body().path("checkId").asBoolean());

    a.put("repl", "pick"); // "ask me later" is gone, there is nobody to ask
    o.put("id", "X-000001");
    refused(422, call(customer, "POST", "/api/services/orders", o));
  }

  // ── water ──

  @Test
  void theDepositIsForBottlesWithoutAnEmpty() throws Exception {
    Object[][] cases = {{0, 450.0}, {1, 300.0}, {3, 0.0}};
    for (Object[] c : cases) {
      var o = two("water", "card");
      extra(o).put("empties", c[0]);
      o.put("total", 534 + (double) c[1]);
      Res r = call(customer, "POST", "/api/services/orders", o);
      assertEquals(200, r.status(), r.body().toString());
      assertEquals((double) c[1], r.body().path("deposit").asDouble(), 0.001);
      assertEquals((double) c[1], db.sql("select deposit from service_orders where ref = ?::uuid").param(r.body().path("ref").asString()).query(Double.class).single(), 0.001);
    }
    for (Object bad : List.of(4, -1, "2", 1.5)) {
      var o = two("water", "card");
      extra(o).put("empties", bad);
      Res r = call(customer, "POST", "/api/services/orders", o);
      refused(422, r);
      assertEquals("empties", r.body().path("field").asString());
    }
    // small bottles have none, and a page that does not know about it gets the new price
    var small = two("water", "card");
    small.put("lines", List.of(line("a", "w2", 2), line("b", "w3", 2)));
    refused(422, call(customer, "POST", "/api/services/orders", small)); // an empty, but no 19 L bottle
    extra(small).put("empties", 0);
    assertEquals(0, call(customer, "POST", "/api/services/orders", small).body().path("deposit").asDouble(), 0.001);
    var old = two("water", "card"); old.put("total", 534);
    assertTrue(call(customer, "POST", "/api/services/orders", old).body().path("detail").asString().contains("₺834.00"));
  }

  @Test
  void offerCodeAndMinimumDoNotLookAtTheDeposit() throws Exception {
    db.sql("update stores set offer_pct = 10, offer_min = 600 where id = 'w-erikli'").update();
    try {
      assertEquals(0, call(customer, "POST", "/api/services/orders", two("water", "card")).body().path("discount").asDouble(), 0.001); // items 534, with deposit 834
      db.sql("update stores set offer_min = 500 where id = 'w-erikli'").update();
      assertEquals(53.4, call(customer, "POST", "/api/services/orders", two("water", "card")).body().path("discount").asDouble(), 0.001);
      db.sql("update stores set offer_pct = null, offer_min = null, min = 600 where id = 'w-erikli'").update();
      refused(422, call(customer, "POST", "/api/services/orders", two("water", "card")));
    } finally {
      db.sql("update stores set offer_pct = null, offer_min = null, min = 0 where id = 'w-erikli'").update();
    }
    var o = two("water", "card"); o.put("promoCode", "SWIPE50");
    o.put("lines", List.of(line("a", "w3", 1), line("b", "w1", 1)));
    extra(o).put("empties", 0);
    Res r = call(customer, "POST", "/api/services/orders", o);
    assertEquals(50, r.body().path("promo").asDouble(), 0.001);
    assertEquals(99 + 145 + 150 - 50, r.body().path("total").asDouble(), 0.001);
  }

  @Test
  void aBottleOutOfStockTakesOnlyTheDepositItNeeded() throws Exception {
    // 1 + 2 bottles, 2 empties: one deposit. Without the first one the two empties cover the rest.
    var o = two("water", "door");
    o.put("lines", List.of(line("a", "w1", 1), line("b", "w1", 2), line("c", "w3", 1)));
    extra(o).put("empties", 2);
    String ref = place(o);
    upTo("accepted", ref);
    assertEquals(145 + 150, outOfStock(seller, ref, "a").body().path("refunded").asDouble(), 0.001);
    assertEquals(145 + 150 + 290, outOfStock(seller, ref, "b").body().path("refunded").asDouble(), 0.001);
    sell(seller, ref, "ready");
    JsonNode mine = carry(courier, ref, "claim").body();
    assertEquals(0, mine.path("empties").asInt(), "no bottle goes there, so none comes back");
    assertEquals(99, mine.path("collect").asDouble(), 0.001);
  }

  @Test
  void theCourierSeesTheEmptiesAndTheDepositToCollect() throws Exception {
    String ref = place(two("water", "door"));
    upTo("ready", ref);
    assertNull(find(call(courier, "GET", "/api/courier/orders/available", null).body(), ref).get("empties"));
    JsonNode mine = carry(courier, ref, "claim").body();
    assertEquals(1, mine.path("empties").asInt());
    assertEquals(834, mine.path("collect").asDouble(), 0.001);
  }

  // ── flowers ──

  @Test
  void flowersNeedARecipient() throws Exception {
    Object[][] cases = {{"to", "A", "fTo"}, {"to", null, "fTo"}, {"ph", "12345", "fPh"}, {"ph", null, "fPh"}, {"ad", "Moda", "fAd"}, {"ad", null, "fAd"}, {"msg", "m".repeat(201), "fMsg"}};
    for (Object[] c : cases) {
      var o = two("flowers", "balance");
      extra(o).put((String) c[0], c[1]);
      Res r = call(customer, "POST", "/api/services/orders", o);
      refused(422, r);
      assertEquals(c[2], r.body().path("field").asString());
    }
    var none = two("flowers", "balance"); none.remove("extra");
    refused(422, call(customer, "POST", "/api/services/orders", none));
    assertEquals(START, balance(), 0.001);
  }

  @Test
  void theCourierGetsTheRecipientAndNotTheSender() throws Exception {
    db.sql("update users set display_name = 'Zerrin Gizli' where id = ?").param(customer.id()).update();
    String ref = place(two("flowers", "balance"));
    assertEquals("Zerrin Gizli", atSeller(ref).path("customer").asString());
    assertEquals("Happy birthday!", atSeller(ref).path("cardMessage").asString());
    String all = atSeller(ref).toString();
    for (String s : List.of("Alıcı", "0532", "Bağdat")) assertFalse(all.contains(s), "the seller does not need " + s);
    upTo("ready", ref);
    JsonNode free = find(call(courier, "GET", "/api/courier/orders/available", null).body(), ref);
    JsonNode mine = carry(courier, ref, "claim").body();
    assertEquals("Ayşe Alıcı", mine.path("customer").asString());
    assertEquals("0532 123 45 67", mine.path("phone").asString());
    assertEquals("Bağdat Caddesi 210, Suadiye", mine.path("address").asString());
    String lost = carry(courier2, ref, "claim").body().toString(), back = carry(courier, ref, "release").body().toString();
    carry(courier, ref, "claim"); carry(courier, ref, "pick-up");
    String over = carry(courier, ref, "deliver").body().toString();
    for (String s : List.of(free.toString(), lost, back, over)) assertFalse(s.contains("Alıcı") || s.contains("0532") || s.contains("Bağdat"), s);
    for (String s : List.of(free.toString(), mine.toString(), lost, back, over)) assertFalse(s.contains("Zerrin") || s.contains("Happy birthday"), s);
  }

  /** Every answer the sellers and couriers can get about an anonymous order, the refused ones too, without the sender's name. */
  @Test
  void theSenderOfAnonymousFlowersIsInNoAnswer() throws Exception {
    db.sql("update users set display_name = 'Nermin Saklı', email = ? where id = ?").params("nermin-" + UUID.randomUUID() + "@example.com", customer.id()).update();
    for (String end : List.of("deliver", "undelivered", "reject", "cancel")) {
      var o = two("flowers", "balance");
      extra(o).put("anon", true);
      String ref = place(o);
      int before = 0;
      for (String s : List.of("start", "accept", "out-of-stock", "ready", "claim", "release", "claim", "pick-up", "end")) {
        switch (s) {
          case "start" -> { if (end.equals("cancel")) assertEquals(200, cancel((String) o.get("id")).status()); }
          case "accept", "ready" -> nameless(sell(seller, ref, s));
          case "out-of-stock" -> { nameless(outOfStock(seller, ref, "a")); if (end.equals("reject")) nameless(sell(seller, ref, "reject")); }
          case "end" -> { if (end.equals("undelivered")) nameless(undelivered(courier, ref, "nobody_home")); if (end.equals("deliver")) nameless(carry(courier, ref, "deliver")); }
          default -> nameless(carry(courier, ref, s));
        }
        // lists, and every step at the wrong time or by the wrong person
        for (String p : List.of("/api/seller/orders", "/api/seller/orders?status=" + status(ref), "/api/seller/orders?status=nope")) nameless(call(seller, "GET", p, null));
        for (User u : List.of(courier, courier2)) for (String p : List.of("/api/courier/orders", "/api/courier/orders/available")) nameless(call(u, "GET", p, null));
        nameless(sell(seller, ref, "hand-over"));
        nameless(call(seller, "POST", "/api/seller/orders/" + ref + "/reject", Map.of("reason", "")));
        nameless(outOfStock(seller, ref, "nope"));
        nameless(undelivered(courier, ref, "nope"));
        for (String a : List.of("release", "pick-up", "deliver")) nameless(carry(courier2, ref, a));
        for (String a : List.of("accept", "reject", "ready")) { nameless(sell(otherSeller, ref, a)); nameless(sell(courier, ref, a)); }
        nameless(call(seller, "GET", "/api/services/orders/" + o.get("id"), null));
        nameless(call(courier, "GET", "/api/services/orders/" + o.get("id"), null));
        before++;
      }
      assertEquals(9, before);
      assertNotNull(atSeller(ref));
      assertTrue(atSeller(ref).path("anonymous").asBoolean());
      assertTrue(atSeller(ref).path("customer").isNull());
      if (!end.equals("cancel") && !end.equals("reject")) {
        nameless(carry(courier, ref, "pick-up")); nameless(sell(seller, ref, "accept")); // the order is over
      }
    }
  }

  void nameless(Res r) {
    String s = r.body().toString();
    for (String w : List.of("Nermin", "Saklı", "nermin", customer.id().toString())) assertFalse(s.contains(w), s);
  }

  @Test
  void theAddressCanChangeUntilTheCourierHasTheFlowers() throws Exception {
    var o = two("flowers", "balance");
    String ref = place(o), path = "/api/services/orders/" + o.get("id") + "/address";
    var to = Map.of("address", "Moda Caddesi 41, flat 6");
    assertEquals("Moda Caddesi 41, flat 6", call(customer, "POST", path, to).body().path("address").asString());
    Res bad = call(customer, "POST", path, Map.of("address", "Moda"));
    refused(422, bad);
    assertEquals("address", bad.body().path("field").asString());
    refused(422, call(customer, "POST", path, Map.of("address", "a".repeat(301))));
    refused(404, call(courier, "POST", path, to));
    upTo("claimed", ref);
    assertEquals(200, call(customer, "POST", path, Map.of("address", "Bahariye Caddesi 9, Kadıköy")).status());
    assertEquals("Bahariye Caddesi 9, Kadıköy", atCourier(ref).path("address").asString());
    assertEquals("Bahariye Caddesi 9, Kadıköy", seen(o, ref).path("address").asString());
    carry(courier, ref, "pick-up");
    refused(409, call(customer, "POST", path, to));
    assertEquals("Bahariye Caddesi 9, Kadıköy", atCourier(ref).path("address").asString());
    var water = two("water", "card");
    place(water);
    refused(409, call(customer, "POST", "/api/services/orders/" + water.get("id") + "/address", to));
  }

  /** Whoever is first: the address the customer was told about is the one the courier drives to. */
  @Test
  void changingTheAddressAndPickingUpAtOnce() throws Exception {
    for (int i = 0; i < 10; i++) {
      var o = two("flowers", "card");
      String ref = place(o), path = "/api/services/orders/" + o.get("id") + "/address";
      upTo("claimed", ref);
      List<Res> r = together(() -> call(customer, "POST", path, Map.of("address", "Moda Caddesi 41, flat 6")), () -> carry(courier, ref, "pick-up"));
      assertEquals(200, r.get(1).status());
      assertEquals(r.get(0).status() == 200 ? "Moda Caddesi 41, flat 6" : "Bağdat Caddesi 210, Suadiye", atCourier(ref).path("address").asString());
      if (r.get(0).status() == 200) assertEquals("Moda Caddesi 41, flat 6", r.get(1).body().path("address").asString());
      else refused(409, r.get(0));
    }
  }
}
