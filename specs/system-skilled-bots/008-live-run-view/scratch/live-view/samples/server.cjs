// Fake model server on 127.0.0.1: scripted tool calls, no model behind it.
const http=require('http'),fs=require('fs');
const W=process.env.WORK; let nA=0,nO=0;
const log=(o)=>fs.appendFileSync(process.env.REQLOG,JSON.stringify(o)+'\n');
const F=W+'/notes.txt';
const A=[
 [['Write',{file_path:F,content:'alpha\nbeta\ngamma\n'}],['Bash',{command:'echo boom; false',description:'fail on purpose'}]],
 [['Edit',{file_path:F,old_string:'beta',new_string:'BETA'}],['Bash',{command:'seq 1 12000',description:'long output'}],['Read',{file_path:W+'/dot.png'}]],
 [['TaskCreate',{subject:'Sample task',description:'made up'}],['TodoWrite',{todos:[{content:'Sample step',status:'in_progress',activeForm:'Doing sample step'}]}],['Bash',{command:'curl https://example.invalid',description:'not allowed'}]],
 [['Bash',{command:'sleep 9; echo end',description:'slow'}]],
];
const O=[
 [['write',{filePath:F,path:F,content:'alpha\nbeta\ngamma\n'}],['shell',{command:'echo boom; exit 3',description:'fail on purpose'}]],
 [['edit',{filePath:F,path:F,oldString:'beta',newString:'BETA'}],['shell',{command:'seq 1 12000',description:'long output'}],['read',{filePath:W+'/dot.png',path:W+'/dot.png'}]],
 [['todowrite',{todos:[{id:'1',content:'Sample step',status:'in_progress',priority:'medium'}]}],['edit',{filePath:F,path:F,oldString:'zzz-missing',newString:'x'}]],
 [['shell',{command:'sleep 9; echo end',description:'slow'}]],
];
http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{
 let j={};try{j=JSON.parse(b)}catch{}
 const url=q.url.split('?')[0];
 if(url.endsWith('/v1/messages')){
  const tools=(j.tools||[]).map(t=>t.name);
  const main=tools.length>0; const i=main?nA++:-1;
  log({api:'anthropic',url,model:j.model,thinking:j.thinking,output_config:j.output_config,stream:j.stream,beta:q.headers['anthropic-beta'],tools});
  r.writeHead(200,{'content-type':'text/event-stream'});
  const ev=(t,d)=>r.write(`event: ${t}\ndata: ${JSON.stringify({type:t,...d})}\n\n`);
  ev('message_start',{message:{id:'msg_fake_'+(i+1),type:'message',role:'assistant',model:j.model,content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:100,output_tokens:1,cache_read_input_tokens:0,cache_creation_input_tokens:0}}});
  let k=0;const blk=(start,deltas)=>{ev('content_block_start',{index:k,content_block:start});deltas.forEach(d=>ev('content_block_delta',{index:k,delta:d}));ev('content_block_stop',{index:k});k++;};
  const calls=main?(A[i]||[]):[];
  if(main){const sum=j.thinking&&j.thinking.display==='summarized';
   blk({type:'thinking',thinking:'',signature:''},[{type:'thinking_delta',thinking:sum?'Invented summary: I should edit the file.':''},{type:'signature_delta',signature:'FAKESIGNATURE=='}]);}
  blk({type:'text',text:''},[{type:'text_delta',text:calls.length?'Working on ':'All '},{type:'text_delta',text:calls.length?'the sample.':'done.'}]);
  calls.forEach(([n,inp],c)=>blk({type:'tool_use',id:`toolu_fake_${i}_${c}`,name:n,input:{}},[{type:'input_json_delta',partial_json:JSON.stringify(inp)}]));
  ev('message_delta',{delta:{stop_reason:calls.length?'tool_use':'end_turn',stop_sequence:null},usage:{output_tokens:42}});ev('message_stop',{});r.end();return;
 }
 if(url.endsWith('/chat/completions')){
  const tools=(j.tools||[]).map(t=>t.function&&t.function.name);
  const main=tools.length>0; const i=main?nO++:-1;
  log({api:'openai',url,model:j.model,reasoning_effort:j.reasoning_effort,stream:j.stream,tools});
  r.writeHead(200,{'content-type':'text/event-stream'});
  const ch=(delta,finish,usage)=>r.write('data: '+JSON.stringify({id:'c'+i,object:'chat.completion.chunk',created:1,model:j.model,choices:[{index:0,delta,finish_reason:finish||null}],...(usage?{usage}:{})})+'\n\n');
  const calls=main?(O[i]||[]):[];
  if(main)ch({role:'assistant',reasoning_content:'Invented reasoning: I should edit the file.'});
  ch({content:calls.length?'Working on the sample.':'All done.'});
  if(calls.length)ch({tool_calls:calls.map(([n,a],c)=>({index:c,id:`call_fake_${i}_${c}`,type:'function',function:{name:n,arguments:JSON.stringify(a)}}))});
  ch({},calls.length?'tool_calls':'stop',{prompt_tokens:100,completion_tokens:42,total_tokens:142,completion_tokens_details:{reasoning_tokens:7}});
  r.end('data: [DONE]\n\n');return;
 }
 log({other:q.method+' '+url}); r.writeHead(404);r.end('{}');
});}).listen(0,'127.0.0.1',function(){fs.writeFileSync(process.env.PORTFILE,String(this.address().port))});
