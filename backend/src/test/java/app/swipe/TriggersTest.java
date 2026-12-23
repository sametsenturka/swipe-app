package app.swipe;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.sql.SQLException;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

/** The triggers of V20 and the rules of docs/TRIGGERS.md, straight on the database: what they refuse, what they let through, what they record. */
@SpringBootTest
@ActiveProfiles("test")
class TriggersTest {
  static final String HISTORY = "23001", CHECK = "23514"; // restrict_violation, check_violation
  @Autowired JdbcClient db;
  @Autowired TransactionTemplate tx;
  @Autowired DataSource source;
  UUID user;
  long account;

  @BeforeEach
  void person() {
    user = UUID.randomUUID();
    db.sql("insert into users (id) values (?)").param(user).update();
    account = db.sql("insert into accounts (user_id, kind, currency) values (?, 'MAIN', 'TRY') returning id").param(user).query(Long.class).single();
  }

  void sql(String sql, Object... params) { db.sql(sql).params(params).update(); }

  long count(String sql, Object... params) { return db.sql(sql).params(params).query(Long.class).single(); }

  void refused(String state, String by, Runnable r) {
    Throwable e = NestedExceptionUtils.getMostSpecificCause(assertThrows(RuntimeException.class, r::run));
    assertTrue(e instanceof SQLException, String.valueOf(e));
    assertEquals(state, ((SQLException) e).getSQLState(), e.getMessage());
    assertEquals(by, ((org.postgresql.util.PSQLException) e).getServerErrorMessage().getConstraint());
  }

  void post(String amount, String after) {
    sql("update accounts set balance = ?::numeric where id = ?", after, account);
    entry(amount, after);
  }

  void entry(String amount, String after) {
    sql("insert into ledger_entries (account_id, amount, balance_after, category, merchant) values (?, ?::numeric, ?::numeric, 'Test', 'Test')", account, amount, after);
  }

  UUID order(String svc, String status) {
    return db.sql("""
        insert into service_orders (user_id, id, svc, title, mode, pay, subtotal, total, status, stage_ms)
        values (?, ?, ?, 'Test', 'delivery', 'card', 100, 100, ?, 18000) returning ref""")
        .params(user, UUID.randomUUID().toString(), svc, status).query(UUID.class).single();
  }

  @Test
  void aBalanceNeedsItsLedgerEntryByTheEndOfTheTransaction() {
    tx.executeWithoutResult(s -> { post("100", "100"); post("-30", "70"); });
    refused(CHECK, "accounts_adds_up_trg", () -> sql("update accounts set balance = 1000000 where id = ?", account));
    refused(CHECK, "ledger_entries_adds_up_trg", () -> entry("50", "120"));                                             // the balance was not moved
    refused(CHECK, "ledger_entries_adds_up_trg", () -> tx.executeWithoutResult(s -> { entry("50", "500"); sql("update accounts set balance = 500 where id = ?", account); })); // 70 + 50
    assertEquals(70, count("select balance from accounts where id = ?", account));
    assertEquals(2, count("select count(*) from ledger_entries where account_id = ?", account));
  }

  @Test
  void historyIsOnlyAddedTo() {
    tx.executeWithoutResult(s -> post("100", "100"));
    sql("insert into transfers (user_id, to_name, amount) values (?, 'Test', 1)", user);
    sql("insert into fx_trades (user_id, from_ccy, to_ccy, sold, bought, rate) values (?, 'TRY', 'USD', 1, 1, 1)", user);
    sql("insert into order_events (order_ref, to_status, actor_id, actor_role) values (?, 'placed', ?, 'customer')", order("food", "placed"), user);
    sql("insert into admin_actions (admin_id, admin_email, action, person_email) values (?, 'a@example.com', 'approved', 'b@example.com')", user);
    sql("update users set role = 'courier' where id = ?", user);
    for (String t : List.of("ledger_entries", "transfers", "fx_trades", "order_events", "admin_actions", "audit_log")) {
      refused(HISTORY, t + "_history_trg", () -> sql("update " + t + " set created_at = now() - interval '1 day'"));
      refused(HISTORY, t + "_history_trg", () -> sql("delete from " + t));
      refused(HISTORY, t + "_history_all_trg", () -> sql("truncate " + t));
    }
  }

  @Test
  void aPlannedCorrectionCountsForOneTransactionOnly() {
    tx.executeWithoutResult(s -> post("100", "100"));
    String backdate = "update ledger_entries set created_at = now() - interval '1 day' where account_id = ?";
    tx.executeWithoutResult(s -> {
      db.sql("select set_config('swipe.edit_history', 'on', true)").query(String.class).single();
      sql(backdate, account);
    });
    refused(HISTORY, "ledger_entries_history_trg", () -> sql(backdate, account));
  }

  @Test
  void anAccountCanStillBeDeletedWithItsHistory() {
    tx.executeWithoutResult(s -> post("100", "100"));
    UUID other = UUID.randomUUID();
    sql("insert into users (id) values (?)", other);
    UUID mine = order("food", "placed");
    sql("insert into order_events (order_ref, to_status, actor_id, actor_role) values (?, 'accepted', ?, 'seller')", mine, other);
    sql("delete from users where id = ?", other); // the event stays, without the person
    assertEquals(1, count("select count(*) from order_events where order_ref = ? and actor_id is null", mine));
    sql("delete from users where id = ?", user);
    assertEquals(0, count("select count(*) from ledger_entries where account_id = ?", account));
    assertEquals(0, count("select count(*) from order_events where order_ref = ?", mine));
  }

  @Test
  void anOrderOnlyTakesTheStepsThatExist() {
    UUID o = order("food", "placed");
    String to = "update service_orders set status = ? where ref = ?", trg = "service_orders_status_steps_trg";
    refused(CHECK, trg, () -> sql(to, "picked_up", o));
    for (String next : List.of("accepted", "ready", "picked_up")) sql(to, next, o);
    refused(CHECK, trg, () -> sql(to, "accepted", o));
    sql(to, "delivered", o);
    sql(to, "delivered", o); // the same status is no step
    for (String status : List.of("delivered", "cancelled", "rejected", "undelivered")) {
      UUID over = order("food", status);
      refused(CHECK, trg, () -> sql(to, "placed", over));
    }
  }

  @Test
  void investOrdersAndApplicationsAreDecidedOnce() {
    sql("insert into invest_orders (user_id, id, symbol, side, type, qty, status) values (?, 'O-1', 'NVDA', 'buy', 'limit', 1, 'open')", user);
    sql("update invest_orders set status = 'cancelled' where user_id = ?", user);
    refused(CHECK, "invest_orders_status_steps_trg", () -> sql("update invest_orders set status = 'filled' where user_id = ?", user));
    sql("insert into role_applications (id, user_id, kind) values (?, ?, 'courier')", UUID.randomUUID(), user);
    sql("update role_applications set status = 'approved', decided_at = now() where user_id = ?", user);
    refused(CHECK, "role_applications_status_steps_trg", () -> sql("update role_applications set status = 'pending', decided_at = null where user_id = ?", user));
  }

  @Test
  void rolesAndOwnersAreWrittenDown() {
    String seen = "select string_agg(coalesce(old_value, '-') || '>' || coalesce(new_value, '-'), ' ' order by id) from audit_log where table_name = ? and row_id = ?";
    sql("update users set role = 'seller' where id = ?", user);
    sql("update users set role = 'seller', display_name = 'Same role' where id = ?", user);
    sql("update users set role = 'admin' where id = ?", user);
    assertEquals("customer>seller seller>admin", db.sql(seen).params("users", user.toString()).query(String.class).single());

    UUID made = UUID.randomUUID();
    sql("insert into users (id, role) values (?, 'admin')", made);
    assertEquals("->admin", db.sql(seen).params("users", made.toString()).query(String.class).single());

    for (String t : List.of("stores", "market_sellers")) {
      String id = t.equals("stores") ? "b-sushi" : "bk";
      sql("update " + t + " set owner_id = null where id = ?", id);
      UUID owner = UUID.randomUUID();
      sql("insert into users (id) values (?)", owner);
      sql("update " + t + " set owner_id = ? where id = ?", owner, id);
      sql("delete from users where id = ?", owner); // the foreign key takes the owner away, that counts too
      assertTrue(db.sql(seen).params(t, id).query(String.class).single().endsWith("->" + owner + " " + owner + ">-"));
    }
  }

  @Test
  void aNewPasswordEndsTheOldSessions() {
    String version = "select token_version from users where id = ?";
    sql("update users set password_hash = 'first' where id = ?", user);
    assertEquals(0, count(version, user), "a guest who registers stays signed in");
    sql("update users set password_hash = 'second' where id = ?", user);
    assertEquals(1, count(version, user));
    sql("update users set password_hash = 'third', token_version = token_version + 1 where id = ?", user);
    assertEquals(2, count(version, user), "not counted twice");
  }

  /** TR1 and TR3 of docs/TRIGGERS.md, for the triggers there are now and later ones. */
  @Test
  void namesAndSearchPathFollowTheStandard() {
    assertEquals(List.of(), db.sql("""
        select t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
        where not t.tgisinternal and c.relnamespace = 'public'::regnamespace
          and (t.tgname not like replace(c.relname, '_', '\\_') || '\\_%\\_trg' or p.proname not like 'tf\\_%'
            or not exists (select 1 from unnest(p.proconfig) s where s like 'search_path=%') or p.prosecdef)""").query(String.class).list());
  }

  @Test
  void v20GoesOnADatabaseThatIsInUse() {
    var flyway = Flyway.configure().dataSource(source).schemas("v20_check").locations("classpath:db/migration").cleanDisabled(false);
    flyway.load().clean();
    try {
      flyway.target("10").load().migrate();
      sql("insert into v20_check.users (id) values (?)", user);
      long a = db.sql("insert into v20_check.accounts (user_id, kind, currency, balance) values (?, 'MAIN', 'TRY', 100) returning id").param(user).query(Long.class).single();
      sql("insert into v20_check.ledger_entries (account_id, amount, balance_after, category, merchant) values (?, 100, 100, 'Opening balance', 'x')", a);
      flyway.target("20").load().migrate();
      // from a connection that looks in public: the functions have to find their own schema
      refused(CHECK, "accounts_adds_up_trg", () -> sql("update v20_check.accounts set balance = 5 where id = ?", a));
      sql("update v20_check.users set role = 'courier' where id = ?", user);
      assertEquals(1, count("select count(*) from v20_check.audit_log"));
    } finally {
      db.sql("drop schema if exists v20_check cascade").update();
    }
  }
}
