package app.swipe.courier;

import app.swipe.common.ApiException;
import app.swipe.security.Me;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Courier-only API. Access is enforced in SecurityConfig (non-guest users with role = 'COURIER' in DB). */
@RestController
@RequestMapping("/api/courier")
public class CourierController {
  private final CourierService courier;

  public CourierController(CourierService courier) {
    this.courier = courier;
  }

  public record PhaseUpdate(Integer stageIndex, String note) {}

  @GetMapping("/orders")
  public Map<String, Object> orders(@RequestParam(defaultValue = "pool") String tab) {
    return courier.list(Me.id(), tab);
  }

  @PostMapping("/orders/{userId}/{orderId}/claim")
  public Map<String, Object> claim(@PathVariable String userId, @PathVariable String orderId) {
    return courier.claim(Me.id(), parseUuid(userId), orderId);
  }

  @PostMapping("/orders/{userId}/{orderId}/release")
  public Map<String, Object> release(@PathVariable String userId, @PathVariable String orderId) {
    return courier.release(Me.id(), parseUuid(userId), orderId);
  }

  @PostMapping("/orders/{userId}/{orderId}/phase")
  public Map<String, Object> phase(@PathVariable String userId, @PathVariable String orderId,
                                   @RequestBody PhaseUpdate body) {
    return courier.advancePhase(Me.id(), parseUuid(userId), orderId, body.stageIndex(), body.note());
  }

  private static UUID parseUuid(String raw) {
    try {
      return UUID.fromString(raw);
    } catch (IllegalArgumentException e) {
      throw ApiException.invalid("userId", "Customer id is not valid.");
    }
  }
}
