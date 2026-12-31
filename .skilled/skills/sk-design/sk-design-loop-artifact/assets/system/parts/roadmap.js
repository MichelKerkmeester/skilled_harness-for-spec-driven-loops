
function stop(i,last){return h('button',{class:'stop '+kind(i)+(isBad(i)||isLive(i)?' live':'')+(last?' last':''),type:'button',onclick:e=>show(i,e.currentTarget)},icon(i),h('span',{class:'num facts'},i.id||''),h('span',{class:'t'},i.title),h('span',{class:'note soft'},i.note||''),h('span',{class:'end'+(isBad(i)?' bad':'')},status(i)))}
function outline(g){const kids=h('div',{class:'kids'}),done=g.list.filter(isDone).length,full=done>0&&done===g.list.length;
const fill=()=>{kids.append(...need.filter(d=>d.g===g).map(d=>h('a',{class:'more asked',href:'#decisions/'+d.ref},sym('ask-mark'),'Decision for you: '+(d.title||'Untitled'))));
list(kids,g.list,i=>stop(i,i===g.list[g.list.length-1]),{none:'This group has no items yet.',first:20});
const spec=folder(g.path,true,g.nolink);
if(g.list.length||spec)kids.append(h('div',{class:'links'},g.list.length?cardsLink(g,'more'):null,spec))};
const name=h('span',{class:'name-of'},h('span',{},h('span',{class:'facts'},g.id?g.id+' ':''),h('span',{class:'t'},g.title)),caret());
const set=on=>{tg.setAttribute('aria-expanded',on);name.toggleAttribute('data-open',on);kids.hidden=!on;if(on&&!kids.firstChild)fill();openGroups[on?'add':'delete'](g.key)};
const tg=button('tg'+(full?' done':''),()=>set(kids.hidden),sym(full?'done':'open'),name,h('span',{class:'tags'},tags(g)),meter(done,g.list.length),h('span',{class:'facts'},doneOf(g)));
const el=h('div',{class:'group'+(full?' full':''),id:'group-'+g.key},tg,kids);el.set=set;set(openGroups.has(g.key));return el}
function roadmap(arg){if(arg)openGroups.add(arg);const rows=groups.map(outline),all=on=>button('btn',()=>rows.forEach(r=>r.set(on)),on?'Open all':'Close all');
return[tools('Roadmap',`${plural(groups.length,'group')}, ${plural(items.length,'item')}`,rows.length?[all(true),all(false)]:null),
rows.length?h('div',{class:'route',role:'navigation','aria-label':'Jump to group'},groups.map((g,index)=>{
const n=g.list.filter(isDone).length,mark=g.list.some(isBad)?'bad':g.list.find(isLive)?.state;
return h('a',{href:'#roadmap/'+encodeURIComponent(g.key)},h('span',{class:'facts'},g.id||String(index+1),mark?[sym(mark),h('span',{class:'sr'},mark==='bad'?'In trouble':WORD[mark])]:null,h('span',{class:'fraction'},n+'/'+g.list.length)),meter(n,g.list.length),h('span',{class:'label'},g.title))
})):null,
h('section',{},rows.length?rows:h('p',{class:'none box soft'},'No groups yet. They show here as soon as the work is laid out.')),
other.length?section(3,'Other work',other.length,list(plain(),other,otherRow)):null]}
