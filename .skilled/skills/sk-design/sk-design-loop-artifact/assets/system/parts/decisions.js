function decisions(){const by=new Map();
for(const d of made){const key=d.group||'Other';if(!by.has(key))by.set(key,[]);by.get(key).push(d)}
const historyByGroup=[...by].map(([g,ds])=>h('section',{},h('h3',{class:'sub-h'},g),
list(plain(),ds,d=>h('div',{class:'fact'},h('p',{class:'made'},h('span',{},d.title||''),d.at?h('span',{class:'facts'},when(d.at)):null),d.detail?h('p',{class:'soft'},d.detail):null))));
return[tools('Decisions',`${need.length} waiting, ${made.length} made`),
h('div',{class:'log'},asks(need,'Waiting for you','No decision waits for you.'),
h('div',{class:'t3'},h('h2',{},'Decisions made',made.length?h('span',{class:'n'},made.length):null),
made.length?h('div',{class:'history'},historyByGroup):h('div',{class:'plain'},h('p',{class:'empty'},'No decision has been made yet.'))))]}
const VIEWS={overview:['Overview',overview],roadmap:['Roadmap',roadmap],kanban:['Kanban',kanban],decisions:['Decisions',decisions]};
function render(arg){$('main').replaceChildren(...VIEWS[view][1](arg).filter(Boolean));tabs();document.title=(view==='overview'?'':VIEWS[view][0]+' · ')+(D.title||'Progress board')}
function go(e){const [v,raw='']=location.hash.slice(1).split('/'),was=view;let arg=raw;try{arg=decodeURIComponent(raw)}catch{}
view=Object.hasOwn(VIEWS,v)?v:Object.hasOwn(VIEWS,START)?START:'overview';opener=null;if(panel.open)panel.close();
const saved=e?.state;
if(!saved?.filters&&view==='decisions'&&/^ask-\d+$/.test(arg)&&need[+arg.slice(4)])unfolded[['decisions','No decision waits for you.',need[0].id||need[0].title].join()]=Math.max(8,+arg.slice(4)+1);
if(saved?.filters){
 Object.assign(F,saved.filters);unfolded=saved.folds||{};
 openGroups.clear();saved.expanded.forEach(key=>openGroups.add(key));
}
render(saved?.filters&&view==='roadmap'?'':arg);if(!e&&!arg)return;
const spot=arg&&$(view==='roadmap'?'group-'+arg:arg),back=saved?.y;
const route=document.querySelector('.route,.board');
if(route)route.scrollLeft=saved?.rail??(arg&&view==='roadmap'?route.children[groups.findIndex(g=>g.key===arg)]?.offsetLeft-route.clientWidth/2+56:0);
if(back!=null)scrollTo(0,back);else if(spot&&$('main').contains(spot)){spot.classList.add('here');spot.scrollIntoView();(spot.querySelector('.tg')||spot).focus({preventScroll:true})}else{scrollTo(0,0);if(was!==view&&!$('nav').contains(document.activeElement))$('main').focus({preventScroll:true})}}
function start(){
$('name').textContent=D.title||'Progress board';
$('nav').append(...Object.entries(VIEWS).map(([id,v])=>h('a',{'data-v':id},v[0],id==='decisions'&&need.length?h('span',{class:'n'},need.length,h('span',{class:'sr'},' waiting')):null)));
// The page restores scroll itself on navigation; the browser must not also do it on reload.
if('scrollRestoration' in history)history.scrollRestoration='manual';
addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="#"]');if(a&&!e.metaKey&&!e.ctrlKey&&a.hash===location.hash&&a.hash.includes('/')){e.preventDefault();go();return}if(a)keep({y:scrollY,filters:{...F},expanded:[...openGroups],folds:{...unfolded},rail:document.querySelector('.route,.board')?.scrollLeft},location.href)},true);
addEventListener('popstate',go);
go();
}
