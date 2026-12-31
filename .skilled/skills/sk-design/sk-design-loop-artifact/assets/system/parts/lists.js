const cap=s=>s?String(s).charAt(0).toUpperCase()+String(s).slice(1).replace(/_/g,' '):'';
const plural=(n,one,many)=>n+' '+(n===1?one:many||one+'s');
const word=i=>Object.hasOwn(WORD,i.state)?WORD[i.state]:WORD.unknown;
const isBad=i=>!!i.flag||!Object.hasOwn(WORD,i.state)||i.state==='unknown';
const kind=i=>isBad(i)?'bad':i.state,icon=i=>sym(kind(i));
const flagged=i=>i.flag?Object.hasOwn(FLAG,i.flag)?FLAG[i.flag]:cap(i.flag):isBad(i)?WORD.unknown:'';
const status=i=>i.flag?flagged(i)+', '+word(i).toLowerCase():word(i);
const MONTHS='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const YEAR=String(D.at||'').slice(0,4)||String(new Date().getFullYear());
function when(s,time){const m=/^(\d+)-(\d+)-(\d+)(?:T(\d+:\d+))?/.exec(s||'');return m?`${+m[3]} ${MONTHS[m[2]-1]}${m[1]!==YEAR?' '+m[1]:''}${time&&m[4]?', '+m[4]:''}`:s||''}
const lately=i=>i.at?i.state==='done'?when(i.at):'Updated\u00a0'+when(i.at,true).replace(/ /g,'\u00a0'):'';
const isLive=i=>(i.state==='running'||i.state==='review')&&!isBad(i);
const isDone=i=>i.state==='done'&&!isBad(i);
const byNew=(a,b)=>String(b.at||'').localeCompare(String(a.at||''));
let unfolded={};
let expandAll=false;
function list(box,all,render,{none='',tag,first=8}={}){if(!all.length){box.append(h(tag||'p',{class:'empty'},none));return box}
// Folding scrolls back by the button's own shift, so the button stays where the reader left it.
const nodes=[],step=first*3,key=[view,none,all[0].id||all[0].title].join(),more=button('more',()=>{const y=more.getBoundingClientRect().top;if(nodes.length===all.length){nodes.splice(first).forEach(x=>x.remove());label();more.focus({preventScroll:true});scrollBy(0,more.getBoundingClientRect().top-y)}else{const x=add(step),target=x.matches('button')?x:x.querySelector('button')||x;if(target===x&&!x.matches('button'))x.tabIndex=-1;target.focus()}unfolded[key]=nodes.length});
const label=()=>{const rest=all.length-nodes.length;more.classList.toggle('less',!rest);more.replaceChildren(caret(),rest?`Show ${Math.min(rest,step)} more`+(rest>step?` of ${rest}`:''):'Show fewer');if(all.length>first)box.insertBefore(more,box.querySelector(':scope > .links'))};
const add=k=>{const made=all.slice(nodes.length,nodes.length+k).map(render).map(x=>tag?h(tag,{},x):x);nodes.push(...made);more.remove();const tail=box.querySelector(':scope > .links');if(tail)tail.before(...made);else box.append(...made);label();return made[0]};
add(expandAll?all.length:Math.max(first,unfolded[key]||0));if(expandAll)unfolded[key]=nodes.length;return box}
const factsOf=parts=>{const t=parts.filter(Boolean).join(' · ');return t?h('span',{class:'sub facts'},t):null};
const row=(i,end,facts)=>h('button',{class:'row',type:'button',onclick:e=>show(i,e.currentTarget)},icon(i),h('span',{class:'t'},i.title),end?h('span',{class:'end'+(isBad(i)?' bad':'')},isDone(i)&&end!==status(i)?h('span',{class:'sr'},'Done '):null,end):h('span',{class:'sr'},status(i)),i.note?h('span',{class:'sub soft'},i.note):null,factsOf(facts));
const itemRow=i=>row(i,status(i),[i.id,i.group||i.kind,lately(i)]);
const otherRow=o=>row(o,status(o),[o.kind,o.evidence&&'Evidence: '+o.evidence,lately(o)]);
const section=(tier,title,n,body,under,id)=>h('section',{class:'t'+tier,id,tabindex:id?'-1':null},h('h2',{},title,n?h('span',{class:'n'},n):null),under?h('p',{class:'under facts'},under):null,body);
const plain=()=>h('div',{class:'plain'});
const askCard=d=>h('div',{class:'ask',id:d.ref,tabindex:'-1'},h('h3',{},d.title||'Untitled'),d.detail?h('p',{},d.detail):null,d.advice?h('p',{},h('strong',{},'Advice: '),d.advice):null,
d.g?h('a',{href:'#roadmap/'+encodeURIComponent(d.g.key)},`${d.group} · ${doneOf(d.g)}`,caret()):d.group?h('p',{class:'facts'},'Waits in '+d.group):null);
const asks=(all,title,none)=>section(1,title,all.length,list(h('div',{class:'questions'}),all,askCard,{none}),all.length?'Reply in the chat.':'','decide');
const doneOf=g=>`${g.list.filter(isDone).length} of ${g.list.length} done`;
const openGroups=new Set(groups.filter(g=>g.list.some(i=>isLive(i)||isBad(i))).slice(0,groups.length>8?2:8).map(g=>g.key));
