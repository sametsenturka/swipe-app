-- Courier panel (22 Dec 2026): user roles, server-backed order phases, courier claiming and phase history.
-- To promote an existing account to courier: update users set role = 'COURIER' where email = 'you@example.com';

alter table users add column role text not null default 'USER' check (role in ('USER', 'COURIER'));

alter table service_orders add column stage_index integer not null default 0 check (stage_index >= 0);
alter table service_orders add column courier_id uuid references users(id) on delete set null;
alter table service_orders add column claimed_at timestamptz;
alter table service_orders add column delivered_at timestamptz;
alter table service_orders add column courier_note text;

create index service_orders_courier_pool_idx on service_orders (status, delivered_at, courier_id, placed_at desc);

create table service_order_phases (
  id          bigserial primary key,
  user_id     uuid not null,
  order_id    text not null,
  stage_index integer not null check (stage_index >= 0),
  stage_label text not null,
  note        text,
  courier_id  uuid references users(id) on delete set null,
  created_at  timestamptz not null default now(),
  foreign key (user_id, order_id) references service_orders(user_id, id) on delete cascade
);
create index service_order_phases_order_idx on service_order_phases (user_id, order_id, id asc);
