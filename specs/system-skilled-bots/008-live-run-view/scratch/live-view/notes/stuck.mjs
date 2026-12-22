import { createStuckJudge } from '../../../../../../.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts';
const j=(...e)=>{const s=createStuckJudge(3);return JSON.stringify(s.feed(e.map(x=>JSON.stringify(x)).join('\n')+'\n'))};
const cmd={type:'item.completed',item:{id:'1',type:'command_execution',command:'x',aggregated_output:'boom',exit_code:1,status:'failed'}};
const warn={type:'item.completed',item:{id:'2',type:'error',message:'same warning'}};
console.log('codex same failing command x3:',j(cmd,cmd,cmd)); console.log('codex same non-fatal warning x3:',j(warn,warn,warn));
