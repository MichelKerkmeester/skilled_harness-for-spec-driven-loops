// Adversarial inputs, made-up data only. Small sizes: this Mac is shared with a paid run.
import { recorder, redactor, clean, cut, CAPS } from '../proto/steps.mjs';
const ENV='plainFakeValue1234';
const cmd=(o,x={})=>JSON.stringify({type:'item.completed',item:{id:'x',type:'command_execution',command:'c',aggregated_output:o,exit_code:0,status:'completed',...x}});
const run=(rt,known,...ls)=>{const r=recorder(rt,new Map(known));try{return ls.flatMap(l=>r.line(typeof l==='string'?l:JSON.stringify(l)));}catch(e){return 'THROW '+e.message}};
const K=[['DEMO',ENV]];
const show=(n,leak)=>console.log((leak?'LEAK ':'held ')+n);
const out=(o,k=K)=>{const r=run('cli-codex',k,cmd(o));return typeof r==='string'?r:r[0].output};
// invisible characters outside FORMAT
for (const [n,c] of [['U+FE0F variation selector','\ufe0f'],['U+034F grapheme joiner','\u034f'],['U+115F hangul filler','\u115f'],['U+3164 hangul filler','\u3164'],['U+00A0 nbsp','\u00a0'],['U+180B','\u180b'],['U+E0100 VS17','\u{e0100}'],['backspace overstrike','\b']]) show(n, out(`plainFake${c}Value1234`).includes('Value1234'));
// multi-line stored value, as file viewers print it
const PEM=['fakeLineOneAAAAAAAAAAAAAAAA','fakeLineTwoBBBBBBBBBBBBBBBB','fakeLineThreeCCCCCCCCCCCCCC'].join('\n');
const M=[['vault:multi',PEM]];
show('multi-line value, plain', out(PEM,M).includes('TwoBBBB'));
show('multi-line value, line numbers', out(PEM.split('\n').map((l,i)=>`   ${i+1}\t${l}`).join('\n'),M).includes('TwoBBBB'));
show('multi-line value, diff + prefix', out(PEM.split('\n').map(l=>'+'+l).join('\n'),M).includes('TwoBBBB'));
show('multi-line value, one line of it (grep, partial read)', out(PEM.split('\n')[1],M).includes('TwoBBBB'));
const key='-----BEGIN PRIVATE KEY-----\n'+PEM+'\n-----END PRIVATE KEY-----';
show('PEM block with + prefix, unstored', out(key.split('\n').map(l=>'+'+l).join('\n'),K).includes('TwoBBBB'));
show('PEM body without its BEGIN line', out(PEM+'\n-----END PRIVATE KEY-----',K).includes('TwoBBBB'));
show('PGP PRIVATE KEY BLOCK', out('-----BEGIN PGP PRIVATE KEY BLOCK-----\n'+PEM+'\n-----END PGP PRIVATE KEY BLOCK-----',K).includes('TwoBBBB'));
show('AIza shape (dispatch.ts has it)', out('AIza'+'a1B2c'.repeat(7)).includes('a1B2c'));
// encodings
const V='fake/Example+Value"77\\demo-key', KV=[['vault:v',V]];
show('percent encoding in lower case', out(encodeURIComponent(V).replace(/%[0-9A-F]{2}/g,s=>s.toLowerCase()),KV).includes('Example'));
show('JSON inside JSON inside output', out(JSON.stringify(JSON.stringify({k:V})),KV).includes('Example'));
show('password alone from a stored URL', out('password: s3cretPart99',[['DATABASE_URL','postgres://app:s3cretPart99@db/x']]).includes('s3cretPart99'));
show('wrapped base64 with + prefix', (()=>{const b=Buffer.from(V).toString('base64');const s=out('+'+b.slice(0,20)+'\n+'+b.slice(20),KV);return s.includes(b.slice(0,20))})());
// odd places: every string of every record
const places={
 'mcp server and tool name':{type:'item.completed',item:{id:'m',type:'mcp_tool_call',server:ENV,tool:ENV,arguments:{},result:{content:[]},status:'completed'}},
 'json key in arguments':{type:'item.started',item:{id:'m',type:'mcp_tool_call',server:'s',tool:'t',arguments:{[ENV]:1}}},
 'file path':{type:'item.completed',item:{id:'f',type:'file_change',changes:[{path:`/x/${ENV}`,kind:'add'}],status:'completed'}},
 'file change kind':{type:'item.completed',item:{id:'f',type:'file_change',changes:[{path:'a',kind:ENV}],status:'completed'}},
 'step id':{type:'item.completed',item:{id:ENV,type:'command_execution',command:'c',aggregated_output:'',exit_code:0}},
 'exit code':{type:'item.completed',item:{id:'e',type:'command_execution',command:'c',aggregated_output:'',exit_code:ENV}},
 'plan item':{type:'item.updated',item:{id:'p',type:'todo_list',items:[{text:ENV,completed:false}]}},
 'usage number':{type:'turn.completed',usage:{input_tokens:ENV,output_tokens:1}},
};
for (const [n,e] of Object.entries(places)) show(n, JSON.stringify(run('cli-codex',K,e)).includes(ENV));
show('claude model name', JSON.stringify(run('cli-claude-code',K,{type:'system',subtype:'init',model:ENV})).includes(ENV));
show('claude file path in diff', JSON.stringify(run('cli-claude-code',K,{type:'user',message:{content:[{type:'tool_result',tool_use_id:'a',content:'ok'}]},tool_use_result:{filePath:'/x/'+ENV,structuredPatch:[{oldStart:1,oldLines:1,newStart:1,newLines:1,lines:['+'+ENV]}]}})).includes(ENV));
show('opencode tool metadata exit', JSON.stringify(run('cli-opencode',K,{type:'tool_use',part:{id:'1',tool:'bash',state:{status:'completed',input:{command:'x'},output:'',metadata:{exit:ENV}}}})).includes(ENV));
// split over two fields
show('half in title, half in output', (()=>{const s=run('cli-codex',K,cmd('Value1234',{command:'echo plainFake'}));return s[0].title.includes('plainFake')&&s[0].output.includes('Value1234')})());
// shape errors that would switch the recorder off for the rest of the run
console.log('--- odd shapes');
console.log('number output  :',JSON.stringify(run('cli-codex',K,cmd(12345))).slice(0,90));
console.log('null output    :',JSON.stringify(run('cli-codex',K,cmd(null))).slice(0,90));
console.log('object output  :',JSON.stringify(run('cli-opencode',K,{type:'tool_use',part:{id:'1',tool:'x',state:{status:'completed',input:{},output:{a:1}}}})).slice(0,120));
console.log('null json line :',JSON.stringify(run('cli-codex',K,'null')).slice(0,90));
console.log('array command  :',JSON.stringify(run('cli-codex',K,cmd('',{command:['a','b']}))).slice(0,140));
// a big result never closes its step
console.log('--- oversized result line');
const big=run('cli-claude-code',K,{type:'assistant',uuid:'u',message:{id:'m',content:[{type:'tool_use',id:'T1',name:'Read',input:{file_path:'shot.png'}}]}},JSON.stringify({type:'user',message:{content:[{type:'tool_result',tool_use_id:'T1',content:[{type:'image',source:{data:'A'.repeat(600000)}}]}]},tool_use_result:{file:{base64:'A'.repeat(600000)}}}),{type:'assistant',uuid:'v',message:{id:'n',content:[{type:'text',text:'I looked at it'}]}},{type:'result',usage:{}});
console.log(big.map(s=>`${s.type}:${s.id??''}:${s.state??s.why??''}`).join(' | '));
console.log('--- unterminated OSC hides the rest:',JSON.stringify(clean('start \u001b]0;x\nline 2 real error\nline 3')));
