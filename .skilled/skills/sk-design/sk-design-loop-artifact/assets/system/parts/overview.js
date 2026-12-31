const trouble=[...items,...other].filter(isBad).sort((a,b)=>(b.flag==='failed')-(a.flag==='failed'));
function shared(all,key,none){const n=new Map();all.forEach(i=>i[key]&&n.set(i[key],(n.get(i[key])||0)+1));
const [text,c]=[...n].sort((a,b)=>b[1]-a[1])[0]||[],on=c>1&&c*2>=all.length;
return{line:on?text:'',rest:c===all.length?'':', unless noted',of:i=>on&&i[key]===text?'':i[key]||none}}
const say=(name,s)=>{if(!s.line)return'';const {rest,line:text}=s;return(name?name+': ':'')+cap(text).replace(/\.$/,'')+rest+'.'};
const meter=(done,all)=>h('span',{class:'meter','aria-hidden':'true'},h('i',{style:`width:${done/(all||1)*100}%`}));
function snapshot(){const total=items.length,done=items.filter(isDone).length,c=s=>items.filter(i=>i.state===s&&!isBad(i)).length;
const live=[...items,...other].filter(isLive),side=live.filter(i=>i.other).length,percent=Math.round(done/(total||1)*100);
const jump=(id,count,label)=>count?h('a',{href:'#overview/'+id},label,caret()):null;
return h('div',{class:'progress'},
h('div',{class:'lead'},total?`${done} of ${plural(total,'item')} done`:'No items yet',total?h('span',{},percent+'%'):null),
total?meter(done,total):null,
h('div',{class:'breakdown'},
jump('live',live.length,[c('running')&&c('running')+' running',c('review')&&c('review')+' in review',side&&plural(side,'other job')+' active'].filter(Boolean).join(' · ')),
jump('trouble',trouble.length,trouble.length+' in trouble'),jump('decide',need.length,plural(need.length,'decision')),c('open')?h('span',{},c('open')+' open'):null))}
function overview(){const total=items.length;
const live=[...items,...other].filter(isLive).sort(byNew),side=live.filter(i=>i.other).length,review=live.some(i=>i.state==='review');
const results=items.filter(isDone).sort(byNew),proof=shared(results,'proof','No proof recorded'),rest=other.filter(o=>!isBad(o)&&!live.includes(o)),away=other.length-rest.length;
const liveEnd=i=>(i.flag||isBad(i)||(review&&i.state==='review'))?status(i):'';
const summary=snapshot();
return[h('div',{class:'head'},h('h1',{class:'title'},D.title||'Progress board'),summary,
h('div',{class:'context'},
D.now?h('p',{class:'now'},h('strong',{},'Right now'), ' ',D.now):total?null:h('p',{class:'soft'},'The first items show here as soon as the work is laid out.'),
D.purpose?h('p',{class:'soft'},D.purpose):null,h('p',{class:'facts'},[D.at?'Updated '+when(D.at,true):'',D.kind?'Way of working: '+D.kind:'',D.sample?'Sample data':''].filter(Boolean).join(' · ')))),
h('div',{class:'urgent'},...[
total||need.length?asks(need,'Decisions for you','No decision waits for you.'):null,
total||trouble.length?section(2,'In trouble',trouble.length,list(plain(),trouble,itemRow,{none:'Nothing is in trouble.'}),'','trouble'):null,
total||live.length?section(2,review?'Running and in review':'Running',side&&live.length>side?`${plural(live.length-side,'item')} and ${plural(side,'other job')}`:live.length,list(plain(),live,i=>row(i,liveEnd(i),[i.id,i.group||i.kind,lately(i)]),{none:'Nothing is running.'}),'','live'):null,
]),h('div',{class:'two'},h('div',{},
total?section(3,'Latest results',results.length,list(plain(),results,i=>row(i,when(i.at),[i.id,i.group,proof.of(i)]),{first:4,none:'Nothing is finished yet.'}),cap(say('',proof))):null),
h('div',{},
found.length?section(3,'Things found',found.length,list(plain(),found,f=>h('div',{class:'fact'},h('p',{},f.title||''),h('p',{class:'soft'},f.detail||'')))):null,
rest.length?section(3,'Other work',away?`${rest.length} of ${other.length}`:rest.length,list(plain(),rest,otherRow),away?`${away} more ${away===1?'is':'are'} listed under Running or In trouble.`:''):null))]}
