-- Stock (24 Dec 2026): how many of each item are left. Rules: docs/TRIGGERS.md.
-- An order takes its items out of stock when it is placed and puts them back when it is cancelled or rejected.

-- Never below 0: an order for more than there is fails as a whole. sold_out stays what it was, a switch to stop selling an item.
alter table items add column stock integer not null default 100 constraint items_stock_check check (stock >= 0);
update items set stock = 0 where sold_out;
-- Orders that can still be cancelled or rejected will put their items back, so those are out of stock from the start.
update items i set stock = greatest(0, i.stock - open.qty)
from (select l.item_id, sum(l.qty) as qty
      from service_order_lines l join service_orders o on o.user_id = l.user_id and o.id = l.order_id
      where o.status in ('placed', 'accepted') and l.out_refund is null group by l.item_id) open
where open.item_id = i.id;

-- Each line of a new order takes its quantity. Sample history (docs/TRIGGERS.md, planned correction) takes nothing.
create function tf_stock_taken() returns trigger language plpgsql set search_path from current as $$
begin
  if coalesce(current_setting('swipe.edit_history', true), '') = 'on' then return null; end if;
  update items set stock = stock - new.qty where id = new.item_id and stock >= new.qty;
  if not found then
    raise exception 'item %: fewer than % left in stock', new.item_id, new.qty
      using errcode = 'check_violation', table = tg_table_name, constraint = tg_name;
  end if;
  return null;
end $$;

create trigger service_order_lines_stock_taken_trg after insert on service_order_lines
  for each row execute function tf_stock_taken();

-- A cancelled or rejected order puts back what it took. Not a line the store marked as out of stock: that was never there.
create function tf_stock_returned() returns trigger language plpgsql set search_path from current as $$
begin
  if coalesce(current_setting('swipe.edit_history', true), '') = 'on' then return null; end if;
  -- always in the order of the id, as when an order is placed, so two orders never wait for each other
  perform 1 from items where id in (select item_id from service_order_lines where user_id = new.user_id and order_id = new.id)
    order by id for no key update;
  update items i set stock = i.stock + l.qty
  from (select item_id, sum(qty) as qty from service_order_lines
        where user_id = new.user_id and order_id = new.id and out_refund is null group by item_id) l
  where i.id = l.item_id;
  return null;
end $$;

create trigger service_orders_stock_returned_trg after update of status on service_orders
  for each row when (old.status is distinct from new.status and new.status in ('cancelled', 'rejected'))
  execute function tf_stock_returned();
