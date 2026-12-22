// Usage: CLI_BIN=<path> node run.cjs <claude|opencode> <tag> [extra flags...]
const {spawn}=require('child_process'),fs=require('fs');
const [cli,tag,...extra]=process.argv.slice(2);
const root=__dirname+'/'+tag; fs.rmSync(root,{recursive:true,force:true});
const home=root+'/home',work=root+'/work'; for(const d of [work,home+'/cfg'])fs.mkdirSync(d,{recursive:true});
fs.writeFileSync(work+'/dot.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64'));
const srv=spawn(process.execPath,[__dirname+'/server.cjs'],{env:{WORK:work,REQLOG:root+'/requests.jsonl',PORTFILE:root+'/port'},stdio:'inherit'});
(async()=>{
 while(!fs.existsSync(root+'/port'))await new Promise(r=>setTimeout(r,100));
 const base='http://127.0.0.1:'+fs.readFileSync(root+'/port','utf8');
 const env={HOME:home,PATH:'/usr/bin:/bin',TMPDIR:root,XDG_CONFIG_HOME:home+'/c',XDG_DATA_HOME:home+'/d',XDG_STATE_HOME:home+'/s',XDG_CACHE_HOME:home+'/k'};
 let args;
 if(cli==='claude'){
  Object.assign(env,{CLAUDE_CONFIG_DIR:home+'/cfg',ANTHROPIC_BASE_URL:base,ANTHROPIC_API_KEY:'sk-ant-fake',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',DISABLE_AUTOUPDATER:'1'});
  args=[...(process.env.NOBARE?[]:['--bare']),'-p','do the sample','--model','claude-sonnet-5-6','--permission-mode','acceptEdits','--allowedTools','Bash(echo *)','Bash(seq *)','Bash(sleep *)','Read','Edit','Write','TaskCreate','TodoWrite','--tools','Bash,Read,Edit,Write,TaskCreate,TaskUpdate,TodoWrite','--output-format','stream-json','--verbose','--disallowedTools','AskUserQuestion','--effort','medium',...extra];
 }else{
  env.OPENCODE_CONFIG_CONTENT=JSON.stringify({autoupdate:false,share:'disabled',providers:{fake:{package:'@ai-sdk/openai-compatible',name:'fake',settings:{baseURL:base+'/v1',apiKey:'fake'},models:{m:{name:'m',capabilities:{tools:true,input:['text','image'],output:['text']},limit:{context:100000,output:8000},cost:{input:1,output:2}}}}}});
  env.OPENCODE_DISABLE_AUTOUPDATE='1'; env.OPENCODE_DISABLE_MODELS_FETCH='1';
  args=['run','--standalone','-m','fake/m','--format','json','--auto',...extra,'do the sample'];
 }
 const out=fs.createWriteStream(root+'/stdout.jsonl'),arr=fs.createWriteStream(root+'/arrival.tsv'),err=fs.createWriteStream(root+'/stderr.txt');
 const t0=Date.now(); let buf='';
 const p=spawn(fs.realpathSync(process.env.CLI_BIN),args,{cwd:work,env,stdio:['ignore','pipe','pipe']});
 p.stdout.on('data',d=>{out.write(d);buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i);buf=buf.slice(i+1);let j={};try{j=JSON.parse(l)}catch{}arr.write(`${Date.now()-t0}\t${j.type}\t${j.subtype||j.part?.tool||j.event?.type||''}\t${Buffer.byteLength(l)}\n`);}});
 p.stderr.pipe(err);
 const killer=setTimeout(()=>p.kill('SIGKILL'),90000);
 p.on('exit',(c,s)=>{clearTimeout(killer);console.log('exit',c,s,'ms',Date.now()-t0);setTimeout(()=>{srv.kill();out.end();arr.end();},500);});
})();
