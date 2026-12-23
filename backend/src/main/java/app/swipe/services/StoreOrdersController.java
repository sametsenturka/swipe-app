package app.swipe.services;

import app.swipe.security.Roles;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The seller's and the courier's side of an order: food, express, water, flowers and market. */
@RestController
public class StoreOrdersController {
  private final StoreOrders orders;
  private final Roles roles;

  public StoreOrdersController(StoreOrders orders, Roles roles) {
    this.orders = orders;
    this.roles = roles;
  }

  public record Reason(String reason) {}

  public record Item(String line) {}

  @GetMapping("/api/seller/orders")
  public List<Map<String, Object>> sellerOrders(@RequestParam(required = false) String status) { return orders.forSeller(seller(), status); }

  @PostMapping("/api/seller/orders/{ref}/accept")
  public Map<String, Object> accept(@PathVariable UUID ref) { return orders.accept(seller(), ref); }

  @PostMapping("/api/seller/orders/{ref}/reject")
  public Map<String, Object> reject(@PathVariable UUID ref, @RequestBody Reason r) { return orders.reject(seller(), ref, r.reason()); }

  @PostMapping("/api/seller/orders/{ref}/ready")
  public Map<String, Object> ready(@PathVariable UUID ref) { return orders.ready(seller(), ref); }

  @PostMapping("/api/seller/orders/{ref}/hand-over")
  public Map<String, Object> handOver(@PathVariable UUID ref) { return orders.handOver(seller(), ref); }

  @PostMapping("/api/seller/orders/{ref}/out-of-stock")
  public Map<String, Object> outOfStock(@PathVariable UUID ref, @RequestBody Item i) { return orders.outOfStock(seller(), ref, i.line()); }

  @GetMapping("/api/courier/orders/available")
  public List<Map<String, Object>> available() {
    courier();
    return orders.available();
  }

  @GetMapping("/api/courier/orders")
  public List<Map<String, Object>> courierOrders() { return orders.forCourier(courier()); }

  @PostMapping("/api/courier/orders/{ref}/claim")
  public Map<String, Object> claim(@PathVariable UUID ref) { return orders.claim(courier(), ref); }

  @PostMapping("/api/courier/orders/{ref}/release")
  public Map<String, Object> release(@PathVariable UUID ref) { return orders.release(courier(), ref); }

  @PostMapping("/api/courier/orders/{ref}/pick-up")
  public Map<String, Object> pickUp(@PathVariable UUID ref) { return orders.pickUp(courier(), ref); }

  @PostMapping("/api/courier/orders/{ref}/deliver")
  public Map<String, Object> deliver(@PathVariable UUID ref) { return orders.deliver(courier(), ref); }

  @PostMapping("/api/courier/orders/{ref}/undelivered")
  public Map<String, Object> undelivered(@PathVariable UUID ref, @RequestBody Reason r) { return orders.undelivered(courier(), ref, r.reason()); }

  private UUID seller() { return roles.require(Roles.SELLER); }

  private UUID courier() { return roles.require(Roles.COURIER); }
}
