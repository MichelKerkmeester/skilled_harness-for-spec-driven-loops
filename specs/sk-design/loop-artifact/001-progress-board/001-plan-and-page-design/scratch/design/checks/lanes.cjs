// Usage: node lanes.cjs <page.html>. On a wide page the lanes stand in one row, equal in width, in the order the work passes through, from edge to edge. What does not fit is reached by scrolling the board, never the page.
const {chromium}=require('/Volumes/ExternalSSD/worktrees/skilled/830-progress-board/.skilled/skills/sk-design/sk-design-md-generator/backend/node_modules/playwright-core');
(async()=>{let bad=0;const b=await chromium.launch({executablePath:process.env.HOME+'/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
for(const w of [1024,1280,1512,1920,2560])for(const group of ['','/002']){const p=await b.newPage({viewport:{width:w,height:1080}});await p.goto('file://'+process.argv[2]+'#kanban'+group);await p.waitForTimeout(150);
const l=await p.evaluate(()=>[...document.querySelectorAll('.board>.col')].map(e=>{const r=e.getBoundingClientRect();return{s:e.dataset.s,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width)}}));
const o=[...l].sort((a,b)=>a.x-b.x),ws=l.map(c=>c.w),order=['open','running','review','unknown','done'].filter(s=>l.some(c=>c.s===s));
const box=await p.evaluate(()=>{const e=document.querySelector('.board');e.scrollLeft=1e5;const d=document.querySelector('.col.done').getBoundingClientRect();return{end:Math.round(d.right),page:document.documentElement.scrollWidth-innerWidth}});
const good=o.map(c=>c.s).join()===order.join()&&new Set(l.map(c=>c.y)).size===1&&Math.min(...ws)>=280&&Math.max(...ws)-Math.min(...ws)<=2&&o[0].x===44&&box.end===w-44&&box.page<=0;
if(!good)bad++;console.log(good?'ok  ':'FAIL',w,group,JSON.stringify(l));await p.close()}
await b.close();process.exit(bad?1:0)})()
