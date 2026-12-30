-- API access (RLS policies still decide what each role can actually do)
grant select on outlets, categories, recipes, recipe_ingredients, recipe_steps, checklists, checklist_items to anon;
grant insert on checklist_runs, alerts to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function is_admin() to anon, authenticated;
