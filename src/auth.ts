// Tablet session: PIN -> pin-login function -> tablet user session kept in localStorage (separate from admin login).
const U=import.meta.env.VITE_SUPABASE_URL as string,K=import.meta.env.VITE_SUPABASE_KEY as string;
const KEY='tea-amo-pin-session';
type S={access_token:string;refresh_token:string;expires_at:number};
const read=():S|null=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}};
export const hasSession=()=>!!read();
const DATA=['tea-amo-data','tea-amo-checks2','tea-amo-outlet','tea-amo-ck-server'];

/** forget the session and cached recipes, then show the PIN screen */
export function lock(){localStorage.removeItem(KEY);DATA.forEach(k=>localStorage.removeItem(k));location.hash='#/';location.reload()}

export async function login(pin:string):Promise<string|null>{
  try{
    const r=await fetch(`${U}/functions/v1/pin-login`,{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({pin})});
    const b=await r.json().catch(()=>({}));
    if(!r.ok)return b.error||'Could not check the PIN. Try again.';
    localStorage.setItem(KEY,JSON.stringify({access_token:b.access_token,refresh_token:b.refresh_token,expires_at:b.expires_at}));
    return null;
  }catch{return 'No connection. Connect to wifi and try again.'}
}

let inflight:Promise<string|null>|null=null;
async function refresh(s:S):Promise<string|null>{
  try{
    const r=await fetch(`${U}/auth/v1/token?grant_type=refresh_token`,{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh_token})});
    if(r.ok){const n=await r.json();localStorage.setItem(KEY,JSON.stringify({access_token:n.access_token,refresh_token:n.refresh_token,expires_at:n.expires_at}));return n.access_token}
    if(r.status>=400&&r.status<500){lock();return null}   // session was revoked (admin locked tablets / PIN removed)
  }catch{/* offline: keep using what we have */}
  return s.access_token;
}
/** a valid access token, refreshing it when it is about to expire */
export async function token():Promise<string|null>{
  const s=read();if(!s)return null;
  if(s.expires_at-60>Date.now()/1000)return s.access_token;
  return inflight??=refresh(s).finally(()=>{inflight=null});
}
export const headers=async()=>({apikey:K,Authorization:'Bearer '+((await token())||K)});
