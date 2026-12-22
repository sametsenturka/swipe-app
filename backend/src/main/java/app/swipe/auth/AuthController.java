package app.swipe.auth;

import app.swipe.common.ApiException;
import app.swipe.security.Me;
import app.swipe.security.TokenService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Accounts. People sign in with an email and password. Guest accounts are off unless swipe.auth.guests is true
 * (development and tests); registering with a guest's token names that account and keeps all of its data.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final JdbcClient db;
  private final PasswordEncoder passwords;
  private final TokenService tokens;
  private final Onboarding onboarding;
  private final app.swipe.security.RateLimiter limits;
  private final boolean guests;

  public AuthController(JdbcClient db, PasswordEncoder passwords, TokenService tokens, Onboarding onboarding,
                        app.swipe.security.RateLimiter limits,
                        @org.springframework.beans.factory.annotation.Value("${swipe.auth.guests:false}") boolean guests) {
    this.guests = guests;
    this.limits = limits;
    this.db = db;
    this.passwords = passwords;
    this.tokens = tokens;
    this.onboarding = onboarding;
  }

  public record Register(@NotBlank(message = "Enter your name.") @Size(max = 80) String name,
                         @NotBlank(message = "Enter your email.") @Email(message = "Enter an email like name@example.com.") String email,
                         @Size(min = 8, max = 72, message = "Use at least 8 characters.") String password) {}

  public record Login(@NotBlank(message = "Enter your email.") String email, @NotBlank(message = "Enter your password.") String password) {}

  @PostMapping("/guest")
  @Transactional
  public Map<String, Object> guest(jakarta.servlet.http.HttpServletRequest req) {
    if (!guests) throw new ApiException(HttpStatus.FORBIDDEN, "sign_in_first", null, "Sign in or create an account to use swipe.");
    limits.newAccount(req.getRemoteAddr());
    UUID id = UUID.randomUUID();
    db.sql("insert into users (id) values (?)").param(id).update();
    onboarding.open(id);
    return Map.of("token", tokens.issue(id, true, 0), "user", me(id));
  }

  /** Called with the guest's token: names the account and sets a password. Without a token, creates a new one. */
  @PostMapping("/register")
  @Transactional
  public Map<String, Object> register(@Valid @RequestBody Register r, @org.springframework.web.bind.annotation.RequestHeader(value = "Authorization", required = false) String auth,
                                      jakarta.servlet.http.HttpServletRequest req) {
    String email = normal(r.email());
    if (db.sql("select count(*) from users where email = ?").param(email).query(Long.class).single() > 0) {
      throw taken();
    }
    UUID id = auth != null && auth.startsWith("Bearer ") ? currentGuestOrNull() : null;
    if (id == null) {
      limits.newAccount(req.getRemoteAddr());
      id = UUID.randomUUID();
      db.sql("insert into users (id) values (?)").param(id).update();
      onboarding.open(id);
    }
    try {
      db.sql("update users set email = ?, password_hash = ?, display_name = ?, guest = false where id = ?")
          .params(email, passwords.encode(r.password()), r.name().trim(), id).update();
    } catch (DuplicateKeyException e) { // someone took the email between the check and the save
      throw taken();
    }
    var meta = accountMeta(id);
    return Map.of("token", tokens.issue(id, false, meta.tokenVersion(), meta.role()), "user", me(id));
  }

  @PostMapping("/login")
  public Map<String, Object> login(@Valid @RequestBody Login l) {
    String email = normal(l.email());
    limits.checkLogin(email);
    var row = db.sql("select id, password_hash from users where email = ?").param(email)
        .query((rs, i) -> new String[] {rs.getString(1), rs.getString(2)}).optional();
    if (row.isEmpty() || row.get()[1] == null || !passwords.matches(l.password(), row.get()[1])) {
      limits.failedLogin(email);
      throw new ApiException(HttpStatus.UNAUTHORIZED, "bad_credentials", "password", "Email or password is wrong.");
    }
    limits.clearLogin(email);
    UUID id = UUID.fromString(row.get()[0]);
    var meta = accountMeta(id);
    return Map.of("token", tokens.issue(id, false, meta.tokenVersion(), meta.role()), "user", me(id));
  }

  /** Signs out everywhere: every token issued so far for this account stops working. */
  @PostMapping("/logout")
  public Map<String, Object> logout() {
    db.sql("update users set token_version = token_version + 1 where id = ?").param(Me.id()).update();
    return Map.of("ok", true);
  }

  private record AccountMeta(int tokenVersion, String role) {}

  private AccountMeta accountMeta(UUID id) {
    return db.sql("select token_version, role from users where id = ?").param(id)
        .query((rs, i) -> new AccountMeta(rs.getInt(1), rs.getString(2))).single();
  }

  @GetMapping("/me")
  public Map<String, Object> current() { return me(Me.id()); }

  /** Locale.ROOT: on a Turkish server the default lower case of "I" is a dotless i, which would break emails. */
  private static String normal(String email) { return email.trim().toLowerCase(Locale.ROOT); }

  private static ApiException taken() {
    return ApiException.invalid("email", "An account with this email already exists. Sign in instead.");
  }

  private UUID currentGuestOrNull() {
    try {
      UUID id = Me.id();
      Boolean guest = db.sql("select guest from users where id = ?").param(id).query(Boolean.class).optional().orElse(false);
      return guest ? id : null;
    } catch (RuntimeException e) {
      return null;
    }
  }

  private Map<String, Object> me(UUID id) {
    return db.sql("select id, email, display_name, guest, national_id_verified, role from users where id = ?").param(id)
        .query((rs, i) -> {
          Map<String, Object> m = new LinkedHashMap<>();
          m.put("id", rs.getString(1)); m.put("email", rs.getString(2)); m.put("name", rs.getString(3));
          m.put("guest", rs.getBoolean(4)); m.put("verified", rs.getBoolean(5)); m.put("role", rs.getString(6));
          return m;
        }).single();
  }
}
