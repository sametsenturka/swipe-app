package app.swipe.seed;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import app.swipe.auth.Onboarding;
import java.util.List;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Profiles;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

/** The local sellers, couriers and admin, and what keeps them off the live site. */
@SpringBootTest
@ActiveProfiles("test")
class DevPeopleTest {
  @Autowired ApplicationContext app;
  @Autowired JdbcClient db;
  @Autowired DataSource source;
  @Autowired TransactionTemplate tx;
  @Autowired PasswordEncoder passwords;
  @Autowired Onboarding onboarding;
  @Autowired Flyway flyway;

  @Test
  void makesTheLocalPeopleOnlyOnALocalDatabase() {
    flyway.clean();
    flyway.migrate();
    DevPeople people = new DevPeople(db, source, tx, passwords, onboarding);
    assertEquals(-1, people.make("jdbc:postgresql://ep-example.eu-central-1.aws.neon.tech/swipe?sslmode=require"));
    assertEquals(0, db.sql("select count(*) from users").query(Long.class).single());
    assertEquals(5, people.make("jdbc:postgresql://localhost:5432/swipe"));
    assertEquals(0, people.make("jdbc:postgresql://localhost:5432/swipe"), "a second start adds nobody");
    assertEquals(2, db.sql("select count(*) from users where role = 'courier'").query(Long.class).single());
    assertEquals("admin@example.com", db.sql("select email from users where role = 'admin'").query(String.class).single());
    assertEquals(7, db.sql("select count(*) from stores s join users u on u.id = s.owner_id where u.role = 'seller'").query(Long.class).single());
    assertEquals(List.of("bk seller2@example.com", "ev seller2@example.com", "ka seller@example.com", "nw seller@example.com", "sp seller2@example.com"),
        db.sql("select m.id || ' ' || u.email from market_sellers m join users u on u.id = m.owner_id order by m.id").query(String.class).list());
  }

  /** The accounts were made before the other stores had an owner. */
  @Test
  void aLaterStartGivesTheSellerTheStoresWithoutAnOwner() {
    flyway.clean();
    flyway.migrate();
    DevPeople people = new DevPeople(db, source, tx, passwords, onboarding);
    String here = "jdbc:postgresql://localhost:5432/swipe", owned = "select string_agg(s.id, ',' order by s.id) from stores s join users u on u.id = s.owner_id where u.email = 'seller@example.com'";
    people.make(here);
    db.sql("update stores set owner_id = null where id in ('x-swipe', 'c-flora') or id like 'w-%'").update();
    db.sql("update stores set owner_id = (select id from users where email = 'courier1@example.com') where id = 'w-hayat'").update();
    assertEquals(-1, people.make("jdbc:postgresql://db.example.com/swipe"));
    assertEquals("b-burger,b-doner", db.sql(owned).query(String.class).single(), "nothing happens on another machine's database");
    assertEquals(0, people.make(here));
    assertEquals("b-burger,b-doner,c-flora,w-erikli,w-sirma,x-swipe", db.sql(owned).query(String.class).single(), "a store with an owner keeps them");
    // the same for the market's sellers: only those without an owner are given out
    db.sql("update market_sellers set owner_id = (select id from users where email = 'courier1@example.com') where id = 'nw'").update();
    db.sql("update market_sellers set owner_id = null where id <> 'nw'").update();
    assertEquals(-1, people.make("jdbc:postgresql://db.example.com/swipe"));
    assertEquals(1, db.sql("select count(*) from market_sellers where owner_id is not null").query(Long.class).single());
    people.make(here);
    assertEquals("bk seller2,ev seller2,ka seller,nw courier1,sp seller2",
        db.sql("select string_agg(m.id || ' ' || split_part(u.email, '@', 1), ',' order by m.id) from market_sellers m join users u on u.id = m.owner_id").query(String.class).single());
    // the email belongs to someone who is not a seller: they get no stores
    db.sql("update stores set owner_id = null").update();
    db.sql("update users set role = 'customer' where email = 'seller@example.com'").update();
    people.make(here);
    assertEquals(0, db.sql("select count(*) from stores where owner_id is not null").query(Long.class).single());
  }

  @Test
  void onlyThisMachineCountsAsLocal() {
    for (String url : new String[] {"jdbc:postgresql://localhost/swipe", "jdbc:postgresql://127.0.0.1:5432/swipe?sslmode=disable", "jdbc:postgresql://[::1]:5432/swipe"})
      assertTrue(DevPeople.local(url), url);
    for (String url : new String[] {null, "", "jdbc:postgresql://localhost.example.com/swipe", "jdbc:postgresql://localhost,db.example.com/swipe",
        "jdbc:postgresql://db.example.com/localhost", "jdbc:postgresql://localhost/swipe?PGHOST=db.example.com", "jdbc:postgresql://localhost@db.example.com/swipe"})
      assertFalse(DevPeople.local(url), url);
  }

  @Test
  void theClassIsOnlyThereInTheDevProfile() {
    assertEquals(0, app.getBeanNamesForType(DevPeople.class).length);
    Profiles on = Profiles.of(DevPeople.class.getAnnotation(Profile.class).value());
    StandardEnvironment env = new StandardEnvironment();
    env.setActiveProfiles("prod");
    assertFalse(env.acceptsProfiles(on));
    env.setActiveProfiles("dev");
    assertTrue(env.acceptsProfiles(on));
  }
}
