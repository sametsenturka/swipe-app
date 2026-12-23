package app.swipe.security;

import app.swipe.common.ApiException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** What the signed-in user may act as. Read from the database on every call, so a change of role counts at once. */
@Component
public class Roles {
  public static final String SELLER = "seller", COURIER = "courier", ADMIN = "admin";
  private final JdbcClient db;

  public Roles(JdbcClient db) { this.db = db; }

  /** The signed-in user's id, or 403 when the account does not have this role. */
  public UUID require(String role) {
    UUID me = Me.id();
    String has = db.sql("select role from users where id = ?").param(me).query(String.class).optional().orElse("");
    if (!role.equals(has)) throw wrong(role);
    return me;
  }

  /**
   * Reads the role again and keeps it as it is until the transaction ends. An admin who takes it back waits for this,
   * and the other way round, so nobody ends up with work for a role they no longer have.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public void hold(UUID user, String role) {
    String has = db.sql("select role from users where id = ? for share").param(user).query(String.class).optional().orElse("");
    if (!role.equals(has)) throw wrong(role);
  }

  private static ApiException wrong(String role) {
    return new ApiException(HttpStatus.FORBIDDEN, "wrong_role", null, "This is only for " + role + " accounts.");
  }
}
