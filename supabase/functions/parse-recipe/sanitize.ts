// Server-side guardrails for the model's output. Pure functions so they can be tested without Deno.
export type Recipe={name:string;category?:string;serving_text?:string;notes?:string;variants?:string[];
  ingredients:{name:string;qty?:number|null;unit?:string|null;scales?:boolean;variant?:string|null;note?:string|null}[];
  steps:{text:string;variant?:string|null;timer_seconds?:number|null}[];flags:string[]};

const clean=(s:unknown,max:number)=>String(s??'').replace(/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/\s+/g,' ').trim().slice(0,max);
const FR:Record<number,string[]>={.25:['1/4','¼'],.5:['1/2','½'],.75:['3/4','¾'],.125:['1/8','⅛'],.333:['1/3','⅓'],.667:['2/3','⅔']};

/** numbers/fractions in the source that could justify this qty */
function inSource(q:number,src:string):boolean{
  const forms=new Set<string>([String(q),q.toFixed(1),q.toFixed(2)]);
  const w=Math.floor(q),f=+(q-w).toFixed(3);
  for(const [v,fs] of Object.entries(FR))if(Math.abs(+v-f)<.01)for(const x of fs){forms.add(x);if(w)forms.add(`${w} ${x}`).add(`${w}${x}`)}
  const nums=src.match(/\d+(?:[.,]\d+)?/g)||[];
  const set=new Set(nums.map(n=>n.replace(',','.')));
  return [...forms].some(f=>set.has(f)||src.includes(f));
}

export function sanitize(raw:any,sourceText:string):{recipe?:Recipe;error?:string}{
  const flags:string[]=Array.isArray(raw?.flags)?raw.flags.map((f:unknown)=>clean(f,300)).filter(Boolean).slice(0,20):[];
  const ingsIn:any[]=Array.isArray(raw?.ingredients)?raw.ingredients.slice(0,60):[];
  const stepsIn:any[]=Array.isArray(raw?.steps)?raw.steps.slice(0,40):[];
  const name=clean(raw?.name,100);
  if(!name||(!ingsIn.length&&!stepsIn.length))return {error:'This does not look like a recipe. Nothing was created.'};
  const checkSource=/\d/.test(sourceText);
  const ingredients=ingsIn.map(i=>{
    const nm=clean(i?.name,100);let qty:number|null=null;
    if(i?.qty!=null){const q=Number(i.qty);
      if(!isFinite(q)||q<0||q>5000)flags.push(`${nm}: amount "${i.qty}" looks wrong and was left empty.`);
      else{qty=q;if(checkSource&&q>0&&!inSource(q,sourceText))flags.push(`${nm}: ${q} was not found in the original text. Check it.`)}}
    return {name:nm,qty,unit:i?.unit?clean(i.unit,20):null,scales:i?.scales!==false,variant:i?.variant?clean(i.variant,40):null,note:i?.note?clean(i.note,100):null};
  }).filter(i=>i.name);
  const names=new Map(ingredients.map(i=>[i.name.toLowerCase(),i.name]));
  const steps=stepsIn.map(s=>{
    let text=clean(s?.text,500);
    text=text.replace(/\{qty:([^}]+)\}/g,(_,n)=>{const real=names.get(String(n).trim().toLowerCase());
      if(real)return `{qty:${real}}`;flags.push(`A step mentions "${n}" but no ingredient has that name. Fix the step.`);return String(n)});
    const t=s?.timer_seconds==null?null:Math.round(Number(s.timer_seconds));
    return {text,variant:s?.variant?clean(s.variant,40):null,timer_seconds:t!=null&&t>0&&t<=86400?t:null};
  }).filter(s=>s.text);
  const variants=Array.isArray(raw?.variants)?raw.variants.map((v:unknown)=>clean(v,40)).filter(Boolean).slice(0,6):[];
  return {recipe:{name,category:clean(raw?.category,60),serving_text:clean(raw?.serving_text,200),notes:clean(raw?.notes,500),variants,ingredients,steps,flags:[...new Set(flags)]}};
}
