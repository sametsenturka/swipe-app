package app.swipe.services;

import app.swipe.security.Me;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ServicesController {
  private final ServiceOrders orders;
  private final Catalog catalog;
  private final org.springframework.jdbc.core.simple.JdbcClient db;

  public ServicesController(ServiceOrders orders, Catalog catalog, org.springframework.jdbc.core.simple.JdbcClient db) {
    this.orders = orders;
    this.catalog = catalog;
    this.db = db;
  }

  public record Refund(String kind, List<String> lines) {}

  public record Address(String address) {}

  public record RideChange(String to, BigDecimal tip) {}

  public record Plus(boolean on) {}

  public record Rating(Integer store, Integer courier, String comment) {}

  @GetMapping("/api/catalog/services")
  public Map<String, Object> catalog() {
    Map<String, Object> all = new java.util.LinkedHashMap<>(catalog.all());
    all.put("ride", Map.of("minFare", ServiceOrders.minRideFare()));
    return all;
  }

  /** swipe+ membership: the first month is a free trial, so nothing is charged yet. */
  @PostMapping("/api/services/plus")
  public Map<String, Object> plus(@RequestBody Plus p) {
    db.sql("update users set plus = ? where id = ?").params(p.on(), Me.id()).update();
    return Map.of("plus", p.on());
  }

  @GetMapping("/api/services/orders")
  public Object list() { return orders.list(Me.id()); }

  @GetMapping("/api/services/orders/{id}")
  public Map<String, Object> one(@PathVariable String id) { return orders.one(Me.id(), id); }

  @PostMapping("/api/services/orders")
  public Map<String, Object> place(@RequestBody ServiceOrders.Place p) { return orders.place(Me.id(), p); }

  @PostMapping("/api/services/rides")
  public Map<String, Object> ride(@RequestBody ServiceOrders.Ride r) { return orders.ride(Me.id(), r); }

  @PostMapping("/api/services/orders/{id}/cancel")
  public Map<String, Object> cancel(@PathVariable String id) { return orders.cancel(Me.id(), id); }

  @PostMapping("/api/services/orders/{id}/refund")
  public Map<String, Object> refund(@PathVariable String id, @RequestBody Refund r) { return orders.refund(Me.id(), id, r.kind(), r.lines()); }

  /** [C3] */
  @PostMapping("/api/services/orders/{id}/rating")
  public Map<String, Object> rate(@PathVariable String id, @RequestBody Rating r) { return orders.rate(Me.id(), id, r.store(), r.courier(), r.comment()); }

  /** [O4] Stores and market sellers that do not take orders right now. */
  @GetMapping("/api/catalog/closed")
  public Map<String, Object> closed() { return orders.closedNow(); }

  @PostMapping("/api/services/orders/{id}/address")
  public Map<String, Object> address(@PathVariable String id, @RequestBody Address a) { return orders.changeAddress(Me.id(), id, a.address()); }

  @PostMapping("/api/services/rides/{id}/change")
  public Map<String, Object> rideChange(@PathVariable String id, @RequestBody RideChange c) { return orders.rideChange(Me.id(), id, c.to(), c.tip()); }
}
