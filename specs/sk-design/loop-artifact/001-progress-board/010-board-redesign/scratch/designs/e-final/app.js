'use strict';
const $=(s)=>document.querySelector(s);
const h=(tag,at,...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(at||{})){if(v==null||v===false)continue;k.startsWith('on')?e.addEventListener(k.slice(2),v):e.setAttribute(k,v===true?'':v)}e.append(...kids.flat(9).filter((k)=>k!=null&&k!==false&&k!==''));return e};
const svg=(cls,box,inner)=>{const e=document.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('viewBox',`0 0 ${box} ${box}`);e.setAttribute('class',cls);e.setAttribute('aria-hidden','true');e.innerHTML=inner;return e};
const S={waiting:'Waiting',ready:'Ready',running:'Running',review:'In review',trouble:'Trouble',done:'Done'};
const WHY={failed:'Check failed',stale:'Changed since its check',records:'Records disagree',stopped:'Stopped'};
const R='<circle cx="8" cy="8" r="6"/>';
const SH={waiting:'<circle cx="8" cy="8" r="6" stroke-dasharray="2.4 2.6"/>',ready:R+'<path class="f" d="M6.6 5.4v5.2L10.8 8z"/>',running:R+'<path class="f" d="M8 2a6 6 0 0 1 0 12z"/>',review:R+'<circle class="f" cx="8" cy="8" r="2.6"/>',trouble:'<circle class="f" cx="8" cy="8" r="7"/><path class="k" d="M8 4.4v4.2M8 11.2v.2"/>',done:'<circle class="f" cx="8" cy="8" r="7"/><path class="k" d="M4.8 8.2l2.2 2.2 4.2-4.4"/>'};
const ic=(s)=>svg('ic '+s,16,SH[s]);
const N={overview:'<path d="M4 15V9M9 15V3M14 15v-4"/>',board:'<path d="M2.5 3h13v12h-13zM7 3v12M11 3v8"/>',list:'<path d="M3 4.5h.01M3 9h.01M3 13.5h.01M6.5 4.5H15M6.5 9H15M6.5 13.5H15"/>',graph:'<circle cx="4" cy="9" r="2"/><circle cx="14" cy="4" r="2"/><circle cx="14" cy="14" r="2"/><path d="M6 8.2l6-3.2M6 9.8l6 3.2"/>',decisions:'<circle cx="9" cy="9" r="6.5"/><path d="M7 7.2a2 2 0 1 1 2.8 1.8c-.6.3-.8.6-.8 1.2M9 12.6v.1"/>',search:'<circle cx="8" cy="8" r="4.5"/><path d="M11.5 11.5L15 15"/>',mark:'<circle cx="9" cy="9" r="6.5"/><circle cx="9" cy="9" r="2.5"/><path d="M9 2.5v4M14.6 12.2l-3.4-2M3.4 12.2l3.4-2"/>',folder:'<path d="M2.5 4.5h4.5l1.5 2h7v8h-13z"/>',close:'<path d="M4.5 4.5l9 9M13.5 4.5l-9 9"/>',caret:'<path d="M5 7l4 4 4-4"/>',check:'<path d="M4 9.5l3.2 3.2L14 5.5"/>',chain:'<path d="M7.5 10.5l3-3M8 5l1.2-1.2a2.9 2.9 0 0 1 4.1 4.1L12 9.2M10 13l-1.2 1.2a2.9 2.9 0 0 1-4.1-4.1L6 8.8"/>',lock:'<path d="M4 8.5h10v7H4zM6 8.5V5.8a3 3 0 0 1 5.8-1.1"/>',star:'<path class="f" d="M9 2l2 4.5 4.9.5-3.7 3.3 1 4.8L9 12.7l-4.2 2.4 1-4.8L2.1 7 7 6.5z"/>',bolt:'<path class="f" d="M10 1.5L4 10h4l-1 6.5L13 8H9z"/>',clock:'<circle cx="9" cy="9" r="6.5"/><path d="M9 5.5V9l2.5 2"/>',plus:'<path d="M9 3.5v11M3.5 9h11"/>',minus:'<path d="M3.5 9h11"/>',fit:'<path d="M3 6.5V3h3.5M11.5 3H15v3.5M15 11.5V15h-3.5M6.5 15H3v-3.5"/>',warn:'<path d="M9 2.5l7 12.5H2zM9 7v4M9 13v.1"/>',group:'<path d="M9 2.5l7 3.5-7 3.5L2 6zM2 9.5l7 3.5 7-3.5"/>'};
const nic=(n)=>svg('nav-ic',18,N[n]);
const M='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const when=(s,t=true)=>s?`${+s.slice(8,10)} ${M[s.slice(5,7)-1]}`+(t&&s.length>10?', '+s.slice(11,16):''):'';
/* names on the board are the folder names on disk, the title from the spec is a second line in the panel */
const base=(p)=>p.split('/').pop();
const packet=D.root||D.groups[0].path.split('/').slice(0,-1).join('/');
const near=(p)=>base(packet)+p.slice(packet.length);
const groups=D.groups.map((g)=>({...g,title:g.path===packet?g.title:base(g.path)}));
const items=groups.flatMap((g)=>g.items.map((i)=>({...i,label:i.title,title:base(i.path),g})));
const by=new Map(items.map((i)=>[i.id,i]));
for(const i of items)i.next=items.filter((o)=>o.after.includes(i.id)).map((o)=>o.id);
const raw=(i)=>i.flag||i.state==='unknown'?'trouble':i.state;
/* state of every item, now or after a number of recorded steps */
function statesAt(step){const m=new Map();if(step==null)for(const i of items)m.set(i.id,raw(i));else{for(const i of items)m.set(i.id,'open');D.events.slice(0,step).forEach((e)=>m.set(e.id,e.to))}
 const out=new Map();for(const i of items){const s=m.get(i.id);out.set(i.id,s!=='open'?s:i.after.every((a)=>m.get(a)==='done')?'ready':'waiting')}return out}
const NOW=statesAt();const st=(i)=>NOW.get(i.id);const count=(s,l=items)=>l.filter((i)=>st(i)===s).length;
const open=(i)=>i.after.filter((a)=>NOW.get(a)!=='done');
const reach=(id,seen=new Set())=>{for(const n of by.get(id).next)if(!seen.has(n)){seen.add(n);reach(n,seen)}return seen};
/* longest chain of work that is left */
const memo=new Map();const chain=(id)=>{if(memo.has(id))return memo.get(id);const best=by.get(id).next.map(chain).sort((a,b)=>b.length-a.length)[0]||[];const r=NOW.get(id)==='done'?best:[id,...best];memo.set(id,r);return r};
const critical=items.map((i)=>chain(i.id)).sort((a,b)=>b.length-a.length)[0]||[];
const nextUp=items.filter((i)=>st(i)==='ready').sort((a,b)=>reach(b.id).size-reach(a.id).size)[0];
const many=items.length>60;let whole=!many;
const f={q:'',g:'',s:'',ready:false,by:'group'};let view='board',step=null,timer=null,pending=null,zoomed=false,zoom=innerWidth<860?.72:.86;
const match=(i)=>(!f.g||i.g.id===f.g)&&(!f.s||st(i)===f.s)&&(!f.q||(i.path+' '+i.label+' '+i.note+' '+i.g.title+' '+(i.agents||[]).map((x)=>x.model+' '+x.cli+' '+x.effort).join(' ')).toLowerCase().includes(f.q.toLowerCase()))&&(!f.ready||view!=='list'||st(i)==='ready');
const shown=()=>items.filter(match);
const inGroup=()=>items.filter((i)=>!f.g||i.g.id===f.g);
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
const why=(i)=>st(i)==='trouble'?(WHY[i.flag]||'State unknown'):'';
const STATES=['waiting','ready','running','review','trouble','done'];
const UNSEEN=['trouble','running','review','ready','waiting','done'];
const pill=(i,s=st(i))=>h('span',{class:'tag '+s},s==='trouble'&&why(i)?why(i):nextUp===i&&s==='ready'?'Do this next':S[s]);
const pct=(l)=>Math.round(count('done',l)/(l.length||1)*100);
const meterBar=(l,cls)=>{const i=h('i',{style:`width:${pct(l)}%`});return h('span',{class:'pbar '+(cls||''),'aria-hidden':'true'},i)};
const crit=new Set(critical);
/* the order in words, only where it still matters */
const waiters=(i)=>i.next.filter((n)=>NOW.get(n)!=='done').length;
const waits=(i)=>st(i)!=='done'&&waiters(i)?waiters(i)+(waiters(i)===1?' item waits':' items wait')+' for this':'';
const deps=(i)=>st(i)==='done'?null:h('span',{class:'deps'},open(i).length?h('span',{},'Waits for '+open(i).map((x)=>by.get(x).title).join(', ')):null,waits(i)?h('span',{},waits(i)):null,critical.length>1&&crit.has(i.id)?h('span',{},'On the critical path'):null);
const names=(i)=>(i.agents||[]).map((x)=>x.model).join(', ');
/* who works on it: only what the records name */
const spec=(x)=>[x.effort&&x.effort+' effort',x.cli].filter(Boolean).join(', ');
const agents=(i)=>{const l=i.agents||[];return!l.length||st(i)==='done'?null:h('span',{class:'agents'},h('span',{},'Agents'),l.slice(0,3).map((x)=>h('span',{class:'a'},h('b',{},x.model),spec(x)?h('span',{},spec(x)):null,x.on?h('span',{class:'on'},'running now'):null)),l.length>3?h('span',{},l.length-3+' more'):null)};
const crew=(i,part)=>{const l=i.agents||[];return l.length?part('Agents',h('ul',{class:'crew'},l.map((x)=>h('li',{},h('b',{},x.model),h('span',{},spec(x)||'Effort and command line are not recorded'),x.role?h('span',{},x.role):null,x.on?h('span',{class:'on'},'Running now'):null))),st(i)!=='done'&&!l.some((x)=>x.on)?h('p',{class:'mono'},'The records do not say that one runs right now.'):null):null};
/* panel */
const copy=(t)=>h('button',{class:'btn',onclick:async(e)=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(t);b.textContent='Copied'}catch{b.textContent='Select the path'}}},'Copy path');
function show(i){const d=$('dialog');const go=(id)=>h('button',{class:'link '+NOW.get(id),onclick:()=>show(by.get(id))},ic(NOW.get(id)),h('span',{class:'t'},by.get(id).title),h('span',{class:'mono'},S[NOW.get(id)]));
 const ev=D.events.filter((e)=>e.id===i.id);const part=(t,...k)=>h('section',{},h('h3',{},t),k);const fact=(t,v)=>v?h('div',{},h('dt',{},t),h('dd',{},v)):null;
 d.replaceChildren(h('div',{class:'phead'},h('div',{},h('p',{class:'kicker'},i.g.title),h('h2',{id:'pt'},i.title),h('p',{class:'label2'},i.label)),h('button',{class:'btn sq','aria-label':'Close',onclick:()=>d.close()},nic('close'))),
 h('div',{class:'pbody'},part('Spec folder',h('div',{class:'where'},h('code',{class:'mono path'},i.path+'/'),copy(i.path)),i.files?.length?h('ul',{class:'files'},i.files.map((x)=>h('li',{class:'chip'},x))):null),h('dl',{class:'facts'},fact('State',h('span',{class:'stname'},ic(st(i)),S[st(i)])),fact('Proof',i.proof),fact('Last change',i.at&&when(i.at))),crew(i,part),
 why(i)&&h('p',{class:'why'},why(i)),h('p',{class:'note'},i.note||'No note yet.'),
 i.after.length?part('Comes before this',h('div',{class:'links'},i.after.map(go))):null,i.next.length?part('Comes after this',h('div',{class:'links'},i.next.map(go))):null,
 i.parts?.length?part('Parts, '+i.parts.filter((p)=>p.s==='done').length+' of '+i.parts.length+' complete',h('ul',{class:'hist'},i.parts.map((p)=>h('li',{class:p.s==='open'?'waiting':p.s},ic(p.s==='open'?'waiting':p.s),h('span',{class:'mono path'},p.t),h('span',{class:'mono'},p.s==='open'?'Planned':S[p.s]))))):null,
 ev.length?part('History',h('ol',{class:'hist'},ev.map((e)=>h('li',{class:e.to},ic(e.to),h('span',{},e.why?WHY[e.why]:S[e.to]),h('span',{class:'mono'},when(e.at)))))):null,null));
 if(!d.open)d.showModal();d.scrollTop=0}
/* shell: sidebar, top row, filter row */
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
/* figures, title, next, chain, trouble */
function goLane(s){const e=$('#lane-'+s);if(e)e.scrollIntoView({block:'nearest',inline:'start',behavior:still()});else{pending=s;location.hash='board'}}
function figures(){const l=inGroup();const cell=(s,name,n,sub)=>h('button',{class:'fig '+s+(n?'':' zero'),onclick:()=>goLane(s)},h('span',{class:'ft'},name),h('span',{class:'fv'},h('strong',{},n),h('small',{},sub)));
 return h('div',{class:'figs',role:'group','aria-label':'Items by state'},
  h('div',{class:'fig prog-cell'},h('span',{class:'ft'},'Progress',h('span',{class:'mono'},count('done',l)+'/'+l.length)),h('span',{class:'fv'},h('strong',{},pct(l)+'%'),h('small',{},'done')),meterBar(l)),
  cell('running','Running',count('running',l),count('review',l)+' in review'),cell('waiting','Waiting',count('waiting',l),count('ready',l)+' ready'),cell('trouble','Trouble',count('trouble',l),count('trouble',l)?'needs a look':'all clear'),
  h('a',{class:'fig asks',href:'#decisions'},h('span',{class:'ft'},'Questions'),h('span',{class:'fv'},h('strong',{},D.need.length),h('small',{},'for you'))))}
/* what stands above the overview and the board */
function lead(){const l=inGroup();const bad=l.filter((i)=>st(i)==='trouble');
 return[figures(),
  nextUp?h('button',{class:'next',onclick:()=>show(nextUp)},h('span',{class:'flag'},'Do this next'),h('span',{class:'t'},h('b',{},nextUp.title),'. Ready now and opens the way for '+reach(nextUp.id).size+' items.')):null,
  critical.length>1?h('div',{class:'crit'},h('h2',{},'Critical path'),h('ol',{},critical.map((id)=>h('li',{},h('button',{class:'node-pill','aria-label':`${by.get(id).title}, ${S[NOW.get(id)]}`,title:near(by.get(id).path)+', '+S[NOW.get(id)],onclick:()=>show(by.get(id))},by.get(id).title)))),h('span',{class:'sum'},'= '+critical.length+' items left')):null,
  bad.length?h('div',{class:'warn'},nic('warn'),h('b',{},'Trouble:'),bad.map((i)=>h('button',{onclick:()=>show(i)},h('b',{},i.title),' '+why(i).toLowerCase()))):null]}
/* views */
const panel=(title,sub,cls,...kids)=>h('section',{class:'box '+(cls||'')},h('header',{},h('h2',{},title),sub&&h('p',{},sub)),kids);
const line=(i,sub,side)=>h('button',{class:'line',onclick:()=>show(i)},ic(st(i)),h('span',{class:'title'},i.title),h('span',{class:'mono'},side),h('span',{class:'sub'},sub));
const nothing=(t)=>h('p',{class:'none'},t);
function byGroup(){const list=groups.map((g)=>({g,l:g.items.map((i)=>by.get(i.id)).filter(match)})).filter((x)=>x.l.length),max=Math.max(1,...list.map((x)=>x.l.length));
 const order=['done','review','running','trouble'];
 const axis=h('div',{class:'axis','aria-hidden':'true'},h('span'),h('span',{},Array.from({length:max+1},(_,k)=>h('i',{},k%Math.ceil(max/9)?'':k))),h('span'));
 return h('div',{class:'chart'},list.map(({g,l})=>{const rest=l.length-order.reduce((n,s)=>n+count(s,l),0);return h('button',{class:'crow',onclick:()=>{f.g=g.id;location.hash='board'},'aria-label':`${g.title}: ${order.map((s)=>count(s,l)+' '+S[s].toLowerCase()).join(', ')}, ${rest} open`},h('span',{class:'t'},g.title),h('span',{class:'track'},h('span',{style:`width:${l.length/max*100}%`},order.map((s)=>count(s,l)?h('i',{class:s,style:`flex:${count(s,l)}`}):null),rest?h('i',{class:'open',style:`flex:${rest}`}):null)),h('span',{class:'mono'},count('done',l)+'/'+l.length))}),
  axis,h('div',{class:'legend'},order.concat('open').map((s)=>h('span',{class:s},h('i'),S[s]||'Open'))))}
function donut(){const l=shown();const c=svg('donut',100,STATES.map((s)=>'<circle cx="50" cy="50" r="40" pathLength="100"/>').join(''));let off=25;
 STATES.forEach((s,k)=>{const e=c.children[k],v=count(s,l)/(l.length||1)*100;e.setAttribute('class',s);e.setAttribute('stroke-dasharray',`${Math.max(0,v-.6)} ${100-Math.max(0,v-.6)}`);e.setAttribute('stroke-dashoffset',off);if(!v)e.setAttribute('visibility','hidden');off-=v});
 return h('div',{class:'donut-wrap'},h('div',{class:'donut-box'},c,h('div',{},h('b',{},l.length),h('span',{},'items'))),h('ul',{},STATES.map((s)=>h('li',{class:s},h('i'),h('span',{},S[s]),h('b',{},count(s,l))))))}
const ask=(q)=>h('div',{class:'ask'},q.group&&h('span',{class:'kicker'},h('span',{class:'mono'},q.group)),h('h3',{},q.title),h('p',{class:'muted'},q.detail),q.advice&&h('p',{class:'adv'},h('span',{class:'flag'},'Advice'),h('span',{},q.advice)));
const V={overview:{name:'Overview',draw(){
 const live=shown().filter((i)=>['running','review'].includes(st(i))),last=shown().filter((i)=>st(i)==='done').sort((a,b)=>b.at<a.at?-1:1).slice(0,5);
 return[...lead(),h('div',{class:'bento a'},panel('Progress by group','Done, being worked on and open items in each group','',byGroup()),panel('Items by state','Share of the items shown','',donut())),
  h('div',{class:'bento b'},panel('Working now',D.now,'',live.length?live.map((i)=>line(i,(names(i)?names(i)+'. ':'')+i.note,when(i.at))):nothing('Nothing is running.')),panel('Questions for you','Each one waits for your answer','',D.need.map(ask))),
  panel('Done last','Newest first','',last.length?last.map((i)=>line(i,i.g.title,when(i.at,false))):nothing('Nothing is done yet.'))]}},
board:{name:'Board',draw(){return[...lead(),h('p',{class:'hint'},'Open a card to see what it waits for, what waits for it and its history.'),...lanes()]}},
list:{name:'List',draw(){const seg=(k,t,icon)=>h('button',{id:'by-'+k,'aria-pressed':String(f.by===k),onclick:()=>{f.by=k;refresh();$('#by-'+k).focus()}},nic(icon),t);
 return[figures(),h('section',{class:'listbox'},h('header',{},h('h1',{},'Items',h('span',{class:'mono'},shown().length+' of '+items.length)),h('div',{class:'seg'},seg('group','By group','group'),seg('state','By state','list')),h('button',{id:'ready',class:'toggle','aria-pressed':String(f.ready),onclick:()=>{f.ready=!f.ready;refresh();$('#ready').focus()}},nic('check'),'Ready')),rows())]}},
graph:{name:'Graph',draw:graph},
decisions:{name:'Decisions',draw(){const note=(s,t,side,sub)=>h('div',{class:'line'},ic(s),h('span',{class:'title'},t),h('span',{class:'mono'},side),h('span',{class:'sub'},sub));
 return[h('h1',{class:'page'},'Decisions'),h('div',{class:'bento b'},h('section',{class:'lane ready'},h('header',{},h('h2',{},'Questions for you'),h('span',{class:'count'},D.need.length)),h('p',{},'Each one waits for your answer'),D.need.map((q)=>h('article',{class:'card'},ask(q)))),
  h('div',{},panel('Decided',D.made.length+' answers','',D.made.map((m)=>note('done',m.title,when(m.at,false),m.detail))),panel('Found on the way',D.found.length+' findings','',D.found.map((m)=>note('ready',m.title,'',m.detail)))))]}}};
/* board */
const long=new Set();
function card(i){const s=st(i);
 const kids=i.parts||[],ok=kids.filter((p)=>p.s==='done').length;
 return h('button',{class:['card',s,nextUp===i?'is-next':''].join(' '),onclick:()=>show(i)},
  h('span',{class:'ctop'},h('span',{class:'kicker'},h('span',{class:'t'},i.g.title)),s==='trouble'||nextUp===i?pill(i):null),
  h('span',{class:'title'},i.title),
  h('span',{class:'idline mono'},h('span',{class:'path'},near(i.path)+'/')),
  s==='trouble'?h('span',{class:'blocker'},i.note||why(i)):null,
  ['running','review'].includes(s)&&i.note?h('span',{class:'cnote'},i.note):null,
  kids.length?h('span',{class:'subs'},h('span',{},'Parts',h('span',{class:'mono'},ok+'/'+kids.length)),h('span',{class:'pbar'},h('i',{style:`width:${ok/kids.length*100}%`}))):null,
  s==='done'&&i.at?h('span',{class:'mono'},'done '+when(i.at,false)):null,
  deps(i),agents(i))}
function lanes(){const l=shown();const col=(s)=>{const m=l.filter((i)=>st(i)===s);if(s==='done')m.sort((a,b)=>b.at<a.at?-1:1);const cut=long.has(s)?m:m.slice(0,s==='done'?4:6);
  return h('section',{class:'lane '+s,id:'lane-'+s,'aria-label':S[s]},h('header',{},h('h2',{},S[s]),h('span',{class:'count'},m.length)),h('ul',{},m.length?cut.map((i)=>h('li',{},card(i))):h('li',{class:'none'},'Nothing here.'),m.length>cut.length?h('li',{},h('button',{class:'more',onclick:()=>{long.add(s);refresh()}},'Show '+(m.length-cut.length)+' more')):null))};
 const box=h('div',{class:'lanes'},STATES.map(col)),wide=h('i'),track=h('div',{class:'track-top','aria-hidden':'true',tabindex:'-1'},wide);
 track.addEventListener('scroll',()=>{box.scrollLeft=track.scrollLeft});box.addEventListener('scroll',()=>{track.scrollLeft=box.scrollLeft});
 requestAnimationFrame(()=>{wide.style.width=box.scrollWidth+'px';track.hidden=box.scrollWidth<=box.clientWidth});
 return[track,box]}
/* list */
const shut=new Set(many?[...groups.filter((g)=>g.items.every((i)=>NOW.get(i.id)==='done')).map((g)=>g.id),'done']:[]);
function rows(){const l=shown();if(!l.length)return h('p',{class:'none'},'No item matches. ',h('button',{class:'btn',onclick:clear},'Show all'));
 const row=(i)=>h('button',{class:'lrow '+st(i),onclick:()=>show(i)},ic(st(i)),h('span',{class:'title'},i.title,h('span',{class:'mono'},near(i.path)+'/')),
  h('span',{class:'tags'},waits(i)?h('span',{class:'waits'},waits(i)):null,why(i)?h('span',{class:'tag trouble'},why(i)):f.by==='group'?h('span',{class:'state '+st(i)},S[st(i)]):h('span',{class:'chip'},i.g.title),names(i)&&st(i)!=='done'?h('span',{class:'waits'},i.agents[0].model+(i.agents.length>1?' and '+(i.agents.length-1)+' more':'')):null),h('span',{class:'mono date'},when(i.at,false)));
 const secs=f.by==='group'?groups.map((g)=>[g.id,null,g.title,l.filter((i)=>i.g===g),true]):UNSEEN.map((s)=>[s,h('span',{class:s},ic(s)),S[s],l.filter((i)=>st(i)===s)]);
 return h('div',{},secs.filter((s)=>s[3].length).map(([k,m,t,x,g])=>h('section',{class:'lgroup'},h('h2',{},h('button',{id:'f-'+k,'aria-expanded':String(!shut.has(k)),onclick:()=>{shut.has(k)?shut.delete(k):shut.add(k);refresh();$('#f-'+CSS.escape(k)).focus()}},nic('caret'),m,t,h('span',{class:'mono'},g?count('done',x)+' of '+x.length+' done':x.length))),shut.has(k)&&!f.q?null:x.map(row))))}
/* graph */
function layout(l){const ids=new Set(l.map((i)=>i.id)),depth=new Map();const dep=(id)=>{if(depth.has(id))return depth.get(id);depth.set(id,0);const p=by.get(id).after.filter((a)=>ids.has(a));const d=p.length?Math.max(...p.map(dep))+1:0;depth.set(id,d);return d};l.forEach((i)=>dep(i.id));
 const linked=l.filter((i)=>i.after.some((x)=>ids.has(x))||i.next.some((x)=>ids.has(x))),loose=l.filter((i)=>!linked.includes(i));
 const cols=[];linked.forEach((i)=>(cols[depth.get(i.id)]||=[]).push(i));const full=cols.filter(Boolean);const pos=new Map();const W=216,H=104,GX=64,GY=22;const tall=Math.max(0,...full.map((c)=>c.length));
 full.forEach((c,x)=>{const want=(i)=>{const p=i.after.filter((a)=>pos.has(a)).map((a)=>pos.get(a).y);return p.length?p.reduce((a,b)=>a+b)/p.length:1e3+items.indexOf(i)};c.sort((a,b)=>want(a)-want(b)||items.indexOf(a)-items.indexOf(b));const off=(tall-c.length)*(H+GY)/2;c.forEach((i,y)=>pos.set(i.id,{x:64+x*(W+GX),y:40+off+y*(H+GY)}))});
 /* items without a recorded order stand in rows under the graph */
 const base=80+tall*(H+GY),per=Math.max(full.length,Math.ceil(Math.sqrt(loose.length*1.6)),1);loose.forEach((i,k)=>pos.set(i.id,{x:64+k%per*(W+GX),y:base+(k/per|0)*(H+GY)}));
 return{pos,W,H,note:loose.length&&full.length?base-28:0,w:128+per*(W+GX)-GX,h:(loose.length?base+Math.ceil(loose.length/per)*(H+GY):base-GY)+30}}
const openWork=()=>{const o=inGroup().filter((i)=>st(i)!=='done'),need=new Set(o.flatMap((i)=>i.after));return items.filter((i)=>o.includes(i)||need.has(i.id))};
function graph(){const part=!whole&&step==null?openWork():[],l=part.length?part:inGroup();const L=layout(l),total=D.events.length;
 const sv=(tag,at)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const[k,v]of Object.entries(at||{}))e.setAttribute(k,v);return e};
 const plane=h('div',{class:'plane',style:`width:${L.w}px;height:${L.h}px`}),stage=h('div',{class:'stage',tabindex:'0',role:'group','aria-label':'Items and what they wait on'},h('div',{},plane));
 const lines=sv('svg',{width:L.w,height:L.h,'aria-hidden':'true'}),marks=sv('svg',{width:L.w,height:L.h,'aria-hidden':'true',class:'marks'});plane.append(lines);
 const edges=[];for(const i of l)for(const a of i.after)if(L.pos.has(a)){const p=L.pos.get(a),q=L.pos.get(i.id);const x1=p.x+L.W,y1=p.y+L.H/2,x2=q.x,y2=q.y+L.H/2,m=x2-32,r=Math.min(10,Math.abs(y2-y1)/2),s=Math.sign(y2-y1);
  const d=s?`M${x1} ${y1}H${m-r}Q${m} ${y1} ${m} ${y1+s*r}V${y2-s*r}Q${m} ${y2} ${m+r} ${y2}H${x2-8}`:`M${x1} ${y1}H${x2-8}`;
  const e=sv('g'),line=sv('path',{d,class:'wire'}),flow=sv('path',{d,class:'dash'}),head=sv('path',{d:`M${x2-11} ${y2-6}L${x2} ${y2}L${x2-11} ${y2+6}Z`,class:'tip'});e.append(line,flow,head);lines.append(e);edges.push({e,a,b:i.id,at:[m,s?(y1+y2)/2:y1]})}
 const nodes=new Map();for(const i of l){const p=L.pos.get(i.id);const n=h('button',{style:`left:${p.x}px;top:${p.y}px`,onclick:()=>show(i),onmouseenter:()=>focus(i.id),onmouseleave:()=>focus(),onfocus:()=>focus(i.id),onblur:()=>focus()});nodes.set(i.id,n);plane.append(n)}
 if(L.note)plane.append(h('p',{class:'loose',style:`top:${L.note}px`},'No recorded order'));
 plane.append(marks);
 let rel=new Set();function focus(id){rel=new Set();if(id){rel.add(id);by.get(id).after.forEach((a)=>rel.add(a));by.get(id).next.forEach((a)=>rel.add(a))}plane.classList.toggle('dim',!!id);nodes.forEach((n,k)=>n.classList.toggle('rel',rel.has(k)));edges.forEach((x)=>x.e.classList.toggle('rel',x.a===id||x.b===id))}
 const say=h('span',{role:'status'}),range=h('input',{type:'range',min:0,max:total,value:step??total,'aria-label':'Step of the replay',oninput:(e)=>{stop();set(+e.target.value)}}),posn=h('b',{class:'pos'}),play=h('button',{class:'rbtn play',onclick:()=>timer?stop():start()},'Play');
 const badge=(s)=>h('span',{class:'badge '+s},nic(s==='ready'?'bolt':s==='waiting'?'clock':s==='trouble'?'warn':s==='done'?'check':'clock'),S[s]);
 function paint(scroll){const m=step==null?NOW:statesAt(step),ev=step?D.events[step-1]:null;
  for(const[id,n]of nodes){const i=by.get(id),s=m.get(id);n.className='node '+s+(ev&&ev.id===id?' current':'')+(rel.has(id)?' rel':'')+(match(i)||f.s?'':' off')+(f.s&&s!==f.s?' off':'');
   n.replaceChildren(h('span',{class:'nhead'},h('span',{class:'nid'},id.replace(/[a-z]$/,'')),badge(s)),h('span',{class:'title'},i.title),h('span',{class:'nfoot'},h('span',{class:'kicker'},h('span',{class:'t'},i.g.title))))}
  marks.replaceChildren();
  for(const x of edges){const a=m.get(x.a),b=m.get(x.b),path=step==null&&critical.includes(x.a)&&critical.includes(x.b)&&by.get(x.a).next.includes(x.b)&&critical.indexOf(x.b)===critical.indexOf(x.a)+1;
   const flow=['running','review'].includes(a)?a:a==='done'&&b==='ready'?'ready':'';const on=ev&&x.b===ev.id;
   x.e.setAttribute('class','edge'+(flow?' flow '+flow:'')+(path?' path':'')+(on?' on':''));if(on)mark(x.at)}
  for(const x of edges)if(x.e.matches('.path,.flow,.on'))lines.append(x.e);
  if(ev&&L.pos.has(ev.id)&&!edges.some((x)=>x.b===ev.id)){const p=L.pos.get(ev.id);mark([p.x-32,p.y+L.H/2])}
  range.value=step??total;range.style.setProperty('--at',(step??total)/total);posn.textContent=(step??total)+'/'+total;
  say.textContent=step==null?'Now. The thick line is the longest chain of work left, '+critical.length+' items.':ev?by.get(ev.id).title+' '+(ev.why?WHY[ev.why].toLowerCase():{running:'started',review:'went to review',done:'is done'}[ev.to])+', '+when(ev.at)+'.':'The start. Nothing has begun.';
  if(scroll&&ev&&L.pos.has(ev.id))center(ev.id,still())}
 function mark([x,y]){const g=sv('g'),t=sv('text',{x,y});t.textContent=step;g.append(sv('circle',{cx:x,cy:y,r:13}),t);marks.append(g)}
 function center(id,behavior){const p=L.pos.get(id);stage.scrollTo({left:(p.x+L.W/2)*zoom-stage.clientWidth/2,top:(p.y+L.H/2)*zoom-stage.clientHeight/2,behavior})}
 function set(n){if(!whole){whole=true;step=n>=total?null:Math.max(0,n);zoomed=false;refresh();$('.ctl input').focus();return}step=n>=total?null:Math.max(0,n);paint(true);if(step==null)stop()}
 function stop(){clearInterval(timer);timer=null;play.textContent='Play'}
 function start(){if(!whole){whole=true;step=0;zoomed=false;refresh();$('.play').click();return}if(step==null)step=0;play.textContent='Pause';paint(true);timer=setInterval(()=>set(step+1),Math.max(150,Math.min(1100,45000/total)))}
 function scale(z){zoom=Math.min(1.2,Math.max(.3,z));plane.style.transform=`scale(${zoom})`;plane.parentNode.style.cssText=`width:${L.w*zoom}px;height:${L.h*zoom}px;margin:auto`}
 const fit=()=>{zoomed=true;scale(Math.min(stage.clientWidth/L.w,stage.clientHeight/L.h))};
 const auto=()=>scale(Math.max(innerWidth<860?.66:.68,Math.min(1.2,stage.clientWidth/L.w,stage.clientHeight/L.h)));
 const grown=new ResizeObserver(()=>{if(!zoomed&&stage.clientWidth)auto()});grown.observe(stage);
 scale(zoom);paint();
 requestAnimationFrame(()=>{if(!zoomed)auto();const live=l.find((i)=>st(i)==='running')||l[0];if(live)center(step&&L.pos.has(D.events[step-1].id)?D.events[step-1].id:live.id,'auto')});
 const sq=(label,icon,fn,cls)=>h('button',{class:cls,'aria-label':label,title:label,onclick:fn},nic(icon));
 const pick=(v,t)=>h('button',{id:'w-'+v,'aria-pressed':String(whole===v),onclick:()=>{whole=v;step=null;zoomed=false;refresh();$('#w-'+v).focus()}},t);
 return[figures(),many?h('div',{class:'seg which',role:'group','aria-label':'Items in the graph'},pick(false,'Open work'),pick(true,'Everything')):null,h('div',{class:'canvas'},stage,h('div',{class:'zoom'},sq('Larger','plus',()=>{zoomed=true;scale(zoom+.15)}),sq('Smaller','minus',()=>{zoomed=true;scale(zoom-.15)}),sq('Fit all','fit',fit)),h('p',{class:'key'},h('span',{class:'k-flow'},h('i'),'Work flowing or ready'),h('span',{class:'k-path'},h('i'),'Longest chain left'))),
  h('div',{class:'replay'},h('p',{class:'said'},posn,say),h('div',{class:'ctl'},h('button',{class:'rbtn','aria-label':'Step back',onclick:()=>{stop();set((step??total)-1)}},'←'),play,range,h('button',{class:'rbtn','aria-label':'Step forward',onclick:()=>{stop();if(step!=null)set(step+1)}},'→')))]}
/* page */
function main(){clearInterval(timer);timer=null;$('main').className=view;$('main').replaceChildren(...V[view].draw().flat().filter(Boolean))}
function refresh(){main();const n=$('#n');if(n)n.textContent=shown().length+' / '+items.length+' items'}
function draw(){if(view!=='graph')step=null;header();$('.tabs').replaceChildren(...nav());main()}
function route(){const v=location.hash.slice(1);view=V[v]?v:'board';draw();scrollTo(0,0);if(pending){goLane(pending);pending=null}}
setTheme(theme);addEventListener('hashchange',route);$('dialog').addEventListener('click',(e)=>{if(e.target===e.currentTarget)e.currentTarget.close()});route();
