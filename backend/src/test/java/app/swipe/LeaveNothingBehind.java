package app.swipe;

import jakarta.annotation.PreDestroy;
import org.flywaydb.core.Flyway;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Empties the test database when the backend tests are over, so the browser tests, which use the same one, do not start with
 * their people, roles and store owners. The next start of the app builds the tables again (Flyway) and makes the dev accounts.
 * It is in src/test, so the app never contains it, and it only touches a database called swipe_test on this machine.
 */
@Component
@Profile("test")
class LeaveNothingBehind {
  private final JdbcClient db;
  private final Flyway flyway;

  LeaveNothingBehind(JdbcClient db, Flyway flyway) {
    this.db = db;
    this.flyway = flyway;
  }

  static boolean mayEmpty(String database, boolean thisMachine) { return thisMachine && "swipe_test".equals(database); }

  @PreDestroy
  void empty() {
    String name = db.sql("select current_database()").query(String.class).single();
    boolean here = db.sql("select coalesce(inet_server_addr() <<= '127.0.0.0/8' or inet_server_addr() = '::1', true)").query(Boolean.class).single();
    if (mayEmpty(name, here)) flyway.clean();
  }
}
