import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';
const repo='/Users/michelkerkmeester/MEGA/Development/Skilled'; const dir=path.resolve(process.argv[2]);
const read=f=>{try{return fs.readFileSync(path.join(dir,f),'utf8')}catch{return ''}};
const m=JSON.parse(read('meta.json')); const note=read('note.md'); const field=k=>(note.match(new RegExp(`^${k}:\\s*(.*)$`,'m'))||[])[1]?.replace(/^"|"$/g,'');
if(m.runtime==='vibe') process.env.VIBE_HOME=path.join(dir,'vibe-home');
const { readSession }=await import(path.join(repo,'.skilled/hooks/shared/session-readers/index.mjs'));
const rid=field('claimed_by'); const roots={claude:os.homedir()+'/.claude/projects',codex:os.homedir()+'/.codex/sessions',vibe:path.join(dir,'vibe-home/logs/session/unified')};
let transcriptPath; if(rid&&roots[m.runtime]){const hit=spawnSync('find',[roots[m.runtime],'-name',`*${m.runtime==='vibe'?rid.slice(0,8):rid}*`,...(m.runtime==='vibe'?['-type','d']:['-name','*.jsonl'])],{encoding:'utf8'}).stdout.trim().split('\n').filter(Boolean); transcriptPath=hit[0];}
const r=rid?await readSession({runtime:m.runtime,sessionId:rid,projectDir:repo,...(transcriptPath?{transcriptPath}:{})}):{ok:false,code:'no-claim'};
const items=r.ok?r.items:[]; const bl=(role,type)=>items.filter(i=>i.role===role).flatMap(i=>i.content||[]).filter(b=>b.type===type);
const answer=bl('assistant','text').map(b=>b.text).join('\n'); const calls=bl('assistant','toolCall');
const results=items.filter(i=>i.role==='toolResult'); const all=JSON.stringify(items);
const lk=calls.filter(b=>JSON.stringify(b.arguments||{}).includes('history-lookup.mjs')); const ids=new Set(lk.map(b=>b.id));
const lkr=results.filter(i=>ids.has(i.toolCallId)).map(i=>JSON.stringify(i.content));
const others=results.filter(i=>!ids.has(i.toolCallId)&&JSON.stringify(i.content).includes(m.side)).length;
const plain=results.map(i=>(i.content||[]).map(c=>c.text||'').join('\n')).join('\n');
const cmd=(plain.match(/\(cd '[^']+' && (?:SPECKIT_RUNTIME=\w+ )?node [^\n]*?history-lookup\.mjs --session '[^']+' --handle '[^']+'/)||[])[0];
const replay={}; if(cmd) for(const cwd of [os.homedir(),'/private/tmp']) { const p=spawnSync('sh',['-c',`${cmd} search '{"query":"${m.side}"}')`],{cwd,encoding:'utf8'}); replay[cwd]= p.status===0&&!/"ok\\?":false/.test(p.stdout)&&p.stdout.includes('historyId')?'answered':`status ${p.status} ${p.stdout.slice(0,120)}`; }
console.log(JSON.stringify({runtime:m.runtime,label:m.label,sender:field('session_id'),receiver:rid,read:r.ok||r.code,noteStatus:field('status'),sideInNote:note.includes(m.side),offerPrinted:/## History Lookup/.test(plain),lookupCalls:lk.length,refused:lkr.filter(t=>/ok\\*":false/.test(t)).map(t=>t.slice(0,160)),lookupReplyHasFact:lkr.some(t=>t.includes(m.side)),otherSources:others,answered:answer.includes(m.side),replay},null,1));
