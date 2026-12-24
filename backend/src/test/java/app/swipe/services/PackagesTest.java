package app.swipe.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

/** Dividing a market basket: every kuruş of what is paid is in exactly one package. */
class PackagesTest {
  static final Catalog.Config MARKET = new Catalog.Config("market", "Market", "M", BigDecimal.ZERO, null, null, null, d("500"), d("49.99"), List.of(), false, 25000, 4);
  static final Catalog.Store STORE = new Catalog.Store("m-market", "market", "swipe market", BigDecimal.ZERO, null, false, null, null, null);
  static final BigDecimal CODE = d("50");

  static BigDecimal d(String v) { return new BigDecimal(v); }

  /** Pricing over a catalogue in memory. Each item is {seller, price, quantity}. */
  static Pricing.Quote quote(List<Object[]> items, BigDecimal code, boolean plus) {
    Catalog shelf = new Catalog(null, null) {
      @Override public Item item(String id) {
        Object[] x = items.get(Integer.parseInt(id));
        return new Item(id, "m-market", "Item " + id, (BigDecimal) x[1], (String) x[0], null, false, 100, new ObjectMapper().createArrayNode(), false);
      }
    };
    List<Pricing.Line> lines = new ArrayList<>();
    for (int i = 0; i < items.size(); i++) lines.add(new Pricing.Line("k" + i, "" + i, (int) items.get(i)[2], Map.of(), null, null));
    return new Pricing(shelf).quote(MARKET, STORE, lines, "delivery", null, code, plus, 0);
  }

  static BigDecimal add(List<Pricing.Package> all, java.util.function.Function<Pricing.Quote, BigDecimal> f) {
    return all.stream().map(p -> f.apply(p.quote())).reduce(BigDecimal.ZERO, BigDecimal::add);
  }

  static void same(String want, BigDecimal got) { assertEquals(0, d(want).compareTo(got), want + " but was " + got); }

  @Test
  void theLeftOverKurusGoesToTheLargestRemainder() {
    var p = Pricing.packages(MARKET, quote(List.of(new Object[] {"ka", d("299"), 1}, new Object[] {"nw", d("449"), 1}), CODE, false));
    assertEquals(List.of("ka", "nw"), p.stream().map(Pricing.Package::seller).toList());
    same("19.99", p.get(0).quote().promo());
    same("30.01", p.get(1).quote().promo());
    same("329.00", p.get(0).quote().total());
    same("468.98", p.get(1).quote().total());
    assertEquals(List.of(d("0.02"), d("0.02"), d("0.01")), Pricing.share(d("0.05"), List.of(d("1"), d("1"), d("1"))));
  }

  @Test
  void everySellerHasItsOwnShippingUnlessPlus() {
    List<Object[]> items = List.of(new Object[] {"nw", d("250"), 2}, new Object[] {"ka", d("499.99"), 1}, new Object[] {"nw", d("10"), 1});
    var p = Pricing.packages(MARKET, quote(items, null, false));
    assertEquals(2, p.size());
    assertEquals(2, p.get(0).quote().lines().size(), "the same seller's items travel together");
    same("0", p.get(0).quote().delivery());
    same("49.99", p.get(1).quote().delivery());
    same("0", add(Pricing.packages(MARKET, quote(items, null, true)), Pricing.Quote::delivery));
  }

  @Test
  void anyBasketAddsUpToWhatIsPaid() {
    Random r = new Random(9);
    for (int n = 0; n < 20_000; n++) {
      List<Object[]> items = new ArrayList<>();
      for (int i = 0, many = 1 + r.nextInt(7); i < many; i++) items.add(new Object[] {"s" + r.nextInt(5), new BigDecimal(1 + r.nextInt(r.nextBoolean() ? 3000 : 90_000)).movePointLeft(2), 1 + r.nextInt(3)});
      var q = quote(items, r.nextInt(4) > 0 ? CODE : null, r.nextInt(4) == 0);
      var p = Pricing.packages(MARKET, q);
      assertEquals(0, q.total().compareTo(add(p, Pricing.Quote::total)));
      assertEquals(0, q.sub().compareTo(add(p, Pricing.Quote::sub)));
      assertEquals(0, q.delivery().compareTo(add(p, Pricing.Quote::delivery)));
      for (var x : p) {
        BigDecimal fair = q.promo().multiply(x.quote().sub()).divide(q.sub(), 8, RoundingMode.HALF_UP);
        assertTrue(x.quote().promo().subtract(fair).abs().compareTo(d("0.02")) < 0, "a fair share");
        assertTrue(x.quote().promo().signum() >= 0 && x.quote().total().signum() >= 0 && x.quote().total().scale() == 2);
      }
    }
  }

  @Test
  void aFeeNoPackageHasStopsTheOrder() {
    var q = quote(List.<Object[]>of(new Object[] {"nw", d("449"), 1}), null, false);
    var withBag = new Pricing.Quote(q.lines(), q.sub(), q.delivery(), q.small(), q.service(), d("4"), q.tip(), q.promo(), q.discount(), q.deposit(), q.total().add(d("4")));
    assertThrows(IllegalStateException.class, () -> Pricing.packages(MARKET, withBag));
  }
}
