import {useState,useEffect,useRef} from 'preact/hooks';
import {Icon,Top} from './ui';
import {loadChecks,loadOutlet,post,shrink,upload,type Check} from './api';
import {status,useNow,enableAlerts,canNotify} from './remind';

const day=()=>new Date().toISOString().slice(0,10);
const key=(id:string)=>`ck-${id}-${day()}`;
const ticks=(id:string):string[]=>JSON.parse(localStorage.getItem(key(id))||'[]');
const lastKey=(id:string)=>'ck-last-'+id;
function useChecks(){
  const [c,s]=useState<Check[]|null>(null);const [err,e]=useState(false);
  useEffect(()=>{loadChecks(s).then(s,()=>e(true))},[]);
  return {c,err};
}
const Msg=({t}:{t:string})=><p class="legend" style="padding:24px 28px;font-size:20px">{t}</p>;

export function Checklists(){
  const {c,err}=useChecks();useNow();
  const cls=['y','','k','g'];
  const [perm,setPerm]=useState(canNotify()?Notification.permission:'denied');
  return <><Top tab="c"/><main class="cks">
    {perm==='default'&&<div class="news" style="grid-column:1/-1;margin:0"><span><b>Turn on alerts</b> so reminders also show as notifications with sound.</span>
      <button onClick={async()=>{await enableAlerts();setPerm(Notification.permission)}}>Turn on</button></div>}
    {err&&!c&&<Msg t="Cannot load checklists. Connect to wifi once and reopen."/>}
    {c&&c.length===0&&<Msg t="No checklists yet. The owners add them in the admin."/>}
    {c?.map((k,i)=>{const d=ticks(k.id).length,st=status(k);
      const line=d&&st.kind!=='done'?`${d} of ${k.items.length} done${st.text?' · '+st.text:''}`:st.text||'Not started';
      return <a class={'ck '+cls[i%4]+(st.kind==='due'?' due':'')+(st.kind==='missed'?' missed':'')} href={`#/c/${k.id}`}><span class="st">{line}</span>
        <span><h2>{k.name}</h2><p>{k.subtitle||`${k.items.length} items`}</p></span></a>})}
  </main></>;
}

export function ChecklistRun({id}:{id:string}){
  const {c,err}=useChecks();
  const [done,setDone]=useState<string[]>(()=>ticks(id));
  const [name,setName]=useState('');
  const [state,setState]=useState<'idle'|'busy'|'sent'|'fail'>('idle');
  const k=c?.find(x=>x.id===id);
  const flip=(i:string)=>{const n=done.includes(i)?done.filter(x=>x!==i):[...done,i];localStorage.setItem(key(id),JSON.stringify(n));setDone(n)};
  const submit=async()=>{setState('busy');
    try{await post('checklist_runs',{checklist_id:id,by_name:name.trim(),done_item_ids:done});
      localStorage.removeItem(key(id));localStorage.setItem(lastKey(id),new Date().toISOString());setDone([]);setState('sent')}
    catch{setState('fail')}};
  const back=<div class="crumb"><a class="btn" href="#/checklists"><Icon n="left"/>All checklists</a></div>;
  if(!k)return <><Top tab="c"/>{back}<Msg t={err?'Cannot load checklist. Connect to wifi once and reopen.':'Loading…'}/></>;
  if(state==='sent')return <><Top tab="c"/>{back}<main class="run"><h1>{k.name} done</h1><p>Saved. Thanks.</p><a class="btn y big" href="#/checklists">Back to checklists</a></main></>;
  const n=k.items.filter(i=>done.includes(i.id)).length;
  return <><Top tab="c"/>{back}<main class="run"><h1>{k.name}</h1><p>{n} of {k.items.length} done</p>
    <div class="prog"><i style={{width:(k.items.length?n/k.items.length*100:0)+'%'}}/></div>
    <div class="items">{k.items.map(i=><button class="item" role="checkbox" aria-checked={done.includes(i.id)} onClick={()=>flip(i.id)}>
      <span class="box-ck"><Icon n="check"/></span><span class="tx">{i.text}</span></button>)}</div>
    <div class="fld"><label>Your first name <small>(required)</small></label>
      <input value={name} maxLength={40} onInput={e=>setName(e.currentTarget.value)} placeholder="So the owners know who finished it"/></div>
    {state==='fail'&&<p class="legend" style="color:#b3261e;font-size:19px">Could not save. Check wifi and try again.</p>}
    <button class="btn k big" disabled={state==='busy'||!name.trim()} onClick={submit}>{state==='busy'?'Saving…':name.trim()?`Mark ${k.name.toLowerCase()} complete`:'Enter your name to finish'}</button></main></>;
}

const KINDS:[string,string,string][]=[['low','low','Running low'],['out','out','Completely out'],['broken','wrench','Broken or not working'],['other','note','Other']];
export function Report(){
  const [kind,setKind]=useState('low');
  const [item,setItem]=useState(''),[details,setDetails]=useState(''),[name,setName]=useState('');
  const [photo,setPhoto]=useState<Blob|null>(null);const [prev,setPrev]=useState('');
  const [state,setState]=useState<'idle'|'busy'|'sent'|'fail'>('idle');
  const cam=useRef<HTMLInputElement>(null),file=useRef<HTMLInputElement>(null);
  useEffect(()=>()=>{if(prev)URL.revokeObjectURL(prev)},[prev]);
  const pick=async(f?:File)=>{if(!f)return;try{const b=await shrink(f);setPhoto(b);setPrev(URL.createObjectURL(b))}catch{setState('fail')}};
  const submit=async()=>{setState('busy');
    try{const outlet_id=await loadOutlet();const photo_path=photo?await upload(photo):null;
      await post('alerts',{outlet_id,kind,item:item.trim(),details:details.trim()||null,by_name:name.trim()||null,photo_path});setState('sent')}
    catch{setState('fail')}};
  const reset=()=>{setKind('low');setItem('');setDetails('');setPhoto(null);setPrev('');setState('idle')};
  if(state==='sent')return <><Top tab="p"/><main class="formw"><h1>Sent to the owners</h1><p>Thanks. They will see it in the admin.</p><button class="btn y big" onClick={reset}>Report something else</button></main></>;
  return <><Top tab="p"/><main class="formw"><h1>What needs attention?</h1><p>This goes straight to the owners.</p>
    <div class="fld"><label>What's going on?</label><div class="opts">{KINDS.map(([k,ic,l])=><button class="opt" aria-pressed={kind===k} onClick={()=>setKind(k)}><Icon n={ic}/>{l}</button>)}</div></div>
    <div class="fld"><label>Item or equipment</label><input value={item} maxLength={100} onInput={e=>setItem(e.currentTarget.value)} placeholder="Oat milk, blender 2, cups"/></div>
    <div class="fld"><label>Anything else? <small>(optional)</small></label><textarea value={details} maxLength={500} onInput={e=>setDetails(e.currentTarget.value)} placeholder="Anything that helps us fix it faster"/></div>
    <div class="fld"><label>Photo <small>(optional)</small></label>
      {prev&&<img class="thumb" src={prev} alt="Attached photo"/>}
      <div class="prow"><button class="btn" onClick={()=>cam.current?.click()}><Icon n="upload"/>Take photo</button>
        <button class="btn" onClick={()=>file.current?.click()}><Icon n="upload"/>Choose file</button>
        {prev&&<button class="btn" onClick={()=>{setPhoto(null);setPrev('')}}>Remove</button>}</div>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={e=>pick(e.currentTarget.files?.[0])}/>
      <input ref={file} type="file" accept="image/*" hidden onChange={e=>pick(e.currentTarget.files?.[0])}/></div>
    <div class="fld"><label>Your first name <small>(optional)</small></label><input value={name} maxLength={40} onInput={e=>setName(e.currentTarget.value)}/></div>
    {state==='fail'&&<p class="legend" style="color:#b3261e;font-size:19px">Could not send. Check wifi and try again.</p>}
    <button class="btn k big" disabled={state==='busy'||!item.trim()} onClick={submit}>{state==='busy'?'Sending…':'Send to the owners'}</button></main></>;
}

export const Training=()=><><Top tab="t"/><main class="soon"><span class="soon-i"><Icon n="star"/></span>
  <h1>Staff training and quiz</h1><p>Coming soon. Learn each recipe step by step, then take a short quiz to check you have it.</p></main></>;
