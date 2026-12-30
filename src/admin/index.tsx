import {render} from 'preact';
import {useState,useEffect,useRef} from 'preact/hooks';
import {createClient} from '@supabase/supabase-js';
import {Icon} from '../ui';
import {shrink} from '../api';
import './admin.css';

const db=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_KEY);
const slug=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const go=(h:string)=>{location.hash='#/admin'+h};
const ago=(d:string)=>new Date(d).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const fail=(e:any)=>e?.message||String(e);
/** make a whole table row open its page (links inside still work) */
const row=(h:string)=>({style:'cursor:pointer',onClick:(e:any)=>{if(!e.target.closest('a,button'))go(h)}});
const must=(r:{data:any;error:any}):any=>{if(r.error)throw r.error;return r.data};

function Confirm({title,body,yes,busy,onYes,onNo}:{title:string;body:string;yes:string;busy:boolean;onYes:()=>void;onNo:()=>void}){
  const r=useRef<HTMLDialogElement>(null);
  useEffect(()=>{r.current?.showModal()},[]);
  return <dialog ref={r} class="dlg" onClose={onNo} onClick={e=>{if(e.target===r.current)onNo()}}>
    <div class="dlg-i" aria-hidden="true">!</div><h2>{title}</h2><p>{body}</p>
    <div class="dlg-b"><button class="ab" onClick={onNo} autofocus>Cancel</button><button class="ab d" disabled={busy} onClick={onYes}>{busy?'Deleting…':yes}</button></div></dialog>;
}

function useRoute(){
  const get=()=>location.hash.replace(/^#\/admin\/?/,'').split('/');
  const [r,s]=useState(get());
  useEffect(()=>{const f=()=>{s(get());scrollTo(0,0)};addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
  return r;
}

function Login({onDone}:{onDone:()=>void}){
  const [email,setEmail]=useState(''),[pw,setPw]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false);
  const submit=async(e:Event)=>{e.preventDefault();setBusy(true);setErr('');
    const {error}=await db.auth.signInWithPassword({email,password:pw});setBusy(false);
    if(error)setErr('Wrong email or password.');else onDone()};
  return <div class="login panel"><h1>Tea Amo admin</h1>{err&&<div class="msg">{err}</div>}
    <form onSubmit={submit}><div class="f"><label>Email</label><input type="email" value={email} onInput={e=>setEmail(e.currentTarget.value)} autoComplete="username" required/></div>
    <div class="f"><label>Password</label><input type="password" value={pw} onInput={e=>setPw(e.currentTarget.value)} autoComplete="current-password" required/></div>
    <button class="ab p" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></form>
    <p style="margin-top:18px"><a href="#/">Back to recipes</a></p></div>;
}

function Shell({route,badge,email,children}:{route:string;badge:number;email:string;children:any}){
  const nav:[string,string,string][]=[['recipes','list','Recipes'],['import','upload','AI import'],['categories','tag','Categories'],['checklists','tasks','Checklists'],['alerts','alert','Alerts'],['pins','star','Tablet PINs']];
  return <div class="shell"><aside class="side"><div class="brand"><img src="logo-mark.png" alt="Tea Amo"/><b>Admin</b></div>
    {nav.map(([k,ic,l])=><a href={`#/admin/${k}`} class={route===k?'on':''}><Icon n={ic}/><span>{l}</span>{k==='alerts'&&badge>0&&<b style="margin-left:auto;background:#fdee00;color:#161616;border-radius:999px;padding:1px 9px;font-size:13px">{badge}</b>}</a>)}
    <a href="#/"><Icon n="left"/><span>Tablet view</span></a>
    <div class="me">{email}<br/><a href="#" onClick={async e=>{e.preventDefault();await db.auth.signOut();location.reload()}} style="color:#fdee00">Sign out</a></div></aside>
    <main class="main">{children}</main></div>;
}

/* ---------- recipes ---------- */
function RecipeList(){
  const [rows,setRows]=useState<any[]|null>(null),[err,setErr]=useState(''),[tab,setTab]=useState('all'),[q,setQ]=useState(''),[cat,setCat]=useState('');
  useEffect(()=>{db.from('recipes').select('id,name,status,out_today,updated_at,categories(name)').order('name').then(r=>r.error?setErr(fail(r.error)):setRows(r.data))},[]);
  const cats=[...new Set((rows||[]).map(r=>r.categories?.name).filter(Boolean))] as string[];
  const count=(c:string)=>(rows||[]).filter(r=>!c||r.categories?.name===c).length;
  const list=(rows||[]).filter(r=>(tab==='all'||r.status===tab)&&(!cat||r.categories?.name===cat)&&r.name.toLowerCase().includes(q.toLowerCase()));
  return <><div class="head"><h1>Recipes</h1><span class="sp"/><a class="ab y" href="#/admin/recipe/new">New recipe</a></div>
    {err&&<div class="msg">{err}</div>}
    <div class="panel"><div class="tabs" style="margin-bottom:14px;flex-wrap:wrap;border-radius:22px">{['',...cats].map(c=><button aria-pressed={cat===c} onClick={()=>setCat(c)}>{c||'All categories'} <small>{count(c)}</small></button>)}</div>
      <div style="display:flex;gap:14px;margin-bottom:14px"><div class="tabs">{[['all','All'],['published','Published'],['draft','Drafts']].map(([k,l])=><button aria-pressed={tab===k} onClick={()=>setTab(k)}>{l}</button>)}</div>
      <input style="flex:1;height:42px;border-radius:999px;border:2px solid #d9d9d9;padding:0 18px;font:600 15px var(--body)" placeholder="Search recipes" value={q} onInput={e=>setQ(e.currentTarget.value)}/></div>
      <table><tr><th>Recipe</th><th>Category</th><th>Status</th><th>Updated</th></tr>
      {list.map(r=><tr {...row('/recipe/'+r.id)}><td><a href={`#/admin/recipe/${r.id}`}>{r.name}</a>{r.out_today&&<span class="pill draft" style="margin-left:8px">Out today</span>}</td><td>{r.categories?.name}</td>
        <td><span class={'pill '+(r.status==='published'?'pub':'draft')}>{r.status==='published'?'Published':'Draft'}</span></td><td>{ago(r.updated_at)}</td></tr>)}</table>
      {rows&&!list.length&&<p style="padding:16px;color:#666">No recipes match.</p>}</div></>;
}

type Ing={name:string;qty:string;unit:string;scales:boolean;variant:string;note:string};
type Stp={text:string;variant:string;timer:string};
function RecipeEdit({id}:{id:string}){
  const isNew=id==='new';
  const [cats,setCats]=useState<any[]>([]);
  const [r,setR]=useState({name:'',category_id:'',serving_text:'',notes:'',variants:'',status:'draft',out_today:false,slug:''});
  const [ings,setIngs]=useState<Ing[]>([]),[steps,setSteps]=useState<Stp[]>([]);
  const [busy,setBusy]=useState(false),[err,setErr]=useState(''),[ok,setOk]=useState(!isNew?false:true),[chg,setChg]=useState(''),[photo,setPhoto]=useState<string|null>(null),[trash,setTrash]=useState<string[]>([]),[upBusy,setUpBusy]=useState(false),[flags,setFlags]=useState<string[]|null>(null),[addCat,setAddCat]=useState(false),[newCat,setNewCat]=useState(''),[catBusy,setCatBusy]=useState(false);
  const createCat=async()=>{const n=newCat.trim();if(!n)return;setErr('');setCatBusy(true);
    try{const dup=cats.find(c=>c.name.toLowerCase()===n.toLowerCase());
      if(dup){setR(x=>({...x,category_id:dup.id}))}
      else{const outlet=must(await db.from('outlets').select('id').limit(1).single()).id;
        const c=must(await db.from('categories').insert({outlet_id:outlet,name:n,slug:slug(n),sort:cats.length}).select('id,name').single());
        setCats(a=>[...a,c]);setR(x=>({...x,category_id:c.id}))}
      setAddCat(false);setNewCat('')}catch(e){setErr(fail(e))}setCatBusy(false)};
  useEffect(()=>{(async()=>{try{
    const c=must(await db.from('categories').select('id,name').order('sort'));setCats(c);
    if(isNew){
      const raw=sessionStorage.getItem('ai-draft');sessionStorage.removeItem('ai-draft');
      if(raw){const d=JSON.parse(raw);const cat=c.find((x:any)=>x.name.toLowerCase()===String(d.category||'').toLowerCase());
        setR(x=>({...x,name:d.name||'',category_id:cat?.id||c[0]?.id||'',serving_text:d.serving_text||'',notes:d.notes||'',variants:(d.variants||[]).join(', '),status:'draft'}));
        setIngs((d.ingredients||[]).map((i:any)=>({name:i.name||'',qty:i.qty==null?'':String(i.qty),unit:i.unit||'',scales:i.scales!==false,variant:i.variant||'',note:i.note||''})));
        setSteps((d.steps||[]).map((t:any)=>({text:t.text||'',variant:t.variant||'',timer:t.timer_seconds==null?'':String(t.timer_seconds)})));
        setFlags([...(d.flags||[]),...(cat?[]:['Category not recognised: pick one.'])]);return}
      setR(x=>({...x,category_id:c[0]?.id||''}));return}
    const d:any=must(await db.from('recipes').select('*,recipe_ingredients!recipe_ingredients_recipe_id_fkey(*),recipe_steps(*)').eq('id',id).single());
    setPhoto(d.photo_url);setR({name:d.name,category_id:d.category_id,serving_text:d.serving_text||'',notes:d.notes||'',variants:(d.variants||[]).join(', '),status:d.status,out_today:d.out_today,slug:d.slug});
    setIngs([...d.recipe_ingredients].sort((a:any,b:any)=>a.sort-b.sort).map((i:any)=>({name:i.name,qty:i.qty==null?'':String(+i.qty),unit:i.unit||'',scales:i.scales,variant:i.variant||'',note:i.note||''})));
    setSteps([...d.recipe_steps].sort((a:any,b:any)=>a.sort-b.sort).map((s:any)=>({text:s.text,variant:s.variant||'',timer:s.timer_seconds==null?'':String(s.timer_seconds)})));
    setOk(true)}catch(e){setErr(fail(e))}})()},[id]);
  const vlist=r.variants.split(',').map(s=>s.trim()).filter(Boolean);
  const upI=(i:number,p:Partial<Ing>)=>setIngs(ings.map((x,k)=>k===i?{...x,...p}:x));
  const upS=(i:number,p:Partial<Stp>)=>setSteps(steps.map((x,k)=>k===i?{...x,...p}:x));
  const mv=<T,>(a:T[],i:number,d:number)=>{const b=[...a],j=i+d;if(j<0||j>=b.length)return b;[b[i],b[j]]=[b[j],b[i]];return b};
  const save=async()=>{
    if(!r.name.trim()||!r.category_id){setErr('Name and category are required.');return}
    for(const i of ings)if(i.qty.trim()!==''&&!(+i.qty>=0)){setErr(`"${i.qty}" is not a valid quantity (${i.name}).`);return}
    setBusy(true);setErr('');
    try{
      const outlet=must(await db.from('outlets').select('id').limit(1).single()).id;
      const body={outlet_id:outlet,category_id:r.category_id,name:r.name.trim(),serving_text:r.serving_text.trim()||null,notes:r.notes.trim()||null,
        variants:vlist.length?vlist:null,status:r.status,out_today:r.out_today,photo_url:photo,changed_note:chg.trim()||(isNew?'New':'Updated')};
      let rid=id;
      if(isNew){const cat=cats.find(c=>c.id===r.category_id);rid=must(await db.from('recipes').insert({...body,slug:slug(cat.name+'-'+r.name)}).select('id').single()).id}
      else must(await db.from('recipes').update(body).eq('id',id).select('id'));
      const oldI=must(await db.from('recipe_ingredients').select('id').eq('recipe_id',rid)).map((x:any)=>x.id);
      const oldS=must(await db.from('recipe_steps').select('id').eq('recipe_id',rid)).map((x:any)=>x.id);
      if(ings.length)must(await db.from('recipe_ingredients').insert(ings.map((i,k)=>({recipe_id:rid,sort:k,name:i.name.trim(),qty:i.qty.trim()===''?null:+i.qty,unit:i.unit.trim()||null,scales:i.scales,variant:i.variant||null,note:i.note.trim()||null}))).select('id'));
      if(steps.length)must(await db.from('recipe_steps').insert(steps.map((s,k)=>({recipe_id:rid,sort:k,text:s.text.trim(),variant:s.variant||null,timer_seconds:s.timer.trim()===''?null:Math.round(+s.timer)}))).select('id'));
      if(oldI.length)must(await db.from('recipe_ingredients').delete().in('id',oldI).select('id'));
      if(oldS.length)must(await db.from('recipe_steps').delete().in('id',oldS).select('id'));
      if(trash.length)await db.storage.from('recipe-photos').remove(trash);
      go('/recipes');
    }catch(e){setErr(fail(e))}setBusy(false)};
  const [ask,setAsk]=useState(false);
  const del=async()=>{setBusy(true);try{must(await db.from('recipes').delete().eq('id',id).select('id'));go('/recipes')}catch(e){setErr(fail(e));setAsk(false)}setBusy(false)};
  if(!ok&&!err)return <p>Loading…</p>;
  const pathOf=(u:string)=>u.split('/recipe-photos/')[1];
  const pick=async(f?:File)=>{if(!f)return;setUpBusy(true);setErr('');
    try{const b=await shrink(f,1280,300);const path=crypto.randomUUID()+(b.type==='image/webp'?'.webp':'.jpg');
      const up=await db.storage.from('recipe-photos').upload(path,b,{contentType:b.type});if(up.error)throw up.error;
      if(photo)setTrash([...trash,pathOf(photo)]);setPhoto(db.storage.from('recipe-photos').getPublicUrl(path).data.publicUrl)}
    catch(e){setErr('Photo upload failed: '+fail(e))}setUpBusy(false)};
  const vsel=(v:string,on:(v:string)=>void)=><select value={v} onChange={e=>on(e.currentTarget.value)} aria-label="Version"><option value="">All versions</option>{vlist.map(x=><option>{x}</option>)}</select>;
  return <><div class="head"><h1>{isNew?'New recipe':'Edit recipe'}</h1><span class="sp"/>
    {!isNew&&<button class="ab dz" onClick={()=>setAsk(true)}>Delete</button>}<a class="ab" href="#/admin/recipes">Cancel</a><button class="ab p" disabled={busy} onClick={save}>{busy?'Saving…':'Save changes'}</button></div>
    {err&&<div class="msg">{err}</div>}
    {flags&&<div class="panel" style="margin-bottom:16px;border:3px solid #fdee00;background:#fffbd0"><b>AI draft: check every quantity against the original before publishing.</b>
      {flags.length>0?<ul style="margin:8px 0 0 18px">{flags.map(f=><li>{f}</li>)}</ul>:<p style="margin-top:6px">The AI flagged nothing, but still check.</p>}</div>}
    {ask&&<Confirm title={`Delete "${r.name}"?`} body="This permanently removes the recipe, its ingredients and steps from the tablet. It cannot be undone. If you only want it hidden, set it to Draft instead." yes="Delete recipe" busy={busy} onYes={del} onNo={()=>setAsk(false)}/>}
    <div class="form"><div class="panel">
      <div class="f"><label>Name</label><input value={r.name} onInput={e=>setR({...r,name:e.currentTarget.value})}/></div>
      <div class="f"><label>Serving standard</label><input value={r.serving_text} onInput={e=>setR({...r,serving_text:e.currentTarget.value})} placeholder="e.g. Serving glass: 200 ml"/></div>
      <div class="f"><label>Versions (optional, comma separated)</label><input value={r.variants} onInput={e=>setR({...r,variants:e.currentTarget.value})} placeholder="Veg, Non-veg"/></div>
      <h2 class="sec">Ingredients</h2><div class="rows">{ings.map((i,k)=><div class="row ing">
        <span class="grip" style="cursor:pointer" title="Move up" onClick={()=>setIngs(mv(ings,k,-1))}>↑</span>
        <input value={i.qty} inputMode="decimal" placeholder="Qty" aria-label="Quantity" onInput={e=>upI(k,{qty:e.currentTarget.value})}/>
        <input value={i.unit} placeholder="Unit" aria-label="Unit" onInput={e=>upI(k,{unit:e.currentTarget.value})}/>
        <input value={i.name} placeholder="Ingredient" aria-label="Ingredient" onInput={e=>upI(k,{name:e.currentTarget.value})}/>
        <input value={i.note} placeholder="Shown if no qty, e.g. 5–6 pcs" aria-label="Note" onInput={e=>upI(k,{note:e.currentTarget.value})}/>
        {vsel(i.variant,v=>upI(k,{variant:v}))}
        <label class="scl"><input type="checkbox" checked={i.scales} onChange={e=>upI(k,{scales:e.currentTarget.checked})}/>Scales</label>
        <button class="x" aria-label="Remove" onClick={()=>setIngs(ings.filter((_,j)=>j!==k))}>×</button></div>)}</div>
      <p style="font-size:13px;color:#666;margin:6px 0">Qty is a single number that scales. For ranges or text ("5–6 pcs", "As required") leave Qty empty and use the note: it shows as is and does not scale.</p>
      <button class="ab" style="margin:8px 0 22px" onClick={()=>setIngs([...ings,{name:'',qty:'',unit:'',scales:true,variant:'',note:''}])}>Add ingredient</button>
      <h2 class="sec">Method</h2><div class="rows">{steps.map((s,k)=><div class="row stp">
        <span class="grip" style="cursor:pointer" title="Move up" onClick={()=>setSteps(mv(steps,k,-1))}>↑</span>
        <input value={s.text} aria-label="Step" onInput={e=>upS(k,{text:e.currentTarget.value})}/>
        <select aria-label="Insert amount" onChange={e=>{const n=e.currentTarget.value;if(n)upS(k,{text:s.text+(s.text&&!s.text.endsWith(' ')?' ':'')+`{qty:${n}}`});e.currentTarget.value=''}}><option value="">Insert amount…</option>{ings.filter(i=>i.name.trim()).map(i=><option>{i.name}</option>)}</select>
        <input value={s.timer} inputMode="numeric" placeholder="Timer (s)" aria-label="Timer in seconds" onInput={e=>upS(k,{timer:e.currentTarget.value})}/>
        <button class="x" aria-label="Remove" onClick={()=>setSteps(steps.filter((_,j)=>j!==k))}>×</button></div>)}</div>
      <p style="font-size:13px;color:#666;margin:6px 0">Use "Insert amount…" so quantities in steps scale with the servings.</p>
      <button class="ab" style="margin:8px 0 8px" onClick={()=>setSteps([...steps,{text:'',variant:'',timer:''}])}>Add step</button>
    </div><div class="panel" style="align-self:start">
      <div class="f"><label>Photo of the finished drink</label>{photo?<img class="pimg" src={photo} alt="Recipe photo"/>:<div class="pimg" style="display:grid;place-items:center;color:#888;font-weight:600">No photo yet</div>}
        <div class="pickp"><label class="ab" style="cursor:pointer">{upBusy?'Uploading…':photo?'Replace photo':'Upload photo'}<input type="file" accept="image/*" hidden onChange={e=>{pick(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/></label>
        {photo&&<button class="ab" onClick={()=>{setTrash([...trash,pathOf(photo)]);setPhoto(null)}}>Remove</button>}</div>
        <small style="color:#666">Auto-resized to WebP. Saved when you press Save changes.</small></div>
      <div class="f"><label>Category</label><select value={addCat?'__new':r.category_id} onChange={e=>{const v=e.currentTarget.value;if(v==='__new')setAddCat(true);else{setAddCat(false);setR({...r,category_id:v})}}}>{cats.map(c=><option value={c.id}>{c.name}</option>)}<option value="__new">+ Add new category…</option></select>
        {addCat&&<div style="display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;margin-top:8px"><input autoFocus placeholder="New category name" value={newCat} maxLength={40} onInput={e=>setNewCat(e.currentTarget.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();createCat()}}}/>
          <button class="ab y" disabled={catBusy||!newCat.trim()} onClick={createCat}>Add</button><button class="ab" onClick={()=>{setAddCat(false);setNewCat('')}}>Cancel</button></div>}</div>
      <div class="f"><label>Status</label><select value={r.status} onChange={e=>setR({...r,status:e.currentTarget.value})}><option value="draft">Draft (hidden on tablet)</option><option value="published">Published</option></select></div>
      <label class="tg" style="cursor:pointer"><span><b>Out today</b><br/><small style="color:#666">Greys the card on the tablet</small></span><input type="checkbox" checked={r.out_today} onChange={e=>setR({...r,out_today:e.currentTarget.checked})} style="width:22px;height:22px;accent-color:#161616"/></label>
      <div class="f"><label>What changed? (optional)</label><input value={chg} onInput={e=>setChg(e.currentTarget.value)} placeholder="e.g. less ice, new syrup"/><small style="color:#666">Shown to staff on the tablet for 7 days.</small></div>
      <div class="f"><label>Notes (optional)</label><textarea rows={4} value={r.notes} onInput={e=>setR({...r,notes:e.currentTarget.value})}/></div>
    </div></div></>;
}

/* ---------- alerts ---------- */
const KIND:Record<string,string>={low:'Running low',out:'Completely out',broken:'Broken or not working',other:'Other'};
function Alerts({onChange}:{onChange:()=>void}){
  const [rows,setRows]=useState<any[]|null>(null),[tab,setTab]=useState('open'),[err,setErr]=useState(''),[urls,setUrls]=useState<Record<string,string>>({});
  const [pick,setPick]=useState<{alert:any;recipes:any[]}|null>(null);
  const load=async()=>{try{const a=must(await db.from('alerts').select('*').order('created_at',{ascending:false}));setRows(a);
    const paths=a.filter((x:any)=>x.photo_path).map((x:any)=>x.photo_path);
    if(paths.length){const s=must(await db.storage.from('alert-photos').createSignedUrls(paths,3600));setUrls(Object.fromEntries(s.map((x:any)=>[x.path,x.signedUrl])))}}catch(e){setErr(fail(e))}};
  useEffect(()=>{load()},[]);
  const set=async(id:string,status:string)=>{try{must(await db.from('alerts').update({status}).eq('id',id).select('id'));await load();onChange()}catch(e){setErr(fail(e))}};
  const find=async(a:any)=>{try{const hit=must(await db.from('recipe_ingredients').select('recipe_id').ilike('name',`%${a.item.trim()}%`));
    const ids=[...new Set(hit.map((h:any)=>h.recipe_id))];
    const rec=ids.length?must(await db.from('recipes').select('id,name,out_today').in('id',ids).order('name')):[];setPick({alert:a,recipes:rec})}catch(e){setErr(fail(e))}};
  const markOut=async()=>{if(!pick)return;try{const ids=pick.recipes.map(r=>r.id);if(ids.length)must(await db.from('recipes').update({out_today:true}).in('id',ids).select('id'));setPick(null)}catch(e){setErr(fail(e))}};
  const list=(rows||[]).filter(a=>tab==='all'||(tab==='open'?a.status!=='resolved':a.status==='resolved'));
  return <><div class="head"><h1>Alerts</h1></div>{err&&<div class="msg">{err}</div>}
    {pick&&<div class="panel" style="margin-bottom:16px;border:3px solid #161616"><b>Mark these recipes "Out today" because of "{pick.alert.item}"?</b>
      <p style="margin:8px 0">{pick.recipes.length?pick.recipes.map(r=>r.name).join(', '):'No recipe has an ingredient matching that name. Open a recipe and use the Out today switch.'}</p>
      <button class="ab p" disabled={!pick.recipes.length} onClick={markOut}>Mark {pick.recipes.length} out</button> <button class="ab" onClick={()=>setPick(null)}>Cancel</button></div>}
    <div class="panel"><div class="tabs" style="margin-bottom:14px">{[['open','Open'],['resolved','Resolved'],['all','All']].map(([k,l])=><button aria-pressed={tab===k} onClick={()=>setTab(k)}>{l}</button>)}</div>
    <table><tr><th>Status</th><th>Type</th><th>Item</th><th>Photo</th><th>From</th><th>When</th><th></th></tr>
    {list.map(a=><tr><td><span class={'pill '+(a.status==='new'?'pub':'draft')}>{a.status==='new'?'New':a.status==='seen'?'Seen':'Resolved'}</span></td><td>{KIND[a.kind]}</td>
      <td><b>{a.item}</b><br/><small style="color:#666">{a.details}</small></td>
      <td>{a.photo_path&&urls[a.photo_path]&&<a href={urls[a.photo_path]} target="_blank" rel="noopener"><img class="ph-sm" src={urls[a.photo_path]} alt="Attached"/></a>}</td>
      <td>{a.by_name||'Not given'}</td><td>{ago(a.created_at)}</td>
      <td style="white-space:nowrap">{a.status!=='resolved'?<><button class="ab" style="height:38px" onClick={()=>set(a.id,'resolved')}>Resolve</button>{a.kind==='out'&&<button class="ab" style="height:38px;margin-left:6px" onClick={()=>find(a)}>Mark recipes out</button>}</>:<button class="ab" style="height:38px" onClick={()=>set(a.id,'new')}>Reopen</button>}</td></tr>)}</table>
    {rows&&!list.length&&<p style="padding:16px;color:#666">Nothing here.</p>}</div></>;
}

/* ---------- AI import ---------- */
const b64=(f:File)=>new Promise<string>((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=()=>rej(r.error);r.readAsDataURL(f)});
const SR:any=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
function Import(){
  const [text,setText]=useState(''),[file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[err,setErr]=useState('');
  const [lang,setLang]=useState('en-IN'),[on,setOn]=useState(false),[interim,setInterim]=useState('');
  const rec=useRef<any>(null),want=useRef(false);
  const stop=()=>{want.current=false;rec.current?.stop();setOn(false);setInterim('')};
  useEffect(()=>()=>{want.current=false;rec.current?.stop()},[]);
  const start=()=>{setErr('');const r=new SR();rec.current=r;r.lang=lang;r.continuous=true;r.interimResults=true;
    r.onresult=(e:any)=>{let fin='',tmp='';for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;e.results[i].isFinal?fin+=t:tmp+=t}
      if(fin)setText(p=>(p&&!/\s$/.test(p)?p+' ':p)+fin.trim()+' ');setInterim(tmp)};
    r.onerror=(e:any)=>{if(e.error==='not-allowed'||e.error==='service-not-allowed'){want.current=false;setOn(false);setErr('Microphone is blocked. Allow the microphone for this site in the browser, then try again.')}};
    r.onend=()=>{if(want.current)try{r.start()}catch{}else{setOn(false);setInterim('')}};
    want.current=true;setOn(true);r.start()};
  const run=async()=>{setErr('');setBusy(true);
    try{
      const cats=(must(await db.from('categories').select('name').order('sort')) as any[]).map(c=>c.name);
      const body:any={categories:cats};let t=text;
      if(file){if(file.type==='text/plain'||/\.txt$/i.test(file.name))t=(t?t+'\n\n':'')+await file.text();
        else body.file={mime:file.type||(/\.pdf$/i.test(file.name)?'application/pdf':''),base64:await b64(file)}}
      if(t.trim())body.text=t;
      if(!body.text&&!body.file){setErr('Paste some text or choose a file first.');setBusy(false);return}
      const {data,error}=await db.functions.invoke('parse-recipe',{body});
      if(error)throw new Error(await fnError(error))
      sessionStorage.setItem('ai-draft',JSON.stringify(data.recipe));go('/recipe/new');
    }catch(e){setErr(fail(e))}setBusy(false)};
  return <><div class="head"><h1>AI import</h1></div>{err&&<div class="msg">{err}</div>}
    <div class="panel" style="max-width:760px"><p style="line-height:1.55;margin-bottom:16px">Give it <b>one recipe</b> as pasted text, a text file, a PDF or a photo. You get a <b>draft</b> to check and edit. Nothing is published until you save it as Published.</p>
      <div class="f"><label>Paste or dictate the recipe</label><textarea rows={9} value={text} onInput={e=>setText(e.currentTarget.value)} placeholder="Paste the SOP text here, or press Start dictating and read the recipe aloud"/>
        {interim&&<small style="color:#888">{interim}…</small>}
        {SR?<div class="pickp" style="align-items:center"><button class={'ab '+(on?'d':'')} onClick={on?stop:start}>{on?'■ Stop dictating':'🎤 Start dictating'}</button>
          <select disabled={on} value={lang} onChange={e=>setLang(e.currentTarget.value)} style="height:44px;border-radius:999px;border:2px solid #d9d9d9;padding:0 14px;font:700 15px var(--body);background:#fff"><option value="en-IN">English (India)</option><option value="en-US">English (US)</option><option value="hi-IN">Hindi</option></select>
          {on&&<span style="color:#b3261e;font-weight:700">● Listening…</span>}</div>
          :<small style="color:#888">Dictation needs Chrome. Pasting and files still work.</small>}
        <small style="color:#666">Say the name, serving size, each ingredient with its amount, then the steps. Say "two hundred ml milk". You can fix the text before creating the draft.</small></div>
      <div class="f"><label>Or choose a file (PDF, TXT, JPG, PNG, WebP; up to about 4 MB)</label>
        <input type="file" accept=".pdf,.txt,application/pdf,text/plain,image/jpeg,image/png,image/webp" onChange={e=>setFile(e.currentTarget.files?.[0]||null)} style="height:auto;padding:10px"/></div>
      <button class="ab p" disabled={busy} onClick={run}>{busy?'Reading the recipe… (up to a minute)':'Create draft recipe'}</button>
      <p style="font-size:13px;color:#666;margin-top:14px">Dictation uses Chrome's speech service (audio goes to Google). The text or file is sent to Google Gemini to read it. Amounts are copied, never guessed. Anything unclear is flagged for you.</p></div></>;
}

/* ---------- tablet PINs ---------- */
function Pins(){
  const [rows,setRows]=useState<any[]|null>(null),[err,setErr]=useState(''),[ok,setOk]=useState(''),[label,setLabel]=useState(''),[pin,setPin]=useState(''),[busy,setBusy]=useState(false);
  const [ask,setAsk]=useState<''|'lock'|{id:string;label:string}>('');
  const load=async()=>{try{setRows(must(await db.from('outlet_pins').select('id,label,active,created_at').order('created_at')))}catch(e){setErr(fail(e))}};
  useEffect(()=>{load()},[]);
  const add=async()=>{setErr('');setOk('');setBusy(true);try{must(await db.rpc('set_pin',{p_label:label,p_pin:pin}));setLabel('');setPin('');setOk('PIN added.');await load()}catch(e){setErr(fail(e))}setBusy(false)};
  const toggle=async(p:any)=>{try{must(await db.from('outlet_pins').update({active:!p.active}).eq('id',p.id).select('id'));await load()}catch(e){setErr(fail(e))}};
  const remove=async(id:string)=>{setBusy(true);try{must(await db.from('outlet_pins').delete().eq('id',id).select('id'));setAsk('');await load()}catch(e){setErr(fail(e));setAsk('')}setBusy(false)};
  const lockAll=async()=>{setBusy(true);setErr('');setOk('');
    try{const {data,error}=await db.functions.invoke('lock-tablets',{body:{}});if(error)throw new Error(await fnError(error))
      setOk(`Locked ${data.locked} tablet login(s). Tablets show the PIN screen again within the hour.`)}catch(e){setErr(fail(e))}setAsk('');setBusy(false)};
  return <><div class="head"><h1>Tablet PINs</h1></div>{err&&<div class="msg">{err}</div>}{ok&&<div class="msg" style="background:#eefbea;color:#1d6b2f">{ok}</div>}
    {ask==='lock'&&<Confirm title="Lock all tablets?" body="Every tablet goes back to the PIN screen and needs the PIN again. Use this if a tablet is lost or a PIN was shared." yes="Lock all tablets" busy={busy} onYes={lockAll} onNo={()=>setAsk('')}/>}
    {ask&&ask!=='lock'&&<Confirm title={`Delete the PIN "${ask.label}"?`} body="Nobody can sign in with this PIN any more. Tablets already signed in stay signed in until you press Lock all tablets." yes="Delete PIN" busy={busy} onYes={()=>remove(ask.id)} onNo={()=>setAsk('')}/>}
    <div class="panel" style="max-width:760px"><p style="line-height:1.55;margin-bottom:14px">Staff enter a PIN on the tablet to see recipes. Anyone with the link but no PIN sees nothing. Wrong PINs are limited to 10 tries per 15 minutes.</p>
      <table><tr><th>Name</th><th>Status</th><th>Added</th><th></th></tr>
      {(rows||[]).map(p=><tr><td><b>{p.label}</b></td><td><span class={'pill '+(p.active?'pub':'draft')}>{p.active?'Active':'Off'}</span></td><td>{ago(p.created_at)}</td>
        <td style="white-space:nowrap"><button class="ab" style="height:38px" onClick={()=>toggle(p)}>{p.active?'Turn off':'Turn on'}</button> <button class="ab dz" style="height:38px" onClick={()=>setAsk({id:p.id,label:p.label})}>Delete</button></td></tr>)}</table>
      <h2 class="sec" style="margin-top:22px">Add a PIN</h2>
      <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:12px;align-items:end"><div class="f" style="margin:0"><label>Name (e.g. Main tablet)</label><input value={label} onInput={e=>setLabel(e.currentTarget.value)}/></div>
        <div class="f" style="margin:0"><label>6-digit PIN</label><input value={pin} inputMode="numeric" maxLength={6} onInput={e=>setPin(e.currentTarget.value.replace(/\D/g,''))}/></div>
        <button class="ab p" disabled={busy||pin.length!==6||!label.trim()} onClick={add}>Add PIN</button></div>
      <p style="font-size:13px;color:#666;margin-top:10px">PINs are stored scrambled. Nobody, including you, can read one back later, so note it down.</p></div>
    <div class="panel" style="max-width:760px;margin-top:18px"><b>Lock all tablets now</b><p style="margin:6px 0 12px;color:#444">Signs out every tablet. Staff enter the PIN again.</p><button class="ab dz" onClick={()=>setAsk('lock')}>Lock all tablets</button></div></>;
}

/* ---------- categories ---------- */
function Categories(){
  const [rows,setRows]=useState<any[]|null>(null),[err,setErr]=useState(''),[nw,setNw]=useState('');
  const load=async()=>{try{setRows(must(await db.from('categories').select('id,name,sort,recipes!recipes_category_id_fkey(id)').order('sort')))}catch(e){setErr(fail(e))}};
  useEffect(()=>{load()},[]);
  const act=async(f:()=>Promise<any>)=>{setErr('');try{await f();await load()}catch(e){setErr(fail(e))}};
  const rename=(id:string,name:string)=>act(async()=>must(await db.from('categories').update({name:name.trim()}).eq('id',id).select('id')));
  const move=(i:number,d:number)=>act(async()=>{const a=[...rows!],j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];
    for(const [k,c] of a.entries())must(await db.from('categories').update({sort:k}).eq('id',c.id).select('id'))});
  const add=()=>act(async()=>{if(!nw.trim())return;const outlet=must(await db.from('outlets').select('id').limit(1).single()).id;
    must(await db.from('categories').insert({outlet_id:outlet,name:nw.trim(),slug:slug(nw),sort:rows!.length}).select('id'));setNw('')});
  const del=(c:any)=>act(async()=>{if(c.recipes.length)throw new Error(`"${c.name}" still has ${c.recipes.length} recipes. Move or delete them first.`);must(await db.from('categories').delete().eq('id',c.id).select('id'))});
  return <><div class="head"><h1>Categories</h1></div>{err&&<div class="msg">{err}</div>}
    <div class="panel cats" style="max-width:760px">{(rows||[]).map((c,i)=><div class="row">
      <span class="grip" style="cursor:pointer" onClick={()=>move(i,-1)}>↑</span><span class="grip" style="cursor:pointer" onClick={()=>move(i,1)}>↓</span>
      <input style="height:42px;border-radius:10px;border:2px solid #e0e0e0;padding:0 12px;font:600 15px var(--body)" defaultValue={c.name} onBlur={e=>{if(e.currentTarget.value.trim()&&e.currentTarget.value!==c.name)rename(c.id,e.currentTarget.value)}}/>
      <span style="color:#666;font-weight:600">{c.recipes.length} recipes</span>
      <button class="ab dz" style="height:38px" onClick={()=>del(c)}>Delete</button></div>)}
      <div class="row" style="grid-template-columns:1fr auto;margin-top:16px"><input style="height:42px;border-radius:10px;border:2px solid #e0e0e0;padding:0 12px;font:600 15px var(--body)" placeholder="New category name" value={nw} onInput={e=>setNw(e.currentTarget.value)}/><button class="ab y" onClick={add}>Add category</button></div>
      <p style="font-size:13px;color:#666;margin-top:12px">Rename by editing the name and clicking away. The order here is the order on the tablet.</p></div></>;
}

/** the real message from a failed Edge Function call (it may be JSON, plain text, or a gateway timeout) */
async function fnError(error:any):Promise<string>{
  const c=error?.context;
  if(c&&typeof c.text==='function'){
    const t=await c.text().catch(()=>'');
    try{const j=JSON.parse(t);if(j.error)return j.error;if(j.message)return j.message}catch{}
    if(c.status===546||c.status===504||c.status===502||/timeout|timed out/i.test(t))return 'The AI took too long and was cut off. Try again, or use a shorter text or a smaller file.';
    if(c.status===401)return 'Your login expired. Sign out and sign in again.';
    if(t)return t.slice(0,200);
    if(c.status)return `The server answered ${c.status}. Try again in a minute.`;
  }
  return error?.message||'Something went wrong.';
}

/* ---------- checklists ---------- */
const hm=(m:number)=>`${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const mins=(t:string,end=false)=>{if(!t)return null;const [h,m]=t.split(':').map(Number);const v=h*60+m;return end&&v===0?1440:v};
function Checklists(){
  const [rows,setRows]=useState<any[]|null>(null),[err,setErr]=useState(''),[runs,setRuns]=useState<any[]|null>(null);
  useEffect(()=>{db.from('checklists').select('id,name,subtitle,checklist_items(id)').order('sort').then(r=>r.error?setErr(fail(r.error)):setRows(r.data));
    db.from('checklist_runs').select('id,by_name,completed_at,done_item_ids,checklists(name,checklist_items(id))').order('completed_at',{ascending:false}).limit(100).then(r=>r.error?setErr(fail(r.error)):setRuns(r.data))},[]);
  return <><div class="head"><h1>Checklists</h1><span class="sp"/><a class="ab y" href="#/admin/checklist/new">New checklist</a></div>{err&&<div class="msg">{err}</div>}
    <div class="panel"><table><tr><th>Name</th><th>Subtitle</th><th>Items</th></tr>{(rows||[]).map(c=><tr {...row('/checklist/'+c.id)}><td><a href={`#/admin/checklist/${c.id}`}>{c.name}</a></td><td>{c.subtitle}</td><td>{c.checklist_items.length}</td></tr>)}</table></div>
    <h2 class="sec" style="margin-top:26px">Recent completions</h2>
    <div class="panel"><table><tr><th>Checklist</th><th>Completed by</th><th>When</th><th>Items done</th></tr>
      {(runs||[]).map(r=>{const n=r.checklists?.checklist_items?.length||0,d=(r.done_item_ids||[]).length;
        return <tr><td><b>{r.checklists?.name||'Deleted checklist'}</b></td><td>{r.by_name||'Not given'}</td><td>{ago(r.completed_at)}</td>
        <td><span class={'pill '+(d>=n?'pub':'draft')}>{d} of {n}</span></td></tr>})}</table>
      {runs&&!runs.length&&<p style="padding:16px;color:#666">No completions yet.</p>}</div></>;
}
function ChecklistEdit({id}:{id:string}){
  const isNew=id==='new';
  const [name,setName]=useState(''),[sub,setSub]=useState(''),[ws,setWs]=useState(''),[we,setWe]=useState(''),[ev,setEv]=useState('15'),[items,setItems]=useState<string[]>([]),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[ok,setOk]=useState(isNew);
  useEffect(()=>{if(isNew)return;(async()=>{try{const d:any=must(await db.from('checklists').select('*,checklist_items(*)').eq('id',id).single());
    setName(d.name);setSub(d.subtitle||'');setWs(d.window_start==null?'':hm(d.window_start));setWe(d.window_end==null?'':hm(d.window_end));setEv(String(d.remind_every||15));setItems([...d.checklist_items].sort((a:any,b:any)=>a.sort-b.sort).map((i:any)=>i.text));setOk(true)}catch(e){setErr(fail(e))}})()},[id]);
  const save=async()=>{if(!name.trim()){setErr('Name is required.');return}
    const a=mins(ws),b=mins(we,true),every=Math.round(+ev);
    if((a==null)!==(b==null)){setErr('Set both the start and the end time, or leave both empty.');return}
    if(a!=null&&b!=null&&b<=a){setErr('The end time must be after the start time. Use 12:00 AM for midnight.');return}
    if(!(every>=1&&every<=120)){setErr('Remind every must be between 1 and 120 minutes.');return}
    setBusy(true);setErr('');
    const sched={window_start:a,window_end:b,remind_every:every};
    try{let cid=id;
      if(isNew){const outlet=must(await db.from('outlets').select('id').limit(1).single()).id;
        cid=must(await db.from('checklists').insert({outlet_id:outlet,name:name.trim(),subtitle:sub.trim()||null,sort:99,...sched}).select('id').single()).id}
      else must(await db.from('checklists').update({name:name.trim(),subtitle:sub.trim()||null,...sched}).eq('id',id).select('id'));
      const old=must(await db.from('checklist_items').select('id').eq('checklist_id',cid)).map((x:any)=>x.id);
      const clean=items.map(t=>t.trim()).filter(Boolean);
      if(clean.length)must(await db.from('checklist_items').insert(clean.map((text,sort)=>({checklist_id:cid,sort,text}))).select('id'));
      if(old.length)must(await db.from('checklist_items').delete().in('id',old).select('id'));
      go('/checklists')}catch(e){setErr(fail(e))}setBusy(false)};
  const [ask,setAsk]=useState(false);
  const del=async()=>{setBusy(true);try{must(await db.from('checklists').delete().eq('id',id).select('id'));go('/checklists')}catch(e){setErr(fail(e));setAsk(false)}setBusy(false)};
  if(!ok&&!err)return <p>Loading…</p>;
  const mv=(i:number,d:number)=>{const b=[...items],j=i+d;if(j<0||j>=b.length)return;[b[i],b[j]]=[b[j],b[i]];setItems(b)};
  return <><div class="head"><h1>{isNew?'New checklist':'Edit checklist'}</h1><span class="sp"/>{!isNew&&<button class="ab dz" onClick={()=>setAsk(true)}>Delete</button>}<a class="ab" href="#/admin/checklists">Cancel</a><button class="ab p" disabled={busy} onClick={save}>{busy?'Saving…':'Save changes'}</button></div>
    {err&&<div class="msg">{err}</div>}
    {ask&&<Confirm title={`Delete "${name}"?`} body="This permanently removes the checklist and its items from the tablet. Past completion records are removed too. It cannot be undone." yes="Delete checklist" busy={busy} onYes={del} onNo={()=>setAsk(false)}/>}
    <div class="panel" style="max-width:760px"><div class="f"><label>Name</label><input value={name} onInput={e=>setName(e.currentTarget.value)}/></div>
      <div class="f"><label>Subtitle (optional)</label><input value={sub} onInput={e=>setSub(e.currentTarget.value)}/></div>
      <h2 class="sec">Reminder schedule</h2>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px"><div class="f"><label>Due from</label><input type="time" value={ws} onInput={e=>setWs(e.currentTarget.value)}/></div>
        <div class="f"><label>Due until</label><input type="time" value={we} onInput={e=>setWe(e.currentTarget.value)}/></div>
        <div class="f"><label>Remind every (min)</label><input type="number" min="1" max="120" value={ev} onInput={e=>setEv(e.currentTarget.value)}/></div></div>
      <p style="font-size:13px;color:#666;margin:-6px 0 18px">While it is due and not completed, tablets pop up a reminder with a sound at each interval. Leave the times empty for no schedule. Use 12:00 AM as the end for midnight.</p>
      <h2 class="sec">Items</h2><div class="rows">{items.map((t,k)=><div class="row" style="grid-template-columns:28px 28px 1fr 36px"><span class="grip" style="cursor:pointer" onClick={()=>mv(k,-1)}>↑</span><span class="grip" style="cursor:pointer" onClick={()=>mv(k,1)}>↓</span>
        <input style="height:42px;border-radius:10px;border:2px solid #e0e0e0;padding:0 12px;font:600 15px var(--body)" value={t} onInput={e=>setItems(items.map((x,j)=>j===k?e.currentTarget.value:x))}/>
        <button class="x" aria-label="Remove" onClick={()=>setItems(items.filter((_,j)=>j!==k))}>×</button></div>)}</div>
      <button class="ab" style="margin-top:12px" onClick={()=>setItems([...items,''])}>Add item</button></div></>;
}

/* ---------- app ---------- */
function Admin(){
  const route=useRoute();
  const [st,setSt]=useState<'load'|'out'|'denied'|'in'>('load'),[email,setEmail]=useState(''),[badge,setBadge]=useState(0);
  const check=async()=>{const {data}=await db.auth.getSession();
    if(!data.session){setSt('out');return}
    setEmail(data.session.user.email||'');
    const a=await db.from('admins').select('user_id');setSt(a.data?.length?'in':'denied');
    if(a.data?.length)refresh()};
  const refresh=async()=>{const r=await db.from('alerts').select('id',{count:'exact',head:true}).neq('status','resolved');setBadge(r.count||0)};
  useEffect(()=>{document.body.classList.add('admin');check();return()=>document.body.classList.remove('admin')},[]);
  if(st==='load')return <p style="padding:30px">Loading…</p>;
  if(st==='out')return <Login onDone={check}/>;
  if(st==='denied')return <div class="login panel"><h1>No access</h1><p>{email} is not an admin. Ask an owner to add you.</p><p style="margin-top:14px"><button class="ab" onClick={async()=>{await db.auth.signOut();location.reload()}}>Sign out</button></p></div>;
  const [k,id]=route;const section=k||'recipes';
  return <Shell route={section==='recipe'?'recipes':section==='checklist'?'checklists':section} badge={badge} email={email}>
    {section==='recipes'&&<RecipeList/>}
    {section==='recipe'&&<RecipeEdit key={id} id={id}/>}
    {section==='import'&&<Import/>}
    {section==='pins'&&<Pins/>}
    {section==='categories'&&<Categories/>}
    {section==='alerts'&&<Alerts onChange={refresh}/>}
    {section==='checklists'&&<Checklists/>}
    {section==='checklist'&&<ChecklistEdit key={id} id={id}/>}
  </Shell>;
}
export function mount(el:HTMLElement){render(<Admin/>,el)}
export function unmount(el:HTMLElement){render(null,el)}
