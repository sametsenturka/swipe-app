-- The real order flow also for market (23 Dec 2026). Only rides keep their timer.
-- Market is one store with many sellers. A basket becomes one order (a package) per seller, paid together.
create table market_sellers (
  id       text primary key,          -- items.seller
  name     text not null,
  address  text not null,             -- where the courier collects
  owner_id uuid references users(id) on delete set null
);
create index market_sellers_owner_idx on market_sellers (owner_id);
insert into market_sellers (id, name, address) values
  ('nw', 'Northwind Audio', 'Söğütlüçeşme Caddesi 44, Kadıköy'),
  ('ka', 'Kadıköy Textile', 'Osmanağa Mahallesi 18, Kadıköy'),
  ('ev', 'Evim Home', 'Bağdat Caddesi 312, Maltepe'),
  ('sp', 'Peak Sports', 'Acıbadem Caddesi 90, Üsküdar'),
  ('bk', 'Kitapçı', 'Mühürdar Caddesi 25, Kadıköy');
alter table items add constraint items_seller_fk foreign key (seller) references market_sellers(id);

-- group_id: the packages of one basket. Only the customer gets it; a seller is not told there are other packages.
alter table service_orders add column seller_id text references market_sellers(id);
alter table service_orders add column group_id uuid;
create index service_orders_seller_idx on service_orders (seller_id, placed_at desc) where seller_id is not null;

-- help paid for this line because it never came. Unlike a damaged bottle, a missing one needs no deposit.
alter table service_order_lines add column missing boolean not null default false;

alter table service_orders drop constraint service_orders_status_check;
alter table service_orders add constraint service_orders_status_check check (
  status in ('placed', 'cancelled')
  or (svc in ('food', 'express', 'water', 'flowers', 'market') and status in ('accepted', 'ready', 'picked_up', 'delivered', 'rejected', 'undelivered')));

-- Orders from before this flow are over. They may hold items of several sellers, so they get no seller.
with done as (
  update service_orders set status = 'delivered' where svc = 'market' and status = 'placed' returning ref)
insert into order_events (order_ref, from_status, to_status, actor_role, note)
select ref, 'placed', 'delivered', 'system', 'Placed before the order flow' from done;
