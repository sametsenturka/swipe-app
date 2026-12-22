package app.swipe.courier;

import app.swipe.common.ApiException;
import app.swipe.services.OrderStages;
import app.swipe.services.ServiceOrders;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Courier workflow over shared delivery orders: view pool/mine/history, claim, release, advance one phase at a time. */
@Service
public class CourierService {
  private static final int MAX_NOTE = 400;
  private static final String COURIER_SVC_SQL = "o.svc in ('food', 'express', 'market', 'water', 'flowers')";

  private final JdbcClient db;
  private final ServiceOrders orders;
  private final ObjectMapper json;

  public CourierService(JdbcClient db, ServiceOrders orders, ObjectMapper json) {
    this.db = db;
    this.orders = orders;
    this.json = json;
  }

  public Map<String, Object> list(UUID courierId, String tab) {
    String which = switch (tab == null ? "pool" : tab) {
      case "mine" -> "mine";
      case "history" -> "history";
      default -> "pool";
    };
    String filter = switch (which) {
      case "mine" -> "and o.status = 'placed' and o.delivered_at is null and o.courier_id = :me";
      case "history" -> "and (o.delivered_at is not null or o.status = 'cancelled')";
      default -> "and o.status = 'placed' and o.delivered_at is null and o.courier_id is null";
    };
    String orderBy = "history".equals(which)
        ? "order by coalesce(o.delivered_at, o.placed_at) desc limit 100"
        : "order by o.placed_at asc limit 100";

    var stmt = db.sql("""
        select o.user_id, o.id, o.svc, o.title, o.mode, o.pay, o.total, o.status, o.scheduled,
               o.placed_at, o.stage_index, o.courier_id, c.display_name, o.claimed_at,
               o.delivered_at, o.courier_note, u.display_name, o.extra::text
        from service_orders o
        join users u on u.id = o.user_id
        left join users c on c.id = o.courier_id
        where """ + " " + COURIER_SVC_SQL + " " + filter + " " + orderBy);
    if ("mine".equals(which)) stmt = stmt.param("me", courierId);
    List<Map<String, Object>> list = stmt.query((rs, i) -> {
      UUID userId = (UUID) rs.getObject(1);
      String orderId = rs.getString(2);
      String svc = rs.getString(3);
      int stageIndex = rs.getInt(11);
      UUID claimedBy = (UUID) rs.getObject(12);
      String status = rs.getString(8);
      var deliveredAt = rs.getTimestamp(15);
      List<String> stages = OrderStages.forService(svc);
      boolean active = "placed".equals(status) && deliveredAt == null;
      Integer nextIndex = active && stageIndex + 1 < stages.size() ? stageIndex + 1 : null;
      String address = extractAddress(rs.getString(18));

      var m = new LinkedHashMap<String, Object>();
      m.put("userId", userId.toString());
      m.put("id", orderId);
      m.put("svc", svc);
      m.put("title", rs.getString(4));
      m.put("mode", rs.getString(5));
      m.put("pay", rs.getString(6));
      m.put("total", rs.getBigDecimal(7));
      m.put("status", status);
      m.put("scheduled", rs.getString(9));
      m.put("placedAt", rs.getTimestamp(10).toInstant());
      m.put("stageIndex", stageIndex);
      m.put("stageLabel", OrderStages.label(svc, stageIndex));
      m.put("stages", stages);
      m.put("nextStageIndex", nextIndex);
      m.put("nextStageLabel", nextIndex == null ? null : stages.get(nextIndex));
      m.put("courierId", claimedBy == null ? null : claimedBy.toString());
      m.put("courierName", rs.getString(13));
      m.put("claimedByMe", courierId.equals(claimedBy));
      m.put("claimedAt", rs.getTimestamp(14) == null ? null : rs.getTimestamp(14).toInstant());
      m.put("deliveredAt", deliveredAt == null ? null : deliveredAt.toInstant());
      m.put("note", rs.getString(16));
      m.put("customerName", rs.getString(17));
      m.put("address", address);
      return (Map<String, Object>) m;
    }).list();

    for (Map<String, Object> row : list) {
      UUID uid = UUID.fromString((String) row.get("userId"));
      String oid = (String) row.get("id");
      row.put("items", items(uid, oid));
      row.put("history", orders.phases(uid, oid));
    }

    return Map.of("tab", which, "orders", list, "counts", counts(courierId));
  }

  public Map<String, Long> counts(UUID courierId) {
    long pool = db.sql("select count(*) from service_orders o where " + COURIER_SVC_SQL
        + " and o.status = 'placed' and o.delivered_at is null and o.courier_id is null").query(Long.class).single();
    long mine = db.sql("select count(*) from service_orders o where " + COURIER_SVC_SQL
        + " and o.status = 'placed' and o.delivered_at is null and o.courier_id = ?").param(courierId).query(Long.class).single();
    long history = db.sql("select count(*) from service_orders o where " + COURIER_SVC_SQL
        + " and (o.delivered_at is not null or o.status = 'cancelled')").query(Long.class).single();
    return Map.of("pool", pool, "mine", mine, "history", history);
  }

  @Transactional
  public Map<String, Object> claim(UUID courierId, UUID userId, String orderId) {
    Row o = lockOrder(userId, orderId);
    ensureActiveDelivery(o);
    if (o.courierId != null && !o.courierId.equals(courierId)) {
      throw ApiException.conflict("already_claimed", "Another courier has already claimed this order.");
    }
    if (o.courierId == null) {
      db.sql("update service_orders set courier_id = ?, claimed_at = now() where user_id = ? and id = ?")
          .params(courierId, userId, orderId).update();
      ensureInitialPhase(userId, orderId, o.svc);
    }
    return one(courierId, userId, orderId);
  }

  @Transactional
  public Map<String, Object> release(UUID courierId, UUID userId, String orderId) {
    Row o = lockOrder(userId, orderId);
    ensureActiveDelivery(o);
    if (!courierId.equals(o.courierId)) {
      throw new ApiException(HttpStatus.FORBIDDEN, "not_owner", null, "You can only release orders you claimed.");
    }
    db.sql("update service_orders set courier_id = null, claimed_at = null where user_id = ? and id = ?")
        .params(userId, orderId).update();
    return one(courierId, userId, orderId);
  }

  @Transactional
  public Map<String, Object> advancePhase(UUID courierId, UUID userId, String orderId, Integer targetIndex, String rawNote) {
    Row o = lockOrder(userId, orderId);
    ensureActiveDelivery(o);
    if (!courierId.equals(o.courierId)) {
      throw ApiException.conflict("not_claimed", "Claim this order before updating its phase.");
    }
    List<String> stages = OrderStages.forService(o.svc);
    int expected = o.stageIndex + 1;
    if (expected >= stages.size()) {
      throw ApiException.conflict("already_delivered", "This order is already delivered.");
    }
    if (targetIndex == null || targetIndex != expected) {
      throw ApiException.invalid("phase", "Phases must move forward one step at a time. Next phase is: " + stages.get(expected) + ".");
    }
    String note = cleanNote(rawNote);
    ensureInitialPhase(userId, orderId, o.svc);
    String label = stages.get(targetIndex);
    boolean delivered = targetIndex == stages.size() - 1;
    if (delivered) {
      db.sql("""
          update service_orders
          set stage_index = ?, delivered_at = now(), courier_note = coalesce(cast(? as text), courier_note)
          where user_id = ? and id = ?""")
          .params(targetIndex, note, userId, orderId).update();
    } else {
      db.sql("""
          update service_orders
          set stage_index = ?, courier_note = coalesce(cast(? as text), courier_note)
          where user_id = ? and id = ?""")
          .params(targetIndex, note, userId, orderId).update();
    }
    db.sql("insert into service_order_phases (user_id, order_id, stage_index, stage_label, note, courier_id) values (?, ?, ?, ?, ?, ?)")
        .params(userId, orderId, targetIndex, label, note, courierId).update();
    return one(courierId, userId, orderId);
  }

  private void ensureInitialPhase(UUID userId, String orderId, String svc) {
    long count = db.sql("select count(*) from service_order_phases where user_id = ? and order_id = ?")
        .params(userId, orderId).query(Long.class).single();
    if (count == 0) {
      db.sql("insert into service_order_phases (user_id, order_id, stage_index, stage_label, note, courier_id) values (?, ?, 0, ?, ?, null)")
          .params(userId, orderId, OrderStages.label(svc, 0), "Order placed by customer").update();
    }
  }

  private void ensureActiveDelivery(Row o) {
    if (!OrderStages.isCourierService(o.svc)) {
      throw ApiException.invalid("svc", "This order type is not handled by couriers.");
    }
    if (!"placed".equals(o.status)) {
      throw ApiException.conflict("cancelled", "This order was cancelled.");
    }
    if (o.delivered) {
      throw ApiException.conflict("already_delivered", "This order is already delivered.");
    }
  }

  private Map<String, Object> one(UUID courierId, UUID userId, String orderId) {
    var m = db.sql("""
        select o.user_id, o.id, o.svc, o.title, o.mode, o.pay, o.total, o.status, o.scheduled,
               o.placed_at, o.stage_index, o.courier_id, c.display_name, o.claimed_at,
               o.delivered_at, o.courier_note, u.display_name, o.extra::text
        from service_orders o
        join users u on u.id = o.user_id
        left join users c on c.id = o.courier_id
        where o.user_id = ? and o.id = ?""")
        .params(userId, orderId).query((rs, i) -> {
          String svc = rs.getString(3);
          int stageIndex = rs.getInt(11);
          UUID claimedBy = (UUID) rs.getObject(12);
          String status = rs.getString(8);
          var deliveredAt = rs.getTimestamp(15);
          List<String> stages = OrderStages.forService(svc);
          boolean active = "placed".equals(status) && deliveredAt == null;
          Integer nextIndex = active && stageIndex + 1 < stages.size() ? stageIndex + 1 : null;
          var out = new LinkedHashMap<String, Object>();
          out.put("userId", rs.getObject(1).toString());
          out.put("id", rs.getString(2));
          out.put("svc", svc);
          out.put("title", rs.getString(4));
          out.put("mode", rs.getString(5));
          out.put("pay", rs.getString(6));
          out.put("total", rs.getBigDecimal(7));
          out.put("status", status);
          out.put("scheduled", rs.getString(9));
          out.put("placedAt", rs.getTimestamp(10).toInstant());
          out.put("stageIndex", stageIndex);
          out.put("stageLabel", OrderStages.label(svc, stageIndex));
          out.put("stages", stages);
          out.put("nextStageIndex", nextIndex);
          out.put("nextStageLabel", nextIndex == null ? null : stages.get(nextIndex));
          out.put("courierId", claimedBy == null ? null : claimedBy.toString());
          out.put("courierName", rs.getString(13));
          out.put("claimedByMe", courierId.equals(claimedBy));
          out.put("claimedAt", rs.getTimestamp(14) == null ? null : rs.getTimestamp(14).toInstant());
          out.put("deliveredAt", deliveredAt == null ? null : deliveredAt.toInstant());
          out.put("note", rs.getString(16));
          out.put("customerName", rs.getString(17));
          out.put("address", extractAddress(rs.getString(18)));
          return out;
        }).optional().orElseThrow(() -> ApiException.notFound("Order " + orderId));
    m.put("items", items(userId, orderId));
    m.put("history", orders.phases(userId, orderId));
    m.put("counts", counts(courierId));
    return m;
  }

  private List<Map<String, Object>> items(UUID userId, String orderId) {
    return db.sql("""
        select l.qty, i.name
        from service_order_lines l
        join items i on i.id = l.item_id
        where l.user_id = ? and l.order_id = ?
        order by l.line_key asc""")
        .params(userId, orderId).query((rs, i) -> Map.<String, Object>of("qty", rs.getInt(1), "name", rs.getString(2))).list();
  }

  private record Row(String svc, String status, int stageIndex, UUID courierId, boolean delivered) {}

  private Row lockOrder(UUID userId, String orderId) {
    return db.sql("select svc, status, stage_index, courier_id, delivered_at is not null from service_orders where user_id = ? and id = ? for update")
        .params(userId, orderId).query((rs, i) -> new Row(rs.getString(1), rs.getString(2), rs.getInt(3),
            (UUID) rs.getObject(4), rs.getBoolean(5))).optional()
        .orElseThrow(() -> ApiException.notFound("Order " + orderId));
  }

  private String extractAddress(String extraJson) {
    if (extraJson == null || extraJson.isBlank()) return "";
    try {
      JsonNode n = json.readTree(extraJson);
      if (n.hasNonNull("addr")) {
        String addr = n.path("addr").asString();
        if (!addr.isBlank()) return addr;
      }
      if (n.hasNonNull("ad")) {
        String ad = n.path("ad").asString();
        if (!ad.isBlank()) return ad;
      }
      return "";
    } catch (RuntimeException e) {
      return "";
    }
  }

  private static String cleanNote(String note) {
    if (note == null) return null;
    String t = note.trim();
    if (t.isEmpty()) return null;
    if (t.length() > MAX_NOTE) throw ApiException.invalid("note", "Keep the note under " + MAX_NOTE + " characters.");
    return t;
  }
}
