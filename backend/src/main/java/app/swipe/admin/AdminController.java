package app.swipe.admin;

import app.swipe.security.Roles;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The admin panel's API. Every call first reads the role from the database. No call can give or take the admin role. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {
  private final Admin admin;
  private final Roles roles;
  private final app.swipe.services.StoreOrders orders;

  public AdminController(Admin admin, Roles roles, app.swipe.services.StoreOrders orders) {
    this.admin = admin;
    this.roles = roles;
    this.orders = orders;
  }

  public record Approve(String place) {}

  public record Reject(String reason) {}

  /** was: the owner's id the admin saw, null for none. confirm: go on although there are open orders. */
  public record Assign(String email, UUID was, Boolean confirm) {}

  public record Remove(UUID was, Boolean confirm) {}

  public record Revoke(Boolean confirm) {}

  public record Search(String email) {}

  @GetMapping("/applications")
  public List<Map<String, Object>> applications() {
    me();
    return admin.applications();
  }

  @PostMapping("/applications/{ref}/approve")
  public Map<String, Object> approve(@PathVariable UUID ref, @RequestBody Approve a) { return admin.approve(me(), ref, a.place()); }

  @PostMapping("/applications/{ref}/reject")
  public Map<String, Object> reject(@PathVariable UUID ref, @RequestBody Reject r) { return admin.reject(me(), ref, r.reason()); }

  @GetMapping("/stores")
  public List<Map<String, Object>> stores() {
    me();
    return admin.places();
  }

  @PostMapping("/stores/{ref}/assign")
  public Map<String, Object> assign(@PathVariable String ref, @RequestBody Assign a) { return admin.assign(me(), ref, a.email(), a.was(), sure(a.confirm())); }

  @PostMapping("/stores/{ref}/remove")
  public Map<String, Object> remove(@PathVariable String ref, @RequestBody Remove r) { return admin.remove(me(), ref, r.was(), sure(r.confirm())); }

  @GetMapping("/people")
  public List<Map<String, Object>> people() {
    me();
    return admin.people();
  }

  /** A POST, so that the email does not end up in the address and with it in access logs. */
  @PostMapping("/people/search")
  public List<Map<String, Object>> search(@RequestBody Search s) {
    me();
    return admin.search(s.email());
  }

  @PostMapping("/people/{ref}/revoke")
  public Map<String, Object> revoke(@PathVariable UUID ref, @RequestBody Revoke r) { return admin.revoke(me(), ref, sure(r.confirm())); }

  /** [T4] Orders that wait longer than they should. */
  @GetMapping("/stuck")
  public List<Map<String, Object>> stuck() {
    me();
    return orders.stuck();
  }

  @GetMapping("/log")
  public List<Map<String, Object>> log() {
    me();
    return admin.log();
  }

  private static boolean sure(Boolean confirm) { return Boolean.TRUE.equals(confirm); }

  private UUID me() { return roles.require(Roles.ADMIN); }
}
