const F={g:'',bad:false};
const COLS=[['open','Open'],['running','Running'],['review','In review'],['unknown','State unknown'],['done','Done']];
const card=(i,note,proof)=>h('button',{class:'kcard',type:'button',onclick:e=>show(i,e.currentTarget)},h('span',{class:'t'},i.title),i.flag?h('span',{class:'flag'},sym('bad'),flagged(i)):null,note?h('span',{class:'soft'},note):null,factsOf([i.id,F.g?'':i.group]),factsOf([lately(i),proof]));
function kanban(arg){F.g=groups.some(g=>g.key===arg)?arg:'';if(!items.length)return[tools('Kanban','0 items'),h('p',{class:'none box soft'},'No cards yet. They show here as soon as the work is laid out.')];
const out=h('div'),note=h('span',{role:'status'});
const clear=()=>{F.bad=false;expandAll=true;setGroup('');render('');expandAll=false;$('main').focus()};
const reset=button('btn text',clear,'Show all');
const setGroup=g=>{F.g=g;keep(null,'#kanban'+(g?'/'+encodeURIComponent(g):''));tabs()};
const draw=()=>{const hit=items.filter(i=>(!F.g||i.gid===F.g)&&(!F.bad||isBad(i)));
const some=F.g||F.bad;note.textContent=some?`${hit.length} of ${plural(items.length,'item')}`:plural(items.length,'item');reset.hidden=!some||!hit.length;
if(!hit.length)return out.replaceChildren(h('div',{class:'none box'},h('p',{},'No item '+(F.bad?'in trouble ':'')+(F.g?'in '+groups.find(g=>g.key===F.g).name+' ':'')+'was found.'),button('btn',clear,'Show all items')));
const by=Object.fromEntries(COLS.map(([s])=>[s,hit.filter(i=>i.state===s).sort(s==='done'?byNew:(a,b)=>!!b.flag-!!a.flag||a.order-b.order)]));
const same={open:shared(by.open,'note','No note yet.'),done:shared(by.done,'proof','No proof recorded')};
const cols=COLS.map(([s,name])=>{if(s==='unknown'&&!by[s].length)return null;
const note=(s==='open'||s==='done')&&same[s].line?say('',same[s]):'';
return h('div',{class:'col '+s,id:'lane-'+s,tabindex:'-1','aria-label':name,'data-s':s},
h('div',{class:'lane-head'},h('h2',{},h('span',{class:'lane-label'},sym(s==='unknown'?'bad':s),name),h('span',{class:'n'},by[s].length)),note?h('p',{class:'lane-note'},note):null),
list(h('ul'),by[s],i=>card(i,s==='open'&&!isBad(i)?same.open.of(i):i.note,s==='done'?same.done.of(i):i.proof),{none:some?'No match here.':'Nothing here.',tag:'li',first:s==='open'?8:s==='done'?6:12}))}).filter(Boolean);
const lane=s=>cols.find(col=>col.dataset.s===s);
const pick=h('div',{class:'pick'},['running','review','unknown','open','done'].map(lane).filter(Boolean).map(col=>{
const s=col.dataset.s;
return button('btn',()=>{col.scrollIntoView();col.focus({preventScroll:true})},h('span',{},s==='unknown'?'Unknown':s==='review'?'Review':WORD[s]),h('span',{class:'n'},by[s].length))}));
out.replaceChildren(pick,h('div',{class:'board'},lane('running'),lane('review'),lane('unknown'),lane('open'),lane('done')))};
const only=h('button',{class:'btn',type:'button','aria-pressed':String(F.bad),onclick:()=>{F.bad=!F.bad;only.setAttribute('aria-pressed',F.bad);draw()}},'Only trouble');
const pop=h('span',{class:'pop'},h('select',{'aria-label':'Group',onchange:e=>{setGroup(e.target.value);draw()}},h('option',{value:''},'All groups'),groups.map(g=>h('option',{value:g.key,selected:F.g===g.key},g.name))),caret());
draw();return[tools('Kanban',note,reset,pop,only),out]}
