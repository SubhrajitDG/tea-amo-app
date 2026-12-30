-- Tablet PIN lock: the tablet signs in (via the pin-login function) as a per-outlet "tablet" user.
-- Only that user (or an admin) can read recipes/checklists or add alerts/checklist runs. Anonymous access is removed.
create extension if not exists pgcrypto with schema extensions;

-- ---------- PINs (hashed) and failed-attempt log ----------
create table outlet_pins (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets,
  label text not null,
  pin_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now());
create table pin_attempts (id bigint generated always as identity primary key, ip text not null, at timestamptz not null default now());
alter table outlet_pins enable row level security;
alter table pin_attempts enable row level security;
create policy admin_read_pins on outlet_pins for select using (is_admin());
create policy admin_update_pins on outlet_pins for update using (is_admin()) with check (is_admin());
create policy admin_delete_pins on outlet_pins for delete using (is_admin());
grant select, update, delete on outlet_pins to authenticated;
grant all on outlet_pins, pin_attempts to service_role;
grant usage, select on all sequences in schema public to service_role;

create function tablet_outlet() returns uuid language sql stable
  as $$ select nullif(auth.jwt() -> 'app_metadata' ->> 'outlet_id', '')::uuid $$;
grant execute on function tablet_outlet() to authenticated;

create function verify_pin(p text) returns uuid language sql security definer set search_path = public, extensions
  as $$ select outlet_id from outlet_pins where active and pin_hash = crypt(p, pin_hash) limit 1 $$;
revoke all on function verify_pin(text) from public, anon, authenticated;
grant execute on function verify_pin(text) to service_role;

create function set_pin(p_label text, p_pin text) returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_pin !~ '^[0-9]{6}$' then raise exception 'The PIN must be exactly 6 digits'; end if;
  if length(btrim(p_label)) = 0 then raise exception 'Give the PIN a name'; end if;
  if exists (select 1 from outlet_pins where active and pin_hash = crypt(p_pin, pin_hash)) then raise exception 'That PIN is already in use'; end if;
  insert into outlet_pins (outlet_id, label, pin_hash) select id, btrim(p_label), crypt(p_pin, gen_salt('bf')) from outlets limit 1;
end $$;
revoke all on function set_pin(text, text) from public, anon;
grant execute on function set_pin(text, text) to authenticated;

-- ---------- read access: tablet user (own outlet) or admin ----------
drop policy read_outlets on outlets;
drop policy read_cats on categories;
drop policy read_recipes on recipes;
drop policy read_ings on recipe_ingredients;
drop policy read_steps on recipe_steps;
drop policy read_lists on checklists;
drop policy read_items on checklist_items;

create policy read_outlets on outlets for select using (is_admin() or id = tablet_outlet());
create policy read_cats on categories for select using (is_admin() or outlet_id = tablet_outlet());
create policy read_recipes on recipes for select using (is_admin() or (status = 'published' and outlet_id = tablet_outlet()));
create policy read_ings on recipe_ingredients for select using (exists (select 1 from recipes r where r.id = recipe_id));
create policy read_steps on recipe_steps for select using (exists (select 1 from recipes r where r.id = recipe_id));
create policy read_lists on checklists for select using (is_admin() or outlet_id = tablet_outlet());
create policy read_items on checklist_items for select using (exists (select 1 from checklists c where c.id = checklist_id));

-- ---------- add-only for tablets ----------
drop policy tablet_run on checklist_runs;
drop policy tablet_alert on alerts;
create policy tablet_run on checklist_runs for insert
  with check (exists (select 1 from checklists c where c.id = checklist_id and c.outlet_id = tablet_outlet()));
create policy tablet_alert on alerts for insert with check (status = 'new' and outlet_id = tablet_outlet());

drop policy "tablet uploads alert photos" on storage.objects;
create policy "tablet uploads alert photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'alert-photos' and public.tablet_outlet() is not null);

-- "last completed" sync: tablet's own outlet only
create or replace function last_checklist_runs() returns table (checklist_id uuid, completed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (r.checklist_id) r.checklist_id, r.completed_at
  from checklist_runs r join checklists c on c.id = r.checklist_id
  where is_admin() or c.outlet_id = tablet_outlet()
  order by r.checklist_id, r.completed_at desc
$$;
revoke all on function last_checklist_runs() from public, anon;
grant execute on function last_checklist_runs() to authenticated;

-- anonymous API access is no longer used
revoke select on outlets, categories, recipes, recipe_ingredients, recipe_steps, checklists, checklist_items from anon;
revoke insert on checklist_runs, alerts from anon;
