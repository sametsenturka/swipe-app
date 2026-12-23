package app.swipe.seed;

import app.swipe.auth.Onboarding;
import java.sql.Connection;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import javax.sql.DataSource;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Two sellers, two couriers and an admin to try the order flow and the panels with on your own machine. Two locks keep them off the live
 * site, as the password is in this file: the class only exists in the "dev" profile, and it does nothing unless the
 * database is on this machine. An email that is already in use is left as it is;
 * stores without an owner go to the first local seller on every start, also when the account was there before. The market's
 * sellers are divided over the two, so a basket can become packages of different people.
 */
@Component
@Profile("dev & !seed")
public class DevPeople implements ApplicationRunner {
  static final String PASSWORD = "swipe-local-dev";
  private static final String[][] PEOPLE = {{"seller@example.com", "Dev Seller", "seller"}, {"seller2@example.com", "Dev Seller 2", "seller"},
      {"courier1@example.com", "Dev Courier 1", "courier"}, {"courier2@example.com", "Dev Courier 2", "courier"},
      {"admin@example.com", "Dev Admin", "admin"}};
  private static final Pattern LOCAL = Pattern.compile("jdbc:postgresql://(localhost|127\\.0\\.0\\.1|\\[::1])(:\\d+)?/[^?]*(\\?.*)?");

  private final JdbcClient db;
  private final DataSource source;
  private final TransactionTemplate tx;
  private final PasswordEncoder passwords;
  private final Onboarding onboarding;

  public DevPeople(JdbcClient db, DataSource source, TransactionTemplate tx, PasswordEncoder passwords, Onboarding onboarding) {
    this.db = db;
    this.source = source;
    this.tx = tx;
    this.passwords = passwords;
    this.onboarding = onboarding;
  }

  @Override
  public void run(ApplicationArguments args) throws Exception {
    String url;
    try (Connection c = source.getConnection()) { url = c.getMetaData().getURL(); }
    int made = make(url);
    System.out.println(made < 0 ? "dev: the database is not on this machine, no seller, courier or admin accounts made"
        : "dev: " + made + " new seller, courier and admin accounts (see DevPeople)");
  }

  /** Returns how many accounts were made, or -1 when the database is somewhere else. */
  int make(String url) {
    if (!local(url)) return -1;
    return tx.execute(s -> {
      int made = 0;
      for (String[] p : PEOPLE) {
        if (db.sql("select count(*) from users where email = ?").param(p[0]).query(Long.class).single() > 0) continue;
        UUID id = UUID.randomUUID();
        db.sql("insert into users (id, email, password_hash, display_name, guest, role) values (?, ?, ?, ?, false, ?)")
            .params(id, p[0], passwords.encode(PASSWORD), p[1], p[2]).update();
        onboarding.open(id);
        made++;
      }
      // [K1] the dev couriers start on shift, so a local try needs no extra tap
      db.sql("update users set courier_online = true where role = 'courier' and email in ('courier1@example.com', 'courier2@example.com') and not courier_online").update();
      db.sql("""
          update stores set owner_id = (select id from users where email = ? and role = 'seller')
          where owner_id is null and svc <> 'market'""").param(PEOPLE[0][0]).update();
      for (int i = 0; i < 2; i++) {
        db.sql("update market_sellers set owner_id = (select id from users where email = ? and role = 'seller') where owner_id is null and (id in ('nw', 'ka')) = ?")
            .params(PEOPLE[i][0], i == 0).update();
      }
      return made;
    });
  }

  /** The driver can also take the host from a parameter, so an address with one of those does not count as local. */
  static boolean local(String url) {
    return url != null && LOCAL.matcher(url).matches() && !url.toLowerCase(Locale.ROOT).replaceFirst("^[^?]*", "").contains("host");
  }
}
