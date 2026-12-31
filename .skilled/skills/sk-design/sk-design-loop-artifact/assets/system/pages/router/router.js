'use strict';
// The router: the header bar with the five views and the theme, the filter row, and the
// address that names the open view. The page starts dark; a choice is remembered in this browser.
/* theme: starts dark. Auto keeps what the system or the viewer set, a choice is remembered in this browser */
const root=document.documentElement,hostTheme=root.dataset.theme;let theme='dark';try{theme=localStorage.getItem('board-theme')??theme}catch{}
function setTheme(t){theme=t;if(t||hostTheme)root.dataset.theme=t||hostTheme;else delete root.dataset.theme;try{localStorage.setItem('board-theme',t)}catch{}
 document.querySelectorAll('.theme button').forEach((b)=>b.setAttribute('aria-pressed',String(b.value===t)))}
const themes=()=>h('div',{class:'theme'},h('div',{role:'group','aria-label':'Theme'},[['','Auto'],['light','Light'],['dark','Dark']].map(([v,n])=>h('button',{value:v,'aria-pressed':String(theme===v),onclick:()=>setTheme(v)},n))));
const link=(k,v,n,label)=>h('a',{href:'#'+k,'aria-current':view===k?'page':null},nic(k),h('span',{},v.name),n?h('span',{class:'n'},n,h('span',{class:'sr'},' '+label)):null);
const nav=()=>{const counts={list:[items.length,'items'],decisions:[D.need.length,'questions']};return Object.entries(V).map(([k,v])=>link(k,v,...(counts[k]||[])))};
const brand=()=>h('div',{class:'brand'},h('span',{class:'mark'},nic('board')),h('div',{},h('b',{},h('span',{class:'t'},D.title)),h('span',{class:'t',title:packet+'/'},base(packet)+' · '+when(D.at))));
const meta=()=>h('span',{class:'result mono',role:'status',id:'n'},shown().length+' / '+items.length+' items');
function header(){const set=(k)=>(e)=>{f[k]=e.target.value;refresh()};
 const opt=(v,t,c)=>h('option',{value:v,selected:c===v},t);
 $('.bar').replaceChildren(brand(),h('nav',{class:'views','aria-label':'Views'},nav()),themes());
 $('.top').replaceChildren(view==='decisions'?'':h('div',{class:'filters',role:'search'},h('label',{class:'search'},nic('search'),h('input',{id:'fq',type:'search',placeholder:'Search item, id, worker','aria-label':'Search items',value:f.q,oninput:set('q')})),
   h('select',{id:'fg',class:'sel','aria-label':'Group',onchange:set('g')},opt('','All groups',f.g),groups.map((g)=>opt(g.id,g.title+'  '+g.items.filter((i)=>NOW.get(i.id)==='done').length+'/'+g.items.length,f.g))),
   h('select',{id:'fs',class:'sel','aria-label':'State',onchange:set('s')},opt('','All states',f.s),STATES.map((s)=>opt(s,S[s],f.s))),
   h('button',{class:'btn ghost',onclick:clear},'Clear'),h('span',{class:'mono root'},packet+'/'),meta()))}
function clear(){Object.assign(f,{q:'',g:'',s:'',ready:false});for(const id of ['#fq','#fg','#fs']){const e=$(id);if(e)e.value=''}refresh()}
/* page */
function main(){clearInterval(timer);timer=null;$('main').className=view;$('main').replaceChildren(...V[view].draw().flat().filter(Boolean))}
function refresh(){main();const n=$('#n');if(n)n.textContent=shown().length+' / '+items.length+' items'}
function draw(){if(view!=='graph')step=null;header();$('.tabs').replaceChildren(...nav());main()}
function route(){const v=location.hash.slice(1);view=V[v]?v:'board';draw();scrollTo(0,0);if(pending){goLane(pending);pending=null}}
setTheme(theme);addEventListener('hashchange',route);$('dialog').addEventListener('click',(e)=>{if(e.target===e.currentTarget)e.currentTarget.close()});route();
