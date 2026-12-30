import {useState,useEffect} from 'preact/hooks';
import {loadChecks,lastRuns,type Check} from './api';
import {Icon} from './ui';

const LAST='ck-last-',SERVER='tea-amo-ck-server',H3=3*36e5;
const midnight=(d=new Date())=>{const x=new Date(d);x.setHours(0,0,0,0);return x.getTime()};
export const fmt=(min:number)=>{const h=Math.floor(min/60)%24,m=min%60;return `${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`};
/** latest completion known to this tablet: its own, or any tablet's via the server */
export function doneAt(id:string):string|undefined{
  const s=JSON.parse(localStorage.getItem(SERVER)||'{}')[id],l=localStorage.getItem(LAST+id);
  return [s,l].filter(Boolean).sort().pop();
}
export type St={kind:'none'|'before'|'due'|'done'|'missed';text:string};
const rel=(ms:number)=>{const m=Math.max(1,Math.ceil(ms/6e4));return m>=60?`${Math.floor(m/60)} h${m%60?' '+m%60+' min':''}`:`${m} min`};
export function status(c:Check,now=new Date()):St{
  if(c.start==null||c.end==null)return{kind:'none',text:''};
  const t=now.getTime(),m0=midnight(now),s=m0+c.start*6e4,e=m0+c.end*6e4,d=doneAt(c.id),dt=d?new Date(d).getTime():0;
  // a completion counts for today if it happened up to 3 h before the window opens (early finishers) and not in the future
  if(dt>=s-H3&&dt<=t+6e4)return{kind:'done',text:'Done at '+new Date(d!).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})};
  if(t<s)return{kind:'before',text:`Opens ${fmt(c.start)} · in ${rel(s-t)}`};
  if(t<e)return{kind:'due',text:`Due now · ${rel(e-t)} left`};
  return{kind:'missed',text:'Not done today'};
}
export function useNow(ms=30000){const [,s]=useState(0);useEffect(()=>{const i=setInterval(()=>s(n=>n+1),ms);return()=>clearInterval(i)},[ms])}

/* ---- alarm ---- */
let ctx:AudioContext|null=null;
addEventListener('pointerdown',()=>{try{ctx??=new AudioContext();ctx.resume()}catch{}},{passive:true});
export function beeps(){
  navigator.vibrate?.([300,150,300,150,300]);
  if(!ctx||ctx.state!=='running')return;
  const t=ctx.currentTime;
  [0,.4,.8].forEach(o=>{const osc=ctx!.createOscillator(),g=ctx!.createGain();osc.type='square';osc.frequency.value=880;
    g.gain.setValueAtTime(.0001,t+o);g.gain.exponentialRampToValueAtTime(.25,t+o+.02);g.gain.exponentialRampToValueAtTime(.0001,t+o+.3);
    osc.connect(g);g.connect(ctx!.destination);osc.start(t+o);osc.stop(t+o+.32)});
}
export const canNotify=()=>'Notification' in window;
export async function enableAlerts(){beeps();if(canNotify()&&Notification.permission==='default')await Notification.requestPermission()}
async function notify(title:string,body:string,tag:string){
  if(!canNotify()||Notification.permission!=='granted')return;
  try{const reg=await navigator.serviceWorker?.ready;
    if(reg)await reg.showNotification(title,{body,tag,requireInteraction:true,icon:'icon-192.png',badge:'icon-192.png',vibrate:[300,150,300]} as NotificationOptions);
    else new Notification(title,{body,tag})}catch{}
}

/* ---- global scheduler + popup (mounted once) ---- */
export function Reminders(){
  const [checks,setChecks]=useState<Check[]>([]);
  const [due,setDue]=useState<Check|null>(null);
  useEffect(()=>{loadChecks(setChecks).then(setChecks,()=>{})},[]);
  useEffect(()=>{
    let lastSync=0,off=false;
    const tick=async()=>{
      let live=checks.filter(c=>status(c).kind==='due');
      if(live.length&&Date.now()-lastSync>60000){lastSync=Date.now();
        try{const m:Record<string,string>={};for(const r of await lastRuns())m[r.checklist_id]=r.completed_at;localStorage.setItem(SERVER,JSON.stringify(m))}catch{}
        live=checks.filter(c=>status(c).kind==='due')}
      if(off)return;
      const now=Date.now(),m0=midnight();
      for(const c of live){
        const slot=Math.floor((now-(m0+c.start!*6e4))/(c.every*6e4)),k=`ck-slot-${c.id}-${m0}`;
        if(slot>Number(localStorage.getItem(k)??-1)){
          localStorage.setItem(k,String(slot));
          if(location.hash!==`#/c/${c.id}`){setDue(c);beeps();notify(`${c.name} checklist is due`,status(c).text,'ck-'+c.id)}
        }
      }
      setDue(d=>d&&status(d).kind!=='due'?null:d);
    };
    tick();const i=setInterval(tick,20000);return()=>{off=true;clearInterval(i)};
  },[checks]);
  useEffect(()=>{if(!due)return;const i=setInterval(beeps,10000);const stop=setTimeout(()=>clearInterval(i),180000);return()=>{clearInterval(i);clearTimeout(stop)}},[due]);
  if(!due)return null;
  const close=()=>setDue(null);
  return <div class="rm-back" role="alertdialog" aria-modal="true" aria-label="Checklist reminder"><div class="rm">
    <span class="rm-i"><Icon n="clock"/></span><h2>{due.name} checklist is due</h2>
    <p>{status(due).text}. It will remind you every {due.every} min until someone completes it.</p>
    <a class="btn y big" href={`#/c/${due.id}`} onClick={close}>Open checklist</a>
    <button class="btn" onClick={close}>Remind me later</button></div></div>;
}
