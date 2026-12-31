'use strict';
// The card on the board: one item with its state, path, parts, order and agents.
/* the order in words, only where it still matters */
const waiters=(i)=>i.next.filter((n)=>NOW.get(n)!=='done').length;
const waits=(i)=>st(i)!=='done'&&waiters(i)?waiters(i)+(waiters(i)===1?' item waits':' items wait')+' for this':'';
const deps=(i)=>st(i)==='done'?null:h('span',{class:'deps'},open(i).length?h('span',{},'Waits for '+open(i).map((x)=>by.get(x).title).join(', ')):null,waits(i)?h('span',{},waits(i)):null,critical.length>1&&crit.has(i.id)?h('span',{},'On the critical path'):null);
const names=(i)=>(i.agents||[]).map((x)=>x.model).join(', ');
/* who works on it: only what the records name */
const spec=(x)=>[x.effort&&x.effort+' effort',x.cli].filter(Boolean).join(', ');
const agents=(i)=>{const l=i.agents||[];return!l.length||st(i)==='done'?null:h('span',{class:'agents'},h('span',{},'Agents'),l.slice(0,3).map((x)=>h('span',{class:'a'},h('b',{},x.model),spec(x)?h('span',{},spec(x)):null,x.on?h('span',{class:'on'},'running now'):null)),l.length>3?h('span',{},l.length-3+' more'):null)};
const crew=(i,part)=>{const l=i.agents||[];return l.length?part('Agents',h('ul',{class:'crew'},l.map((x)=>h('li',{},h('b',{},x.model),h('span',{},spec(x)||'Effort and command line are not recorded'),x.role?h('span',{},x.role):null,x.on?h('span',{class:'on'},'Running now'):null))),st(i)!=='done'&&!l.some((x)=>x.on)?h('p',{class:'mono'},'The records do not say that one runs right now.'):null):null};
function card(i){const s=st(i);
 const kids=i.parts||[],ok=kids.filter((p)=>p.state==='done').length;
 return h('button',{class:['card',s,nextUp===i?'is-next':''].join(' '),onclick:()=>show(i)},
  h('span',{class:'ctop'},h('span',{class:'kicker'},h('span',{class:'t'},i.g.title)),s==='trouble'||nextUp===i?pill(i):null),
  h('span',{class:'title'},i.title),
  h('span',{class:'idline mono'},h('span',{class:'path'},near(i.path)+'/')),
  s==='trouble'?h('span',{class:'blocker'},reason(i)||why(i)):null,
  ['running','review'].includes(s)&&i.note?h('span',{class:'cnote'},i.note):null,
  kids.length?h('span',{class:'subs'},h('span',{},'Parts',h('span',{class:'mono'},ok+'/'+kids.length)),h('span',{class:'pbar'},h('i',{style:`width:${ok/kids.length*100}%`}))):null,
  s==='done'&&i.at?h('span',{class:'mono'},'done '+when(i.at,false)):null,
  s==='done'&&i.open?h('span',{class:'opencount'},openWords(i.open)):null,
  deps(i),agents(i))}
