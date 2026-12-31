'use strict';
// The overview: what stands above the board, the charts, what runs now and what is done last.
V.overview={name:'Overview',draw(){
 const live=shown().filter((i)=>['running','review'].includes(st(i))),last=shown().filter((i)=>st(i)==='done').sort((a,b)=>b.at<a.at?-1:1).slice(0,5);
 return[...lead(),h('div',{class:'bento a'},panel('Progress by group','Done, being worked on and open items in each group','',byGroup()),panel('Items by state','Share of the items shown','',donut())),
  h('div',{class:'bento b'},panel('Working now',D.now,'',live.length?live.map((i)=>line(i,(names(i)?names(i)+'. ':'')+i.note,when(i.at))):nothing('Nothing is running.')),panel('Questions for you','Each one waits for your answer','',D.need.map(ask))),
  panel('Done last','Newest first','',last.length?last.map((i)=>line(i,i.g.title,when(i.at,false))):nothing('Nothing is done yet.'))]}};
