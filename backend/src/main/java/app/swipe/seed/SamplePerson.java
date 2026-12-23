package app.swipe.seed;

import static app.swipe.seed.SampleAccounts.ascii;
import static app.swipe.seed.SampleAccounts.iban;
import static app.swipe.seed.SampleAccounts.map;
import static app.swipe.seed.SampleAccounts.money;

import app.swipe.ledger.Ledger.Posting;
import app.swipe.services.Places;
import app.swipe.services.Pricing;
import app.swipe.services.ServiceOrders;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

/** One sample account: what this person did over about 90 days, played in order and dated back event by event. */
final class SamplePerson {
  private static final ZoneId TR = ZoneId.of("Europe/Istanbul");
  private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("d MMM HH:mm", Locale.ENGLISH);
  private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH);
  private static final int DAYS = 90;
  private static final Map<String, String[][]> HOMES = Map.of(
      "ist", new String[][] {{"Mühürdar Caddesi", "Moda, Kadıköy"}, {"Cihangir Caddesi", "Cihangir, Beyoğlu"}, {"Bağdat Caddesi", "Suadiye, Kadıköy"},
          {"Barbaros Bulvarı", "Balmumcu, Beşiktaş"}, {"Selimiye Caddesi", "Selimiye, Üsküdar"}},
      "ank", new String[][] {{"Tunalı Hilmi Caddesi", "Kavaklıdere, Çankaya"}, {"Bahçelievler 7. Cadde", "Bahçelievler, Çankaya"}, {"Park Caddesi", "Çayyolu, Çankaya"}},
      "izm", new String[][] {{"Kıbrıs Şehitleri Caddesi", "Alsancak, Konak"}, {"Cemal Gürsel Caddesi", "Bostanlı, Karşıyaka"}, {"Mithatpaşa Caddesi", "Güzelyalı, Konak"}});
  private static final Map<String, String[]> WORKS = Map.of("ist", new String[] {"Büyükdere Caddesi", "Levent, Beşiktaş"},
      "ank", new String[] {"Eskişehir Yolu", "Söğütözü, Çankaya"}, "izm", new String[] {"Ankara Caddesi", "Bayraklı, İzmir"});
  private static final Map<String, String[]> UTILITIES = Map.of("ist", new String[] {"Enerjisa", "İGDAŞ", "İSKİ"},
      "ank", new String[] {"Enerjisa", "Başkentgaz", "ASKİ"}, "izm", new String[] {"Gediz Elektrik", "İzmirgaz", "İZSU"});
  private static final String[] FRIENDS = {"Elif Kaya", "Mert Aydın", "Deniz Yılmaz", "Selin Arı", "Can Özer", "Zeynep Tunç", "Burak Sönmez", "Nazlı Kurt", "Hakan Eren", "Ayşe Demir"};
  private static final String[] EMPLOYERS = {"Northwind Ltd", "Kuzey Yazılım", "Atlas Lojistik", "Mavi Mimarlık", "Çınar Danışmanlık", "Poyraz Reklam"};
  private static final String[] NOTES = {"Dinner", "Thanks!", "Concert ticket", "Shared taxi", "Birthday gift", "Groceries", "Match ticket", ""};
  private static final String[] PLACES = {"Work", "Taksim Square", "Bağdat Caddesi", "Üsküdar ferry pier", "Sabiha Gökçen Airport"};
  private static final String[][] DRIVERS = {{"Murat", "Toyota Corolla, grey", "34 SWP 271", "4.92", "3,410"}, {"Sinan", "Fiat Egea, white", "34 SWP 118", "4.88", "2,140"},
      {"Filiz", "Renault Megane, blue", "34 SWP 406", "4.96", "5,020"}, {"Okan", "Hyundai Elantra, black", "34 SWP 733", "4.81", "980"}};

  private record Event(Instant at, Runnable run) {}

  private final SampleAccounts s;
  private final Random r;
  private final UUID id = UUID.randomUUID();
  private final int n;
  private final String name, city, email, password;
  private final boolean verified, plus, invests, crypto;
  private final ZonedDateTime today = ZonedDateTime.now(TR);
  private final List<Event> events = new ArrayList<>();
  private final List<Map<String, Object>> svcOrders = new ArrayList<>(), invOrders = new ArrayList<>(), invInbox = new ArrayList<>(), invMoves = new ArrayList<>();
  private final List<Map<String, Object>> addrs = new ArrayList<>(), people = new ArrayList<>();
  private final String[][] bills;
  private int orderNo, investNo = 10000;
  private double points;

  SamplePerson(SampleAccounts s, int n, String email, String password) {
    this.s = s;
    this.n = n;
    this.email = email;
    this.password = password;
    r = new Random(7919L * (n + 1));
    name = SampleAccounts.PEOPLE[n][0];
    city = SampleAccounts.PEOPLE[n][1];
    verified = n % 5 != 3;
    plus = n % 3 == 1;
    invests = verified && n % 2 == 0;
    crypto = invests && n % 4 == 0;
    orderNo = 100000 + r.nextInt(400000);
    String[] u = UTILITIES.get(city);
    bills = new String[][] {{"elec", "Electricity", u[0], "bolt"}, {"gas", "Natural gas", u[1], "gas"}, {"water", "Water", u[2], "water"}, {"net", "Internet", "Türk Telekom", "wifi"}};
  }

  /** Returns the CSV row for the owner's list. */
  String make() {
    Instant joined = on(DAYS + 2 + r.nextInt(20), 9, 21);
    s.db.sql("insert into users (id, email, password_hash, display_name, guest, plus, created_at) values (?, ?, ?, ?, false, ?, ?)")
        .params(id, email, s.passwords.encode(password), name, plus, Timestamp.from(joined)).update();
    add(joined, this::open);
    // A made-up number with valid check digits; only the result is stored, never the number.
    if (verified) add(joined.plus(Duration.ofMinutes(9)), () -> s.finance.verify(id, "10000000146"));
    address();
    // Dates ledger entries, transfers and order events back; without this the database refuses to change them (docs/TRIGGERS.md).
    s.db.sql("select set_config('swipe.edit_history', 'on', true)").query(String.class).single();
    income();
    spending();
    if (verified) transfersAndSavings();
    services();
    if (invests) investing();
    events.sort(Comparator.comparing(Event::at));
    for (Event e : events) {
      e.run().run();
      date(e.at());
    }
    List<Map<String, Object>> due = dueNow();
    save("svc", servicesDoc());
    save("fin", financeDoc(due));
    save("inv", investDoc());
    return String.join(",", name, email, password, verified ? "yes" : "no", plus ? "yes" : "no",
        lira().setScale(2, RoundingMode.HALF_UP).toPlainString(), String.valueOf(svcOrders.size()));
  }

  /** now() stays the same inside a transaction, so the rows still carrying it are the ones this event just wrote. */
  private void date(Instant at) {
    Timestamp t = Timestamp.from(at);
    s.db.sql("""
        with l as (update ledger_entries set created_at = :at where created_at = now() and account_id in (select id from accounts where user_id = :id)),
          t as (update transfers set created_at = :at where created_at = now() and user_id = :id),
          f as (update fx_trades set created_at = :at where created_at = now() and user_id = :id)
        update bills set paid_at = :at where paid_at = now() and user_id = :id""").param("at", t).param("id", id).update();
  }

  // ── small helpers ──

  private String pick(String[] a) { return a[r.nextInt(a.length)]; }

  private double between(double lo, double hi) { return lo + r.nextDouble() * (hi - lo); }

  private Instant on(int daysAgo, int fromHour, int toHour) {
    return today.toLocalDate().minusDays(daysAgo).atTime(fromHour + r.nextInt(toHour - fromHour), r.nextInt(60), r.nextInt(60)).atZone(TR).toInstant();
  }

  private int anyDay() { return 1 + r.nextInt(DAYS - 1); }

  private void add(Instant at, Runnable run) { events.add(new Event(at, run)); }

  private BigDecimal lira() { return s.ledger.balance(id, Posting.main("TRY")); }

  private boolean affords(BigDecimal v) { return lira().compareTo(v.add(new BigDecimal("250"))) > 0; }

  private void post(BigDecimal amount, String category, String who, String type) {
    s.ledger.post(id, Posting.main("TRY"), amount, category, who, type, null, null, null);
  }

  // ── the story ──

  private void open() {
    String from = "Transfer from my old account";
    s.ledger.open(id, Posting.main("TRY"), money(between(6000, 48000)), from);
    s.ledger.open(id, Posting.main("USD"), r.nextInt(3) == 0 ? BigDecimal.ZERO : money(between(40, 900)), from);
    s.ledger.open(id, Posting.main("EUR"), BigDecimal.ZERO, from);
    s.ledger.open(id, Posting.main("XAU"), BigDecimal.ZERO, from);
    for (String c : new String[] {"TRY", "USD", "EUR"}) s.ledger.open(id, Posting.invest(c), BigDecimal.ZERO, from);
    s.ledger.open(id, Posting.vault("v1"), BigDecimal.ZERO, from);
    s.ledger.open(id, Posting.vault("v2"), BigDecimal.ZERO, from);
    for (String[] b : bills) s.db.sql("insert into bills (user_id, id, name, company, due) values (?, ?, ?, ?, 0)").params(id, b[0], b[1], b[2]).update();
  }

  private void address() {
    String[] h = HOMES.get(city)[r.nextInt(HOMES.get(city).length)], w = WORKS.get(city);
    addrs.add(map("id", "home", "label", "Home", "line", h[0] + " " + (3 + r.nextInt(120)) + ", flat " + (1 + r.nextInt(18)), "area", h[1],
        "note", r.nextBoolean() ? "Buzzer " + (1 + r.nextInt(12)) : ""));
    if (n % 4 != 2) addrs.add(map("id", "work", "label", "Work", "line", w[0] + " " + (20 + r.nextInt(180)) + ", floor " + (1 + r.nextInt(14)), "area", w[1], "note", "Leave at reception"));
  }

  private void income() {
    BigDecimal salary = BigDecimal.valueOf(34 + r.nextInt(70)).multiply(BigDecimal.valueOf(1000));
    BigDecimal rent = BigDecimal.valueOf(14 + r.nextInt(14)).multiply(BigDecimal.valueOf(1000));
    String employer = pick(EMPLOYERS), landlord = pick(FRIENDS) + " (rent)", landlordIban = iban(r);
    int payday = r.nextBoolean() ? 1 : 15;
    living(salary.doubleValue());
    for (int d = DAYS; d >= 1; d--) {
      LocalDate day = today.toLocalDate().minusDays(d);
      if (day.getDayOfMonth() == payday) add(on(d, 9, 10), () -> post(salary, "Income", "Salary · " + employer, "salary"));
      if (verified && n % 3 != 0 && day.getDayOfMonth() == payday + 2) {
        add(on(d, 10, 12), () -> { if (affords(rent)) s.finance.transfer(id, landlord, landlordIban, rent, "Rent"); });
      }
    }
  }

  /** Everyday card payments that use up most of each salary; how much differs from person to person. */
  private void living(double salary) {
    Object[][] places = {{"Migros", "Groceries", 0.04}, {"CarrefourSA", "Groceries", 0.05}, {"Local market", "Groceries", 0.015}, {"Neighbourhood restaurant", "Eating out", 0.03},
        {"Coffee shop", "Eating out", 0.006}, {"Petrol station", "Transport", 0.035}, {"Clothes shop", "Shopping", 0.07}, {"Electronics shop", "Shopping", 0.18},
        {"Furniture shop", "Shopping", 0.15}, {"Flight tickets", "Travel", 0.12}, {"Hotel", "Travel", 0.14}, {"Dentist", "Health", 0.08}, {"Gym", "Health", 0.03}, {"Car service", "Transport", 0.1}};
    double target = between(0.55, 1.05);
    for (int month = 0; month < 3; month++) {
      for (double spent = 0; spent < target; ) {
        Object[] place = places[r.nextInt(places.length)];
        double share = (double) place[2] * between(0.5, 1.6);
        spent += share;
        BigDecimal v = money(salary * share);
        add(on(1 + month * 30 + r.nextInt(29), 9, 23), () -> { if (affords(v)) post(v.negate(), (String) place[1], (String) place[0], "card"); });
      }
    }
  }

  private void spending() {
    String[][] subs = {{"Netflix", "229.99"}, {"Spotify", "99.99"}, {"YouTube Premium", "79.99"}, {"iCloud+", "39.99"}};
    for (int k = 0; k < 1 + n % 3; k++) {
      String[] sub = subs[(n + k) % subs.length];
      BigDecimal fee = new BigDecimal(sub[1]);
      for (int d = 5 + r.nextInt(20); d < DAYS; d += 30) add(on(d, 0, 2), () -> { if (affords(fee)) post(fee.negate(), "Subscriptions", sub[0], "card"); });
    }
    Object[][] shops = {{"Migros", "Groceries", 180, 1900}, {"Şok", "Groceries", 60, 620}, {"Pharmacy", "Health", 90, 780}, {"Bookshop", "Shopping", 140, 900},
        {"Cinema", "Shopping", 220, 640}, {"Petrol station", "Transport", 700, 2100}, {"City transport card", "Transport", 100, 500}, {"Neighbourhood bakery", "Eating out", 45, 260}};
    for (int k = 10 + r.nextInt(16); k > 0; k--) {
      Object[] shop = shops[r.nextInt(shops.length)];
      BigDecimal v = money(between((int) shop[2], (int) shop[3]));
      add(on(anyDay(), 9, 22), () -> { if (affords(v)) post(v.negate(), (String) shop[1], (String) shop[0], "card"); });
    }
    double[][] size = {{380, 1150}, {240, 1900}, {160, 520}, {449, 449}};
    for (int month = 0; month < 3; month++) for (int b = 0; b < 4; b++) {
      if (r.nextInt(6) == 0) continue;
      String bill = bills[b][0];
      BigDecimal due = money(between(size[b][0], size[b][1]));
      add(on(4 + month * 30 + r.nextInt(18), 10, 22), () -> {
        if (!affords(due)) return;
        s.db.sql("update bills set due = ?, paid_at = null where user_id = ? and id = ?").params(due, id, bill).update();
        s.finance.payBill(id, bill);
      });
    }
    for (int k = r.nextInt(3); k > 0; k--) {
      BigDecimal v = BigDecimal.valueOf(1000L * (1 + r.nextInt(8)));
      add(on(2 + r.nextInt(DAYS - 2), 9, 23), () -> s.finance.addMoney(id, v));
    }
  }

  private void transfersAndSavings() {
    for (int k = 0; k < 3 + n % 3; k++) {
      String who = FRIENDS[(n * 3 + k) % FRIENDS.length];
      if (k % 2 == 0) people.add(map("id", "p" + k, "n", who, "s", "swipe user · @" + ascii(who.split(" ")[0])));
      else {
        String no = iban(r);
        people.add(map("id", "p" + k, "n", who, "s", "Bank account · " + no.substring(0, 4) + " …" + no.substring(22), "iban", no));
      }
    }
    for (int k = 5 + r.nextInt(9); k > 0; k--) {
      Map<String, Object> p = people.get(r.nextInt(people.size()));
      BigDecimal v = BigDecimal.valueOf(5L * (10 + r.nextInt(320)));
      String note = pick(NOTES);
      boolean in = r.nextInt(5) < 2;
      add(on(anyDay(), 9, 23), () -> {
        if (in) post(v, "Transfers", (String) p.get("n"), "transfer_in");
        else if (affords(v)) s.finance.transfer(id, (String) p.get("n"), (String) p.get("iban"), v, note);
      });
    }
    for (int k = r.nextInt(3); k > 0; k--) add(on(anyDay(), 9, 22), () -> { if (affords(money(250))) s.finance.mobileTopUp(id, "05000000000", 250); });
    for (int k = 1 + r.nextInt(3); k > 0; k--) {
      String to = pick(new String[] {"USD", "EUR", "XAU"});
      BigDecimal v = BigDecimal.valueOf(1000L * (1 + r.nextInt(9)));
      add(on(anyDay(), 10, 18), () -> { if (affords(v)) s.finance.exchange(id, "TRY", to, v); });
    }
    for (int k = 2 + r.nextInt(5); k > 0; k--) {
      String goal = r.nextInt(3) == 0 ? "v2" : "v1";
      BigDecimal v = BigDecimal.valueOf(100L * (5 + r.nextInt(45)));
      add(on(6 + r.nextInt(DAYS - 8), 9, 23), () -> { if (affords(v)) s.finance.vault(id, goal, "in", v); });
    }
    if (n % 4 == 1) add(on(1 + r.nextInt(4), 12, 20), () -> {
      BigDecimal back = s.ledger.balance(id, Posting.vault("v1")).multiply(new BigDecimal("0.25")).setScale(0, RoundingMode.DOWN);
      if (back.signum() > 0) s.finance.vault(id, "v1", "out", back);
    });
  }

  private void services() {
    String[] often = {"b-burger", "b-doner", "b-cafe", "b-pizza", "b-green", "x-swipe", "x-swipe", "x-swipe", "m-market", "w-erikli", "w-hayat", "c-flora"};
    int count = 5 + r.nextInt(36);
    for (int k = 0; k < count; k++) {
      boolean lunch = r.nextInt(10) < 3, cancel = k % 13 == 7, refund = k % 11 == 5;
      Instant at = on(anyDay(), lunch ? 12 : 17, lunch ? 15 : 23);
      String store = pick(often);
      if (k % 4 == 3) add(at, () -> ride(at, cancel));
      else if (s.menu.containsKey(store)) add(at, () -> order(at, store, cancel, refund));
    }
  }

  private String nextId(String prefix) {
    orderNo += 1 + r.nextInt(900);
    return prefix + "-" + orderNo;
  }

  private void order(Instant at, String store, boolean cancel, boolean refund) {
    List<SampleAccounts.Item> all = new ArrayList<>(s.menu.get(store));
    Collections.shuffle(all, r);
    String svc = s.storeServices.get(store);
    boolean single = svc.equals("market") || svc.equals("flowers") || svc.equals("water");
    int want = single ? 1 : 1 + r.nextInt(svc.equals("express") ? 6 : 3);
    List<Pricing.Line> lines = new ArrayList<>();
    double sub = 0;
    for (SampleAccounts.Item it : all) {
      if (lines.size() >= want && (single || sub >= 250)) break;
      Map<String, Object> opts = new LinkedHashMap<>();
      for (var g : it.opts()) {
        if (g.has("req") && !g.path("c").isEmpty()) opts.put(g.path("n").asString(), g.path("c").get(r.nextInt(g.path("c").size())).path(0).asString());
      }
      lines.add(new Pricing.Line("k" + lines.size(), it.id(), 1, opts, "", null));
      sub += it.price().doubleValue();
    }
    String pay = r.nextInt(10) < 7 && affords(money(sub * 1.6 + 400)) ? "balance" : "card";
    String oid = nextId(switch (svc) { case "food" -> "F"; case "express" -> "X"; case "market" -> "M"; case "water" -> "W"; default -> "C"; });
    BigDecimal tip = BigDecimal.valueOf(svc.equals("food") ? 20L * r.nextInt(3) : 0);
    Map<String, Object> home = addrs.get(0);
    Map<String, Object> extra = switch (svc) {
      case "water" -> map("empties", s.bottles.contains(lines.get(0).item()) ? 1 : 0);
      case "flowers" -> map("to", pick(FRIENDS), "ph", "0500 000 00 00", "ad", home.get("line") + ", " + home.get("area"), "msg", "Happy birthday!", "anon", false);
      default -> map();
    };
    Map<String, Object> got = s.orders.place(id, new ServiceOrders.Place(oid, store, lines, "delivery", tip, null, pay, null, null, extra,
        "Home, " + home.get("line") + ", " + home.get("area")));
    BigDecimal back = BigDecimal.ZERO;
    if (cancel) cancel(oid);
    history(at, oid, cancel); // before the refund: help is only there for delivered orders
    if (refund && !cancel) back = new BigDecimal(String.valueOf(s.orders.refund(id, oid, "missing", List.of("k0")).get("refunded")));
    s.db.sql("update service_orders set placed_at = ? where user_id = ? and id = ?").params(Timestamp.from(at), id, oid).update();
    double total = ((Number) got.get("total")).doubleValue();
    if (!cancel) points += Math.floor(total * (plus ? 0.05 : 0.02));
    List<Map<String, Object>> shown = new ArrayList<>();
    for (Pricing.Line l : lines) shown.add(map("k", l.k(), "item", l.item(), "q", l.q(), "opts", l.opts(), "note", "", "repl", "best"));
    Map<String, Object> o = map("id", oid, "svc", svc, "store", store, "title", s.storeNames.get(store), "lines", shown, "sub", got.get("sub"), "del", got.get("delivery"),
        "fees", got.get("fees"), "tip", tip, "promo", 0, "off", got.get("discount"), "deposit", got.get("deposit"), "total", total, "at", at.toEpochMilli(), "etaMin", 30, "mode", "delivery", "pay", pay,
        "sched", null, "addr", "Home, " + home.get("area"), "status", cancel ? "cancelled" : "placed", "extra", extra, "stageMs", 18000);
    if (got.get("packages") instanceof List<?> packages) { // market: one item, so one package
      Map<?, ?> own = (Map<?, ?>) packages.get(0);
      o.put("title", own.get("title")); o.put("seller", own.get("seller")); o.put("group", String.valueOf(got.get("group")));
    }
    if (back.signum() > 0) o.put("refund", back);
    if (!cancel && r.nextBoolean()) o.put("rated", true);
    svcOrders.add(o);
  }

  /** Past orders are over: without this they would wait in the seller's list for ever. */
  private void history(Instant at, String oid, boolean cancelled) {
    UUID ref = s.db.sql("select ref from service_orders where user_id = ? and id = ?").params(id, oid).query(UUID.class).single();
    s.db.sql("update order_events set created_at = ? where order_ref = ?").params(Timestamp.from(at), ref).update();
    if (cancelled) return;
    s.db.sql("update service_orders set status = 'delivered' where ref = ?").param(ref).update();
    s.db.sql("insert into order_events (order_ref, from_status, to_status, actor_role, note, created_at) values (?, 'placed', 'delivered', 'system', 'Sample order', ?)")
        .params(ref, Timestamp.from(at.plus(Duration.ofMinutes(30)))).update();
  }

  /** Cancels within the first seconds. The order carries the start of this transaction, which can be a while ago on a far database. */
  private void cancel(String oid) {
    s.db.sql("update service_orders set placed_at = ? where user_id = ? and id = ?").params(Timestamp.from(Instant.now()), id, oid).update();
    s.orders.cancel(id, oid);
  }

  private void ride(Instant at, boolean cancel) {
    String to = pick(PLACES), type = pick(new String[] {"swipe", "swipe", "comfort", "wait", "xl", "taxi"}), oid = nextId("R");
    String pay = r.nextInt(10) < 7 && affords(money(6000)) ? "balance" : "card";
    s.orders.ride(id, new ServiceOrders.Ride(oid, type, "Home", to, List.of(), pay, null, null, null));
    if (cancel) cancel(oid);
    s.db.sql("update service_orders set placed_at = ? where user_id = ? and id = ?").params(Timestamp.from(at), id, oid).update();
    var row = s.db.sql("select title, total from service_orders where user_id = ? and id = ?").params(id, oid).query((rs, i) -> Map.entry(rs.getString(1), rs.getBigDecimal(2))).single();
    if (!cancel) points += Math.floor(row.getValue().doubleValue() * (plus ? 0.05 : 0.02));
    String[] d = DRIVERS[r.nextInt(DRIVERS.length)];
    svcOrders.add(map("id", oid, "svc", "ride", "store", null, "title", row.getKey(), "total", row.getValue(), "at", at.toEpochMilli(), "pay", pay, "mode", "ride", "sched", null,
        "status", cancel ? "cancelled" : "placed", "stageMs", 15000, "extra", map("type", type, "from", "Home", "to", to, "stops", List.of(), "km", Places.route("Home", List.of(), to), "pin", String.valueOf(1000 + r.nextInt(9000)),
            "driver", map("n", d[0], "car", d[1], "plate", d[2], "r", Double.parseDouble(d[3]), "trips", d[4]), "split", null, "women", false)));
  }

  /** Buys and a few sells at a price near that day's, with the fees Invest.order takes. */
  private void investing() {
    Instant start = on(DAYS - 1, 8, 10);
    add(start, () -> {
      BigDecimal tl = BigDecimal.valueOf(1000L * (20 + r.nextInt(90))), usd = BigDecimal.valueOf(100L * (6 + r.nextInt(40)));
      s.ledger.post(id, Posting.invest("TRY"), tl, "Investments", "Deposit from bank", "deposit", null, null, null);
      s.ledger.post(id, Posting.invest("USD"), usd, "Investments", "Deposit from bank", "deposit", null, null, null);
      String when = DAY.format(start.atZone(TR));
      invMoves.add(map("t", "Deposit from bank", "v", "+₺" + String.format(Locale.US, "%,.2f", tl), "when", when));
      invMoves.add(map("t", "Deposit from bank", "v", "+$" + String.format(Locale.US, "%,.2f", usd), "when", when));
    });
    String[] us = {"NVDA", "AAPL", "MSFT", "TSLA", "AMZN", "KO", "SPY", "QQQ"}, tr = {"THYAO", "ASELS", "BIMAS", "SWL", "SWT", "SWG"}, coins = {"BTC", "ETH", "SOL", "AVAX"};
    for (int k = 6 + r.nextInt(9); k > 0; k--) {
      int d = 1 + r.nextInt(DAYS - 3);
      String[] from = crypto && r.nextInt(3) == 0 ? coins : r.nextBoolean() ? us : tr;
      String symbol = pick(from);
      boolean sell = r.nextInt(5) == 0, dropped = r.nextInt(8) == 0;
      Instant at = on(d, from == us ? 18 : 10, from == us ? 23 : 17);
      add(at, () -> trade(at, d, symbol, from == tr, from == coins, sell, dropped));
    }
  }

  private void trade(Instant at, int daysAgo, String symbol, boolean turkish, boolean coin, boolean sell, boolean dropped) {
    boolean fund = symbol.startsWith("SW"), whole = turkish && !fund;
    BigDecimal price = s.prices.get(symbol).multiply(BigDecimal.valueOf(1 - daysAgo * 0.0012 + (r.nextDouble() - 0.5) * 0.1)).setScale(fund ? 4 : 2, RoundingMode.HALF_UP);
    Posting cash = Posting.invest(turkish ? "TRY" : "USD");
    BigDecimal have = s.db.sql("select coalesce((select qty from positions where user_id = ? and symbol = ?), 0)").params(id, symbol).query(BigDecimal.class).single();
    if (sell && have.signum() == 0) return;
    BigDecimal q = (sell ? have.multiply(new BigDecimal("0.5")) : s.ledger.balance(id, cash).multiply(BigDecimal.valueOf(between(0.08, 0.3))).divide(price, 8, RoundingMode.DOWN))
        .setScale(whole ? 0 : coin ? 6 : 2, RoundingMode.DOWN);
    if (q.signum() <= 0) return;
    BigDecimal amount = q.multiply(price), fee = amount.multiply(new BigDecimal(coin ? "0.005" : whole ? "0.0004" : "0")).setScale(4, RoundingMode.HALF_UP);
    String oid = "O-" + investNo++, sign = turkish ? "₺" : "$", when = WHEN.format(at.atZone(TR)), title = s.instrumentNames.get(symbol);
    String side = sell ? "sell" : "buy", status = dropped ? "cancelled" : "filled", type = dropped ? "limit" : "market";
    if (!dropped) {
      s.ledger.post(id, cash, sell ? amount.subtract(fee) : amount.add(fee).negate(), "Investments", (sell ? "Sell " : "Buy ") + title, "invest_order", oid, null, null);
      if (sell) s.db.sql("update positions set qty = qty - ? where user_id = ? and symbol = ?").params(q, id, symbol).update();
      else s.db.sql("""
          insert into positions (user_id, symbol, qty, avg_cost) values (?, ?, ?, ?)
          on conflict (user_id, symbol) do update set
            avg_cost = (positions.avg_cost * positions.qty + excluded.avg_cost * excluded.qty) / (positions.qty + excluded.qty),
            qty = positions.qty + excluded.qty""").params(id, symbol, q, price).update();
      invInbox.add(0, map("id", "i" + oid, "t", "Order filled", "d", (sell ? "Sold " : "Bought ") + q.stripTrailingZeros().toPlainString() + " " + title + " at " + sign + price.toPlainString(),
          "go", "orderdetail/" + oid, "when", when, "read", daysAgo > 12));
    }
    s.db.sql("insert into invest_orders (user_id, id, symbol, side, type, qty, limit_price, fill_price, fees, status, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .params(id, oid, symbol, side, type, q, dropped ? price : null, dropped ? null : price, dropped ? BigDecimal.ZERO : fee, status, Timestamp.from(at)).update();
    invOrders.add(0, map("id", oid, "s", symbol, "side", side, "type", type, "q", q, "lim", dropped ? price : null, "px", dropped ? null : price, "st", status, "when", when, "cur", sign));
  }

  /** This month's bills: some already paid, some waiting. */
  private List<Map<String, Object>> dueNow() {
    List<Map<String, Object>> list = new ArrayList<>();
    for (int k = 0; k < bills.length; k++) {
      String[] b = bills[k];
      BigDecimal due = (n + k) % 3 == 0 ? money(between(220, 1300)) : BigDecimal.ZERO;
      if (due.signum() > 0) s.db.sql("update bills set due = ?, paid_at = null where user_id = ? and id = ?").params(due, id, b[0]).update();
      list.add(map("id", b[0], "n", b[1], "co", b[2], "no", (1000 + r.nextInt(9000)) + " " + (1000 + r.nextInt(9000)), "due", due, "auto", (n + k) % 4 == 1, "ico", b[3]));
    }
    return list;
  }

  // ── what each app keeps for this person ──

  private void save(String app, Map<String, Object> doc) {
    s.db.sql("insert into app_state (user_id, app, doc, rev) values (?, ?, ?::jsonb, 1)").params(id, app, s.json.writeValueAsString(doc)).update();
  }

  private String theme() { return n % 6 == 5 ? "dark" : "light"; }

  private Map<String, Object> servicesDoc() {
    List<Map<String, Object>> newest = new ArrayList<>(svcOrders);
    Collections.reverse(newest);
    List<Map<String, Object>> inbox = new ArrayList<>();
    for (Map<String, Object> o : newest) {
      if ("ride".equals(o.get("svc")) || inbox.size() == 5) continue;
      String svc = (String) o.get("svc");
      inbox.add(map("id", "n" + o.get("id"), "t", svc.substring(0, 1).toUpperCase(Locale.ROOT) + svc.substring(1) + ("cancelled".equals(o.get("status")) ? ": order cancelled" : ": order placed"),
          "d", o.get("title") + " · ₺" + String.format(Locale.US, "%,.2f", ((Number) o.get("total")).doubleValue()), "go", "track/" + o.get("id"), "read", !inbox.isEmpty() || n % 2 == 0));
    }
    List<String> favs = newest.stream().map(o -> (String) o.get("store")).filter(x -> x != null && x.startsWith("b-")).distinct().limit(1 + n % 3).toList();
    return map("addr", "home", "addrs", addrs, "pay", n % 5 == 0 ? "card" : "balance", "points", (long) points, "plusTrial", !plus, "orders", newest, "favs", favs,
        "carts", map(), "inbox", inbox, "theme", theme(),
        "reminders", List.of(map("id", "r1", "who", pick(new String[] {"Mum", "Dad", "Grandma"}), "what", "Birthday", "date", (3 + r.nextInt(24)) + " February")),
        "places", List.of(map("l", "Home", "a", addrs.get(0).get("area")), map("l", "Work", "a", WORKS.get(city)[1])));
  }

  private Map<String, Object> financeDoc(List<Map<String, Object>> due) {
    List<Map<String, Object>> txs = s.db.sql("""
        select e.id, e.merchant, e.category, e.amount, e.created_at, e.ref_type from ledger_entries e join accounts a on a.id = e.account_id
        where a.user_id = ? and a.kind = 'MAIN' and a.currency = 'TRY' order by e.created_at desc, e.id desc""").param(id).query((rs, i) -> {
          Instant at = rs.getTimestamp(5).toInstant();
          String card = !"card".equals(rs.getString(6)) ? "" : "Subscriptions".equals(rs.getString(3)) ? "c2" : "c1";
          return map("id", "t" + rs.getLong(1), "m", rs.getString(2), "cat", rs.getString(3), "v", rs.getBigDecimal(4), "at", at.toEpochMilli(), "when", WHEN.format(at.atZone(TR)), "card", card);
        }).list();
    List<Map<String, Object>> cards = List.of(
        map("id", "c1", "kind", "physical", "n", "Debit card", "last", String.valueOf(1000 + r.nextInt(9000)), "frozen", false, "online", true, "contactless", true, "atm", true, "abroad", n % 2 == 0, "limit", 15000),
        map("id", "c2", "kind", "virtual", "n", "Online shopping", "last", String.valueOf(1000 + r.nextInt(9000)), "frozen", false, "online", true, "contactless", false, "atm", false, "abroad", true, "limit", 5000));
    String[] goals = {"Holiday in Bodrum", "New laptop", "Wedding", "Car", "Trip to Japan"};
    List<Map<String, Object>> vaults = List.of(
        map("id", "v1", "n", goals[n % goals.length], "goal", 20000 + 5000 * r.nextInt(9), "have", s.ledger.balance(id, Posting.vault("v1")), "date", "June 2027", "round", true),
        map("id", "v2", "n", "Emergency fund", "goal", 50000, "have", s.ledger.balance(id, Posting.vault("v2")), "date", "", "round", false));
    List<Map<String, Object>> inbox = new ArrayList<>();
    for (Map<String, Object> b : due) {
      if (((BigDecimal) b.get("due")).signum() > 0) inbox.add(map("id", "n" + b.get("id"), "t", b.get("n") + " bill is ready", "d", b.get("co") + " · ₺" + b.get("due"), "go", "bill/" + b.get("id"), "read", n % 2 == 0));
    }
    return map("activated", verified, "hide", false, "acct", "TRY", "inbox", inbox, "vaults", vaults, "cards", cards, "bills", due, "sched", List.of(), "people", people, "tx", txs,
        "points", (long) points, "roundups", money(0), "theme", theme(),
        "budgets", map("Groceries", 3000 + 500 * r.nextInt(8), "Eating out", 2000 + 500 * r.nextInt(8), "Transport", 1000 + 250 * r.nextInt(8)));
  }

  private Map<String, Object> investDoc() {
    List<Map<String, Object>> inbox = new ArrayList<>(invInbox.subList(0, Math.min(6, invInbox.size())));
    if (!invests) inbox.add(map("id", "w1", "t", "Welcome to swipe invest", "d", "Open your account to start investing", "go", "open", "when", "Now", "read", false));
    return map("opened", invests, "risk", invests ? new String[] {"Cautious", "Balanced", "Growth"}[n % 3] : null, "lvl", 0, "opts", List.of(), "futs", List.of(), "orders", invOrders,
        "transfers", invMoves, "alerts", invests ? List.of(map("s", "NVDA", "k", "above", "v", 150 + 5 * r.nextInt(6))) : List.of(), "plans", List.of(), "inbox", inbox,
        "watchlists", map("My list", crypto ? List.of("BTC", "ETH", "NVDA", "THYAO") : List.of("AAPL", "THYAO", "ASELS", "SPY")), "wl", "My list", "points", 0, "theme", theme());
  }
}
