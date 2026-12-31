'use strict';
// The graph: items as nodes, what they wait for as wires, and a replay of the recorded history.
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
V.graph={name:'Graph',draw:graph};
