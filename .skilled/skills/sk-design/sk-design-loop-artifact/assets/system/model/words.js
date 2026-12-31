'use strict';
// Month names and the one date format the board uses: a day and a month, with the time when asked.
const M='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const when=(s,t=true)=>s?`${+s.slice(8,10)} ${M[s.slice(5,7)-1]}`+(t&&s.length>10?', '+s.slice(11,16):''):'';
