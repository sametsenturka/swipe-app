-- Database triggers (23 Dec 2026). Rules, names and how to add one: docs/TRIGGERS.md.
-- They only refuse, check or record. No trigger moves money or an order on: the services do that.
-- Every function keeps the schema it was made in ("set search_path from current").

-- ── 1. History is only added to ──

-- Refuses update, delete and truncate. Two ways past it:
--   * what a foreign key does itself (an account is deleted: its rows go too, or the person's id becomes null) comes from
--     inside another trigger, so the depth is above 1;
--   * a planned correction: set_config('swipe.edit_history', 'on', true) in the same transaction, never for a session.
create function tf_history_only_added() returns trigger language plpgsql set search_path from current as $$
begin
  if pg_trigger_depth() > 1 or coalesce(current_setting('swipe.edit_history', true), '') = 'on' then
    if tg_op = 'DELETE' then return old; elsif tg_op = 'UPDATE' then return new; else return null; end if;
  end if;
  raise exception '% is history: % is not allowed', tg_table_name, lower(tg_op)
    using errcode = 'restrict_violation', table = tg_table_name, constraint = tg_name, hint = 'Add a new row that corrects it. See docs/TRIGGERS.md.';
end $$;

-- ── 2. The ledger adds up ──

-- At commit: every new entry continues from the one before it, and the balance is what the last entry says.
-- Reads the rows as they are at commit, because one transaction may post to an account more than once.
create function tf_ledger_adds_up() returns trigger language plpgsql set search_path from current as $$
declare
  account bigint;
  before  numeric;
  last    numeric;
  bal     numeric;
begin
  if tg_table_name = 'ledger_entries' then
    account := new.account_id;
    select balance_after into before from ledger_entries where account_id = account and id < new.id order by id desc limit 1;
    if coalesce(before, 0) + new.amount <> new.balance_after then
      raise exception 'ledger entry % of account %: % + % is not %', new.id, account, coalesce(before, 0), new.amount, new.balance_after
        using errcode = 'check_violation', table = tg_table_name, constraint = tg_name;
    end if;
  else
    account := new.id;
  end if;
  select balance into bal from accounts where id = account;
  if not found then return null; end if; -- deleted later in the same transaction
  select balance_after into last from ledger_entries where account_id = account order by id desc limit 1;
  if bal <> coalesce(last, 0) then
    raise exception 'account %: the balance is %, its last ledger entry says %', account, bal, coalesce(last, 0)
      using errcode = 'check_violation', table = tg_table_name, constraint = tg_name;
  end if;
  return null;
end $$;

create constraint trigger accounts_adds_up_trg after insert or update of balance on accounts
  deferrable initially deferred for each row execute function tf_ledger_adds_up();
create constraint trigger ledger_entries_adds_up_trg after insert on ledger_entries
  deferrable initially deferred for each row execute function tf_ledger_adds_up();

-- ── 3. A status only takes the steps that exist ──

-- The arguments are the steps, as 'from>to'. A status without a step out of it is final.
create function tf_status_steps() returns trigger language plpgsql set search_path from current as $$
begin
  if (old.status || '>' || new.status) = any (tg_argv) then return new; end if;
  raise exception '%: a status can not go from % to %', tg_table_name, old.status, new.status
    using errcode = 'check_violation', table = tg_table_name, constraint = tg_name;
end $$;

-- placed>delivered closes orders from before the order flow, and the sample ones.
create trigger service_orders_status_steps_trg before update of status on service_orders
  for each row when (old.status is distinct from new.status)
  execute function tf_status_steps('placed>accepted', 'placed>rejected', 'placed>cancelled', 'placed>delivered',
    'accepted>ready', 'accepted>rejected', 'ready>picked_up', 'ready>delivered', 'picked_up>delivered', 'picked_up>undelivered');
create trigger invest_orders_status_steps_trg before update of status on invest_orders
  for each row when (old.status is distinct from new.status)
  execute function tf_status_steps('open>filled', 'open>cancelled');
create trigger role_applications_status_steps_trg before update of status on role_applications
  for each row when (old.status is distinct from new.status)
  execute function tf_status_steps('pending>approved', 'pending>rejected');

-- ── 4. Who may do what is written down, also when it is changed with SQL ──

-- admin_actions has what admins do in the panel. This has every change, whoever makes it. Ids only, no names or emails.
create table audit_log (
  id          bigserial primary key,
  table_name  text not null,
  row_id      text not null,
  column_name text not null,
  old_value   text,
  new_value   text,
  db_user     text not null default session_user,
  client      text not null default coalesce(current_setting('application_name', true), ''), -- the app, psql, the Neon editor ...
  created_at  timestamptz not null default now()
);
create index audit_log_row_idx on audit_log (table_name, row_id, id);

-- The arguments are the columns to write down. Never a password or another secret.
create function tf_audit() returns trigger language plpgsql set search_path from current as $$
declare
  col  text;
  was  jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end;
  is_  jsonb := to_jsonb(new);
begin
  foreach col in array tg_argv loop
    if was->>col is distinct from is_->>col then
      insert into audit_log (table_name, row_id, column_name, old_value, new_value) values (tg_table_name, is_->>'id', col, was->>col, is_->>col);
    end if;
  end loop;
  return null;
end $$;

create trigger users_audit_trg after update of role on users
  for each row when (old.role is distinct from new.role) execute function tf_audit('role');
create trigger users_audit_new_trg after insert on users
  for each row when (new.role <> 'customer') execute function tf_audit('role');
create trigger stores_audit_trg after update of owner_id on stores
  for each row when (old.owner_id is distinct from new.owner_id) execute function tf_audit('owner_id');
create trigger market_sellers_audit_trg after update of owner_id on market_sellers
  for each row when (old.owner_id is distinct from new.owner_id) execute function tf_audit('owner_id');

-- ── 5. A new password ends the old sessions ──

-- The first password (a guest who registers) ends nothing. If the statement raises token_version itself, that counts.
create function tf_password_ends_sessions() returns trigger language plpgsql set search_path from current as $$
begin
  new.token_version := greatest(new.token_version, old.token_version + 1);
  return new;
end $$;

create trigger users_password_ends_sessions_trg before update of password_hash on users
  for each row when (old.password_hash is not null and old.password_hash is distinct from new.password_hash)
  execute function tf_password_ends_sessions();

-- ── the tables that are history (rule 1) ──
create trigger ledger_entries_history_trg before update or delete on ledger_entries for each row execute function tf_history_only_added();
create trigger ledger_entries_history_all_trg before truncate on ledger_entries for each statement execute function tf_history_only_added();
create trigger transfers_history_trg before update or delete on transfers for each row execute function tf_history_only_added();
create trigger transfers_history_all_trg before truncate on transfers for each statement execute function tf_history_only_added();
create trigger fx_trades_history_trg before update or delete on fx_trades for each row execute function tf_history_only_added();
create trigger fx_trades_history_all_trg before truncate on fx_trades for each statement execute function tf_history_only_added();
create trigger order_events_history_trg before update or delete on order_events for each row execute function tf_history_only_added();
create trigger order_events_history_all_trg before truncate on order_events for each statement execute function tf_history_only_added();
create trigger admin_actions_history_trg before update or delete on admin_actions for each row execute function tf_history_only_added();
create trigger admin_actions_history_all_trg before truncate on admin_actions for each statement execute function tf_history_only_added();
create trigger audit_log_history_trg before update or delete on audit_log for each row execute function tf_history_only_added();
create trigger audit_log_history_all_trg before truncate on audit_log for each statement execute function tf_history_only_added();
