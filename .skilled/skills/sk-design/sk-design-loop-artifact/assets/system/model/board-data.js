'use strict';
// Reads the board data D once and gives every view the same lists. A field that is missing
// gets its plain default here, so no view has to ask again and no view breaks on a gap.
// The data comes from the reader (groups with items, each with title, label, note, after,
// parts, agents, files, path, reason, proof, and events beside them) or from the sample,
// which carries the same fields. Both are normalised here to what the views read.

D.title=D.title||'Progress board';
D.at=D.at||'';
D.now=D.now||'';
D.events=Array.isArray(D.events)?D.events:[];
D.need=Array.isArray(D.need)?D.need:[];
D.made=Array.isArray(D.made)?D.made:[];
D.found=Array.isArray(D.found)?D.found:[];

const base=(p)=>String(p||'').split('/').pop();
const packet=D.root||((D.groups||[])[0]||{}).path?.split('/').slice(0,-1).join('/')||'';
const near=(p)=>base(packet)+String(p||'').slice(packet.length);

// First the groups, then the items, so every item can point at its own group object.
const groups=(D.groups||[]).map((g)=>{
  const path=g.path||'';
  return {...g,title:path===packet?(g.title||''):base(path),path,items:(g.items||[]).map((i)=>({...i}))};
});
const items=groups.flatMap((g)=>g.items.map((i)=>{
  const folder=base(i.path)||i.title||i.id||'';
  return {
    ...i,
    label:i.label||i.title||'',
    title:folder,
    state:i.state||'unknown',
    note:i.note||'',
    after:Array.isArray(i.after)?i.after:[],
    agents:Array.isArray(i.agents)?i.agents:[],
    parts:(Array.isArray(i.parts)?i.parts:[]).map((p)=>({t:p.title||p.t||'',s:p.state||p.s||'open',path:p.path||''})),
    files:Array.isArray(i.files)?i.files:[],
    path:i.path||'',
    g
  };
}));
// Put the normalised items back into their groups, so a group and its items agree.
for(const g of groups)g.items=g.items.map((i)=>items.find((x)=>x.id===i.id)||i);
const by=new Map(items.map((i)=>[i.id,i]));
for(const i of items)i.next=items.filter((o)=>o.after.includes(i.id)).map((o)=>o.id);
const raw=(i)=>i.flag||i.state==='unknown'?'trouble':i.state;
