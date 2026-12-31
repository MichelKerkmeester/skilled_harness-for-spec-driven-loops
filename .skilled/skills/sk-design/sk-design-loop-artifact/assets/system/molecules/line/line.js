'use strict';
// Rows that stand in a box: a line for one item, a question for the reader, and the box itself.
const panel=(title,sub,cls,...kids)=>h('section',{class:'box '+(cls||'')},h('header',{},h('h2',{},title),sub&&h('p',{},sub)),kids);
const line=(i,sub,side)=>h('button',{class:'line',onclick:()=>show(i)},ic(st(i)),h('span',{class:'title'},i.title),h('span',{class:'mono'},side),h('span',{class:'sub'},sub));
const nothing=(t)=>h('p',{class:'none'},t);
const ask=(q)=>h('div',{class:'ask'},q.group&&h('span',{class:'kicker'},h('span',{class:'mono'},q.group)),h('h3',{},q.title),h('p',{class:'muted'},q.detail),q.advice&&h('p',{class:'adv'},h('span',{class:'flag'},'Advice'),h('span',{},q.advice)));
