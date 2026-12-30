import {render} from 'preact';
import {useState,useEffect} from 'preact/hooks';
import './fonts.css';
import './styles.css';
import {loadCats} from './data';
import {Icon,Top} from './ui';
import {Checklists,ChecklistRun,Report,Training} from './extra';
import {Reminders} from './remind';
import {PinGate} from './gate';
import {hasSession} from './auth';
import type {Cat,Recipe} from './types';
import {qty,visible,parts,useFavKey} from './lib';

let CATS:Cat[]=[],ALL:Recipe[]=[];
let bump=()=>{};
const SEEN='tea-amo-seen',WEEK=7*864e5;
const seen=():Record<string,string>=>JSON.parse(localStorage.getItem(SEEN)||'{}');
/** recipes the owners changed in the last 7 days that this tablet has not acknowledged */
const fresh=()=>{const sn=seen();return ALL.filter(r=>r.chg&&r.upd&&Date.now()-new Date(r.upd).getTime()<WEEK&&sn[r.id]!==r.upd)};
const CAT_ICON:Record<string,string>={Coffee:'choc','Cold coffee':'coffee',Milkshakes:'shake',Mocktails:'mocktail','Boba drinks':'boba',Pasta:'pasta'};

let navs=0;
const back=(e:Event)=>{if(navs>0){e.preventDefault();history.back()}};
function useHash(){
  const [h,s]=useState(location.hash);
  useEffect(()=>{const f=()=>{navs++;s(location.hash);scrollTo(0,0)};addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
  return h.slice(1)||'/';
}
function useFav():[Set<string>,(id:string)=>void]{
  const [f,s]=useState<Set<string>>(()=>new Set(JSON.parse(localStorage.getItem(useFavKey)||'[]')));
  return [f,id=>{const n=new Set(f);n.has(id)?n.delete(id):n.add(id);localStorage.setItem(useFavKey,JSON.stringify([...n]));s(n)}];
}


function Library(){
  const [fav,toggle]=useFav();
  const [,tick]=useState(0);useEffect(()=>{bump=()=>tick(n=>n+1)},[]);
  const news=fresh(),isNew=new Set(news.map(r=>r.id));
  const [cat,setCat0]=useState<string>(()=>sessionStorage.getItem('cat')||CATS[0].name);
  const setCat=(c:string)=>{sessionStorage.setItem('cat',c);setCat0(c)};
  const [q,setQ]=useState('');
  const [view,setView]=useState<'grid'|'list'>('grid');
  const s=q.trim().toLowerCase();
  const favs=ALL.filter(r=>fav.has(r.id));
  const list=s?ALL.filter(r=>(r.name+' '+r.cat).toLowerCase().includes(s)):cat==='★'?favs:(CATS.find(c=>c.name===cat)?.recipes??[]);
  const title=s?'Results':cat==='★'?'Favorites':cat;
  return <><Top tab="r"/><div class="lib">
    <aside class="rail2" aria-label="Categories">
      {favs.length>0&&<button class={'rc'+(!s&&cat==='★'?' on':'')} onClick={()=>{setQ('');setCat('★')}}><Icon n="star"/><span>Favorites</span><b>{favs.length}</b></button>}
      {CATS.map(c=><button class={'rc'+(!s&&cat===c.name?' on':'')} onClick={()=>{setQ('');setCat(c.name)}}><Icon n={CAT_ICON[c.name]}/><span>{c.name}</span><b>{c.recipes.length}</b></button>)}
    </aside>
    <section class="pane">
      <div class="bar2"><label class="search"><Icon n="search"/><input type="search" value={q} onInput={e=>setQ(e.currentTarget.value)} placeholder={`Search all ${ALL.length} recipes`} aria-label="Search recipes"/></label>
        <div class="vt" role="group" aria-label="View"><button aria-pressed={view==='grid'} onClick={()=>setView('grid')} aria-label="Grid view"><Icon n="grid"/></button><button aria-pressed={view==='list'} onClick={()=>setView('list')} aria-label="List view"><Icon n="list"/></button></div></div>
      {news.length>0&&!s&&<div class="news"><span><b>Updated:</b> {news.slice(0,3).map(r=>r.name+(r.chg&&r.chg!=='Updated'?` (${r.chg})`:'')).join(', ')}{news.length>3?` +${news.length-3} more`:''}</span>
        <button onClick={()=>{const sn=seen();news.forEach(r=>{sn[r.id]=r.upd!});localStorage.setItem(SEEN,JSON.stringify(sn));bump()}}>Got it</button></div>}
      <div class="sec" style="margin-top:22px"><h2>{title}</h2><span>{list.length} recipes</span></div>
      <div class={'photos dense'+(view==='list'?' list':'')}>
        {list.map((r,j)=><a class={"pc"+(r.out?" out":"")} href={`#/r/${r.id}`}><div class={'ph'+(j%2?' g':'')+(r.photo?' has':'')}><Icon n={CAT_ICON[r.cat]}/>{r.photo&&<img src={r.photo} alt="" loading="lazy" decoding="async"/>}
          {r.out?<span class="bdg o">Out today</span>:isNew.has(r.id)?<span class="bdg u">Updated</span>:null}<span class={'fav'+(fav.has(r.id)?' on':'')} role="button" aria-label="Favorite" onClick={e=>{e.preventDefault();e.stopPropagation();toggle(r.id)}}><Icon n="star"/></span></div>
          <div class="t"><h3>{r.name}</h3><span class="s">{r.out?'Out today':s?r.cat:r.variants?.join(', ')||'\u00a0'}</span></div></a>)}
        {list.length===0&&<p style="color:#666">{s?'No matches. Try another word.':'No favorites yet. Tap the star on a recipe.'}</p>}
      </div>
    </section></div></>;
}

function RecipeView({r}:{r:Recipe}){
  const [k,setK]=useState(1);
  const [custom,setCustom]=useState(false);
  const [v,setV]=useState<string|null>(r.variants?.[0]??null);
  const ings=visible(r.ings,v),steps=visible(r.steps,v);
  const [fav,toggle]=useFav();
  const pick=(n:number)=>{setCustom(false);setK(n)};
  const cust=(n:number)=>setK(Math.min(99,Math.max(1,Math.floor(n)||1)));
  return <><Top tab="r"/>
    <div class="crumb"><a class="btn" href="#/" onClick={back}><Icon n="left"/>All recipes</a><span style="flex:1"/>
      <button class={'btn'+(fav.has(r.id)?' y':'')} onClick={()=>toggle(r.id)} aria-label="Favorite"><Icon n="star"/></button>
      <a class="btn y" href={`#/s/${r.id}?k=${k}&v=${v??''}`} style="min-height:60px;font-size:22px">Step mode <Icon n="play"/></a></div>
    <div class="rgrid">
      <section class="box photo"><div class={'ph'+(r.photo?' has':'')}><Icon n={CAT_ICON[r.cat]}/>{r.photo?<img src={r.photo} alt={r.name} decoding="async"/>:<span class="tag">photo soon</span>}</div>
        <div class="in"><h1>{r.name}</h1><p>{r.serve}</p><div class="tags"><span>{r.cat}</span></div>
          <div class="seg" role="group" aria-label="Servings">
            {[1,2,5].map(n=><button aria-pressed={!custom&&k===n} onClick={()=>pick(n)}>×{n}</button>)}
            <button class="cu" aria-pressed={custom} onClick={()=>{setCustom(true);if(k<2)setK(3)}}>Custom</button></div>
          {custom&&<div class="stp2 on"><button class="btn round" onClick={()=>cust(k-1)} aria-label="Decrease">−</button>
            <label class="cin"><span>×</span><input inputMode="numeric" value={k} onInput={e=>cust(parseInt(e.currentTarget.value,10))} aria-label="Custom scale"/></label>
            <button class="btn round" onClick={()=>cust(k+1)} aria-label="Increase">+</button></div>}
        </div></section>
      <section class="box"><h2>Build</h2>
        {r.variants&&<div class="seg vseg" role="group" aria-label="Version">{r.variants.map(x=><button aria-pressed={v===x} onClick={()=>setV(x)}>{x}</button>)}</div>}
        <ul class="ing">{ings.map(i=>{const t=qty(i,k);return <li><span class={'q'+(i.s&&i.q!=null?'':' fixed')+(t.length>11?' long':'')}>{t}</span><span class="nm">{i.n}</span></li>})}</ul>
        <p class="legend">Outlined amounts do not scale.</p>
        {r.notes&&<p class="legend">{r.notes}</p>}</section>
      <section class="box"><h2>Steps</h2><ol class="steps">{steps.map(s=><li><span>{parts(s.t,ings,k).map(p=>p.m?<mark>{p.t}</mark>:p.t)}</span></li>)}</ol></section>
    </div></>;
}

function StepMode({r,qs}:{r:Recipe;qs:URLSearchParams}){
  const k=Math.max(1,parseInt(qs.get('k')||'1',10)||1),v=qs.get('v')||null;
  const ings=visible(r.ings,v),steps=visible(r.steps,v);
  const [i,setI]=useState(0);
  return <div class="sm"><div class="top2"><a class="btn round" href={`#/r/${r.id}`} onClick={back} aria-label="Close step mode"><Icon n="x"/></a>
      <b>{r.name}{k>1?` ×${k}`:''}{v?` (${v})`:''}</b><span class="c">Step {i+1} of {steps.length}</span></div>
    <div class="body"><p class="txt">{parts(steps[i].t,ings,k).map(p=>p.m?<mark>{p.t}</mark>:p.t)}</p></div>
    <div class="dots">{steps.map((_,j)=><i class={j<=i?'d':''}/>)}</div>
    <div class="navb"><button class="btn" style={{opacity:i?1:.35}} onClick={()=>setI(Math.max(0,i-1))}><Icon n="left"/>Back</button>
      <button class="btn y" onClick={()=>i<steps.length-1?setI(i+1):(navs>0?history.back():location.hash=`#/r/${r.id}`)}>{i<steps.length-1?<>Next <Icon n="right"/></>:'Done'}</button></div></div>;
}

function AdminHost(){
  useEffect(()=>{let m:any;const el=document.getElementById('admin-root')!;import('./admin').then(x=>{m=x;x.mount(el)});return()=>{m?.unmount(el)}},[]);
  return <div id="admin-root"/>;
}

function App(){
  const h=useHash();
  const [path,qs]=h.split('?');
  const [,kind,id]=path.split('/');
  const r=ALL.find(x=>x.id===id);
  if(kind==='r'&&r)return <RecipeView key={r.id} r={r}/>;
  if(kind==='admin')return <AdminHost/>;
  if(kind==='checklists')return <Checklists/>;
  if(kind==='c')return <ChecklistRun key={id} id={id}/>;
  if(kind==='report')return <Report/>;
  if(kind==='training')return <Training/>;
  if(kind==='s'&&r)return <StepMode key={r.id+qs} r={r} qs={new URLSearchParams(qs)}/>;
  return <Library/>;
}
const Root=()=>{const admin=useHash().startsWith('/admin');
  if(!admin&&!hasSession())return <PinGate/>;
  return <>{!admin&&<Reminders/>}<App/></>};
const mount=()=>render(<Root/>,document.getElementById('app')!);
if(hasSession())loadCats(c=>{CATS=c;ALL=c.flatMap(x=>x.recipes);bump()}).then(c=>{CATS=c;ALL=c.flatMap(x=>x.recipes);mount()})
  .catch(()=>{document.getElementById('app')!.textContent='Cannot load recipes. Connect to wifi and reopen once.'});
else mount();
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
