'use strict';
// The share of done items in a list, and the thin bar that draws it.
const pct=(l)=>Math.round(count('done',l)/(l.length||1)*100);
const meterBar=(l,cls)=>{const i=h('i',{style:`width:${pct(l)}%`});return h('span',{class:'pbar '+(cls||''),'aria-hidden':'true'},i)};
