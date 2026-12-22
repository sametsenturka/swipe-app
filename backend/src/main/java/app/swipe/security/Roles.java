package app.swipe.security;

import app.swipe.common.ApiException;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** What the signed-in user may act as. Read from the database on every call, so a change of role counts at once. */
@Component
public class Roles {
  public static final String SELLER = "seller", COURIER = "courier";
  private final JdbcClient db;

  public Roles(JdbcClient db) { this.db = db; }

  /** The signed-in user's id, or 403 when the account does not have this role. */
  public UUID require(String role) {
    UUID me = Me.id();
    String has = db.sql("select role from users where id = ?").param(me).query(String.class).optional().orElse("");
    if (!role.equals(has)) throw new ApiException(HttpStatus.FORBIDDEN, "wrong_role", null, "This is only for " + role + " accounts.");
    return me;
  }
}
