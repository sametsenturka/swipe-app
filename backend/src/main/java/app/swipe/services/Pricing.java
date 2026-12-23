package app.swipe.services;

import app.swipe.common.ApiException;
import app.swipe.common.Money;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/** Server-side copy of the basket maths in the services prototype (fees(), unitPrice(), checkout total). */
@Component
public class Pricing {
  /** For each 19 L water bottle the customer does not give an empty one back for. The page shows the same amount (water.js). */
  private static final BigDecimal BOTTLE_DEPOSIT = new BigDecimal("150");
  private final Catalog catalog;

  public Pricing(Catalog catalog) { this.catalog = catalog; }

  public record Line(String k, String item, int q, Map<String, Object> opts, String note, String repl) {}

  public record PricedLine(Line line, Catalog.Item item, BigDecimal unit) {
    BigDecimal total() { return unit.multiply(BigDecimal.valueOf(line.q())); }
  }

  public record Quote(List<PricedLine> lines, BigDecimal sub, BigDecimal delivery, BigDecimal small, BigDecimal service,
                      BigDecimal bag, BigDecimal tip, BigDecimal promo, BigDecimal discount, BigDecimal deposit, BigDecimal total) {
    public BigDecimal fees() { return small.add(service).add(bag); }
  }

  public Quote quote(Catalog.Config cfg, Catalog.Store st, List<Line> lines, String mode, BigDecimal tip, BigDecimal promoValue, boolean plus, int empties) {
    if (lines == null || lines.isEmpty()) throw ApiException.invalid("cart", "Your basket is empty.");
    List<PricedLine> priced = new ArrayList<>();
    Map<String, Integer> perItem = new HashMap<>();
    for (Line l : lines) {
      Catalog.Item it = catalog.item(l.item());
      if (!it.storeId().equals(st.id())) throw ApiException.invalid("cart", it.name() + " is not sold by " + st.name() + ".");
      if (it.soldOut()) throw ApiException.invalid("cart", it.name() + " is sold out.");
      if (l.q() <= 0 || l.q() > 99) throw ApiException.invalid("cart", "Check the quantity of " + it.name() + ".");
      perItem.merge(it.id(), l.q(), Integer::sum);
      if (it.maxQty() != null && perItem.get(it.id()) > it.maxQty()) throw ApiException.invalid("cart", "Up to " + it.maxQty() + " per order");
      priced.add(new PricedLine(l, it, unitPrice(it, l.opts())));
    }
    BigDecimal sub = priced.stream().map(PricedLine::total).reduce(BigDecimal.ZERO, BigDecimal::add);
    boolean plusFree = plus && cfg.plusFreeOver() != null && sub.compareTo(cfg.plusFreeOver()) >= 0;
    BigDecimal del = st.pickup() || plusFree ? BigDecimal.ZERO : st.fee();
    if (cfg.perSellerMin() != null && !plusFree) {
      Map<String, BigDecimal> bySeller = new HashMap<>();
      priced.forEach(p -> bySeller.merge(String.valueOf(p.item().seller()), p.total(), BigDecimal::add));
      long under = bySeller.values().stream().filter(v -> v.compareTo(cfg.perSellerMin()) < 0).count();
      del = cfg.perSellerFee().multiply(BigDecimal.valueOf(under));
    }
    boolean belowMin = st.min() != null && sub.compareTo(st.min()) < 0;
    if (belowMin && cfg.smallOrder() == null) {
      throw ApiException.invalid("cart", "The minimum order here is " + Money.tl(st.min()) + ".");
    }
    BigDecimal small = belowMin ? cfg.smallOrder() : BigDecimal.ZERO;
    BigDecimal service = cfg.serviceFee() == null ? BigDecimal.ZERO : sub.multiply(cfg.serviceFee()).setScale(2, RoundingMode.HALF_UP);
    BigDecimal bag = cfg.bag() != null && sub.signum() > 0 ? cfg.bag() : BigDecimal.ZERO;
    if ("pickup".equals(mode)) del = BigDecimal.ZERO;
    BigDecimal t = tip == null ? BigDecimal.ZERO : tip;
    if (t.signum() != 0 && cfg.tips().stream().noneMatch(x -> x.compareTo(t) == 0)) throw ApiException.invalid("tip", "Choose one of the tip amounts.");
    BigDecimal promo = promoValue == null ? BigDecimal.ZERO : promoValue.min(sub.multiply(new BigDecimal("0.5")));
    BigDecimal discount = storeOffer(st, sub);
    // One discount per order, the bigger one. A code that loses is not used up.
    if (discount.compareTo(promo) >= 0) promo = BigDecimal.ZERO; else discount = BigDecimal.ZERO;
    BigDecimal total = sub.add(del).add(small).add(service).add(bag).add(t).subtract(promo).subtract(discount);
    // Next to the items, not one of them: no offer, code or minimum looks at it.
    int bottles = priced.stream().filter(p -> p.item().carboy()).mapToInt(p -> p.line().q()).sum();
    if (empties < 0 || empties > bottles) throw ApiException.invalid("empties", "You can give back up to " + bottles + " empty bottles with this order.");
    BigDecimal deposit = deposit(bottles, empties);
    return new Quote(priced, sub, del, small, service, bag, t, promo, discount, deposit, Money.r2(total.add(deposit)));
  }

  static BigDecimal deposit(int bottles, int empties) { return BOTTLE_DEPOSIT.multiply(BigDecimal.valueOf(Math.max(0, bottles - empties))); }

  /** The store's own offer: a percentage off the items (not off fees or the tip) once they reach its minimum. */
  static BigDecimal storeOffer(Catalog.Store st, BigDecimal sub) {
    if (st.offerPct() == null || (st.offerMin() != null && sub.compareTo(st.offerMin()) < 0)) return BigDecimal.ZERO;
    return sub.multiply(st.offerPct()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
  }

  /** Base price plus each chosen option; checks choice names and group limits (required choices are checked in the item sheet). */
  static BigDecimal unitPrice(Catalog.Item it, Map<String, Object> chosen) {
    BigDecimal p = it.price();
    Map<String, Object> c = chosen == null ? Map.of() : chosen;
    for (JsonNode grp : it.opts()) {
      String g = grp.path("n").asString();
      Object v = c.get(g);
      List<String> picks = v == null ? List.of() : v instanceof List<?> l ? l.stream().map(String::valueOf).toList() : List.of(String.valueOf(v));
      if (grp.has("max") && picks.size() > grp.path("max").asInt()) throw ApiException.invalid("cart", "Choose up to " + grp.path("max").asInt() + " " + g.toLowerCase() + ".");
      for (String pick : picks) {
        JsonNode match = null;
        for (JsonNode ch : grp.path("c")) if (ch.path(0).asString().equals(pick)) match = ch;
        if (match == null) throw ApiException.invalid("cart", pick + " is not an option for " + it.name() + ".");
        p = p.add(match.path(1).isNumber() ? match.path(1).decimalValue() : BigDecimal.ZERO);
      }
    }
    for (String g : c.keySet()) {
      boolean known = false;
      for (JsonNode grp : it.opts()) if (grp.path("n").asString().equals(g)) known = true;
      if (!known) throw ApiException.invalid("cart", g + " is not an option for " + it.name() + ".");
    }
    return p;
  }
}
