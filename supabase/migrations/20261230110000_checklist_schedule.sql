-- Checklist reminder windows (minutes from local midnight), reminder interval, required name, cross-tablet "done" sync.
alter table checklists
  add column window_start int check (window_start between 0 and 1439),
  add column window_end int check (window_end between 1 and 1440),
  add column remind_every int not null default 15 check (remind_every between 1 and 120);

-- new completions must carry a name (existing rows are left alone)
alter table checklist_runs
  add constraint run_name_required check (by_name is not null and length(btrim(by_name)) > 0) not valid;

-- tablets can learn WHEN each checklist was last completed (no names, no item data)
create function last_checklist_runs() returns table (checklist_id uuid, completed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (r.checklist_id) r.checklist_id, r.completed_at
  from checklist_runs r order by r.checklist_id, r.completed_at desc
$$;
grant execute on function last_checklist_runs() to anon, authenticated;
