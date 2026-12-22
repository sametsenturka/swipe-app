package app.swipe.seed;

import app.swipe.auth.Onboarding;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Optionally creates a COURIER account on startup when swipe.courier.seed-email and
 * swipe.courier.seed-password are configured (enabled by default in the dev profile).
 * Never overwrites an existing account's password; only ensures its role is COURIER.
 */
@Component
public class CourierSeed implements ApplicationRunner {
  private final JdbcClient db;
  private final PasswordEncoder passwords;
  private final Onboarding onboarding;
  private final String email;
  private final String password;
  private final String name;

  public CourierSeed(JdbcClient db, PasswordEncoder passwords, Onboarding onboarding,
                     @Value("${swipe.courier.seed-email:}") String email,
                     @Value("${swipe.courier.seed-password:}") String password,
                     @Value("${swipe.courier.seed-name:Swipe Courier}") String name) {
    this.db = db;
    this.passwords = passwords;
    this.onboarding = onboarding;
    this.email = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    this.password = password == null ? "" : password;
    this.name = (name == null || name.isBlank()) ? "Swipe Courier" : name.trim();
  }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    if (email.isBlank() || password.isBlank()) return;
    var existing = db.sql("select id from users where email = ?").param(email).query(UUID.class).optional();
    if (existing.isPresent()) {
      db.sql("update users set role = 'COURIER', guest = false where id = ? and role <> 'COURIER'").param(existing.get()).update();
      return;
    }
    UUID id = UUID.randomUUID();
    db.sql("insert into users (id, email, password_hash, display_name, guest, role) values (?, ?, ?, ?, false, 'COURIER')")
        .params(id, email, passwords.encode(password), name).update();
    onboarding.open(id);
  }
}
