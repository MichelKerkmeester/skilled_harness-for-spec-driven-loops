// Usage: node ring.cjs <page.html>. A tap must never draw a focus ring, a key press must.
const {chromium}=require('/Volumes/ExternalSSD/worktrees/skilled/830-progress-board/.skilled/skills/sk-design/sk-design-md-generator/backend/node_modules/playwright-core');
(async()=>{let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x)};
const b=await chromium.launch({executablePath:process.env.HOME+'/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
for(const touch of [true,false]){const c=await b.newContext({viewport:{width:touch?390:1280,height:860},hasTouch:touch,isMobile:touch}),p=await c.newPage(),t=touch?'phone ':'desktop ';
const ring=()=>p.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e);return {el:e.tagName+' '+e.textContent.slice(0,20),ring:s.outlineStyle!=='none'&&s.outlineWidth!=='0px'}});
const W=()=>p.waitForTimeout(350),press=l=>touch?l.tap():l.click();
await p.goto('file://'+process.argv[2]+'#kanban');await W();const card=p.locator('.kcard').first();
await press(card);await W();let r=await ring();ok(t+'open by pointer',!r.ring,JSON.stringify(r));
await press(p.locator('dialog .btn',{hasText:'Close'}));await W();r=await ring();ok(t+'closed by pointer',!r.ring,JSON.stringify(r));
await p.keyboard.press('Tab');r=await ring();ok(t+'Tab shows ring',r.ring,JSON.stringify(r));
await p.keyboard.press('Shift+Tab');await p.keyboard.press('Enter');await W();r=await ring();ok(t+'open by key shows ring',r.ring,JSON.stringify(r));
await p.keyboard.press('Escape');await W();r=await ring();ok(t+'closed by key shows ring',r.ring,JSON.stringify(r));await c.close()}
await b.close();process.exit(bad?1:0)})().catch(e=>{console.log(e.message);process.exit(1)});
