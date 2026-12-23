package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;

/** V7 to V10 on a database that already has orders. Works in a schema of its own inside swipe_test and removes it. */
@SpringBootTest
@ActiveProfiles("test")
class OrderFlowMigrationTest {
  @Autowired DataSource source;
  @Autowired JdbcClient db;

  Flyway to(String version) {
    return Flyway.configure().dataSource(source).schemas("v7_check").locations("classpath:db/migration").target(version).cleanDisabled(false).load();
  }

  void order(UUID user, String id, String svc, String status, String sched, int daysAgo) {
    db.sql("""
        insert into v7_check.service_orders (user_id, id, svc, title, mode, pay, subtotal, total, status, scheduled, stage_ms, placed_at)
        values (?, ?, ?, 'Old', 'delivery', 'card', 100, 100, ?, ?, 18000, now() - make_interval(days => ?))""")
        .params(user, id, svc, status, sched, daysAgo).update();
  }

  String status(String id) { return db.sql("select status from v7_check.service_orders where id = ?").param(id).query(String.class).single(); }

  @Test
  void oldFoodOrdersAreClosedExceptRecentPlannedOnes() {
    to("6").clean();
    try {
      to("6").migrate();
      UUID user = UUID.randomUUID();
      db.sql("insert into v7_check.users (id) values (?)").param(user).update();
      order(user, "F-1", "food", "placed", null, 0);
      order(user, "F-2", "food", "placed", "1-19", 1);
      order(user, "F-3", "food", "placed", "1-19", 3);
      order(user, "F-4", "food", "placed", "", 1);
      order(user, "F-5", "food", "cancelled", null, 1);
      order(user, "X-1", "express", "placed", null, 30);
      order(user, "R-1", "ride", "placed", "1-19", 30);
      to("7").migrate();
      assertEquals("delivered", status("F-1"));
      assertEquals("placed", status("F-2"), "planned and recent");
      assertEquals("delivered", status("F-3"), "planned, but more than 2 days ago");
      assertEquals("delivered", status("F-4"));
      assertEquals("cancelled", status("F-5"));
      assertEquals("placed", status("X-1"));
      assertEquals("placed", status("R-1"));
      assertEquals(7, db.sql("select count(distinct ref) from v7_check.service_orders").query(Long.class).single());
      assertEquals(3, db.sql("select count(*) from v7_check.order_events where to_status = 'delivered' and actor_role = 'system'").query(Long.class).single());
      assertEquals("customer", db.sql("select role from v7_check.users").query(String.class).single());
    } finally {
      db.sql("drop schema if exists v7_check cascade").update();
    }
  }

  void gift(UUID user, String id, String status, String sched, int daysAgo, boolean anon) {
    order(user, id, "flowers", status, sched, daysAgo);
    db.sql("""
        update v7_check.service_orders set address = 'Home, the sender''s', extra = jsonb_build_object('to', 'Ayşe Alıcı', 'ph', '0532 123 45 67',
          'ad', 'Bağdat Caddesi 210, Suadiye', 'msg', 'Happy birthday!', 'anon', ?) where id = ?""").params(anon, id).update();
  }

  String text(String column, String id) { return db.sql("select " + column + "::text from v7_check.service_orders where id = ?").param(id).query((rs, i) -> rs.getString(1)).list().get(0); }

  @Test
  void v8ClosesOldExpressWaterAndFlowersOrders() {
    to("7").clean();
    try {
      to("7").migrate();
      UUID user = UUID.randomUUID();
      db.sql("insert into v7_check.users (id) values (?)").param(user).update();
      for (String[] s : new String[][] {{"X", "express"}, {"W", "water"}}) {
        order(user, s[0] + "-1", s[1], "placed", null, 0);
        order(user, s[0] + "-2", s[1], "placed", "1-12", 1);
        order(user, s[0] + "-3", s[1], "placed", "1-12", 2);
        order(user, s[0] + "-4", s[1], "placed", " ", 1);
        order(user, s[0] + "-5", s[1], "cancelled", null, 1);
      }
      db.sql("update v7_check.service_orders set extra = '{\"empties\": 2}' where id in ('W-1', 'W-2')").update();
      gift(user, "C-1", "placed", null, 0, false);
      gift(user, "C-2", "placed", "2-10", 2, true);
      gift(user, "C-3", "placed", "2-10", 3, true);
      gift(user, "C-4", "cancelled", null, 1, true);
      order(user, "M-1", "market", "placed", null, 30);
      order(user, "R-1", "ride", "placed", "1-19", 30);
      order(user, "F-1", "food", "placed", null, 0); // food was dealt with in V7
      to("8").migrate();
      for (String p : new String[] {"X", "W"}) {
        assertEquals("delivered", status(p + "-1"));
        assertEquals("placed", status(p + "-2"), "planned and recent");
        assertEquals("delivered", status(p + "-3"), "planned, but 2 days ago");
        assertEquals("delivered", status(p + "-4"));
        assertEquals("cancelled", status(p + "-5"));
      }
      assertEquals("delivered", status("C-1"));
      assertEquals("placed", status("C-2"), "flowers can be planned for the day after tomorrow");
      assertEquals("delivered", status("C-3"));
      for (String id : new String[] {"M-1", "R-1", "F-1"}) assertEquals("placed", status(id));
      assertEquals(8, db.sql("select count(*) from v7_check.order_events where to_status = 'delivered' and actor_role = 'system'").query(Long.class).single());

      // the open one can be delivered, the past ones only keep the sender's name to themselves
      assertEquals("Bağdat Caddesi 210, Suadiye", text("address", "C-2"));
      assertEquals("Ayşe Alıcı", text("recipient_name", "C-2"));
      assertEquals("0532 123 45 67", text("recipient_phone", "C-2"));
      assertEquals("Happy birthday!", text("card_message", "C-2"));
      assertEquals(null, text("recipient_name", "C-3"));
      for (String id : new String[] {"C-2", "C-3", "C-4"}) assertEquals("true", text("anonymous", id));
      assertEquals("false", text("anonymous", "C-1"));
      assertEquals("2", text("empties", "W-2"));
      assertEquals("0.00", text("deposit", "W-2"));

      db.sql("update v7_check.service_orders set status = 'undelivered' where id in ('X-2', 'F-1')").update();
      org.junit.jupiter.api.Assertions.assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
          () -> db.sql("update v7_check.service_orders set status = 'accepted' where id = 'M-1'").update());
    } finally {
      db.sql("drop schema if exists v7_check cascade").update();
    }
  }

  @Test
  void v9ClosesOldMarketOrders() {
    to("8").clean();
    try {
      to("8").migrate();
      UUID user = UUID.randomUUID();
      db.sql("insert into v7_check.users (id) values (?)").param(user).update();
      order(user, "M-1", "market", "placed", null, 0);
      order(user, "M-2", "market", "placed", "1-12", 1); // market has no delivery times, so there is no exception
      order(user, "M-3", "market", "cancelled", null, 1);
      order(user, "R-1", "ride", "placed", "1-19", 30);
      order(user, "X-1", "express", "placed", null, 0);
      to("9").migrate();
      assertEquals("delivered", status("M-1"));
      assertEquals("delivered", status("M-2"));
      assertEquals("cancelled", status("M-3"));
      for (String id : new String[] {"R-1", "X-1"}) assertEquals("placed", status(id));
      assertEquals(2, db.sql("select count(*) from v7_check.order_events where to_status = 'delivered' and actor_role = 'system'").query(Long.class).single());
      for (String c : new String[] {"seller_id", "group_id"}) assertEquals(null, text(c, "M-1"));
      assertEquals(5, db.sql("select count(*) from v7_check.market_sellers where owner_id is null and address <> ''").query(Long.class).single());
      assertEquals(0, db.sql("select count(*) from v7_check.items i join v7_check.stores s on s.id = i.store_id where s.svc = 'market' and i.seller is null").query(Long.class).single());
      org.junit.jupiter.api.Assertions.assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
          () -> db.sql("update v7_check.service_orders set status = 'accepted' where id = 'R-1'").update());
    } finally {
      db.sql("drop schema if exists v7_check cascade").update();
    }
  }

  @Test
  void v10AddsTheAdminRoleAndMakesNobodyAnAdmin() {
    to("9").clean();
    try {
      to("9").migrate();
      for (String r : new String[] {"customer", "seller", "courier"}) db.sql("insert into v7_check.users (id, role) values (?, ?)").params(UUID.randomUUID(), r).update();
      String admin = "update v7_check.users set role = 'admin' where role = 'customer'", roles = "select string_agg(role, ',' order by role) from v7_check.users";
      org.junit.jupiter.api.Assertions.assertThrows(org.springframework.dao.DataIntegrityViolationException.class, () -> db.sql(admin).update());
      to("10").migrate();
      assertEquals("courier,customer,seller", db.sql(roles).query(String.class).single());
      assertEquals(1, db.sql(admin).update());
      org.junit.jupiter.api.Assertions.assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
          () -> db.sql("update v7_check.users set role = 'boss'").update());
    } finally {
      db.sql("drop schema if exists v7_check cascade").update();
    }
  }
}
