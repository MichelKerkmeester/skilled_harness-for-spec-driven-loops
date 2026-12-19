import re,subprocess,sys,glob
R='/Users/michelkerkmeester/MEGA/Development/Skilled'
files=[l.strip() for f in sorted([g for g in glob.glob('/private/tmp/claude-501/s/721252206060/scratchpad/rw/hb_*') if '.' not in g.split('/')[-1]]) for l in open(f) if l.strip()]
def heads(t): return re.findall(r'^(#{1,6} .*)$',t,re.M)
def anchors(t): return re.findall(r'<a id="([^"]+)"',t)
def toks(t): return set(re.findall(r'`[^`]+`',t))
def nums(t): return set(re.findall(r'\b\d[\d.,]*\d\b',t))
bad=0
for f in files:
    new=open(f'{R}/{f}').read()
    old=subprocess.run(['git','-C',R,'show',f'HEAD:{f}'],capture_output=True,text=True).stdout
    changed= old!=new
    h=heads(old)==heads(new); a=anchors(old)==anchors(new)
    nt=sorted(toks(new)-toks(old)); nn=sorted(nums(new)-nums(old))
    r=subprocess.run(['python3',f'{R}/.skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py',f'{R}/{f}'],capture_output=True,text=True).stdout
    hb=int(re.search(r'hard blockers:\s+(\d+)',r).group(1)); ce=int(re.search(r'ceiling:\s+(\d+)',r).group(1))
    v=subprocess.run(['python3',f'{R}/.skilled/skills/sk-doc/shared/scripts/validate_document.py',f'{R}/{f}'],capture_output=True,text=True).stdout
    valid='VALID' in v and 'INVALID' not in v
    ok= changed and h and a and hb==0 and ce>=85 and valid
    bad+= not ok
    flag='OK ' if ok else 'XX '
    extra=[]
    if not changed: extra.append('UNCHANGED')
    if not h: extra.append('HEADINGS')
    if not a: extra.append('ANCHORS')
    if nt: extra.append(f'newtok={nt[:4]}')
    if nn: extra.append(f'newnum={nn[:4]}')
    if not valid: extra.append('INVALID')
    print(f'{flag}{f} hvr={ce}/hb{hb} '+' '.join(extra))
print('failing:',bad,'of',len(files))
