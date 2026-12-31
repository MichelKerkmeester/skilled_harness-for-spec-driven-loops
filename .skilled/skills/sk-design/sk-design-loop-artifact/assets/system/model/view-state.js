'use strict';
// The state of every item, now or after a number of recorded steps, and what the reader has
// chosen on the page: the filter, the open view, the replay step and the zoom of the graph.

/* state of every item, now or after a number of recorded steps */
function statesAt(step){const m=new Map();if(step==null)for(const i of items)m.set(i.id,raw(i));else{for(const i of items)m.set(i.id,'open');D.events.slice(0,step).forEach((e)=>m.set(e.id,e.to))}
 const out=new Map();for(const i of items){const s=m.get(i.id);out.set(i.id,s!=='open'?s:i.after.every((a)=>m.get(a)==='done')?'ready':'waiting')}return out}
const NOW=statesAt();const st=(i)=>NOW.get(i.id);const count=(s,l=items)=>l.filter((i)=>st(i)===s).length;
const open=(i)=>i.after.filter((a)=>NOW.get(a)!=='done');
const reach=(id,seen=new Set())=>{for(const n of by.get(id).next)if(!seen.has(n)){seen.add(n);reach(n,seen)}return seen};
/* longest chain of work that is left */
const memo=new Map();const chain=(id)=>{if(memo.has(id))return memo.get(id);const best=by.get(id).next.map(chain).sort((a,b)=>b.length-a.length)[0]||[];const r=NOW.get(id)==='done'?best:[id,...best];memo.set(id,r);return r};
const critical=items.map((i)=>chain(i.id)).sort((a,b)=>b.length-a.length)[0]||[];
/* the item to do next: ready, and opens the way for at least one other item */
const nextUp=items.filter((i)=>st(i)==='ready'&&reach(i.id).size>0).sort((a,b)=>reach(b.id).size-reach(a.id).size)[0];
const many=items.length>60;let whole=!many;
const f={q:'',g:'',s:'',ready:false,by:'group'};let view='board',step=null,timer=null,pending=null,zoomed=false,zoom=innerWidth<860?.72:.86;
const match=(i)=>(!f.g||i.g.id===f.g)&&(!f.s||st(i)===f.s)&&(!f.q||(i.path+' '+i.label+' '+i.note+' '+i.g.title+' '+(i.agents||[]).map((x)=>x.model+' '+x.cli+' '+x.effort).join(' ')).toLowerCase().includes(f.q.toLowerCase()))&&(!f.ready||view!=='list'||st(i)==='ready');
const shown=()=>items.filter(match);
const inGroup=()=>items.filter((i)=>!f.g||i.g.id===f.g);
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
const why=(i)=>st(i)==='trouble'?(WHY[i.flag]||'State unknown'):'';
const STATES=['waiting','ready','running','review','trouble','done'];
const UNSEEN=['trouble','running','review','ready','waiting','done'];
const crit=new Set(critical);
/* the views, filled in by the page files that follow */
const V={};
