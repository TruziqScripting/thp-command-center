-- THP iPhone widget sync (applied 2026-11-30). One compact snapshot per random device key.
-- Rows are only readable/writable by a request that carries the same key in the x-widget-key header.
create table if not exists public.widget_snapshots (
  device_key text primary key check (char_length(device_key) between 32 and 128),
  data jsonb not null check (octet_length(data::text) < 32000),
  updated_at timestamptz not null default now()
);
alter table public.widget_snapshots enable row level security;
revoke all on public.widget_snapshots from anon, authenticated;
grant select, insert, update, delete on public.widget_snapshots to anon;
create policy widget_select on public.widget_snapshots for select to anon
  using (device_key = (current_setting('request.headers', true)::json ->> 'x-widget-key'));
create policy widget_insert on public.widget_snapshots for insert to anon
  with check (device_key = (current_setting('request.headers', true)::json ->> 'x-widget-key'));
create policy widget_update on public.widget_snapshots for update to anon
  using (device_key = (current_setting('request.headers', true)::json ->> 'x-widget-key'))
  with check (device_key = (current_setting('request.headers', true)::json ->> 'x-widget-key'));
create policy widget_delete on public.widget_snapshots for delete to anon
  using (device_key = (current_setting('request.headers', true)::json ->> 'x-widget-key'));
create or replace function public.widget_touch() returns trigger language plpgsql security invoker set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
revoke execute on function public.widget_touch() from public, anon, authenticated;
create trigger widget_touch before insert or update on public.widget_snapshots for each row execute function public.widget_touch();
