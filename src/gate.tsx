import {useState,useEffect} from 'preact/hooks';
import {login} from './auth';

export function PinGate(){
  const [pin,setPin]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[shake,setShake]=useState(false);
  const submit=async(p:string)=>{setBusy(true);setErr('');const e=await login(p);
    if(!e){location.reload();return}
    setErr(e);setPin('');setShake(true);setTimeout(()=>setShake(false),450);setBusy(false)};
  const press=(d:string)=>{if(busy)return;const n=(pin+d).slice(0,6);setPin(n);if(n.length===6)submit(n)};
  useEffect(()=>{const f=(e:KeyboardEvent)=>{if(/^\d$/.test(e.key))press(e.key);else if(e.key==='Backspace')setPin(p=>p.slice(0,-1))};
    addEventListener('keydown',f);return()=>removeEventListener('keydown',f)});
  return <main class="gate"><div class="badge"><img src="logo-mark.png" alt="Tea Amo"/></div>
    <h1>Enter PIN</h1><p class="gate-s">{busy?'Checking…':'Ask the owners if you do not have it.'}</p>
    <div class={'dots'+(shake?' shake':'')} aria-label={`${pin.length} of 6 digits entered`}>{[0,1,2,3,4,5].map(i=><i class={i<pin.length?'on':''}/>)}</div>
    <p class="gate-e" role="alert">{err}</p>
    <div class="pad">{['1','2','3','4','5','6','7','8','9','','0','⌫'].map(k=>k===''?<span/>:
      <button disabled={busy} aria-label={k==='⌫'?'Delete':k} onClick={()=>k==='⌫'?setPin(pin.slice(0,-1)):press(k)}>{k}</button>)}</div>
    <a class="gate-a" href="#/admin">Owner login</a></main>;
}
