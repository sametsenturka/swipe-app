-- Admin panel (23 Dec 2026): people apply to become a seller or a courier, an admin decides, every step is recorded.
-- Nothing in the app can make an admin: the first one is set with SQL (docs/ARCHITECTURE.md).
alter table users drop constraint users_role_check;
alter table users add constraint users_role_check check (role in ('customer', 'seller', 'courier', 'admin'));

create table role_applications (
  id         uuid primary key,
  user_id    uuid not null references users(id) on delete cascade,
  kind       text not null check (kind in ('seller', 'courier')),
  wanted     text check (length(wanted) <= 80),     -- the store in the person's own words; the admin picks the real one
  note       text check (length(note) <= 300),
  status     text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason     text check (length(reason) <= 200),    -- shown to the person
  decided_by uuid references users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind <> 'seller' or wanted is not null),
  check ((status = 'pending') = (decided_at is null)),
  check ((status = 'rejected') = (reason is not null))
);
-- one open application per person, also when two requests come at once
create unique index role_applications_open on role_applications (user_id) where status = 'pending';
create index role_applications_user_idx on role_applications (user_id, created_at desc);

-- Who did what, when. Emails and store names are kept as they were, so a row still says something after an account is gone.
create table admin_actions (
  id           bigserial primary key,
  admin_id     uuid references users(id) on delete set null,
  admin_email  text not null,
  action       text not null check (action in ('approved', 'rejected', 'owner_set', 'owner_changed', 'owner_removed', 'role_removed')),
  person_id    uuid references users(id) on delete set null,
  person_email text not null,
  place        text,                                -- store:<id> or market:<id>
  place_name   text,
  detail       text,
  created_at   timestamptz not null default now()
);
