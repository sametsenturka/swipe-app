package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.support.TransactionTemplate;

/** V23: an order takes its items out of stock, cancelling and rejecting puts them back, and nobody buys what is not there. */
class StockTest extends OrderFlowBase {
  @Autowired TransactionTemplate tx;

  @BeforeEach
  void full() { db.sql("update items set stock = 100, sold_out = false where id in ('f1', 'f4', 'x1', 'x10')").update(); }

  int stock(String item) { return db.sql("select stock from items where id = ?").param(item).query(Integer.class).single(); }

  void set(String item, int left) { db.sql("update items set stock = ? where id = ?").params(left, item).update(); }

  Res order(Map<String, Object> o) throws Exception { return call(customer, "POST", "/api/services/orders", o); }

  Map<String, Object> burgers(int q) {
    var o = new HashMap<>(burger("delivery", "balance"));
    o.put("lines", List.of(Map.of("k", "a", "item", "f1", "q", q, "opts", Map.of("Side", "Fries"))));
    return o;
  }

  @Test
  void anItemSetToZeroWithSqlCanNotBeBought() throws Exception {
    set("f1", 0);
    double before = balance();
    Res r = order(burgers(1));
    refused(422, r);
    assertTrue(r.body().toString().contains("Smash burger is sold out."), r.body().toString());
    assertEquals(before, balance());
    assertEquals(0, db.sql("select count(*) from service_orders where user_id = ?").param(customer.id()).query(Long.class).single());
    set("f1", 1);
    place(burgers(1));
    assertEquals(0, stock("f1"));
  }

  @Test
  void noMoreThanThereIs() throws Exception {
    set("f1", 3);
    Res r = order(burgers(4));
    refused(422, r);
    assertTrue(r.body().toString().contains("Only 3 of Smash burger left."), r.body().toString());
    var twoLines = new HashMap<>(burgers(1)); // the same item in two lines counts together
    twoLines.put("lines", List.of(line("a", "f1", 2), Map.of("k", "b", "item", "f1", "q", 2, "opts", Map.of("Side", "Fries"))));
    refused(422, order(twoLines));
    assertEquals(3, stock("f1"));
  }

  @Test
  void cancellingAndRejectingPutItBack() throws Exception {
    var o = burgers(2);
    place(o);
    assertEquals(98, stock("f1"));
    assertEquals(200, cancel((String) o.get("id")).status());
    assertEquals(100, stock("f1"));
    refused(409, cancel((String) o.get("id"))); // once
    assertEquals(100, stock("f1"));
    String ref = place(burgers(3));
    ok("accepted", sell(seller, ref, "accept"));
    assertEquals(97, stock("f1"));
    ok("rejected", sell(seller, ref, "reject"));
    assertEquals(100, stock("f1"));
  }

  @Test
  void aDeliveredOrderKeepsWhatItTook() throws Exception {
    String ref = place(burgers(1));
    upTo("delivered", ref);
    assertEquals(99, stock("f1"));
  }

  @Test
  void whatTheStoreDidNotHaveDoesNotComeBack() throws Exception {
    String ref = place(two("express", "balance"));
    assertEquals(98, stock("x1"));
    ok("accepted", sell(seller, ref, "accept"));
    assertEquals(200, outOfStock(seller, ref, "a").status());
    ok("rejected", sell(seller, ref, "reject"));
    assertEquals(98, stock("x1"));
    assertEquals(100, stock("x10"));
  }

  @Test
  void onlyOneOfTwoCustomersGetsTheLastOne() throws Exception {
    User other = user("customer");
    for (int i = 0; i < 5; i++) {
      set("f1", 1);
      var a = burgers(1); var b = burgers(1);
      var both = together(() -> order(a), () -> call(other, "POST", "/api/services/orders", b));
      assertEquals(List.of(200, 422), both.stream().map(Res::status).sorted().toList());
      assertEquals(0, stock("f1"));
    }
  }

  @Test
  void theDatabaseRefusesByItself() throws Exception {
    assertThrows(DataIntegrityViolationException.class, () -> set("f1", -1));
    var o = burgers(1);
    place(o);
    set("f1", 1);
    String add = "insert into service_order_lines (user_id, order_id, line_key, item_id, qty, unit_price) values (?, ?, 'z', 'f1', ?, 1)";
    var e = assertThrows(DataIntegrityViolationException.class, () -> db.sql(add).params(customer.id(), o.get("id"), 2).update());
    assertTrue(e.getMessage().contains("fewer than 2 left"), e.getMessage());
    assertEquals(1, stock("f1"));
    tx.executeWithoutResult(s -> { // sample history takes nothing
      db.sql("select set_config('swipe.edit_history', 'on', true)").query(String.class).single();
      db.sql(add).params(customer.id(), o.get("id"), 5).update();
    });
    assertEquals(1, stock("f1"));
  }

  @Test
  void anAccountWithOrdersCanStillBeDeleted() throws Exception {
    place(burgers(1));
    db.sql("delete from users where id = ?").param(customer.id()).update();
    assertEquals(99, stock("f1"));
  }

  @Test
  void theCatalogueSaysWhatIsLeft() throws Exception {
    set("f1", 0);
    set("f4", 4);
    db.sql("update items set sold_out = true where id = 'x1'").update();
    var left = call(null, "GET", "/api/catalog/stock", null).body();
    assertEquals(0, left.path("f1").asInt(-1));
    assertEquals(4, left.path("f4").asInt());
    assertEquals(0, left.path("x1").asInt(-1));
    for (var i : call(null, "GET", "/api/catalog/services", null).body().path("items")) {
      if ("f1".equals(i.path("id").asString())) assertEquals(1, i.path("out").asInt());
      if ("f4".equals(i.path("id").asString())) { assertEquals(4, i.path("stock").asInt()); assertTrue(i.path("out").isMissingNode()); }
    }
  }
}
