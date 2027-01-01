const D=".skilled/commands/review/",A=D+"assets/",Y={};
for(const k of ["design","code"]){const c=D+k+".md",pr=A+"review-"+k+"-presentation.txt",y=A+"review-"+k+".yaml";
for(const x of [c,pr,y])must(fs.existsSync(x),"missing "+x);
must(new RegExp("^# /review:"+k+"$","m").test(R(c)),c+" title");
must(R(c).includes("review-"+k+"-presentation.txt")&&R(c).includes("review-"+k+".yaml"),c+" does not name its assets");
for(const w of ["review-contract.md","check-review-final-line.js","check-review-findings.js"])must(R(y).includes(w),y+" lacks "+w);
const r=run(["python3","-c","import yaml,sys,json;print(json.dumps(yaml.safe_load(open(sys.argv[1])),default=str))",y]);
must(r.s===0,y+" does not parse");
Y[k]=JSON.parse(r.t).agents;must(Array.isArray(Y[k]),y+" has no agents list");
doc(c,"command")}
const d=Y.design,e=Y.code;
must(d.length===2&&d[0].id==="figma_reader"&&d[0].agent==="general-purpose"&&d[0].transport==="mcp-figma"&&d[0].access==="read_only"&&d[0].opencode_agent==="general"&&/figma/i.test(d[0].starts_when)&&/link/i.test(d[0].starts_when)&&!/\b(never|not|no|none|without|unless|absent|missing|lacks?)\b/i.test(d[0].starts_when),"the first agent of /review:design is not the read-only Figma reader");
must(d[1].id==="reviewer"&&d[1].agent==="review-design"&&d[1].access==="read_only","the reviewer of /review:design");
must(e.length===1&&e[0].agent==="review"&&e[0].access==="read_only","/review:code does not start exactly one review agent");
must(R(D+"design.md").includes("mcp-figma")&&R(A+"review-design.yaml").includes("sk-code-frontend"),"design command lacks mcp-figma or sk-code-frontend");
for(const x of [D+"code.md",A+"review-code.yaml",A+"review-code-presentation.txt"])must(!/figma/i.test(R(x)),x+" has Figma work");
const fam=JSON.stringify(JSON.parse(R(".skilled/skills/sk-doc/sk-create-command/assets/command-contract.json")).families.review||{}); for(const w of ["commands/review/","review-design.yaml","review-code.yaml"])must(fam.includes(w),"command contract entry lacks "+w);
must(run(["node",".skilled/skills/system-spec-kit/runtime/cli/codex/generate-command-routers.cjs","--check"]).s===0,"router check");
console.log("OK");
