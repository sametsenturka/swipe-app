package app.swipe.services;

import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** The history of an order that a store and a courier move on: who moved it from which status to which, in the same transaction as the change. */
@Component
class OrderEvents {
  private final JdbcClient db;

  OrderEvents(JdbcClient db) { this.db = db; }

  @Transactional(propagation = Propagation.MANDATORY)
  public void add(UUID ref, String from, String to, UUID actor, String role, String note) {
    db.sql("insert into order_events (order_ref, from_status, to_status, actor_id, actor_role, note) values (?, ?, ?, ?, ?, ?)")
        .params(ref, from, to, actor, role, note).update();
  }
}
