-- Real order flow for food (22 Dec 2026): sellers and couriers move an order on, every step is recorded.
-- The other services keep their two statuses.
alter table users add column role text not null default 'customer' check (role in ('customer', 'seller', 'courier'));

-- one owner per store; a seller may own several stores
alter table stores add column owner_id uuid references users(id) on delete set null;

-- id (F-123456) is only unique per customer; ref names one order for the seller and the courier
alter table service_orders add column ref uuid not null default gen_random_uuid();
alter table service_orders add constraint service_orders_ref_key unique (ref);
alter table service_orders add column courier_id uuid references users(id) on delete set null;
alter table service_orders add column address text;
alter table service_order_lines add column note text;

alter table service_orders drop constraint service_orders_status_check;
alter table service_orders add constraint service_orders_status_check check (
  status in ('placed', 'cancelled')
  or (svc = 'food' and status in ('accepted', 'ready', 'picked_up', 'delivered', 'rejected')));

create index service_orders_store_idx on service_orders (store_id, placed_at desc);
create index service_orders_courier_idx on service_orders (courier_id) where courier_id is not null;

create table order_events (
  id          bigserial primary key,
  order_ref   uuid not null references service_orders(ref) on delete cascade,
  from_status text,                 -- null for the first event; equal to to_status when only the courier changed
  to_status   text not null,
  actor_id    uuid references users(id) on delete set null,
  actor_role  text not null check (actor_role in ('customer', 'seller', 'courier', 'system')),
  note        text,
  created_at  timestamptz not null default now()
);
create index order_events_order_idx on order_events (order_ref, id);
create index order_events_actor_idx on order_events (actor_id);

-- Food orders from before this flow were over once their timer ran out. Those planned for a later time and placed in the
-- last 2 days may still be waiting (the app offers today and tomorrow), so they stay placed: the seller can take them
-- and the customer can cancel.
with done as (
  update service_orders set status = 'delivered'
  where svc = 'food' and status = 'placed'
    and not (coalesce(trim(scheduled), '') <> '' and placed_at >= now() - interval '2 days')
  returning ref)
insert into order_events (order_ref, from_status, to_status, actor_role, note)
select ref, 'placed', 'delivered', 'system', 'Placed before the order flow' from done;
