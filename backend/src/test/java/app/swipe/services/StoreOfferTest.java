package app.swipe.services;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.node.JsonNodeFactory;

/** Burger Yard's "20% off orders over ₺500": the arithmetic, without a database. */
class StoreOfferTest {
  static final Catalog.Config FOOD = new Catalog.Config("food", "Food", "F", bd("300"), bd("25"), bd("0.02"), null, null, null,
      List.of(bd("0"), bd("20"), bd("40"), bd("60")), true, 18000, 5);
  static final Catalog.Store WITH = new Catalog.Store("s", "food", "Burger Yard", bd("29"), bd("200"), false, null, bd("20.00"), bd("500.00"));
  static final Catalog.Store WITHOUT = new Catalog.Store("s", "food", "Other", bd("29"), bd("200"), false, null, null, null);

  static BigDecimal bd(String v) { return new BigDecimal(v); }

  static Pricing.Quote quote(Catalog.Store st, String price, int q, String promo, String tip) {
    Catalog one = new Catalog(null, null) {
      @Override public Item item(String id) { return new Item(id, "s", "Burger", bd(price), null, null, false, 100, JsonNodeFactory.instance.arrayNode(), false); }
    };
    return new Pricing(one).quote(FOOD, st, List.of(new Pricing.Line("a", "x", q, Map.of(), "", null)), "delivery", bd(tip), promo == null ? null : bd(promo), false, 0);
  }

  static void money(String want, BigDecimal got) { assertEquals(0, bd(want).compareTo(got), "wanted " + want + ", got " + got); }

  @Test
  void belowTheMinimumNothingComesOff() {
    var q = quote(WITH, "499.99", 1, null, "0");
    money("0", q.discount());
    money("538.99", q.total()); // 499.99 + 29 + 10.00
  }

  @Test
  void fromTheMinimumTheItemsAreTwentyPercentOff() {
    money("100", quote(WITH, "500", 1, null, "0").discount());
    var q = quote(WITH, "385", 2, null, "40");
    money("154", q.discount());
    money("700.40", q.total()); // 770 + 29 + 15.40 + 40 tip − 154: fees and tip are not reduced
  }

  @Test
  void theBiggerDiscountCountsAndTheCodeIsKept() {
    var q = quote(WITH, "385", 2, "50", "0");
    money("0", q.promo());
    money("154", q.discount());
    var small = quote(WITH, "450", 1, "50", "0");
    money("50", small.promo());
    money("0", small.discount());
    money("438", small.total());
  }

  @Test
  void otherStoresAreUnchanged() {
    var q = quote(WITHOUT, "385", 2, "50", "0");
    money("50", q.promo());
    money("0", q.discount());
    money("764.40", q.total());
  }

  @Test
  void aRefundGivesBackWhatWasPaid() {
    money("308", ServiceOrders.paidFor(bd("385"), bd("780"), bd("156")));
    money("385", ServiceOrders.paidFor(bd("385"), bd("780"), bd("0")));
  }
}
