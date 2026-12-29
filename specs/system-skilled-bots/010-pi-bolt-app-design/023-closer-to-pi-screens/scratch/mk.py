#!/usr/bin/env python3
"""mk.py <file.mk> ... : checks a mockup, writes .ans and .png beside it.
First line: cols rows. Then one line per terminal row.
[[style|text]] colours text. ' >> ' pushes the rest to the right edge. A line may start with a command:
%rule style      a full-width rule        %fill      blank rows until the file has its full height
[[style|<fill>]]  a ground that runs to one cell before the right edge (for changed code rows)
%band style|row  the row on a full-width ground
Styles, joined by '+': an ink name below, bold, italic, on-<ink> for a ground, or #hex / on-#hex."""
import sys,re,os,subprocess,unicodedata
INK=dict(text='#f0f0f0',dim='#a1a09f',faint='#a1a09f',subtle='#666464',accent='#a5d5fe',amber='#eab308',error='#ff8272',needs='#fefdc2',working='#a5d5fe',done='#b4fa72',rule='#3f3f46',band='#221f1e',select='#2a2726',keyword='#66d9ef',literal='#e6db74',code='#f8f8f2',added='#b4fa72',removed='#ff8272',add_row='#2c341f',add_gutter='#212418',add_word='#475c2f',del_row='#37221f',del_gutter='#271a18',del_word='#5f352f')
def rgb(n):
    n=INK.get(n,n)
    if not re.fullmatch('#[0-9a-fA-F]{6}',n): raise ValueError('unknown ink '+n)
    return ';'.join(str(int(n[i:i+2],16)) for i in (1,3,5))
def sgr(style):
    o=[]
    for s in filter(None,style.split('+')):
        o.append({'bold':'1','italic':'3'}.get(s) or ('48;2;'+rgb(s[3:]) if s.startswith('on-') else '38;2;'+rgb(s)))
    return ';'.join(o)
def width(t): return sum(2 if unicodedata.east_asian_width(c) in 'WF' else 0 if unicodedata.combining(c) else 1 for c in t)
def cells(row,ground=''):
    out=[];p=0
    for m in re.finditer(r'\[\[([^|\]]*)\|(.*?)\]\](?!\])',row):
        out.append((ground,row[p:m.start()]));out.append((ground+'+'+m[1],m[2]));p=m.end()
    out.append((ground,row[p:]));return [x for x in out if x[1]]
def line(row,cols,ground=''):
    if row.startswith('%rule'): return [(row[5:].strip() or 'rule','─'*cols)]
    if row.startswith('%band'):
        st,row=row[5:].strip().split('|',1);ground='on-'+st
    l,sep,r=row.partition(' >> ')
    a=cells(l,ground);b=cells(r,ground) if sep else []
    if any(t=='<fill>' for _,t in a):
        used=sum(width(t) for _,t in a if t!='<fill>');a=[(s,' '*(cols-1-used)) if t=='<fill>' else (s,t) for s,t in a]
    n=sum(width(t) for _,t in a+b)
    if n>cols: raise ValueError(f'{n} cells in a row of {cols}: {row}')
    return a+[(ground,' '*(cols-n))]+b
def build(path):
    raw=open(path).read().rstrip('\n').split('\n');cols,rows=map(int,raw[0].split());body=raw[1:]
    if '%fill' in body:
        i=body.index('%fill');body=body[:i]+['']*(rows-len(body)+1)+body[i+1:]
    if len(body)!=rows: raise ValueError(f'{len(body)} rows, must be {rows}')
    b=path[:-3]
    with open(b+'.ans','w') as f: f.write('\n'.join(''.join('\x1b[0;'+(sgr(s) or '39')+'m'+t for s,t in line(r,cols))+'\x1b[0m' for r in body)+'\n')
    with open(b+'.txt','w') as f: f.write('\n'.join(''.join(t for _,t in line(r,cols)).rstrip() for r in body)+'\ncursor 0 0 0\n')
    subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'render_wide.py'),b+'.ans',b+'.png'],check=True)
bad=0
for p in sys.argv[1:]:
    try: build(p);print('ok',p)
    except Exception as e: bad=1;print('FAIL',p,e)
sys.exit(bad)
