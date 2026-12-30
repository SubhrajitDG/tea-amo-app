import icons from './icons.json';
import {lock} from './auth';
export const Icon=({n}:{n:string})=><svg class="i" viewBox="0 0 64 64" aria-hidden="true" dangerouslySetInnerHTML={{__html:(icons as Record<string,string>)[n]}}/>;
const signedIn=()=>Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k));
export const Top=({tab}:{tab:'r'|'c'|'p'})=><header class="top"><div class="badge"><img src="logo-mark.png" alt="Tea Amo"/></div>
  <nav class="nav"><a class={tab==='r'?'on':''} href="#/"><Icon n="list"/><span>Recipes</span></a>
  <a class={tab==='c'?'on':''} href="#/checklists"><Icon n="tasks"/><span>Checklists</span></a>
  <a class={tab==='p'?'on':''} href="#/report"><Icon n="alert"/><span>Report a problem</span></a>{signedIn()&&<a href="#/admin" style="margin-left:auto"><Icon n="grid"/><span>Admin</span></a>}
  <a href="#" style={signedIn()?'':'margin-left:auto'} onClick={e=>{e.preventDefault();lock()}}><Icon n="x"/><span>Lock</span></a></nav></header>;
