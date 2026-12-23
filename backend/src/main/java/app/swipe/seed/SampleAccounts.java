package app.swipe.seed;

import app.swipe.ledger.Ledger;
import app.swipe.services.ServiceOrders;
import app.swipe.finance.Finance;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Makes 25 sample accounts with about 90 days of history. Runs only with the "seed" profile, then stops:
 *   SPRING_PROFILES_ACTIVE=seed SWIPE_SEED_OUT=(a file outside the repository) ./mvnw spring-boot:run
 *
 * The people are invented and the emails end in example.com, which no one can receive mail on. Money moves
 * through the same code as in the apps and is then dated back (see SamplePerson), so every balance is the sum
 * of its ledger entries. An email that already exists is skipped, so a second run adds only what is missing.
 * Passwords are random, stored as BCrypt hashes, and written once to SWIPE_SEED_OUT.
 */
@Component
@Profile("seed")
public class SampleAccounts implements ApplicationRunner {
  /** name, city */
  static final String[][] PEOPLE = {
      {"Defne Karaca", "ist"}, {"Kerem Yalın", "ist"}, {"Nehir Soylu", "izm"}, {"Barış Tekin", "ank"}, {"Ece Duman", "ist"},
      {"Onur Sezgin", "ist"}, {"İpek Altun", "izm"}, {"Tolga Ersoy", "ank"}, {"Melis Uçar", "ist"}, {"Cem Bayrak", "ist"},
      {"Derya Koral", "izm"}, {"Umut Çelen", "ank"}, {"Sude Akman", "ist"}, {"Arda Güneri", "ist"}, {"Pelin Toprak", "ist"},
      {"Volkan Işık", "ank"}, {"Yağmur Sarp", "izm"}, {"Emir Kocabaş", "ist"}, {"Gizem Atalay", "ist"}, {"Serkan Doruk", "ank"},
      {"Aslı Yurt", "izm"}, {"Koray Demirel", "ist"}, {"Buse Ergin", "ist"}, {"Levent Oral", "ank"}, {"Hazal Önder", "ist"}};
  private static final String[] WORDS = {"deniz", "limon", "kavak", "bulut", "nehir", "kiraz", "zeytin", "marti", "orman", "sokak", "kahve",
      "yildiz", "poyraz", "fener", "cinar", "menekse", "ruzgar", "lodos", "badem", "kopru", "vapur", "simit", "defter", "kumsal", "papatya",
      "tekne", "ceviz", "gezgin", "pusula", "harman"};

  record Item(String id, BigDecimal price, JsonNode opts) {}

  final JdbcClient db;
  final PasswordEncoder passwords;
  final Ledger ledger;
  final Finance finance;
  final ServiceOrders orders;
  final ObjectMapper json;
  final Map<String, List<Item>> menu = new LinkedHashMap<>();
  final java.util.Set<String> bottles = new java.util.HashSet<>(); // 19 L water bottles, which carry a deposit
  final Map<String, BigDecimal> prices = new LinkedHashMap<>();
  final Map<String, String> storeNames = new LinkedHashMap<>(), storeServices = new LinkedHashMap<>(), instrumentNames = new LinkedHashMap<>();
  private final TransactionTemplate tx;
  private final ConfigurableApplicationContext app;
  private final String out;
  private final SecureRandom secure = new SecureRandom();

  public SampleAccounts(JdbcClient db, TransactionTemplate tx, PasswordEncoder passwords, Ledger ledger, Finance finance,
                        ServiceOrders orders, ObjectMapper json, ConfigurableApplicationContext app, @Value("${swipe.seed.out:}") String out) {
    this.db = db;
    this.tx = tx;
    this.passwords = passwords;
    this.ledger = ledger;
    this.finance = finance;
    this.orders = orders;
    this.json = json;
    this.app = app;
    this.out = out;
  }

  @Override
  public void run(ApplicationArguments args) throws Exception {
    if (out.isBlank()) throw new IllegalStateException("Set SWIPE_SEED_OUT to a file outside the repository for the passwords.");
    Path file = Path.of(out).toAbsolutePath().normalize();
    for (Path p = file.getParent(); p != null; p = p.getParent()) {
      if (Files.exists(p.resolve("pom.xml")) || Files.exists(p.resolve("backend/pom.xml"))) {
        throw new IllegalStateException("SWIPE_SEED_OUT is inside the project: " + file);
      }
    }
    int made = make(file);
    System.out.println("seed: finished, " + made + " new accounts, " + (PEOPLE.length - made) + " already there");
    SpringApplication.exit(app, () -> 0);
  }

  /** Adds the accounts that are missing and writes their passwords to the file. Returns how many were made. */
  int make(Path file) throws java.io.IOException {
    load();
    if (!Files.exists(file)) Files.writeString(file, "\uFEFFname,email,password,verified,swipe_plus,balance_try,orders\n");
    // The database may be far away: a few people at a time, each with a connection of its own.
    List<Callable<Void>> jobs = new ArrayList<>();
    AtomicInteger made = new AtomicInteger();
    for (int i = 0; i < PEOPLE.length; i++) {
      String email = email(PEOPLE[i][0]);
      if (db.sql("select count(*) from users where email = ?").param(email).query(Long.class).single() > 0) continue;
      String password = password();
      int n = i;
      jobs.add(() -> {
        // One transaction per person: either the whole account exists or none of it.
        String row = tx.execute(s -> new SamplePerson(this, n, email, password).make());
        synchronized (this) { Files.writeString(file, row + "\n", StandardOpenOption.APPEND); }
        System.out.println("seed: " + made.incrementAndGet() + " made, " + email);
        return null;
      });
    }
    try (ExecutorService workers = Executors.newFixedThreadPool(5)) {
      for (Future<Void> f : workers.invokeAll(jobs)) f.get();
    } catch (InterruptedException | ExecutionException e) {
      throw new IllegalStateException("Stopped after " + made + " accounts. Run again to add the rest.", e);
    }
    return made.get();
  }

  private void load() {
    menu.clear();
    bottles.addAll(db.sql("select id from items where data->>'carboy' is not null").query(String.class).list());
    db.sql("select store_id, id, price, opts::text from items where not sold_out order by id").query(rs -> {
      menu.computeIfAbsent(rs.getString(1), k -> new ArrayList<>()).add(new Item(rs.getString(2), rs.getBigDecimal(3), json.readTree(rs.getString(4))));
    });
    db.sql("select symbol, price, name from instruments").query(rs -> {
      prices.put(rs.getString(1), rs.getBigDecimal(2));
      instrumentNames.put(rs.getString(1), rs.getString(3));
    });
    db.sql("select id, name, svc from stores").query(rs -> {
      storeNames.put(rs.getString(1), rs.getString(2));
      storeServices.put(rs.getString(1), rs.getString(3));
    });
  }

  static String ascii(String s) {
    String from = "çğıöşüÇĞİÖŞÜ", to = "cgiosuCGIOSU";
    StringBuilder b = new StringBuilder();
    for (char c : s.toCharArray()) {
      int k = from.indexOf(c);
      b.append(k < 0 ? c : to.charAt(k));
    }
    return b.toString().toLowerCase(Locale.ROOT);
  }

  static String email(String name) { return ascii(name).replace(' ', '.') + "@example.com"; }

  private String password() {
    List<String> w = new ArrayList<>(List.of(WORDS));
    Collections.shuffle(w, secure);
    return w.get(0) + "-" + w.get(1) + "-" + w.get(2) + "-" + (100 + secure.nextInt(900));
  }

  /** An invented account number that passes the IBAN check. */
  static String iban(Random r) {
    String[] banks = {"00010", "00012", "00046", "00062", "00064", "00067", "00111"};
    StringBuilder b = new StringBuilder(banks[r.nextInt(banks.length)]).append('0');
    while (b.length() < 22) b.append(r.nextInt(10));
    BigInteger n = new BigInteger(b + "292700"); // T = 29, R = 27, check digits 00
    return "TR" + String.format("%02d", 98 - n.mod(BigInteger.valueOf(97)).intValue()) + b;
  }

  static BigDecimal money(double v) { return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP); }

  static Map<String, Object> map(Object... kv) {
    Map<String, Object> m = new LinkedHashMap<>();
    for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
    return m;
  }
}
