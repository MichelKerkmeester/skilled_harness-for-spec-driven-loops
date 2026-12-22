import { redactor, clean, recorder } from '../proto/steps.mjs';
const h=redactor(new Map([['A','plainFakeValue1234']]));
const time=(n,f)=>{const a=process.cpuUsage();f();const b=process.cpuUsage(a);console.log(n.padEnd(44),((b.user+b.system)/1000).toFixed(0)+' ms cpu')};
for (const k of [5000,10000,20000]) { time(`\\r run ${k}`,()=>clean('\r'.repeat(k)+'x')); time(`eyJ run ${k} chars`,()=>h('-eyJaaaaaaaaaaa'.repeat(k/15))); time(`title spaces ${k}`,()=>(' '.repeat(k)+'x').replace(/\s*\n\s*/g,' ')); time(`ESC[ digits ${k}`,()=>clean('\u001b['+'1'.repeat(k)+'\u0001')); time(`BEGIN run ${k}`,()=>h('-----BEGIN '.repeat(k/11))); time(`Bearer spaces ${k}`,()=>h('Bearer'+' '.repeat(k)+'!')); time(`base64 wrapped lines ${k}`,()=>h(('A'.repeat(76)+'\n').repeat(k/77))); }
