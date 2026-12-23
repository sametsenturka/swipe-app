-- The real order flow of food also for express, water and flowers (23 Dec 2026). Market and rides keep their timer.
-- New for all four: the courier can end an order as undelivered, the seller can take an item out of an accepted order.

-- what the customer chose for an item the store does not have (express)
alter table service_order_lines add column repl text check (repl in ('best', 'refund'));
-- set when the store took the item out: what the customer got back for it, a bottle deposit included
alter table service_order_lines add column out_refund numeric(12,2) check (out_refund >= 0);

-- water: the deposit is a part of total; empties is how many bottles the courier takes back
alter table service_orders add column deposit numeric(12,2) not null default 0 check (deposit >= 0);
alter table service_orders add column empties integer not null default 0 check (empties >= 0);

-- flowers: who they are for. Their address is in the address column.
alter table service_orders add column recipient_name text;
alter table service_orders add column recipient_phone text;
alter table service_orders add column card_message text;
alter table service_orders add column anonymous boolean not null default false;

alter table service_orders drop constraint service_orders_status_check;
alter table service_orders add constraint service_orders_status_check check (
  status in ('placed', 'cancelled')
  or (svc in ('food', 'express', 'water', 'flowers') and status in ('accepted', 'ready', 'picked_up', 'delivered', 'rejected', 'undelivered')));

-- Orders from before this flow. Anonymous ones are marked whatever their status: sellers also see their past orders.
update service_orders set anonymous = true where svc = 'flowers' and extra->>'anon' = 'true';

-- They were over once their timer ran out, except those planned for a later time and placed in the days the app offers:
-- today and tomorrow, for flowers also the day after. Those stay placed, so the store can take them and the customer can cancel.
with done as (
  update service_orders set status = 'delivered'
  where svc in ('express', 'water', 'flowers') and status = 'placed'
    and not (coalesce(trim(scheduled), '') <> ''
      and placed_at >= now() - case when svc = 'flowers' then interval '3 days' else interval '2 days' end)
  returning ref)
insert into order_events (order_ref, from_status, to_status, actor_role, note)
select ref, 'placed', 'delivered', 'system', 'Placed before the order flow' from done;

-- The ones still open need what the store and the courier work with; until now it was only in extra.
update service_orders set
  address = coalesce(left(nullif(trim(extra->>'ad'), ''), 300), address),
  recipient_name = left(nullif(trim(extra->>'to'), ''), 80),
  recipient_phone = left(nullif(trim(extra->>'ph'), ''), 20),
  card_message = left(nullif(trim(extra->>'msg'), ''), 200)
where svc = 'flowers' and status = 'placed';
update service_orders set empties = (extra->>'empties')::integer
where svc = 'water' and status = 'placed' and extra->>'empties' ~ '^\d{1,2}$';
