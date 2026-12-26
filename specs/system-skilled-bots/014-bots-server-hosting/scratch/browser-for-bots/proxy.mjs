import { startEgressProxy, mintEgressToken, egressPaths, withEgressCredentials, egressProxyEnv, buildEgressAllowlist } from '/tmp/w/egress.ts';
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('/tmp/w/id',{recursive:true});
const p=egressPaths('/tmp/w/id'); const r=await startEgressProxy({tokensDir:p.tokens,onRefusal:x=>console.log('REFUSED',x.host,x.port,x.runId??'no token')});
if(!r.ok) throw new Error(JSON.stringify(r));
const allow=buildEgressAllowlist({bot:{allow:['example.com']}}).entries;
let t=mintEgressToken(p,{runId:'run-1',allow:[...allow]}); t=t?.value??t; t=t?.token??t;
const e=egressProxyEnv(withEgressCredentials(r.value.url,'run-1',t)); writeFileSync('/tmp/w/env',Object.entries(e.value??e).map(([k,v])=>`export ${k}='${v}'`).join('\n')); console.log('up',Object.keys(e.value??e).join());
