const $=id=>document.getElementById(id);
function h(tag,attrs,...kids){const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v===true?'':v)}e.append(...kids.flat().filter(x=>x!=null&&x!==false&&x!==''));return e}
const button=(cls,onclick,...kids)=>h('button',{class:cls,type:'button',onclick},...kids);
const RING='<circle cx="8" cy="8" r="6"/>',DISC='<circle class="f" cx="8" cy="8" r="7"/>',SOFT='<circle class="d" cx="8" cy="8" r="7"/>';
const SHAPES={open:RING,running:RING+'<path class="f" d="M8 2a6 6 0 0 1 0 12z"/>',review:RING+'<circle class="f" cx="8" cy="8" r="2.6"/>',done:SOFT+'<path class="k" d="M4.8 8.2l2.2 2.2 4.2-4.4"/>',bad:DISC+'<path class="k" d="M8 4.4v4.4M8 10.4v1.6"/>','ask-mark':'<circle cx="8" cy="8" r="7"/><path class="k" d="M6.2 6.4a1.8 1.8 0 1 1 2.6 1.7c-.5.3-.8.6-.8 1.1M8 10.8v1.2"/>'};
function svg(cls,box,inner){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox',`0 0 ${box} ${box}`);s.setAttribute('class',cls);s.setAttribute('aria-hidden','true');s.innerHTML=inner;return s}
const sym=kind=>svg('sym '+kind,16,SHAPES[kind]||SHAPES.open),caret=()=>svg('caret',12,'<path d="M2 4l4 4 4-4"/>');
const WORD={open:'Open',running:'Running',review:'In review',done:'Done',unknown:'State unknown'};
const FLAG={failed:'Check failed',stale:'Changed since its check'};
const groups=(D.groups||[]).map(g=>({path:g.path,id:g.id||'',title:g.title||'Untitled group',key:String(g.id||g.title||''),nolink:!!g.nolink}));
groups.forEach((g,n)=>{g.list=(D.groups[n].items||[]).map(i=>({...i,title:i.title||'Untitled',state:Object.hasOwn(WORD,i.state)?i.state:'unknown',group:g.title,gid:g.key,order:n}));g.name=(g.id+' '+g.title).trim()});
const items=groups.flatMap(g=>g.list);
const other=(D.other||[]).map(o=>({...o,title:o.title||'Untitled',other:true}));
const groupOf=d=>groups.find(g=>g.id&&(d.group===g.id||String(d.group||'').startsWith(g.id+' ')))||groups.find(g=>g.title===d.group);
const need=(D.need||[]).map((d,n)=>({...d,ref:'ask-'+n,g:groupOf(d)})),made=D.made||[],found=D.found||[];
let view;
const keep=(state,url)=>{try{history.replaceState(state,'',url)}catch{}};
const tabs=()=>[...$('nav').children].forEach(a=>{const id=a.dataset.v;a.setAttribute('href','#'+id+(id==='kanban'&&F.g?'/'+encodeURIComponent(F.g):''));if(id===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
