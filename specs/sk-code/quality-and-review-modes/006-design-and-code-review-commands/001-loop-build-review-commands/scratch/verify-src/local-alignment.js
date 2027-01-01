const B="specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/",A=".skilled/commands/assets/local-skilled-alignment/";
for(const x of ["run.txt","report.md","settled.json"])must(fs.existsSync(B+x),"missing "+x);
const J=x=>JSON.parse(R(x)),D=R(B+"run.txt").trim(),st=J(B+"settled.json"),s=J(path.join(D,"scope.json"));
const tmp=fs.mkdtempSync(path.join(require("os").tmpdir(),"align-")),sc=path.join(tmp,"scope.json"),bt=path.join(tmp,"battery.json"),E=path.join(tmp,"run");
fs.mkdirSync(path.join(E,"lanes"),{recursive:true});
for(const x of ["scope.json","battery.json","env-tokens.json","probes.json"])if(fs.existsSync(path.join(D,x)))fs.copyFileSync(path.join(D,x),path.join(E,x));
const py="import sys,json,hashlib\np=None\nfor l in sys.stdin:\n d=json.loads(l);h=d.pop(\"record_sha256\")\n assert d[\"previous_record_sha256\"]==p and hashlib.sha256(json.dumps(d,sort_keys=True,separators=(\",\",\":\"),ensure_ascii=False).encode()).hexdigest()==h\n p=h\nassert p";
const ids=new Set(),rev=new Set();let t0=Infinity,unt;
for(const x of ["A","B","C","D","critic"]){const c=x==="critic",V=path.join(J(path.join(D,c?"critic.status.json":"lanes/"+x+".status.json")).scratch,"out/session"),me=J(path.join(V,"meta.json"));
const raw=fs.readdirSync(path.join(V,"journal")).sort().map(y=>R(path.join(V,"journal",y))).join("");must(run(["python3","-I","-c",py],raw).s===0,x+" session journal of Vibe is not intact");
const L=raw.split("\n").filter(Boolean).map(y=>JSON.parse(y)),pr=R(path.join(D,c?"critic.prompt.md":"lanes/"+x+".prompt.txt")).trim();
must(L[0].payload.params.message[0].text.trim()===pr&&pr.includes(c?"upheld_probes":"LANE "+x+":"),x+" did not get its own prompt");
must(!ids.has(me.session_id)&&/^mistral-5-flash$/.test(me.config.active_model),x+" is not its own Mistral session");ids.add(me.session_id);t0=Math.min(t0,Date.parse(me.start_time));
const act=L.filter(y=>y.type==="action_intent"&&y.payload.kind==="tool"||y.type==="action_result"&&/tool/.test(y.payload.result.type));must(act.length>20,x+" read almost nothing");
const ms=L.filter(y=>y.type==="projection_delta").flatMap(y=>y.payload.delta).map(y=>y.entry).filter(y=>y&&y.type==="message"&&y.role==="assistant"&&y.generationStatus==="completed").map(y=>y.content.map(z=>z.text||"").join("")).filter(y=>y.trim());
must(ms.length>0,x+" gave no answer");const an=ms[ms.length-1];let v;try{v=JSON.parse(an.slice(an.indexOf("{"),an.lastIndexOf("}")+1))}catch(e){must(false,x+" answer does not parse")}
must(Array.isArray(v.findings)&&(c?Array.isArray(v.untouched):v.lane===x&&Array.isArray(v.reviewed)),x+" answer has the wrong form");
fs.writeFileSync(path.join(E,c?"critic.json":"lanes/"+x+".json"),JSON.stringify(v));
if(c)unt=new Set(v.untouched);else{const w=JSON.stringify(act);for(const y of v.reviewed)if(w.includes(y))rev.add(y)}}
const ag=run(["node",A+"aggregate-findings.cjs","--run-dir",E]);must(ag.s===0&&/ problems=0$/m.test(ag.o),"findings do not rebuild from the sessions "+ag.o.slice(-300));
const fi=J(path.join(E,"findings.json")),fl=Array.isArray(fi)?fi:fi.findings;
must(run(["node",A+"resolve-scope.cjs","HEAD","--out",sc]).s===0,"scope does not resolve");
const ship=J(sc).files.filter(x=>!x.startsWith("specs/")&&!x.startsWith(".skilled/changelog/"));
for(const x of ["README.md",".skilled/commands/README.txt",".skilled/agents/agent-registry.json",".skilled/agents/review.md",".claude/agents/review.md",".skilled/commands/review/design.md",".skilled/commands/review/code.md",".skilled/commands/review/assets/review-design.yaml",".skilled/commands/review/assets/review-code.yaml",".skilled/agents/review-design.md",".skilled/skills/sk-code/sk-code-review/references/review-contract.md"])must(ship.includes(x),"the change lacks "+x);
const gen=x=>/^\.(codex|pi|vibe)\/(agents|prompts)\/|compiled-routing\/.*manifest\.json$|\.generated\.json$|^\.claude\/commands\/|^\.opencode\/commands\//.test(x);
for(const x of ship){must(s.files.includes(x),"the run did not cover "+x);must(rev.has(x)||gen(x)&&unt.has(x),"no lane reviewed "+x)}
const ok=(id,sev,file)=>{const v=st[id];if(!v)return false;const why=typeof v.reason==="string"&&v.reason.length>30;if(v.repaired)return Array.isArray(v.repaired)&&v.repaired.length>0&&(why||v.repaired.includes(file))&&v.repaired.every(p=>fs.existsSync(p)&&fs.statSync(p).isFile()&&fs.statSync(p).mtimeMs>t0);return sev!=="P0"&&why};
for(const x of fl.filter(x=>!x.outside_scope&&x.lane!=="battery"))must(ok(x.id,x.severity,x.file),"finding "+x.id+" is not settled");
const b=run(["node",A+"run-battery.cjs","--scope",sc,"--out",bt]);must(b.s===0||b.s===1,"battery does not run "+b.o.slice(-300));
const rows=J(bt).rows;must(rows.length>20,"battery is empty");
const open=rows.filter(x=>["fail","cannot_run"].includes(x.status)&&!(st[x.id]&&x.severity!=="P0"&&String(st[x.id].reason||"").length>30)).map(x=>x.id);must(open.length===0,"open checks: "+open.join(" "));
console.log("OK");
