import type {Ing} from './types';
const FR:[number,string][]=[[.125,'⅛'],[.25,'¼'],[.375,'⅜'],[.5,'½'],[.625,'⅝'],[.75,'¾'],[.875,'⅞']];
export function num(n:number){
  const w=Math.floor(n+1e-9),f=n-w;
  if(f<1e-6)return String(w);
  const m=FR.find(([v])=>Math.abs(v-f)<1e-6);
  return m?(w?`${w}${m[1]}`:m[1]):String(+n.toFixed(2));
}
const PL:Record<string,string>={pump:'pumps',shake:'shakes',stick:'sticks',bulb:'bulbs',scoop:'scoops',pc:'pcs'};
const unit=(u:string,n:number)=>n===1?u:(PL[u]??u);
/** qty text for a row (with unit) or a step token (bare number for pieces) */
export function qty(i:Ing,k:number,bare=false){
  if(i.q==null)return i.t||'';
  const n=i.s?i.q*k:i.q;
  if(!i.u)return num(n);
  if(bare&&i.u==='pc')return num(n);
  return `${num(n)} ${unit(i.u,n)}`;
}
export const visible=<T extends {v:string|null}>(xs:T[],v:string|null)=>xs.filter(x=>!x.v||x.v===v);
/** split a step template into text and token parts */
export function parts(tpl:string,ings:Ing[],k:number):{t:string;m:boolean}[]{
  return tpl.split(/(\{qty:[^}]+\})/).filter(Boolean).map(p=>{
    const m=/^\{qty:([^}]+)\}$/.exec(p);
    if(!m)return{t:p,m:false};
    const i=ings.find(x=>x.n===m[1]);
    return{t:i?qty(i,k,true):m[1],m:true};
  });
}
export const useFavKey='tea-amo-fav';
