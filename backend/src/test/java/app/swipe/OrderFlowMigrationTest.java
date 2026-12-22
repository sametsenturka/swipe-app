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

/** V7 on a database that already has orders. Works in a schema of its own inside swipe_test and removes it. */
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
}
