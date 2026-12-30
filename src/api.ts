const U=import.meta.env.VITE_SUPABASE_URL as string,K=import.meta.env.VITE_SUPABASE_KEY as string;
const H={apikey:K,Authorization:'Bearer '+K};
export type Item={id:string;text:string};
export type Check={id:string;name:string;subtitle:string|null;items:Item[]};
const get=async<T,>(q:string):Promise<T>=>{const r=await fetch(`${U}/rest/v1/${q}`,{headers:H});if(!r.ok)throw new Error(String(r.status));return r.json()};
const by=(a:any[])=>[...a].sort((x,y)=>x.sort-y.sort);
/** cached copy first (works offline), refreshed in background */
async function cached<T>(key:string,load:()=>Promise<T>):Promise<T>{
  const c=localStorage.getItem(key),f=load().then(v=>{localStorage.setItem(key,JSON.stringify(v));return v});
  if(c){f.catch(()=>{});return JSON.parse(c)}
  return f;
}
export const loadChecks=()=>cached<Check[]>('tea-amo-checks',async()=>
  by(await get<any[]>('checklists?select=id,name,subtitle,sort,checklist_items(id,text,sort)&order=sort'))
    .map(c=>({id:c.id,name:c.name,subtitle:c.subtitle,items:by(c.checklist_items)})));
export const loadOutlet=()=>cached<string>('tea-amo-outlet',async()=>(await get<{id:string}[]>('outlets?select=id&limit=1'))[0].id);
export async function post(table:string,body:object){
  const r=await fetch(`${U}/rest/v1/${table}`,{method:'POST',headers:{...H,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(body)});
  if(!r.ok)throw new Error(String(r.status));
}
/** WebP (JPEG fallback), longest side <=max px, highest quality that fits under maxKB */
export async function shrink(file:File,max=1280,maxKB=300):Promise<Blob>{
  const b=await createImageBitmap(file,{imageOrientation:'from-image'}),s=Math.min(1,max/Math.max(b.width,b.height));
  const c=document.createElement('canvas');c.width=Math.round(b.width*s);c.height=Math.round(b.height*s);
  const x=c.getContext('2d')!;x.imageSmoothingQuality='high';x.drawImage(b,0,0,c.width,c.height);b.close();
  const to=(t:string,q:number)=>new Promise<Blob|null>(r=>c.toBlob(r,t,q));
  const w=await to('image/webp',.9),type=w&&w.type==='image/webp'?'image/webp':'image/jpeg';
  let out=type==='image/webp'?w!:(await to(type,.9))!;
  for(let q=.85;out.size>maxKB*1024&&q>=.5;q-=.05)out=(await to(type,q))||out;
  c.width=c.height=0;
  return out;
}
export async function upload(blob:Blob):Promise<string>{
  const path=crypto.randomUUID()+(blob.type==='image/webp'?'.webp':'.jpg');
  const r=await fetch(`${U}/storage/v1/object/alert-photos/${path}`,{method:'POST',headers:{...H,'Content-Type':blob.type},body:blob});
  if(!r.ok)throw new Error(String(r.status));
  return path;
}
