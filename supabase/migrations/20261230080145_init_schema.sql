-- Tea Amo schema. Run once in Supabase SQL editor.
-- Admins: add a row to `admins` for each owner login (auth.users id).

create table outlets (id uuid primary key default gen_random_uuid(), name text not null);
insert into outlets (name) values ('Tea Amo');

create table admins (user_id uuid primary key references auth.users on delete cascade);
create function is_admin() returns boolean language sql stable security definer set search_path=public
  as $$ select exists (select 1 from admins where user_id = auth.uid()) $$;

create table categories (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets,
  name text not null, slug text not null, sort int not null default 0, cover_url text,
  unique (outlet_id, slug));

create table recipes (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets,
  category_id uuid not null references categories,
  name text not null, slug text not null,
  serving_text text, notes text, photo_url text,
  variants text[],                          -- e.g. {Single shot,Double shot}
  status text not null default 'draft' check (status in ('draft','published')),
  out_today boolean not null default false,
  is_prep boolean not null default false,
  changed_note text,
  sort int not null default 0,
  updated_at timestamptz not null default now(),
  unique (outlet_id, slug));

create table recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes on delete cascade,
  sort int not null default 0,
  name text not null,
  qty numeric, unit text,
  scales boolean not null default true,     -- false = fixed (serving glass, ice per cup)
  variant text,                             -- null = all versions
  note text,                                -- e.g. 'As required', '5–6 pcs'
  prep_recipe_id uuid references recipes);

create table recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes on delete cascade,
  sort int not null default 0,
  text text not null,                       -- template: 'Add {qty:Milk} milk'
  variant text,
  timer_seconds int);

create table checklists (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets,
  name text not null, subtitle text, sort int not null default 0);
create table checklist_items (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references checklists on delete cascade,
  sort int not null default 0, text text not null);
create table checklist_runs (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references checklists on delete cascade,
  completed_at timestamptz not null default now(),
  by_name text check (length(by_name) <= 40),
  done_item_ids uuid[] not null default '{}');

create table alerts (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets,
  kind text not null check (kind in ('low','out','broken','other')),
  item text not null check (length(item) <= 100),
  details text check (length(details) <= 500),
  by_name text check (length(by_name) <= 40),
  status text not null default 'new' check (status in ('new','seen','resolved')),
  created_at timestamptz not null default now());

-- touch updated_at on recipe edits
create function touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger recipes_touch before update on recipes for each row execute function touch();

-- RLS
alter table outlets enable row level security;
alter table admins enable row level security;
alter table categories enable row level security;
alter table recipes enable row level security;
alter table recipe_ingredients enable row level security;
alter table recipe_steps enable row level security;
alter table checklists enable row level security;
alter table checklist_items enable row level security;
alter table checklist_runs enable row level security;
alter table alerts enable row level security;

-- public read (tablet is open, no login)
create policy read_outlets on outlets for select using (true);
create policy read_cats on categories for select using (true);
create policy read_recipes on recipes for select using (status = 'published' or is_admin());
create policy read_ings on recipe_ingredients for select
  using (exists (select 1 from recipes r where r.id = recipe_id and (r.status = 'published' or is_admin())));
create policy read_steps on recipe_steps for select
  using (exists (select 1 from recipes r where r.id = recipe_id and (r.status = 'published' or is_admin())));
create policy read_lists on checklists for select using (true);
create policy read_items on checklist_items for select using (true);

-- anonymous insert only
create policy tablet_run on checklist_runs for insert with check (true);
create policy tablet_alert on alerts for insert with check (status = 'new');

-- admin full access
create policy admin_all_outlets on outlets for all using (is_admin()) with check (is_admin());
create policy admin_all_cats on categories for all using (is_admin()) with check (is_admin());
create policy admin_all_recipes on recipes for all using (is_admin()) with check (is_admin());
create policy admin_all_ings on recipe_ingredients for all using (is_admin()) with check (is_admin());
create policy admin_all_steps on recipe_steps for all using (is_admin()) with check (is_admin());
create policy admin_all_lists on checklists for all using (is_admin()) with check (is_admin());
create policy admin_all_items on checklist_items for all using (is_admin()) with check (is_admin());
create policy admin_read_runs on checklist_runs for select using (is_admin());
create policy admin_all_alerts on alerts for all using (is_admin()) with check (is_admin());
create policy admin_self on admins for select using (user_id = auth.uid());
