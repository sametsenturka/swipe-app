package app.swipe.services;

import java.util.List;
import java.util.Map;
import java.util.Set;

/** Per-service order phases matching the web client's exact step labels. */
public final class OrderStages {
  public static final Set<String> COURIER_SERVICES = Set.of("food", "express", "market", "water", "flowers");

  private static final Map<String, List<String>> STAGES = Map.of(
      "food", List.of("Order sent", "Preparing", "On the way", "Delivered"),
      "express", List.of("Order received", "Packed", "On the way", "Delivered"),
      "market", List.of("Order confirmed", "Preparing", "Shipped", "Out for delivery", "Delivered"),
      "flowers", List.of("Order received", "Being arranged", "On the way", "Delivered"),
      "water", List.of("Order sent", "On the way", "Delivered"),
      "ride", List.of("Driver on the way", "Driver arrived", "On your trip", "Arrived")
  );

  private OrderStages() {}

  public static boolean isCourierService(String svc) {
    return svc != null && COURIER_SERVICES.contains(svc);
  }

  public static List<String> forService(String svc) {
    return STAGES.getOrDefault(svc, List.of("Order received", "Delivered"));
  }

  public static int lastIndex(String svc) {
    return forService(svc).size() - 1;
  }

  public static String label(String svc, int index) {
    List<String> list = forService(svc);
    int safe = Math.max(0, Math.min(list.size() - 1, index));
    return list.get(safe);
  }
}
