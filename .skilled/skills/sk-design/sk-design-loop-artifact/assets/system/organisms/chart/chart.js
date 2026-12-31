'use strict';
// The charts of the overview: the bar chart of groups and the donut of states.
function byGroup(){const list=groups.map((g)=>({g,l:g.items.map((i)=>by.get(i.id)).filter(match)})).filter((x)=>x.l.length),max=Math.max(1,...list.map((x)=>x.l.length));
 const order=['done','review','running','trouble'];
 const axis=h('div',{class:'axis','aria-hidden':'true'},h('span'),h('span',{},Array.from({length:max+1},(_,k)=>h('i',{},k%Math.ceil(max/9)?'':k))),h('span'));
 return h('div',{class:'chart'},list.map(({g,l})=>{const rest=l.length-order.reduce((n,s)=>n+count(s,l),0);return h('button',{class:'crow',onclick:()=>{f.g=g.id;location.hash='board'},'aria-label':`${g.title}: ${order.map((s)=>count(s,l)+' '+S[s].toLowerCase()).join(', ')}, ${rest} open`},h('span',{class:'t'},g.title),h('span',{class:'track'},h('span',{style:`width:${l.length/max*100}%`},order.map((s)=>count(s,l)?h('i',{class:s,style:`flex:${count(s,l)}`}):null),rest?h('i',{class:'open',style:`flex:${rest}`}):null)),h('span',{class:'mono'},count('done',l)+'/'+l.length))}),
  axis,h('div',{class:'legend'},order.concat('open').map((s)=>h('span',{class:s},h('i'),S[s]||'Open'))))}
function donut(){const l=shown();const c=svg('donut',100,STATES.map((s)=>'<circle cx="50" cy="50" r="40" pathLength="100"/>').join(''));let off=25;
 STATES.forEach((s,k)=>{const e=c.children[k],v=count(s,l)/(l.length||1)*100;e.setAttribute('class',s);e.setAttribute('stroke-dasharray',`${Math.max(0,v-.6)} ${100-Math.max(0,v-.6)}`);e.setAttribute('stroke-dashoffset',off);if(!v)e.setAttribute('visibility','hidden');off-=v});
 return h('div',{class:'donut-wrap'},h('div',{class:'donut-box'},c,h('div',{},h('b',{},l.length),h('span',{},'items'))),h('ul',{},STATES.map((s)=>h('li',{class:s},h('i'),h('span',{},S[s]),h('b',{},count(s,l))))))}
