package app.swipe.admin;

import app.swipe.common.ApiException;
import app.swipe.security.Me;
import app.swipe.security.Roles;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** A customer asks to become a seller or a courier, and sees what came of it. Deciding is in {@link Admin}. */
@RestController
@RequestMapping("/api/applications")
public class Applications {
  private final JdbcClient db;

  public Applications(JdbcClient db) { this.db = db; }

  public record Apply(String kind, String wanted, String note) {}

  /** The person's role now and their latest application (null when there is none). */
  @GetMapping
  public Map<String, Object> mine() { return view(Me.id()); }

  @PostMapping
  @Transactional
  public Map<String, Object> apply(@RequestBody Apply a) {
    UUID me = Me.id();
    record Person(boolean guest, String role) {}
    Person p = db.sql("select guest, role from users where id = ? for no key update").param(me)
        .query((rs, i) -> new Person(rs.getBoolean(1), rs.getString(2))).single();
    if (p.guest) throw new ApiException(HttpStatus.FORBIDDEN, "sign_in_first", null, "Create an account or sign in to apply.");
    if (!"customer".equals(p.role)) throw ApiException.conflict("has_role", "This account already has the " + p.role + " role.");
    boolean seller = Roles.SELLER.equals(a.kind());
    if (!seller && !Roles.COURIER.equals(a.kind())) throw ApiException.invalid("kind", "Choose store or courier.");
    String wanted = seller ? text(a.wanted(), "wanted", 80) : null, note = text(a.note(), "note", 300);
    if (seller && wanted == null) throw ApiException.invalid("wanted", "Write the store you want to run.");
    if (seller && note == null) throw ApiException.invalid("note", "Write a short note about yourself or your store.");
    try {
      db.sql("insert into role_applications (id, user_id, kind, wanted, note) values (?, ?, ?, ?, ?)")
          .params(UUID.randomUUID(), me, a.kind(), wanted, note).update();
    } catch (DuplicateKeyException e) {
      throw ApiException.conflict("already_applied", "You already have an application waiting for an answer.");
    }
    return view(me);
  }

  /** Trimmed, null when there is nothing in it. */
  static String text(String s, String field, int max) {
    String t = s == null ? "" : s.replace("\0", "").trim();
    if (t.length() > max) throw ApiException.invalid(field, "Use at most " + max + " characters.");
    return t.isEmpty() ? null : t;
  }

  private Map<String, Object> view(UUID me) {
    Map<String, Object> out = new LinkedHashMap<>();
    out.put("role", db.sql("select role from users where id = ?").param(me).query(String.class).single());
    out.put("application", db.sql("""
        select kind, wanted, note, status, reason, created_at, decided_at from role_applications
        where user_id = ? order by created_at desc, status = 'pending' desc limit 1""").param(me).query((rs, i) -> {
          Map<String, Object> m = new LinkedHashMap<>();
          for (String k : new String[] {"kind", "wanted", "note", "status", "reason"}) m.put(k, rs.getString(k));
          m.put("createdAt", rs.getTimestamp("created_at").toInstant());
          m.put("decidedAt", rs.getTimestamp("decided_at") == null ? null : rs.getTimestamp("decided_at").toInstant());
          return m;
        }).optional().orElse(null));
    return out;
  }
}
