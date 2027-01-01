const K=".skilled/commands/",ls=d=>fs.readdirSync(d).filter(x=>x.endsWith(".md")&&!/^README\./.test(x));
const G=fs.readdirSync(K,{withFileTypes:true}).filter(x=>x.isDirectory()&&!["assets","scripts"].includes(x.name)&&ls(K+x.name).length).map(x=>x.name);
must(G.includes("review")&&ls(K+"review").sort().join()==="code.md,design.md","command family review");
const W="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "),T=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
const w=n=>n<20?W[n]:T[Math.floor(n/10)]+(n%10?"-"+W[n%10]:""),U=s=>s[0].toUpperCase()+s.slice(1);
const total=G.reduce((s,g)=>s+ls(K+g).length,0),agents=ls(".skilled/agents").length;
const i=R(K+"README.txt"),m=R("README.md");
must(i.includes("organized into "+w(G.length)+" groups"),"group total in the command index");
must(m.includes(U(w(total))+" commands ship in "+w(G.length)+" groups"),"command totals in README.md, expected "+total+" in "+G.length);
for(const g of G){const n=ls(K+g).length,l=i.split("\n").find(x=>x.startsWith("| **"+g+"** |"));
must(l&&l.split("|")[3].trim()===String(n),"index count of "+g);
must(m.includes("**"+(g==="speckit"?"Spec Kit":U(g))+" ("+n+").**"),"README.md count of "+g+", expected "+n)}
for(const c of ["/review:design","/review:code"])for(const x of [i,m])must(x.includes(c),"an index lacks "+c);
must(m.split(U(w(agents))+" agents").length===3,"agent totals in README.md, expected "+agents);
const nw=x=>/^\d+$/.test(x)?Number(x):W.indexOf(x.toLowerCase());
const ac=[...m.matchAll(/\b(\d+|[a-z]+)\s+(?:specialized\s+)?agents\b/gi)].map(x=>nw(x[1])).filter(x=>x>=0);must(ac.length===3&&ac.every(x=>x===agents),"an agent total in README.md is wrong: "+ac.join());
const bx=m.split("\n"),bi=bx.findIndex(l=>/│\s+agents\s+│/.test(l));must(bi>0&&new RegExp("│\\s*"+agents+" specialized\\s*│").test(bx[bi-1]),"agent total in the README.md diagram");
must(m.includes("@review-design"),"README.md lacks the agent");
for(const f of [".skilled/agents/README.txt",".claude/agents/README.txt",".skilled/agents/orchestrate.md",".claude/agents/orchestrate.md"])must(R(f).includes("review-design"),f+" lacks the agent");
const L=".skilled/skills/system-cli-orchestration/cli-claude-code/references/";
must(R(".skilled/bin/agent-mirror-crosswalk.md").includes("same "+w(agents)+" agents"),"crosswalk agent total");
for(const f of [".codex/README.md",".pi/README.md",".pi/SYNC.md",L+"agent-delegation.md",L+"claude-tools.md"]){must(new RegExp("\\b"+agents+" agents\\b","i").test(R(f))&&!/\b11 agents\b/i.test(R(f)),f+" agent total")}
const V=".skilled/skills/system-skilled-advisor/runtime/";
for(const f of [V+"scripts/command-bridges/command-bridges.generated.json",V+"lib/command-attach.ts"])for(const c of ["review:design","review:code"])must(R(f).includes(c),f+" lacks "+c);
for(const k of ["design","code"]){const s=fs.realpathSync(K+"review/"+k+".md");
for(const p of [".claude",".opencode"])must(fs.realpathSync(p+"/commands/review/"+k+".md")===s,p+" link of "+k);
for(const p of [".codex",".pi",".vibe"])must(fs.existsSync(p+"/prompts/review-"+k+".md"),p+" prompt of "+k)}
must(R(".claude/agents/review.md").includes("review-contract.md")&&R(".claude/agents/review-design.md").includes("review-contract.md"),"Claude agents lack the contract");
for(const p of [".codex/agents/review-design.toml",".pi/agents/review-design.md",".vibe/agents/review-design.toml"])must(fs.existsSync(p),"missing "+p);
const Q=".skilled/skills/system-spec-kit/runtime/cli/",H=".skilled/commands/doctor/scripts/";
for(const a of [[".skilled/bin/check-agent-mirror-sync.cjs","--all"],[".skilled/bin/sync-agent-roster.cjs","--check"],[Q+"codex/sync-agents.cjs","--check"],[Q+"pi/sync-agents-pi.cjs","--check"],[Q+"vibe/sync-agents-vibe.cjs","--check"],[Q+"codex/sync-prompts.cjs","--check"],[Q+"pi/sync-prompts-pi.cjs","--check"],[Q+"vibe/sync-prompts-vibe.cjs","--check"],[H+"command-catalog-mirror-check.cjs"],[H+"agent-roster-mirror-check.cjs"]]){const r=run(["node",...a]);must(r.s===0,a[0]+" "+r.o.slice(-400))}
doc(".claude/agents/review-design.md","agent");doc(".claude/agents/review.md","agent");
console.log("OK");
