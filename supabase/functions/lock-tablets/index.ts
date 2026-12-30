// Admin-only: signs out every tablet by deleting the tablet users (they are recreated at the next correct PIN).
import {createClient} from 'npm:@supabase/supabase-js@2';
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Content-Type':'application/json'};
const json=(b:unknown,status=200)=>new Response(JSON.stringify(b),{status,headers:CORS});
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:CORS});
  try{
    const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:req.headers.get('Authorization')||''}}});
    const {data:adm}=await sb.from('admins').select('user_id');
    if(!adm?.length)return json({error:'Admins only.'},403);
    const svc=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
    const {data,error}=await svc.auth.admin.listUsers({perPage:1000});
    if(error)throw error;
    const t=data.users.filter(u=>u.app_metadata?.role==='tablet');
    for(const u of t)await svc.auth.admin.deleteUser(u.id);
    return json({locked:t.length});
  }catch(e){return json({error:String((e as Error).message||e)},500)}
});
