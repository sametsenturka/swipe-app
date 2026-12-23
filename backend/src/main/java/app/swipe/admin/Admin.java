package app.swipe.admin;

import app.swipe.common.ApiException;
import app.swipe.security.Roles;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What an admin does: decide on applications, give stores an owner, take a role back. Each change and its line in
 * admin_actions are one transaction. Of orders there are only counts here; addresses, order contents and balances are never read.
 * Locks are taken in one order (application, person, store), so two admins can not wait for each other in a circle.
 */
@Service
public class Admin {
  private final JdbcClient db;

  public Admin(JdbcClient db) { this.db = db; }

  private record Person(UUID id, String email, String role) {}

  private record Place(String ref, String table, String id, String name, UUID owner, String ownerEmail) {}

  // ── applications ──

  /** The ones waiting for an answer, the longest wait first. */
  public List<Map<String, Object>> applications() {
    return db.sql("""
        select a.id as ref, a.kind, a.wanted, a.note, a.created_at, u.display_name as name, u.email
        from role_applications a join users u on u.id = a.user_id where a.status = 'pending' order by a.created_at limit 200""")
        .query((rs, i) -> {
          Map<String, Object> m = texts(rs, "ref", "kind", "wanted", "note", "name", "email");
          m.put("createdAt", rs.getTimestamp("created_at").toInstant());
          return m;
        }).list();
  }

  @Transactional
  public Map<String, Object> approve(UUID admin, UUID ref, String place) {
    record App(UUID user, String kind) {}
    App a = db.sql("select user_id, kind, status from role_applications where id = ? for update").param(ref)
        .query((rs, i) -> { pending(rs.getString(3)); return new App(rs.getObject(1, UUID.class), rs.getString(2)); })
        .optional().orElseThrow(() -> ApiException.notFound("Application"));
    // The account may have got a role since the person applied; that one is never written over.
    Person p = lock(a.user);
    if (!"customer".equals(p.role)) throw ApiException.conflict("not_customer", "This account already has the " + p.role + " role, so nothing was changed. You can reject the application.");
    boolean seller = Roles.SELLER.equals(a.kind);
    if (seller && (place == null || place.isBlank())) throw ApiException.invalid("place", "Choose the store this person gets.");
    db.sql("update users set role = ? where id = ?").params(a.kind, p.id).update();
    Place s = null;
    if (seller) {
      s = lockPlace(place);
      if (s.owner != null) throw ApiException.conflict("store_taken", s.name + " already has an owner. Choose another store.");
      own(s, p.id);
    }
    db.sql("update role_applications set status = 'approved', decided_by = ?, decided_at = now() where id = ?").params(admin, ref).update();
    record(admin, "approved", p, s, a.kind);
    return Map.of("ref", ref, "status", "approved");
  }

  @Transactional
  public Map<String, Object> reject(UUID admin, UUID ref, String reason) {
    String why = Applications.text(reason, "reason", 200);
    if (why == null) throw ApiException.invalid("reason", "Write a reason. The person sees it.");
    UUID user = db.sql("select user_id, status from role_applications where id = ? for update").param(ref)
        .query((rs, i) -> { pending(rs.getString(2)); return rs.getObject(1, UUID.class); })
        .optional().orElseThrow(() -> ApiException.notFound("Application"));
    db.sql("update role_applications set status = 'rejected', reason = ?, decided_by = ?, decided_at = now() where id = ?").params(why, admin, ref).update();
    record(admin, "rejected", lock(user), null, why);
    return Map.of("ref", ref, "status", "rejected");
  }

  private static void pending(String status) {
    if (!"pending".equals(status)) throw ApiException.conflict("already_decided", "This application was already " + status + ".");
  }

  // ── stores and market sellers ──

  /** The market itself is left out: owning it gives nothing, its sellers are the places with an owner. Rides have no store. */
  private static final String PLACES = """
      select p.*, u.display_name as owner, u.email as owner_email from (
        select 'store:' || s.id as ref, s.svc, s.name, s.owner_id,
          (select count(*) from service_orders o where o.store_id = s.id and o.status = 'placed') as waiting,
          (select count(*) from service_orders o where o.store_id = s.id and o.status in ('placed', 'accepted', 'ready')) as open
        from stores s where s.svc in ('food', 'express', 'water', 'flowers')
        union all
        select 'market:' || m.id, 'market', m.name, m.owner_id,
          (select count(*) from service_orders o where o.seller_id = m.id and o.status = 'placed'),
          (select count(*) from service_orders o where o.seller_id = m.id and o.status in ('placed', 'accepted', 'ready'))
        from market_sellers m) p left join users u on u.id = p.owner_id""";

  /** Without an owner first, of those the ones with the most orders waiting: nobody can accept these. */
  public List<Map<String, Object>> places() {
    return db.sql(PLACES + " order by p.owner_id is not null, p.waiting desc, p.svc, p.name").query((rs, i) -> placeView(rs)).list();
  }

  @Transactional
  public Map<String, Object> assign(UUID admin, String ref, String email, UUID was, boolean confirm) {
    String mail = mail(email);
    Person p = db.sql("select id, email, role from users where email = ? and not guest for no key update").param(mail)
        .query((rs, i) -> person(rs)).optional().orElseThrow(() -> ApiException.invalid("email", "There is no account with this email."));
    if (!Roles.SELLER.equals(p.role)) throw ApiException.invalid("email", "This is not a seller account. The person has to apply first.");
    Place s = seen(ref, was);
    if (p.id.equals(s.owner)) throw ApiException.invalid("email", "This person already owns " + s.name + ".");
    if (s.owner != null && !confirm) warn(openOrders(s), "They go to the new owner.");
    own(s, p.id);
    record(admin, s.owner == null ? "owner_set" : "owner_changed", p, s, s.owner == null ? null : "before: " + s.ownerEmail);
    return place(ref);
  }

  @Transactional
  public Map<String, Object> remove(UUID admin, String ref, UUID was, boolean confirm) {
    Place s = seen(ref, was);
    if (s.owner == null) throw ApiException.conflict("no_owner", s.name + " has no owner.");
    if (!confirm) warn(openOrders(s), "Without an owner nobody can move them on.");
    own(s, null);
    record(admin, "owner_removed", new Person(s.owner, s.ownerEmail, null), s, null);
    return place(ref);
  }

  /** The store, locked, if it still has the owner the admin was looking at. */
  private Place seen(String ref, UUID was) {
    Place s = lockPlace(ref);
    if (!Objects.equals(s.owner, was)) throw ApiException.conflict("owner_changed", "The owner of " + s.name + " was changed in the meantime. Look again.");
    return s;
  }

  private Place lockPlace(String ref) {
    String[] r = ref.split(":", 2);
    String table = r.length < 2 ? null : switch (r[0]) { case "store" -> "stores"; case "market" -> "market_sellers"; default -> null; };
    if (table == null) throw ApiException.notFound("Store");
    return db.sql("select p.id, p.name, p.owner_id, (select email from users u where u.id = p.owner_id) from " + table + " p where p.id = ?"
            + ("stores".equals(table) ? " and p.svc in ('food', 'express', 'water', 'flowers')" : "") + " for no key update of p").param(r[1])
        .query((rs, i) -> new Place(ref, table, rs.getString(1), rs.getString(2), rs.getObject(3, UUID.class), rs.getString(4)))
        .optional().orElseThrow(() -> ApiException.notFound("Store"));
  }

  private void own(Place s, UUID owner) { db.sql("update " + s.table + " set owner_id = ? where id = ?").params(owner, s.id).update(); }

  private Map<String, Object> place(String ref) { return db.sql(PLACES + " where p.ref = ?").param(ref).query((rs, i) -> placeView(rs)).single(); }

  private long openOrders(Place s) { return db.sql("select p.open from (" + PLACES + ") p where p.ref = ?").param(s.ref).query(Long.class).single(); }

  private static void warn(long open, String what) {
    if (open > 0) throw ApiException.conflict("open_orders", (open == 1 ? "There is 1 open order. " : "There are " + open + " open orders. ") + what);
  }

  private static Map<String, Object> placeView(ResultSet rs) throws SQLException {
    Map<String, Object> m = texts(rs, "ref", "svc", "name", "owner", "owner_email", "owner_id");
    m.put("ownerEmail", m.remove("owner_email"));
    m.put("ownerId", m.remove("owner_id"));
    m.put("waiting", rs.getLong("waiting"));
    m.put("open", rs.getLong("open"));
    return m;
  }

  // ── people ──

  private static final String PEOPLE = """
      select u.id as ref, u.display_name as name, u.email, u.role,
        (select string_agg(x.name, ', ' order by x.name) from (select name from stores where owner_id = u.id and svc in ('food', 'express', 'water', 'flowers')
          union all select name from market_sellers where owner_id = u.id) x) as stores,
        (select count(*) from service_orders o where o.courier_id = u.id and o.status in ('accepted', 'ready', 'picked_up')) as packages
      from users u where not u.guest""";

  /** Everyone with a role. Customers are not listed. */
  public List<Map<String, Object>> people() {
    return db.sql(PEOPLE + " and u.role <> 'customer' order by u.role, u.email limit 500").query((rs, i) -> personView(rs)).list();
  }

  /** One person, by their whole email: a part of it would let an admin leaf through the customers. */
  public List<Map<String, Object>> search(String email) {
    return db.sql(PEOPLE + " and u.email = ?").param(mail(email)).query((rs, i) -> personView(rs)).list();
  }

  /** Back to customer. A seller's stores lose their owner in the same transaction. */
  @Transactional
  public Map<String, Object> revoke(UUID admin, UUID ref, boolean confirm) {
    Person p = lock(ref);
    String detail = p.role;
    switch (p.role) {
      case Roles.COURIER -> { // the lock above holds back a claim of this courier, see Roles.hold
        long n = db.sql("select count(*) from service_orders where courier_id = ? and status in ('accepted', 'ready', 'picked_up')").param(ref).query(Long.class).single();
        if (n > 0) throw ApiException.conflict("open_packages", "This courier still has " + (n == 1 ? "1 package" : n + " packages") + ". They have to deliver them or give them back first.");
      }
      case Roles.SELLER -> {
        List<Place> own = new ArrayList<>();
        for (String r : db.sql("select p.ref from (" + PLACES + ") p where p.owner_id = ? order by p.ref").param(ref).query(String.class).list()) own.add(lockPlace(r));
        own.removeIf(s -> !ref.equals(s.owner)); // given to someone else a moment ago
        if (!confirm) warn(own.stream().mapToLong(this::openOrders).sum(), "Without an owner nobody can move them on.");
        own.forEach(s -> own(s, null));
        if (!own.isEmpty()) detail += "; stores without an owner now: " + String.join(", ", own.stream().map(Place::name).toList());
      }
      case Roles.ADMIN -> throw new ApiException(HttpStatus.FORBIDDEN, "admin_role", null, "The admin role can only be changed in the database.");
      default -> throw ApiException.conflict("no_role", "This person has no role to remove.");
    }
    db.sql("update users set role = 'customer' where id = ?").param(ref).update();
    record(admin, "role_removed", p, null, detail);
    return db.sql(PEOPLE + " and u.id = ?").param(ref).query((rs, i) -> personView(rs)).single();
  }

  /** Not "for update": that would also hold up every order step that writes this person's id. */
  private Person lock(UUID id) {
    return db.sql("select id, email, role from users where id = ? and not guest for no key update").param(id)
        .query((rs, i) -> person(rs)).optional().orElseThrow(() -> ApiException.notFound("Person"));
  }

  private static Person person(ResultSet rs) throws SQLException { return new Person(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3)); }

  private static Map<String, Object> personView(ResultSet rs) throws SQLException {
    Map<String, Object> m = texts(rs, "ref", "name", "email", "role", "stores");
    m.put("packages", rs.getLong("packages"));
    return m;
  }

  /** Locale.ROOT for the same reason as in AuthController. */
  private static String mail(String email) {
    String m = email == null ? "" : email.replace("\0", "").trim().toLowerCase(Locale.ROOT);
    if (m.isEmpty()) throw ApiException.invalid("email", "Enter the whole email.");
    return m;
  }

  // ── log ──

  private void record(UUID admin, String action, Person p, Place s, String detail) {
    db.sql("""
        insert into admin_actions (admin_id, admin_email, action, person_id, person_email, place, place_name, detail)
        values (?, (select email from users where id = ?), ?, ?, ?, ?, ?, ?)""")
        .params(admin, admin, action, p.id, p.email, s == null ? null : s.ref, s == null ? null : s.name, detail).update();
  }

  public List<Map<String, Object>> log() {
    return db.sql("select id::text as ref, admin_email as admin, action, person_email as person, place_name as place, detail, created_at from admin_actions order by id desc limit 200")
        .query((rs, i) -> {
          Map<String, Object> m = texts(rs, "ref", "admin", "action", "person", "place", "detail");
          m.put("at", rs.getTimestamp("created_at").toInstant());
          return m;
        }).list();
  }

  private static Map<String, Object> texts(ResultSet rs, String... names) throws SQLException {
    Map<String, Object> m = new LinkedHashMap<>();
    for (String n : names) m.put(n, rs.getString(n));
    return m;
  }
}
