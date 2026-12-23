package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;

/** Market: one basket and one payment, a package per seller. And the two corrections of what help and out of stock pay back. */
class MarketOrderFlowTest extends OrderFlowBase {
  @Autowired TransactionTemplate tx;

  /** seller has Northwind Audio (m1, m2) and Kadıköy Textile (m3); otherSeller has Peak Sports (m4, m7). */
  @BeforeEach
  void sellers() {
    db.sql("update market_sellers set owner_id = null").update();
    for (String s : List.of("nw", "ka")) sells(s, seller);
    sells("sp", otherSeller);
  }

  void sells(String id, User u) { db.sql("update market_sellers set owner_id = ? where id = ?").params(u.id(), id).update(); }

  static final Map<String, Object> SHIRT = Map.of("Size", "M", "Colour", "Navy");

  Map<String, Object> shirt(String key) { var l = line(key, "m3", 1); l.put("opts", SHIRT); return l; }

  Map<String, Object> market(String pay, List<Map<String, Object>> lines) {
    return new HashMap<>(Map.of("id", "M-" + (100000 + no++), "store", "m-market", "mode", "delivery", "tip", 0, "pay", pay, "address", "Moda Caddesi 5, Kadıköy", "lines", lines));
  }

  /** Charger 449 of nw, yoga mat 690 of sp: 449 + 49.99 shipping and 690. */
  Map<String, Object> mixed(String pay) { return market(pay, List.of(line("a", "m2", 1), line("b", "m7", 1))); }

  static final double NW = 498.99, SP = 690, BOTH = NW + SP;

  JsonNode buy(Map<String, Object> order) throws Exception {
    Res r = call(customer, "POST", "/api/services/orders", order);
    assertEquals(200, r.status(), r.body().toString());
    return r.body();
  }

  static String ref(JsonNode bought, int i) { return bought.path("packages").get(i).path("ref").asString(); }

  static String id(JsonNode bought, int i) { return bought.path("packages").get(i).path("id").asString(); }

  JsonNode mine(String id) throws Exception { return call(customer, "GET", "/api/services/orders/" + id, null).body(); }

  long count(String sql, Object... p) { return db.sql(sql).params(List.of(p)).query(Long.class).single(); }

  void adds() {
    assertEquals(0, count("select count(*) from accounts a where a.balance <> coalesce((select sum(amount) from ledger_entries e where e.account_id = a.id), 0)"));
  }

  // ── dividing ──

  @Test
  void aMixedBasketIsOnePaymentAndAPackagePerSeller() throws Exception {
    var order = mixed("balance");
    JsonNode b = buy(order);
    assertEquals(2, b.path("packages").size());
    assertEquals(BOTH, b.path("total").asDouble(), 0.001);
    assertEquals(order.get("id"), id(b, 0));
    assertTrue(id(b, 1).matches("M-\\d{6}"));
    assertNotEquals(id(b, 0), id(b, 1));
    assertEquals(START - BOTH, balance(), 0.001);

    JsonNode one = mine(id(b, 0)), two = mine(id(b, 1));
    assertEquals("Northwind Audio", one.path("title").asString());
    assertEquals("nw", one.path("seller").asString());
    assertEquals(NW, one.path("total").asDouble(), 0.001);
    assertEquals("Peak Sports", two.path("title").asString());
    assertEquals(SP, two.path("total").asDouble(), 0.001);
    assertEquals(b.path("group").asString(), one.path("group").asString());
    assertEquals(one.path("group"), two.path("group"));
    assertEquals(List.of("customer placed"), history(ref(b, 1)));
    assertEquals("Moda Caddesi 5, Kadıköy", db.sql("select address from service_orders where ref = ?::uuid").param(ref(b, 1)).query(String.class).single());

    var paid = db.sql("select e.merchant, e.amount from ledger_entries e where e.ref_type = 'service_order_group' and e.ref_id = ?").param(b.path("group").asString())
        .query((rs, i) -> rs.getString(1) + " " + rs.getBigDecimal(2).setScale(2)).list();
    assertEquals(List.of("swipe market · 2 sellers -1188.99"), paid, "one payment");
  }

  @Test
  void swipe50IsDividedToTheKurus() throws Exception {
    var order = market("balance", List.of(shirt("a"), line("b", "m2", 1)));
    order.put("promoCode", "SWIPE50");
    order.put("total", 797.98);
    JsonNode b = buy(order);
    assertEquals(List.of("19.99", "30.01"), db.sql("select promo::text from service_orders where group_id = ?::uuid order by promo").param(b.path("group").asString()).query(String.class).list());
    assertEquals("797.98", db.sql("select sum(total)::text from service_orders where group_id = ?::uuid").param(b.path("group").asString()).query(String.class).single());
    assertEquals(START - 797.98, balance(), 0.001);
    // rejecting all of them pays back all of it, and frees the code only then
    ok("rejected", sell(seller, ref(b, 0), "reject"));
    var again = mixed("balance"); again.put("promoCode", "SWIPE50");
    refused(422, call(customer, "POST", "/api/services/orders", again));
    ok("rejected", sell(seller, ref(b, 1), "reject"));
    assertEquals(START, balance(), 0.001);
    assertEquals(BOTH - 50, buy(again).path("total").asDouble(), 0.001);
  }

  @Test
  void withoutEnoughBalanceThereIsNoPackageAtAll() throws Exception {
    // one package would fit, both do not
    var order = market("balance", List.of(line("a", "m2", 1), line("b", "m7", 18)));
    Res r = call(customer, "POST", "/api/services/orders", order);
    refused(422, r);
    assertEquals("pay", r.body().path("field").asString());
    assertEquals(0, count("select count(*) from service_orders where user_id = ?", customer.id()));
    assertEquals(0, count("select count(*) from order_events where actor_id = ?", customer.id()));
    assertEquals(START, balance(), 0.001);
  }

  // ── each package on its own ──

  @Test
  void aRejectionLeavesTheOtherPackageAlone() throws Exception {
    JsonNode b = buy(mixed("balance"));
    ok("accepted", sell(otherSeller, ref(b, 1), "accept"));
    ok("rejected", sell(seller, ref(b, 0), "reject"));
    assertEquals(START - SP, balance(), 0.001);
    assertEquals("rejected", mine(id(b, 0)).path("status").asString());
    assertEquals("Out of buns", mine(id(b, 0)).path("reason").asString());
    assertEquals("accepted", mine(id(b, 1)).path("status").asString());
    ok("ready", sell(otherSeller, ref(b, 1), "ready"));
    ok("ready", carry(courier, ref(b, 1), "claim"));
    ok("picked_up", carry(courier, ref(b, 1), "pick-up"));
    ok("delivered", carry(courier, ref(b, 1), "deliver"));
    assertEquals(START - SP, balance(), 0.001);
    adds();
  }

  @Test
  void theCustomerCancelsOnePackageAndHelpWaitsForDelivery() throws Exception {
    JsonNode b = buy(mixed("balance"));
    assertEquals(NW, cancel(id(b, 0)).body().path("refunded").asDouble(), 0.001);
    refused(409, sell(seller, ref(b, 0), "accept"));
    refused(409, help(Map.of("id", id(b, 1)), "b"));
    ok("accepted", sell(otherSeller, ref(b, 1), "accept"));
    refused(409, cancel(id(b, 1)));
    ok("ready", sell(otherSeller, ref(b, 1), "ready"));
    for (String s : List.of("claim", "pick-up", "deliver")) carry(courier, ref(b, 1), s);
    refused(422, help(Map.of("id", id(b, 1)), "a")); // that item is in the other package
    assertEquals(690, help(Map.of("id", id(b, 1)), "b").body().path("refunded").asDouble(), 0.001);
    assertEquals(START, balance(), 0.001);
  }

  @Test
  void outOfStockAndUndeliveredPayBackThePackagesShareOfTheCode() throws Exception {
    // nw: charger 449 and earbuds 1899, free shipping; ka: shirt 299 + 49.99. 50 off 2647 is 44.35 and 5.65.
    var earbuds = line("b", "m1", 1); earbuds.put("opts", Map.of("Colour", "Black"));
    var order = market("balance", List.of(line("a", "m2", 1), earbuds, shirt("c"))); order.put("promoCode", "SWIPE50");
    JsonNode b = buy(order);
    assertEquals(2646.99, b.path("total").asDouble(), 0.001);
    String nw = ref(b, 0);
    ok("accepted", sell(seller, nw, "accept"));
    double back = outOfStock(seller, nw, "a").body().path("refunded").asDouble();
    assertEquals(449 - 44.35 * 449 / 2348, back, 0.005);
    refused(409, outOfStock(seller, nw, "b"));
    refused(422, outOfStock(seller, nw, "c"));
    sell(seller, nw, "ready"); carry(courier, nw, "claim"); carry(courier, nw, "pick-up");
    ok("undelivered", undelivered(courier, nw, "nobody_home"));
    assertEquals(START - (299 + 49.99 - 5.65), balance(), 0.001);
    adds();
  }

  // ── who sees what ──

  @Test
  void aSellerSeesOnlyTheirOwnPackage() throws Exception {
    JsonNode b = buy(mixed("card"));
    own("m-market", courier2); // whoever owns the market itself gets no packages with it
    db.sql("update users set role = 'seller' where id = ?").param(courier2.id()).update();
    assertEquals(0, call(courier2, "GET", "/api/seller/orders", null).body().size());

    Res list = call(seller, "GET", "/api/seller/orders", null);
    JsonNode own = find(list.body(), ref(b, 0));
    assertNull(find(list.body(), ref(b, 1)));
    assertEquals(1, own.path("lines").size());
    assertEquals("Phone charger 30 W", own.path("lines").get(0).path("name").asString());
    assertEquals(NW, own.path("total").asDouble(), 0.001);
    assertEquals("Northwind Audio", own.path("title").asString());
    // nothing tells that there is another package
    String all = list.body().toString();
    for (String s : List.of("group", b.path("group").asString(), id(b, 1), "Peak Sports", "m7")) assertFalse(all.contains(s), s);

    for (String s : List.of("accept", "ready", "reject", "hand-over")) refused(404, sell(seller, ref(b, 1), s));
    refused(404, outOfStock(seller, ref(b, 1), "b"));
    refused(403, call(customer, "GET", "/api/seller/orders", null));
    assertEquals("placed", status(ref(b, 1)));
    db.sql("update stores set owner_id = null where id = 'm-market'").update();
  }

  @Test
  void aPackageNobodySellsStaysPlaced() throws Exception {
    JsonNode b = buy(market("balance", List.of(line("a", "m8", 1)))); // Kitapçı has no owner here
    for (User u : List.of(seller, otherSeller)) refused(404, sell(u, ref(b, 0), "accept"));
    assertEquals(200, cancel(id(b, 0)).status());
    assertEquals(START, balance(), 0.001);
  }

  @Test
  void theCourierCollectsAtTheSellerAndHasTheAddressOnlyOfTheirPackage() throws Exception {
    JsonNode b = buy(mixed("balance"));
    ok("accepted", sell(seller, ref(b, 0), "accept")); ok("ready", sell(seller, ref(b, 0), "ready"));
    JsonNode free = find(call(courier, "GET", "/api/courier/orders/available", null).body(), ref(b, 0));
    assertEquals("Söğütlüçeşme Caddesi 44, Kadıköy", free.path("storeAddress").asString());
    assertNull(free.get("address"));
    JsonNode taken = carry(courier, ref(b, 0), "claim").body();
    assertEquals("Moda Caddesi 5, Kadıköy", taken.path("address").asString());
    assertNull(taken.get("group"));
    refused(409, carry(courier2, ref(b, 0), "claim"));
    refused(409, carry(courier, ref(b, 1), "claim")); // still at its seller
  }

  // ── at the same moment ──

  @Test
  void theSameBasketTwiceIsOnePurchase() throws Exception {
    for (int n = 0; n < 5; n++) {
      double before = balance();
      var order = mixed("balance");
      var other = market("balance", List.of(line("a", "m2", 1))); other.put("id", order.get("id")); // also when the basket is another one
      var second = n % 2 == 0 ? order : other;
      var r = together(() -> call(customer, "POST", "/api/services/orders", order), () -> call(customer, "POST", "/api/services/orders", second));
      assertEquals(List.of(200, 409), r.stream().map(Res::status).sorted().toList(), r.toString());
      Res won = r.stream().filter(x -> x.status() == 200).findFirst().orElseThrow();
      assertEquals("duplicate", r.stream().filter(x -> x.status() == 409).findFirst().orElseThrow().body().path("code").asString());
      assertEquals(before - won.body().path("total").asDouble(), balance(), 0.001);
      for (JsonNode p : won.body().path("packages")) cancel(p.path("id").asString());
    }
  }

  Res keyed(String path, Object body, String key) throws Exception {
    HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("Content-Type", "application/json")
        .header("Authorization", "Bearer " + customer.token()).header("Idempotency-Key", key)
        .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
    return new Res(r.statusCode(), json.readTree(r.body()));
  }

  @Test
  void aRepeatWithTheSameKeyGetsTheSamePackages() throws Exception {
    var order = mixed("balance");
    Res a = keyed("/api/services/orders", order, "tap-" + order.get("id")), b = keyed("/api/services/orders", order, "tap-" + order.get("id"));
    assertEquals(200, a.status(), a.body().toString());
    assertEquals(a.body(), b.body());
    assertEquals(START - BOTH, balance(), 0.001);
    assertEquals(2, count("select count(*) from service_orders where user_id = ?", customer.id()));
  }

  @Test
  void swipe50IsUsedOnceByTwoBasketsAtOnce() throws Exception {
    for (String svc : List.of("market", "express")) {
      Map<String, Object> a = svc.equals("market") ? mixed("card") : two(svc, "card"), b = svc.equals("market") ? mixed("card") : two(svc, "card");
      a.put("promoCode", "SWIPE50"); b.put("promoCode", "SWIPE50");
      var r = together(() -> call(customer, "POST", "/api/services/orders", a), () -> call(customer, "POST", "/api/services/orders", b));
      assertEquals(List.of(200, 422), r.stream().map(Res::status).sorted().toList(), svc + r);
    }
  }

  /** Placing locks the customer first, cancel and reject an order first. None may wait for the other in a circle. */
  @Test
  void placingWhileCancellingOrRejectingNeverLocksUp() throws Exception {
    for (int n = 0; n < 15; n++) {
      JsonNode old = buy(mixed("balance"));
      var next = mixed("balance");
      long t = System.nanoTime();
      var place = CompletableFuture.supplyAsync(() -> quiet(() -> call(customer, "POST", "/api/services/orders", next)));
      var r = together(() -> cancel(id(old, 0)), () -> sell(otherSeller, ref(old, 1), "reject"));
      Res placed = place.get(20, TimeUnit.SECONDS);
      assertEquals(200, placed.status(), placed.body().toString());
      for (Res x : r) assertEquals(200, x.status(), x.body().toString());
      assertTrue(System.nanoTime() - t < 5_000_000_000L, "nobody waited for a lock to time out");
      assertEquals(START - BOTH, balance(), 0.001);
      // and the same package cancelled and rejected at once is paid back once
      var both = together(() -> cancel(id(placed.body(), 0)), () -> sell(seller, ref(placed.body(), 0), "reject"));
      assertEquals(List.of(200, 409), both.stream().map(Res::status).sorted().toList());
      cancel(id(placed.body(), 1));
      assertEquals(START, balance(), 0.001);
    }
    adds();
  }

  static Res quiet(java.util.concurrent.Callable<Res> c) { try { return c.call(); } catch (Exception e) { throw new IllegalStateException(e); } }

  /** While a basket is being placed, rows that only point at the customer (an idempotency key, an order event) do not wait. */
  @Test
  void theCustomersLockLeavesOtherWorkAlone() throws Exception {
    var flowers = two("flowers", "card");
    place(flowers);
    CompletableFuture<Res> placing = tx.execute(s -> {
      db.sql("select id from accounts where user_id = ? for update").param(customer.id()).query(Long.class).list(); // the payment has to wait for this
      var p = CompletableFuture.supplyAsync(() -> quiet(() -> call(customer, "POST", "/api/services/orders", mixed("balance"))));
      try {
        for (int i = 0; i < 100 && count("select count(*) from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and query like '%accounts%'") == 0; i++) Thread.sleep(50);
        assertFalse(p.isDone());
        Res r = CompletableFuture.supplyAsync(() -> quiet(() -> keyed("/api/services/orders/" + flowers.get("id") + "/address", Map.of("address", "Bağdat Caddesi 99, Suadiye"), "addr-1"))).get(5, TimeUnit.SECONDS);
        assertEquals(200, r.status(), r.body().toString());
        assertFalse(p.isDone(), "the basket was still being placed");
      } catch (Exception e) { throw new IllegalStateException(e); }
      return p;
    });
    assertEquals(200, placing.get(20, TimeUnit.SECONDS).status());
  }

  // ── what help and out of stock pay back ──

  Res help(Map<String, Object> order, String kind, String line) throws Exception {
    return call(customer, "POST", "/api/services/orders/" + order.get("id") + "/refund", Map.of("kind", kind, "lines", List.of(line)));
  }

  @Test
  void helpTakesTheCodesShareOff() throws Exception {
    var o = two("express", "balance"); o.put("promoCode", "SWIPE50"); // 149.80 and 42.50
    upTo("delivered", place(o));
    double b = help(o, "missing", "b").body().path("refunded").asDouble(), a = help(o, "damaged", "a").body().path("refunded").asDouble();
    assertEquals(42.5 - 50 * 42.5 / 192.3, b, 0.005);
    assertEquals(192.3 - 50, a + b, 0.011);
    assertEquals(START - 165.30 + a + b, balance(), 0.001);

    JsonNode m = buy(withCode(mixed("balance")));
    ok("accepted", sell(seller, ref(m, 0), "accept")); ok("ready", sell(seller, ref(m, 0), "ready"));
    for (String s : List.of("claim", "pick-up", "deliver")) carry(courier, ref(m, 0), s);
    double promo = m.path("packages").get(0).path("promo").asDouble();
    assertEquals(449 - promo, help(Map.of("id", id(m, 0)), "missing", "a").body().path("refunded").asDouble(), 0.001);
    // the shipping is all that is left of this package, and late pays that back
    assertEquals(49.99, call(customer, "POST", "/api/services/orders/" + id(m, 0) + "/refund", Map.of("kind", "late")).body().path("refunded").asDouble(), 0.001);
  }

  static Map<String, Object> withCode(Map<String, Object> o) { o.put("promoCode", "SWIPE50"); return o; }

  /** Three lines of bottles, 1 + 1 + 1, and empties for some of them. */
  Map<String, Object> bottles(int empties) {
    var o = two("water", "balance");
    o.put("lines", List.of(line("a", "w1", 1), line("b", "w1", 1), line("c", "w1", 1)));
    extra(o).put("empties", empties);
    return o;
  }

  @Test
  void aMissingBottleBringsItsDepositBack() throws Exception {
    var o = bottles(1); // two deposits
    upTo("delivered", place(o));
    assertEquals(145, help(o, "damaged", "a").body().path("refunded").asDouble(), 0.001, "a damaged bottle is still there");
    assertEquals(295, help(o, "missing", "b").body().path("refunded").asDouble(), 0.001);
    assertEquals(0, help(o, "missing", "b").body().path("refunded").asDouble(), 0.001);
    assertEquals(295, help(o, "missing", "c").body().path("refunded").asDouble(), 0.001);
    assertEquals(START, balance(), 0.001);

    var given = bottles(3); // every bottle had an empty: no deposit was paid
    upTo("delivered", place(given));
    assertEquals(145, help(given, "missing", "a").body().path("refunded").asDouble(), 0.001);
  }

  @Test
  void helpAfterOutOfStockCountsTheDepositOnce() throws Exception {
    var o = bottles(1);
    String ref = place(o);
    upTo("accepted", ref);
    assertEquals(295, outOfStock(seller, ref, "a").body().path("refunded").asDouble(), 0.001);
    sell(seller, ref, "ready");
    for (String s : List.of("claim", "pick-up", "deliver")) carry(courier, ref, s);
    assertEquals(295, help(o, "missing", "b").body().path("refunded").asDouble(), 0.001);
    assertEquals(145, help(o, "missing", "c").body().path("refunded").asDouble(), 0.001, "both deposits are back already");
    assertEquals(START, balance(), 0.001);
  }

  /** A water order from before V8: the bottles have no empties, but no deposit was paid. */
  @Test
  void noDepositGoesBackThatWasNotPaid() throws Exception {
    for (boolean out : new boolean[] {true, false}) {
      double before = balance();
      var o = bottles(0);
      String ref = place(o);
      db.sql("update service_orders set total = total - deposit, deposit = 0 where ref = ?::uuid").param(ref).update();
      double paid = 3 * 145 + 450;
      upTo("accepted", ref);
      if (out) assertEquals(145, outOfStock(seller, ref, "a").body().path("refunded").asDouble(), 0.001);
      sell(seller, ref, "ready");
      for (String s : List.of("claim", "pick-up", "deliver")) carry(courier, ref, s);
      assertEquals(145, help(o, "missing", "b").body().path("refunded").asDouble(), 0.001);
      assertEquals(before - paid + 145 * (out ? 2 : 1), balance(), 0.001);
    }
  }
}
