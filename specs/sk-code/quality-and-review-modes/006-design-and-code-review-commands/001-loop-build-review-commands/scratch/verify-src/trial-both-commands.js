const f="specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md";
must(fs.existsSync(f),"no trial record");
const X=id=>{const r=run(["opencode","session","export",id]);must(r.s===0,"export of "+id);return JSON.parse(r.t)};
const tools=s=>s.messages.flatMap(m=>m.type==="assistant"?(m.content||[]).filter(c=>c.type==="tool"):[]);
const read=(s,w)=>tools(s).some(x=>x.name==="read"&&x.state.status==="completed"&&String(x.state.input.path||x.state.input.filePath).endsWith(w)&&JSON.stringify(x.state).length>1000);
const files=s=>s.messages.flatMap(m=>m.snapshot&&m.snapshot.files||[]).map(x=>typeof x==="string"?x:x.path||x.file||JSON.stringify(x));
const last=s=>{const a=s.messages.filter(m=>m.type==="assistant").flatMap(m=>(m.content||[]).filter(c=>c.type==="text").map(c=>c.text));return a.length?a[a.length-1]:""};
const seen=new Set();
for(const k of ["design","code"])for(const c of ["with-folder","no-folder"]){const n=k+" "+c,l=R(f).split("\n").filter(x=>x.startsWith("PASS "+n));
must(l.length===1,"one PASS line for "+n);
const id=(l[0].match(/session=(ses_\w+)/)||[])[1];must(id&&!seen.has(id),"session id of "+n);seen.add(id);
const s=X(id),dir=s.info.location.directory;
const top=d=>{const r=run(["git","-C",d,"rev-parse","--path-format=absolute","--git-common-dir"]);must(r.s===0,d+" is no git repository");return fs.realpathSync(r.t.trim())};must(top(dir)!==top("."),n+" did not run in another repository");
must(s.info.outcome==="succeeded",n+" did not finish");
const u=(s.messages.find(m=>m.type==="user")||{}).text||"";
const body=R(".skilled/commands/review/"+k+".md").split(/^---$/m).slice(2).join("---").split("\n").map(x=>x.trim()).filter(x=>x&&!x.includes("$"));
must(body.length>20&&body.every(x=>u.includes(x)),n+" did not run the current command text");
must(/--spec-folder=(?!PATH)[\w.\/-]+/.test(u)===(c==="with-folder"),n+" spec folder argument");
const t=tools(s),subs=t.filter(x=>x.name==="subagent"),want=k==="design"?"review-design":"review";
must(!t.some(x=>/question/i.test(x.name)),n+" asked a question");
must(subs.every(x=>x.state.status==="completed"),n+" has an agent call that did not complete");const kid=x=>(JSON.stringify(x.state).match(/ses_\w+/g)||[]).find(y=>y!==id&&X(y).info.parentID===id);
const ri=subs.findIndex(x=>x.state.input.agent===want);must(ri>=0&&subs.filter(x=>x.state.input.agent===want).length===1,n+" did not start "+want+" once");
must(subs.length===(n==="design with-folder"?2:1),n+" started "+subs.length+" agents");
const cid=kid(subs[ri]);must(cid,n+" has no reviewer session");
const q=X(cid);must(q.info.outcome==="succeeded"&&q.info.location.directory===dir,n+" reviewer did not finish in that repository");
must(!tools(q).some(x=>/^(write|edit|patch|multiedit|subagent|question)$/i.test(x.name))&&files(q).length===0,n+" reviewer changed a file or started an agent");
must(read(q,"references/review-contract.md")&&(k==="code"||tools(q).some(x=>x.name==="read"&&x.state.status==="completed"&&JSON.stringify(x.state).length>1000&&/sk-code-frontend\/.+\.md$/.test(String(x.state.input.path||x.state.input.filePath)))),n+" reviewer did not read its rules");report(last(q),n+" reviewer");
const wr=t.filter(x=>/^(write|edit|patch|multiedit)$/i.test(x.name)&&x.state.status==="completed"),fl=[...new Set(files(s))];
if(c==="no-folder")must(wr.length===0&&fl.length===0,n+" wrote "+fl.join());
else{must(wr.length===1&&wr[0].name==="write",n+" did not write one report");const p=String(wr[0].state.input.path||wr[0].state.input.filePath);
const sf=u.match(/--spec-folder=(?!PATH)([\w.\/-]+)/)[1];must(path.dirname(path.resolve(dir,p))===path.resolve(dir,sf,"scratch")&&new RegExp("^review-"+k+"-\\d{4}-\\d{2}-\\d{2}(-\\d+)?\\.md$").test(path.basename(p)),n+" report path "+p);
must(fl.every(x=>p.endsWith(x)||x.endsWith(p)),n+" wrote another file");report(wr[0].state.input.content,n+" saved")}
if(n==="design with-folder"){const g=subs.findIndex(x=>x.state.input.agent==="general");must(/figma\.com\//.test(u)&&g>=0&&g<ri,"no Figma reader before the design reviewer");const gid=kid(subs[g]);must(gid,"no session of the Figma reader");const h=X(gid),ht=last(h);must(h.info.outcome==="succeeded"&&read(h,"mcp-figma/SKILL.md")&&files(h).length===0&&!tools(h).some(x=>/^(write|edit|patch|multiedit|subagent)$|question/i.test(x.name)),"the Figma reader did not finish, did not read the mcp-figma skill, asked, or changed a file");must(tools(h).some(x=>/code_mode|call_tool_chain|figma/i.test(x.name)&&/figma/i.test(x.name+JSON.stringify(x.state.input))||x.name==="shell"&&/(^|\n|;|&&)\s*figma-ds-cli\s+\w/.test(String(x.state.input.command))),"the Figma reader called neither Code Mode nor figma-ds-cli");const pr=String(subs[ri].state.input.prompt);must(ht.split("\n").some(x=>x.trim().length>15&&pr.includes(x.trim())),"the facts of the Figma reader did not reach the reviewer");must(/figma/i.test(wr[0].state.input.content),"the saved design report says nothing about Figma")}
}
console.log("OK");
