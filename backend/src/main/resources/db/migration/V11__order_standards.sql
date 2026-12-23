-- Order standards (23 Dec 2026), see docs/ORDER-STANDARDS.md. Ids in brackets are the standards.

-- [O4] a store or a market seller can stop taking orders for a while
alter table stores add column paused boolean not null default false;
alter table market_sellers add column paused boolean not null default false;

-- [T2] how long the store said it needs, and when it said so
alter table service_orders add column prep_minutes integer check (prep_minutes between 5 and 60);
alter table service_orders add column accepted_at timestamptz;

-- [C1, D3] what the customer tells the store and the courier
alter table service_orders add column delivery_note text check (length(delivery_note) <= 200);
alter table service_orders add column leave_at_door boolean not null default false;
alter table service_orders add column cutlery boolean not null default false;

-- [D1] the code the customer tells the courier at the door; [D2] the courier saw an ID
alter table service_orders add column delivery_code text check (delivery_code ~ '^\d{4}$');
alter table service_orders add column code_tries integer not null default 0;
alter table service_orders add column id_checked boolean not null default false;

-- [M3] what the courier took at the door
alter table service_orders add column cash_collected numeric(12,2) check (cash_collected >= 0);

-- [K1] couriers on shift
alter table users add column courier_online boolean not null default false;

-- [C3] one rating per order, after it was delivered
create table order_ratings (
  order_ref     uuid primary key references service_orders(ref) on delete cascade,
  user_id       uuid not null references users(id) on delete cascade,
  store_id      text not null,
  seller_id     text,
  courier_id    uuid references users(id) on delete set null,
  store_stars   integer not null check (store_stars between 1 and 5),
  courier_stars integer check (courier_stars between 1 and 5),
  comment       text check (length(comment) <= 300),
  created_at    timestamptz not null default now()
);
create index order_ratings_store_idx on order_ratings (store_id, seller_id);

-- [E3] what the lists ask for every few seconds
-- packages a courier can take: being prepared or ready, nobody has them yet
create index service_orders_available_idx on service_orders (placed_at)
  where status in ('accepted', 'ready') and mode = 'delivery' and courier_id is null;
-- the open orders of a store or a market seller
create index service_orders_store_open_idx on service_orders (store_id) where status in ('placed', 'accepted', 'ready', 'picked_up');
create index service_orders_seller_open_idx on service_orders (seller_id) where seller_id is not null and status in ('placed', 'accepted', 'ready', 'picked_up');
-- [T1] orders waiting for the store's answer
create index service_orders_waiting_idx on service_orders (placed_at) where status = 'placed';
-- the last change of an order to a status (ready since, delivered at, cancelled by whom)
create index order_events_status_idx on order_events (order_ref, to_status, id);
