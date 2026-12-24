package app.swipe.services;

import app.swipe.common.ApiException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Read side of the services catalogue: configs, stores, items. */
@Repository
public class Catalog {
  private final JdbcClient db;
  private final ObjectMapper json;

  public Catalog(JdbcClient db, ObjectMapper json) {
    this.db = db;
    this.json = json;
  }

  public record Config(String svc, String name, String prefix, BigDecimal plusFreeOver, BigDecimal smallOrder,
                       BigDecimal serviceFee, BigDecimal bag, BigDecimal perSellerMin, BigDecimal perSellerFee,
                       List<BigDecimal> tips, boolean payAtDoor, int stageMs, int stages) {}

  public record Store(String id, String svc, String name, BigDecimal fee, BigDecimal min, boolean pickup, String closed,
                      BigDecimal offerPct, BigDecimal offerMin) {}

  public record Item(String id, String storeId, String name, BigDecimal price, String seller, Integer maxQty, boolean soldOut, int stock, JsonNode opts, boolean carboy) {}

  public Config config(String svc) {
    return db.sql("select * from service_configs where svc = ?").param(svc).query((rs, i) -> new Config(
        rs.getString("svc"), rs.getString("name"), rs.getString("prefix"), rs.getBigDecimal("plus_free_over"),
        rs.getBigDecimal("small_order"), rs.getBigDecimal("service_fee"), rs.getBigDecimal("bag"),
        rs.getBigDecimal("per_seller_min"), rs.getBigDecimal("per_seller_fee"),
        json.readValue(rs.getString("tips"), json.getTypeFactory().constructCollectionType(List.class, BigDecimal.class)),
        rs.getBoolean("pay_at_door"), rs.getInt("stage_ms"), rs.getInt("stages"))).optional()
        .orElseThrow(() -> ApiException.notFound("Service " + svc));
  }

  public Store store(String id) {
    return db.sql("select id, svc, name, fee, min, pickup, closed, offer_pct, offer_min from stores where id = ?").param(id)
        .query((rs, i) -> new Store(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4),
            rs.getBigDecimal(5), rs.getBoolean(6), rs.getString(7), rs.getBigDecimal(8), rs.getBigDecimal(9))).optional()
        .orElseThrow(() -> ApiException.notFound("Store " + id));
  }

  /** The name of someone who sells in the market. */
  public String seller(String id) {
    return db.sql("select name from market_sellers where id = ?").param(id).query(String.class).optional()
        .orElseThrow(() -> ApiException.notFound("Seller " + id));
  }

  public Item item(String id) {
    return db.sql("select id, store_id, name, price, seller, max_qty, sold_out, stock, opts::text, data->>'carboy' is not null from items where id = ?").param(id)
        .query((rs, i) -> new Item(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4), rs.getString(5),
            (Integer) rs.getObject(6), rs.getBoolean(7), rs.getInt(8), json.readTree(rs.getString(9)), rs.getBoolean(10))).optional()
        .orElseThrow(() -> ApiException.notFound("Item " + id));
  }

  /**
   * Keeps the stock of these items as it is until this order is in, so two customers can not both get the last one. In the order of
   * the id, so two orders never wait for each other. Sample history takes no stock (V23) and holds nothing.
   */
  public void hold(List<String> items) {
    db.sql("select id from items where id = any(?) and coalesce(current_setting('swipe.edit_history', true), '') <> 'on' order by id for no key update")
        .param(items.toArray(String[]::new)).query(String.class).list();
  }

  /** What can still be bought of every item: 0 when it is sold out. */
  public Map<String, Integer> stock() {
    Map<String, Integer> left = new java.util.TreeMap<>();
    db.sql("select id, case when sold_out then 0 else stock end from items").query(rs -> { left.put(rs.getString(1), rs.getInt(2)); });
    return left;
  }

  /** Whole catalogue as the prototypes describe it (for other clients, e.g. a native app). */
  public Map<String, Object> all() {
    var stores = db.sql("select data::text from stores order by svc, id").query((rs, i) -> json.readTree(rs.getString(1))).list();
    var items = db.sql("select ((data - 'out') || jsonb_build_object('stock', stock) || case when sold_out or stock = 0 then '{\"out\": 1}' else '{}' end::jsonb)::text from items order by store_id, id").query((rs, i) -> json.readTree(rs.getString(1))).list();
    return Map.of("stores", stores, "items", items);
  }
}
