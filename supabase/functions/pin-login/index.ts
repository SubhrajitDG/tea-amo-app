// Public endpoint (no JWT): exchanges a valid PIN for a tablet session. Rate limited. Never reveals which outlet/PIN exists.
import {createClient} from 'npm:@supabase/supabase-js@2';

const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Content-Type':'application/json'};
const json=(b:unknown,status=200)=>new Response(JSON.stringify(b),{status,headers:CORS});
const URL_=Deno.env.get('SUPABASE_URL')!,SVC=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,ANON=Deno.env.get('SUPABASE_ANON_KEY')!;
const PER_IP=10,GLOBAL=40,WINDOW_MS=15*60_000;

async function password(outlet:string){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(SVC),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const s=await crypto.subtle.sign('HMAC',k,new TextEncoder().encode('tablet:'+outlet));
  return [...new Uint8Array(s)].map(b=>b.toString(16).padStart(2,'0')).join('');
}

Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:CORS});
  try{
    const {pin}=await req.json();
    if(typeof pin!=='string'||!/^\d{6}$/.test(pin))return json({error:'Enter the 6-digit PIN.'},400);
    const svc=createClient(URL_,SVC,{auth:{persistSession:false}});
    const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-real-ip')||'unknown';
    const since=new Date(Date.now()-WINDOW_MS).toISOString();
    const [a,g]=await Promise.all([
      svc.from('pin_attempts').select('id',{count:'exact',head:true}).eq('ip',ip).gte('at',since),
      svc.from('pin_attempts').select('id',{count:'exact',head:true}).gte('at',since)]);
    if((a.count||0)>=PER_IP||(g.count||0)>=GLOBAL)return json({error:'Too many wrong PINs. Try again in 15 minutes.'},429);

    const {data:outlet}=await svc.rpc('verify_pin',{p:pin});
    if(!outlet){await svc.from('pin_attempts').insert({ip});return json({error:'Wrong PIN.'},401)}
    await svc.from('pin_attempts').delete().eq('ip',ip);
    await svc.from('pin_attempts').delete().lt('at',new Date(Date.now()-86_400_000).toISOString());

    const email=`tablet-${outlet}@tea-amo.invalid`,pw=await password(outlet as string);
    const anon=createClient(URL_,ANON,{auth:{persistSession:false}});
    let r=await anon.auth.signInWithPassword({email,password:pw});
    if(r.error){
      const c=await svc.auth.admin.createUser({email,password:pw,email_confirm:true,app_metadata:{role:'tablet',outlet_id:outlet}});
      if(c.error&&!/already|registered/i.test(c.error.message))return json({error:'Could not start the tablet session.'},500);
      r=await anon.auth.signInWithPassword({email,password:pw});
    }
    if(r.error||!r.data.session)return json({error:'Could not start the tablet session.'},500);
    const s=r.data.session;
    return json({access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at});
  }catch{return json({error:'Something went wrong. Try again.'},500)}
});
