const fs=require("fs"),path=require("path"),cp=require("child_process");
const R=f=>fs.readFileSync(f,"utf8");
const must=(c,m)=>{if(!c){console.error("FAIL: "+m);process.exit(1)}};
const run=(a,i)=>{const r=cp.spawnSync(a[0],a.slice(1),{input:i,encoding:"utf8",maxBuffer:1e9});return{s:r.status,o:(r.stdout||"")+(r.stderr||""),t:r.stdout||""}};
const loads=(t,w)=>t.split("\n").some(l=>l.includes(w)&&/\b(load|read)\b/i.test(l)&&!/\b(not|never|no|skip|without)\b/i.test(l));
