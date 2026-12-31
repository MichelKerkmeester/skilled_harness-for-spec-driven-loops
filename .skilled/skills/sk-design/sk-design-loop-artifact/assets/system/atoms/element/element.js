'use strict';
// The two helpers every other script is written with, and the svg helper for icons.
const $=(s)=>document.querySelector(s);
const h=(tag,at,...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(at||{})){if(v==null||v===false)continue;k.startsWith('on')?e.addEventListener(k.slice(2),v):e.setAttribute(k,v===true?'':v)}e.append(...kids.flat(9).filter((k)=>k!=null&&k!==false&&k!==''));return e};
const svg=(cls,box,inner)=>{const e=document.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('viewBox',`0 0 ${box} ${box}`);e.setAttribute('class',cls);e.setAttribute('aria-hidden','true');e.innerHTML=inner;return e};
