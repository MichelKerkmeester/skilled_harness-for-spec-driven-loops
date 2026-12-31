const base=(()=>{
 const b=D.base;
 // Local pages link to the folder above them; live pages link to the pushed branch.
 if(b==='../')return '../';
 if(typeof b!=='string'||!/^https:\/\/[^/?#\\]/.test(b)||/[\s\\?#]/.test(b))return;
 try{const u=new URL(b);if(!u.username&&!u.password)return u.href.replace(/\/?$/,'/')}catch{}
})();
function folder(path,action=false,nolink=false){
 if(typeof path!=='string'||!path.trim())return null;
 const parts=path.split('/'),name=parts.filter(Boolean).pop()||path;
 if(base&&!nolink&&!parts.some(p=>p==='.'||p==='..')){
  try{
   const href=base+parts.map(encodeURIComponent).join('/');
   const link=h('a',{class:'folder',href,target:'_blank',rel:'noopener'},action?'Open spec folder':name);
   return action?link:[link,h('div',{class:'facts'},path)]
  }catch{}
 }
 return action?h('span',{class:'path'},path):[h('span',{class:'path'},name),h('div',{class:'facts'},path)]
}
const panel=$('panel');let opener=null,place=0;
function show(i,from){opener=from;place=scrollY;const close=button('btn',()=>panel.close(),'Close'),g=groups.find(x=>x.key===i.gid);
const facts=[['Number',i.id],['Group',i.group],['Phase folder',folder(i.path,false,i.nolink)],['Spec folder',folder(g?.path,false,g?.nolink)],['Kind',i.kind],['Proof',i.proof||(i.state==='done'&&!i.other?'None recorded':'')],['Evidence',i.evidence],['Updated',when(i.at,true)]].filter(f=>f[1]);
panel.replaceChildren(h('div',{class:'top'},h('span',{class:'mk'+(isBad(i)?' bad':'')},icon(i),status(i)),close),h('div',{class:'body'},h('h2',{id:'ptitle'},i.title),h('p',{},i.note||'No note yet.'),facts.length?h('dl',{},facts.flatMap(f=>[h('dt',{},f[0]),h('dd',{},f[1])])):null,g&&!(view==='kanban'&&F.g===g.key)?cardsLink(g,'btn'):null));
panel.showModal();panel.scrollTop=0;close.focus()}
// Safari draws a focus ring when a script moves focus after a tap. The ring is for keyboard use only.
addEventListener('pointerdown',()=>document.documentElement.toggleAttribute('data-pointer',true),true);
addEventListener('keydown',()=>document.documentElement.toggleAttribute('data-pointer',false),true);
panel.addEventListener('close',()=>{if(!opener||!opener.isConnected)return;scrollTo(0,place);opener.focus({preventScroll:true})});
panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});
const cardsLink=(g,cls)=>h('a',{class:cls,href:'#kanban/'+encodeURIComponent(g.key),onclick:()=>{F.bad=false}},`View ${plural(g.list.length,'card')} on Kanban`,caret());
function tags(g){const c=f=>g.list.filter(f).length,bad=c(isBad),run=c(i=>i.state==='running'&&!isBad(i)),rev=c(i=>i.state==='review'&&!isBad(i)),ask=need.filter(d=>d.g===g).length;
return[bad&&bad+' in trouble',run&&run+' running',rev&&rev+' in review',ask&&plural(ask,'decision waits','decisions wait')].map((x,n)=>x?h('span',{class:'tag'+(n?'':' bad')},x):null)}
const tools=(title,count,...controls)=>h('div',{class:'tools'},h('h1',{},title,h('span',{class:'n'},count)),controls.flat());
