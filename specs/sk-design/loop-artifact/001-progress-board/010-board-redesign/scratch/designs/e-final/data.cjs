// Turns the sample of the board into draft data with order, workers and history.
const fs=require('fs');const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const after={'001/002':['001/001'],'001/003':['001/001'],'001/004':['001/002','001/003'],'002/001':['001/004'],'002/002':['001/004'],'002/003':['002/002'],'002/004':['002/002'],'002/005':['002/003'],'002/006':['002/001','002/005'],'003/001':['002/001'],'003/002':['003/001'],'003/003':['003/001'],'003/004':['003/001'],'003/005':['003/002'],'004/001':['002/003'],'004/002':['004/001'],'004/003':['004/001'],'004/004':['004/001'],'005/001':['001/004'],'005/002':['005/001'],'005/003':['005/001','003/003'],'005/004':['005/003'],'005/005':['005/004'],'006/001':['002/003'],'006/002':['006/001'],'006/003':['006/002','004/003'],'007/001':['005/005','006/003'],'007/002':['007/001'],'007/003':['007/002']};
const run=(model,effort,cli,role,on)=>({model,effort,cli,role,on});
const who={'002/004':[run('DeepSeek Flash 1214','high','OpenCode','Builds',true)],'002/005':[run('Mistral 5 Flash','max','Vibe','Builds',true),run('Opus 5.6','medium','Claude Code','Reviews',false)],'003/002':[run('DeepSeek Flash 1214','high','OpenCode','Builds',true)],'003/003':[run('Mistral 5 Flash','high','Vibe','Builds',false)]};
const events=[];const before=(at,m)=>new Date(Date.parse(at+'Z')-m*6e4).toISOString().slice(0,16);
for(const g of d.groups)for(const i of g.items){i.after=after[i.id]||[];i.agents=who[i.id]||[];
 if(i.state==='open')i.note='';
 if(i.state==='done')events.push({at:before(i.at,45),id:i.id,to:'running'},{at:i.at,id:i.id,to:'done'});
 if(i.state==='running')events.push({at:i.at,id:i.id,to:'running'});
 if(i.state==='review')events.push({at:before(i.at,190),id:i.id,to:'running'},{at:before(i.at,20),id:i.id,to:'review'},{at:i.at,id:i.id,to:'trouble',why:i.flag});}
events.sort((a,b)=>a.at<b.at?-1:1);d.events=events;process.stdout.write(JSON.stringify(d).replace(/</g,'\\u003c'));
