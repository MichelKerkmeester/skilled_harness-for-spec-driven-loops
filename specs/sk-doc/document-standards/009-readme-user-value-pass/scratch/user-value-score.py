import glob,re,subprocess,os
files=sorted(set(glob.glob('.skilled/skills/*/README.md')+glob.glob('.skilled/skills/*/*/README.md')+glob.glob('.skilled/hooks/*/README.md')+[f'.{r}/README.md' for r in ['claude','codex','opencode','pi']]+['INSTALL-SKILLED.md','.skilled/hooks/README.md','CONTRIBUTING.md','SECURITY.md']))
files=[f for f in files if os.path.exists(f) and not re.search(r'/(benchmark|changelog|feature-catalog|manual-testing-playbook|references|assets|scripts|runtime|shared|tests?|node_modules|templates)/',f)]
rows=[]
for f in files:
    t=open(f).read()
    body=re.sub(r'```[\s\S]*?```','',t); body=re.sub(r'^---[\s\S]*?\n---\n','',body)
    words=len(re.findall(r'[A-Za-z]+',body)) or 1
    ticks=len(re.findall(r'`[^`]+`',body))
    head='\n'.join(body.split('\n')[:60])
    you=len(re.findall(r'\byou(r)?\b',body,re.I))
    uv=len(re.findall(r'\b(use it (when|for|to)|when you|use case|so you|lets you|helps you|you can)\b',head,re.I))
    r=subprocess.run(['python3','.skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py',f],capture_output=True,text=True).stdout
    m=re.search(r'ceiling:\s+(\d+)',r); hb=re.search(r'hard blockers:\s+(\d+)',r)
    ceil=int(m.group(1)) if m else -1
    dens=ticks*100/words
    score=dens*2 + (0 if uv else 15) + max(0,(90-ceil))/2 + (10 if you*1000/words<3 else 0)
    rows.append((round(score,1),f,words,round(dens,1),uv,round(you*1000/words,1),ceil,hb.group(1) if hb else '?'))
rows.sort(reverse=True)
print('score | file | words | ticks/100w | value-lines-in-opening | you/1000w | hvr | hard')
for r in rows: print(' | '.join(map(str,r)))
