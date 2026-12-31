'use strict';
// The lanes of the board, one per state, each with the cards of the items in that state.
const long=new Set();
function lanes(){const l=shown();const col=(s)=>{const m=l.filter((i)=>st(i)===s);if(s==='done')m.sort((a,b)=>b.at<a.at?-1:1);const cut=long.has(s)?m:m.slice(0,s==='done'?4:6);
  return h('section',{class:'lane '+s,id:'lane-'+s,'aria-label':S[s]},h('header',{},h('h2',{},S[s]),h('span',{class:'count'},m.length)),h('ul',{},m.length?cut.map((i)=>h('li',{},card(i))):h('li',{class:'none'},'Nothing here.'),m.length>cut.length?h('li',{},h('button',{class:'more',onclick:()=>{long.add(s);refresh()}},'Show '+(m.length-cut.length)+' more')):null))};
 const box=h('div',{class:'lanes'},STATES.map(col)),wide=h('i'),track=h('div',{class:'track-top','aria-hidden':'true',tabindex:'-1'},wide);
 track.addEventListener('scroll',()=>{box.scrollLeft=track.scrollLeft});box.addEventListener('scroll',()=>{track.scrollLeft=box.scrollLeft});
 requestAnimationFrame(()=>{wide.style.width=box.scrollWidth+'px';track.hidden=box.scrollWidth<=box.clientWidth});
 return[track,box]}
