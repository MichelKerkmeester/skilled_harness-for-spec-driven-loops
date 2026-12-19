import re,sys,subprocess
o,n=open(sys.argv[1]).read(),open(sys.argv[2]).read()
def fm(t): return t.split('\n---\n',1)[0] if t.startswith('---') else ''
def heads(t): return re.findall(r'^(#{1,4} .*)$',t,re.M)
def anchors(t): return re.findall(r'<a id="([^"]+)"',t)
def imp(t):
    m=re.search(r'> \[!IMPORTANT\][\s\S]*?\n\n',t); return m.group(0) if m else ''
def toks(t): return set(re.findall(r'`[^`]+`',t))
def nums(t): return set(re.findall(r'\b\d[\d.,]*\d\b|\b\d\b',t))
print('frontmatter same:',fm(o)==fm(n))
print('headings same:',heads(o)==heads(n), len(heads(o)),len(heads(n)))
print('anchors same:',anchors(o)==anchors(n))
print('important block same:',imp(o)==imp(n))
print('new code tokens:',sorted(toks(n)-toks(o))[:20])
print('dropped code tokens:',len(toks(o)-toks(n)), sorted(toks(o)-toks(n))[:25])
print('new numbers:',sorted(nums(n)-nums(o))[:20])
print('dropped numbers:',sorted(nums(o)-nums(n))[:25])
print('size:',len(o),len(n))
r=subprocess.run(['python3','/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py',sys.argv[2]],capture_output=True,text=True).stdout
print('\n'.join(l for l in r.splitlines() if 'oxford' not in l and ('hard' in l or 'ceiling' in l or 'soft' in l)))
