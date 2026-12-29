// seed/*.json -> src/data.json (normalised, compact)
import fs from 'node:fs';
const ORDER=['Coffee','Cold coffee','Milkshakes','Mocktails','Boba drinks','Pasta'];
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const cats={};
for(const f of fs.readdirSync('seed').filter(f=>f.endsWith('.json'))){
  const d=JSON.parse(fs.readFileSync('seed/'+f));
  for(const r of d.recipes){
    const cat=d.category;
    (cats[cat]??=[]).push({
      id:slug(cat+'-'+r.name),cat,name:r.name,serve:r.serving_text?.replace(/^Serving Standard:\s*/i,'')||'',
      variants:r.variants||null,notes:r.notes||null,
      ings:r.ingredients.map(i=>({n:i.name,q:i.qty,u:i.unit==='pcs'?'pc':i.unit,s:i.scales,v:i.variant,t:i.source_text})),
      steps:r.steps.map(s=>({t:s.template||s.text,v:s.variant})),
    });
  }
}
const out=ORDER.filter(c=>cats[c]).map(c=>({name:c,recipes:cats[c]}));
fs.writeFileSync('src/data.json',JSON.stringify(out));
console.log(out.map(c=>c.name+':'+c.recipes.length).join(' '));
