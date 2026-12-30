// Usage: node links.cjs <template.html>. Checks the links to spec folders with a base, without one and with a hostile one.
const {chromium}=require('/Volumes/ExternalSSD/worktrees/skilled/830-progress-board/.skilled/skills/sk-design/sk-design-md-generator/backend/node_modules/playwright-core');
const fs=require('fs'),os=require('os'),path=require('path');const t=fs.readFileSync(process.argv[2],'utf8'),D=JSON.parse(fs.readFileSync(__dirname+'/sample.json','utf8'));let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x)};
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'links-')),b=await chromium.launch({executablePath:process.env.HOME+'/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell'});
const run=async(name,change)=>{const d=structuredClone(D);change(d);const f=path.join(dir,name+'.html');fs.writeFileSync(f,t.replace('/*DATA*/',()=>JSON.stringify(d).replace(/</g,'\\u003c')).replace('/*VIEW*/','roadmap'));
const p=await b.newPage({viewport:{width:1280,height:860}}),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+f+'#roadmap');
const hrefs=()=>p.evaluate(()=>[...document.querySelectorAll('a')].filter(a=>!a.getAttribute('href').startsWith('#')).map(a=>[a.href,a.target,a.rel]));
const road=await hrefs();await p.locator('.stop',{hasText:'Resume after a broken'}).click();const panel=await p.locator('dialog').innerText(),inPanel=(await hrefs()).length-road.length;const text=await p.locator('main').innerText();await p.close();return{road,panel,inPanel,errs,text}};
const g=D.groups[1],it=g.items.find(i=>/^Resume/.test(i.title));
let r=await run('base',()=>{});ok('roadmap links to a group folder',r.road.some(x=>x[0]===D.base+g.path&&x[1]==='_blank'&&/noopener/.test(x[2])),r.road.length);ok('panel has phase and spec link',r.inPanel===2,r.inPanel);ok('panel shows the full path',r.panel.includes(it.path));ok('no script error',!r.errs.length,r.errs.join());
r=await run('nobase',d=>{delete d.base});ok('no base, no link',!r.road.length&&!r.inPanel);ok('no base, path as text',r.panel.includes(it.path));
for(const h of ['javascript:alert(1)//','http://x.test/','data:text/html,x']){r=await run('bad',d=>{d.base=h});ok('refuses '+h,!r.road.length&&!r.inPanel&&!r.errs.length)}
r=await run('odd',d=>{d.groups[1].items.forEach(i=>i.path='specs/a b/#x?y/../é')});ok('odd path stays on the base',r.errs.length===0);
r=await run('none',d=>{d.groups.forEach(g=>{delete g.path;g.items.forEach(i=>delete i.path)})});ok('no path, nothing extra',!r.road.length&&!r.inPanel&&!/folder/i.test(r.panel)&&!r.errs.length);
await b.close();process.exit(bad?1:0)})().catch(e=>{console.log('FAILED',e.message.slice(0,400));process.exit(1)});
