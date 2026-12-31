'use strict';
// The detail panel: one item with its path, state, proof, note, order, parts, agents and history.
const copy=(t)=>h('button',{class:'btn',onclick:async(e)=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(t);b.textContent='Copied'}catch{b.textContent='Select the path'}}},'Copy path');
function show(i){const d=$('dialog');const go=(id)=>h('button',{class:'link '+NOW.get(id),onclick:()=>show(by.get(id))},ic(NOW.get(id)),h('span',{class:'t'},by.get(id).title),h('span',{class:'mono'},S[NOW.get(id)]));
 const ev=D.events.filter((e)=>e.id===i.id);const part=(t,...k)=>h('section',{},h('h3',{},t),k);const fact=(t,v)=>v?h('div',{},h('dt',{},t),h('dd',{},v)):null;
 d.replaceChildren(h('div',{class:'phead'},h('div',{},h('p',{class:'kicker'},i.g.title),h('h2',{id:'pt'},i.title),h('p',{class:'label2'},i.label)),h('button',{class:'btn sq','aria-label':'Close',onclick:()=>d.close()},nic('close'))),
 h('div',{class:'pbody'},part('Spec folder',h('div',{class:'where'},h('code',{class:'mono path'},i.path+'/'),copy(i.path)),i.files?.length?h('ul',{class:'files'},i.files.map((x)=>h('li',{class:'chip'},x))):null),h('dl',{class:'facts'},fact('State',h('span',{class:'stname'},ic(st(i)),S[st(i)])),fact('Proof',i.proof),fact('Last change',i.at&&when(i.at))),i.open?h('p',{class:'opencount'},openWords(i.open)):null,crew(i,part),
 why(i)&&h('p',{class:'why'},why(i)),h('p',{class:'note'},st(i)==='trouble'?(reason(i)||why(i)):i.note||'No note yet.'),
 i.after.length?part('Comes before this',h('div',{class:'links'},i.after.map(go))):null,i.next.length?part('Comes after this',h('div',{class:'links'},i.next.map(go))):null,
 i.parts?.length?part('Parts, '+i.parts.filter((p)=>p.s==='done').length+' of '+i.parts.length+' complete',h('ul',{class:'hist'},i.parts.map((p)=>h('li',{class:p.s==='open'?'waiting':p.s},ic(p.s==='open'?'waiting':p.s),h('span',{class:'mono path'},p.t),h('span',{class:'mono'},p.s==='open'?'Planned':S[p.s]))))):null,
 ev.length?part('History',h('ol',{class:'hist'},ev.map((e)=>h('li',{class:e.to},ic(e.to),h('span',{},e.why?WHY[e.why]:S[e.to]),h('span',{class:'mono'},when(e.at)))))):null,null));
 if(!d.open)d.showModal();d.scrollTop=0}
