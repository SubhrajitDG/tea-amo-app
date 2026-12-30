import type {Cat} from './types';
import {headers} from './auth';
const URL_=import.meta.env.VITE_SUPABASE_URL,KEY=import.meta.env.VITE_SUPABASE_KEY,CACHE='tea-amo-data';
const Q='categories?select=name,sort,recipes(slug,name,photo_url,out_today,updated_at,changed_note,serving_text,notes,variants,sort,recipe_ingredients!recipe_ingredients_recipe_id_fkey(name,qty,unit,scales,variant,note,sort),recipe_steps(text,variant,sort))&order=sort';
const by=<T extends {sort:number}>(a:T[])=>[...a].sort((x,y)=>x.sort-y.sort);
async function fetchCats():Promise<Cat[]>{
  const r=await fetch(`${URL_}/rest/v1/${Q}`,{headers:await headers()});
  if(!r.ok)throw new Error('load failed '+r.status);
  const rows=await r.json();
  return rows.map((c:any)=>({name:c.name,recipes:by<any>(c.recipes).map(x=>({
    id:x.slug,cat:c.name,out:x.out_today,photo:x.photo_url,upd:x.updated_at,chg:x.changed_note,name:x.name,serve:x.serving_text||'',variants:x.variants,notes:x.notes,
    ings:by<any>(x.recipe_ingredients).map(i=>({n:i.name,q:i.qty==null?null:+i.qty,u:i.unit,s:i.scales,v:i.variant,t:i.note})),
    steps:by<any>(x.recipe_steps).map(s=>({t:s.text,v:s.variant})),
  }))}));
}
/** cached copy shows instantly (and offline); fresh copy is saved for next open */
export async function loadCats(onFresh:(c:Cat[])=>void):Promise<Cat[]>{
  const cached=localStorage.getItem(CACHE);
  const fresh=fetchCats().then(c=>{const j=JSON.stringify(c);if(j!==cached){localStorage.setItem(CACHE,j);if(cached)onFresh(c)}return c});
  if(cached){fresh.catch(()=>{});return JSON.parse(cached)}
  return fresh;
}
