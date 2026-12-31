'use strict';
// What stands above the overview and the board: the figures strip, the item to do next,
// the critical path and the trouble line.
function goLane(s){const e=$('#lane-'+s);if(e)e.scrollIntoView({block:'nearest',inline:'start',behavior:still()});else{pending=s;location.hash='board'}}
function figures(){const l=inGroup();const cell=(s,name,n,sub)=>h('button',{class:'fig '+s+(n?'':' zero'),onclick:()=>goLane(s)},h('span',{class:'ft'},name),h('span',{class:'fv'},h('strong',{},n),h('small',{},sub)));
 return h('div',{class:'figs',role:'group','aria-label':'Items by state'},
  h('div',{class:'fig prog-cell'},h('span',{class:'ft'},'Progress',h('span',{class:'mono'},count('done',l)+'/'+l.length)),h('span',{class:'fv'},h('strong',{},pct(l)+'%'),h('small',{},'done')),meterBar(l)),
  cell('running','Running',count('running',l),count('review',l)+' in review'),cell('waiting','Waiting',count('waiting',l),count('ready',l)+' ready'),cell('trouble','Trouble',count('trouble',l),count('trouble',l)?'needs a look':'all clear'),
  h('a',{class:'fig asks',href:'#decisions'},h('span',{class:'ft'},'Questions'),h('span',{class:'fv'},h('strong',{},D.need.length),h('small',{},'for you'))))}
function lead(){const l=inGroup();const bad=l.filter((i)=>st(i)==='trouble');
 return[figures(),
  nextUp?h('button',{class:'next',onclick:()=>show(nextUp)},h('span',{class:'flag'},'Do this next'),h('span',{class:'t'},h('b',{},nextUp.title),'. Ready now and opens the way for '+reach(nextUp.id).size+' items.')):null,
  critical.length>1?h('div',{class:'crit'},h('h2',{},'Critical path'),h('ol',{},critical.slice(0,6).map((id)=>h('li',{},h('button',{class:'node-pill','aria-label':`${by.get(id).title}, ${S[NOW.get(id)]}`,title:near(by.get(id).path)+', '+S[NOW.get(id)],onclick:()=>show(by.get(id))},by.get(id).title)))),critical.length>6?h('span',{class:'sum'},critical.length-6+' more'):null):null,
  bad.length?h('div',{class:'warn'},nic('warn'),h('b',{},'Trouble:'),bad.map((i)=>h('button',{onclick:()=>show(i)},h('b',{},i.title),' '+why(i).toLowerCase()))):null]}
