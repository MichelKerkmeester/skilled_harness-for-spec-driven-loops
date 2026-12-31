'use strict';
// The state label on a card: only in trouble and on the item to do next, the column says the rest.
const pill=(i,s=st(i))=>h('span',{class:'tag '+s},s==='trouble'&&why(i)?why(i):nextUp===i&&s==='ready'?'Do this next':S[s]);
