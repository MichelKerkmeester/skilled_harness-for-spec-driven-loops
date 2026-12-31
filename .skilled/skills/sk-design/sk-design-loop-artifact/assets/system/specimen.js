// The design system preview only. This start() takes the place of the one in decisions.js,
// because the last declaration of a function wins. Every example below is drawn by the
// functions of the parts, so the preview cannot show a part that the board does not have.
function start(){
const COLOUR=['--background-base','--background-raised','--background-hover','--surface-primary','--surface-selected','--surface-border','--border-strong','--list-hairline','--text-primary','--text-row','--text-label','--text-tertiary','--accent-text','--info','--success','--transcribing','--destructive-text','--on-destructive','--chart-track'];
const TYPE=['--title','--pane-title','--body','--metadata'];
const CORNERS=['--corner-badge','--corner-button','--corner-card','--corner-dialog'];
const pick=test=>items.find(test),stale=pick(i=>i.flag==='stale');
// The sample has no item that waits in review without trouble, so one is made from a flagged one.
const samples=[pick(i=>i.state==='open'),pick(i=>i.state==='running'&&!i.flag),stale&&{...stale,flag:''},pick(i=>i.flag==='failed'),stale,pick(i=>i.state==='done')].filter(Boolean);
const part=(id,title,intro,...body)=>h('section',{id,class:'t1'},h('h2',{},title),h('p',{class:'intro'},intro),body);
const swatches=()=>h('div',{class:'swatches'},COLOUR.map(n=>h('div',{class:'swatch'},h('span',{class:'chip',style:`background:var(${n})`}),h('span',{},n))));
const ground=name=>h('div',{class:'ground '+name},h('strong',{},name==='light'?'Light':'Dark'),swatches());
const scheme=mode=>button('btn',e=>{if(mode)document.documentElement.dataset.theme=mode;else delete document.documentElement.dataset.theme;
[...e.currentTarget.parentNode.children].forEach(b=>b.setAttribute('aria-pressed',b===e.currentTarget))},mode?cap(mode):'System');
view='overview';F.g='';
document.title='Progress board design system';
$('name').textContent='Progress board design system';
$('nav').append(h('a',{href:'sample-board.html'},'Open the sample board'));
const group=groups.find(g=>g.list.some(isBad)&&g.list.some(isDone))||groups[0];
$('main').replaceChildren(h('div',{class:'tools'},h('h1',{},'Design system'),h('div',{class:'modes',role:'group','aria-label':'Appearance'},scheme(''),scheme('light'),scheme('dark'))),h('div',{class:'spec'},
part('colours','Colours','A colour marks a state and nothing else. The rest is warm grey. Every value stands once in tokens.css, light and dark together.',h('div',{class:'grounds'},ground('light'),ground('dark'))),
part('type','Type','Four sizes in one font, in two weights.',h('div',{class:'lines'},TYPE.map(n=>h('div',{},h('span',{style:`font:var(${n})`},'The import engine is almost ready'),h('span',{class:'facts'},n))))),
part('corners','Corners','Small parts take small corners.',h('div',{class:'inline'},CORNERS.map(n=>h('div',{class:'corner'},h('i',{style:`border-radius:var(${n})`}),n)))),
part('states','States','An icon always stands beside its word. A check that failed and a state that cannot be read share the trouble colour.',h('div',{class:'inline'},['open','running','review','done'].map(s=>h('span',{},sym(s),WORD[s])),h('span',{},sym('bad'),'In trouble'),h('span',{},sym('ask-mark'),'Decision waits'))),
part('buttons','Buttons, tags and progress','A control is 42 pixels high, and 44 on a touch screen. Progress is always green.',h('div',{class:'lines'},
h('div',{class:'inline'},button('btn',()=>{},'Open all'),h('button',{class:'btn',type:'button','aria-pressed':'true'},'Only trouble'),button('btn text',()=>{},'Show all')),
h('div',{class:'inline'},h('span',{class:'tag bad'},'1 in trouble'),h('span',{class:'tag'},'1 running'),h('span',{class:'tag'},'1 decision waits')),
h('div',{class:'narrow'},meter(5,8)))),
part('rows','Rows','The whole row opens the panel. Press one to see it.',h('div',{class:'box'},samples.map(itemRow))),
part('cards','Kanban cards','A card in trouble says why in words.',h('div',{class:'cards'},samples.map(i=>card(i,i.note,i.proof)))),
part('group','Roadmap group','The line on the left runs through the whole group without a gap.',outline(group)),
part('question','Decision that waits','The advice comes with the question, and the answer is given in the chat.',h('div',{class:'questions narrow'},need.slice(0,1).map(askCard))),
part('empty','Nothing to show','An empty part says so in one sentence.',h('div',{class:'box narrow'},h('p',{class:'empty'},'Nothing is running.')))));
$('main').querySelector('.modes button').setAttribute('aria-pressed','true');
}
