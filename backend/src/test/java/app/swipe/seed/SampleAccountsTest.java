package app.swipe.seed;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import app.swipe.finance.Finance;
import app.swipe.ledger.Ledger;
import app.swipe.services.ServiceOrders;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;

/** Needs the test Postgres (swipe_test), which it empties first. */
@SpringBootTest
@ActiveProfiles("test")
class SampleAccountsTest {
  @Autowired JdbcClient db;
  @Autowired TransactionTemplate tx;
  @Autowired PasswordEncoder passwords;
  @Autowired Ledger ledger;
  @Autowired Finance finance;
  @Autowired ServiceOrders orders;
  @Autowired ObjectMapper json;
  @Autowired Flyway flyway;

  long count(String sql) { return db.sql(sql).query(Long.class).single(); }

  @Test
  void makesUsedAccountsThatAddUpAndRunsTwiceSafely(@TempDir Path dir) throws Exception {
    flyway.clean();
    flyway.migrate();
    SampleAccounts seed = new SampleAccounts(db, tx, passwords, ledger, finance, orders, json, null, "");
    Path file = dir.resolve("accounts.csv");
    assertEquals(25, seed.make(file));
    assertEquals(0, seed.make(file), "a second run adds nobody");

    assertEquals(25, count("select count(*) from users where not guest and email like '%@example.com'"));
    assertEquals(0, count("select count(*) from users u where (select count(*) from service_orders o where o.user_id = u.id) < 4"));
    assertEquals(0, count("select count(*) from accounts a where a.balance <> coalesce((select sum(amount) from ledger_entries e where e.account_id = a.id), 0)"), "every balance is the sum of its entries");
    assertEquals(0, count("select count(*) from accounts where balance < 0"));
    assertEquals(0, count("select count(*) from positions where qty < 0"));
    assertEquals(0, count("select count(*) from ledger_entries where created_at > now() - interval '1 minute'"), "everything is dated back");
    assertEquals(0, count("select count(*) from service_orders where placed_at > now() - interval '1 minute'"));
    assertEquals(0, count("select count(*) from service_orders where svc in ('food', 'express', 'water', 'flowers', 'market') and status = 'placed'"), "past orders do not wait at the sellers");
    assertEquals(75, count("select count(*) from app_state"));
    assertEquals(0, count("select count(*) from app_state, jsonb_array_elements(doc->'orders') o where app = 'svc' and o->>'svc' = 'ride' and o->'extra'->>'km' is null"), "the trip page needs the distance");
    assertTrue(count("select count(*) from users where national_id_verified") > 15);

    List<String> rows = Files.readAllLines(file);
    assertEquals(26, rows.size());
    String[] first = rows.get(1).split(",");
    String hash = db.sql("select password_hash from users where email = ?").param(first[1]).query(String.class).single();
    assertTrue(passwords.matches(first[2], hash));
    assertFalse(hash.contains(first[2]));
  }
}
