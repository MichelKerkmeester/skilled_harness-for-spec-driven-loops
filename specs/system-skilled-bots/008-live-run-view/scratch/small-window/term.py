"""Cell grids for the page: real captures from .ans files, and mockups written with tags. Every row is width-checked."""
import re,html,unicodedata
INK={(240,240,240):'t',(172,172,172):'d',(143,143,143):'f',(215,119,87):'o',(250,204,21):'y',(16,185,129):'g',(255,101,104):'r',(239,68,68):'R',(63,63,70):'u',(68,147,248):'a',(234,179,8):'s',(134,239,172):'G',(129,184,139):'G',(31,31,31):'k'}
BG={(42,39,38):'sel',(33,30,29):'cs',(58,42,36):'q',(55,55,55):'c',(240,240,240):'v',(31,31,31):'',(34,26,26):'es'}
def cw(c): return 0 if unicodedata.combining(c) or c=='\u200b' else 2 if unicodedata.east_asian_width(c) in 'WF' else 1
def width(s): return sum(map(cw,s))
class Bad(Exception): pass
def cells_tagged(row,cols,where=''):
    """'<o>?</> name\\tright' -> cells; one tab fills to the width."""
    out=[];st=[];tab=None
    for m in re.finditer(r'<(/|[A-Za-z ]+)>|(\t)|(.)',row):
        if m[1]=='/': st.pop()
        elif m[1]: st.append(m[1])
        elif m[2]:
            if tab is not None: raise Bad(where+' two tabs')
            tab=(len(out),' '.join(st))
        else: out.append((m[3],' '.join(st)))
    if st: raise Bad(f'{where} open tag {row!r}')
    n=sum(cw(c) for c,_ in out)
    if n>cols: raise Bad(f'{where} {n}>{cols}: {row!r}')
    i,k=tab if tab else (len(out),'')
    return out[:i]+[(' ',k)]*(cols-n)+out[i:]
def check(cells,cols,where):
    n=sum(cw(c) for c,_ in cells)
    if n!=cols: raise Bad(f'{where}: {n} != {cols}')
def mock(cols,rows,text,name=''):
    if len(text)>rows: raise Bad(f'{name}: {len(text)} rows > {rows}')
    g=[cells_tagged(r,cols,f'{name} row {i+1}') for i,r in enumerate(text)]
    g+=[cells_tagged('',cols)]*(rows-len(g))
    for i,r in enumerate(g): check(r,cols,f'{name} row {i+1}')
    return g
def cells_ans(line,cols,state):
    out=[]
    for m in re.finditer(r'\x1b\[([0-9;]*)m|(.)',line):
        if m[2]:
            fg,bg,b,rv=state['fg'],state['bg'],state['b'],state['rv']
            k=[]
            if rv: k=['v']
            else:
                if fg and fg!='t': k.append(fg)
                if bg: k.append(bg)
            if b:k.append('b')
            out.append((m[2],' '.join(k)));continue
        p=[int(x or 0) for x in m[1].split(';')];i=0
        while i<len(p):
            x=p[i]
            if x==0: state.update(fg='',bg='',b=0,rv=0)
            elif x==1: state['b']=1
            elif x==7: state['rv']=1
            elif x==22: state['b']=0
            elif x==27: state['rv']=0
            elif x==39: state['fg']=''
            elif x==49: state['bg']=''
            elif x in(38,48) and p[i+1]==2:
                c=tuple(p[i+2:i+5]);T=INK if x==38 else BG
                if c not in T: raise Bad(f'colour {c}')
                state['fg' if x==38 else 'bg']=T[c];i+=4
            i+=1
    n=sum(cw(c) for c,_ in out)
    if n>cols: raise Bad(f'capture {n}>{cols}')
    return out+[(' ','')]*(cols-n)
def cap(path):
    m=re.search(r'-(\d+)x(\d+)\.ans$',path);cols,rows=int(m[1]),int(m[2])
    st=dict(fg='',bg='',b=0,rv=0)
    L=open(path).read().split('\n')[:rows]
    g=[cells_ans(l,cols,st) for l in L]
    return g+[[(' ','')]*cols]*(rows-len(g))
def plain(g): return '\n'.join(''.join(c for c,_ in r).rstrip() for r in g)
def to_html(g):
    """One div per row, one span per style run. Non-ASCII glyphs get a fixed-width box so any font keeps the grid."""
    o=[]
    for r in g:
        s='';i=0
        while i<len(r):
            j=i;k=r[i][1]
            while j<len(r) and r[j][1]==k:j+=1
            run=''.join(c for c,_ in r[i:j]);h=''
            for m in re.finditer(r'(─+)|([^\x00-\x7f])|([\x00-\x7f]+)',run):
                if m[1]: h+=f'<i style="width:{len(m[1])}ch">{m[1]}</i>'
                elif m[2]: h+=f'<i style="width:{cw(m[2])}ch">{m[2]}</i>' if cw(m[2])!=1 else f'<i>{m[2]}</i>'
                else: h+=html.escape(m[3])
            s+=f'<span class="{k}">{h}</span>' if k else h
            i=j
        o.append(f'<div>{s}</div>')
    return ''.join(o)
# layout helpers for mockups (tagged strings)
def vis(s): return width(re.sub(r'<(/|[A-Za-z ]+)>','',s))
def pad(s,n):
    if '\t' in s:
        k=n-vis(s.replace('\t',''))
        if k<0: raise Bad(f'pad {k}: {s!r}')
        return s.replace('\t',' '*k)
    if vis(s)>n: raise Bad(f'pad {vis(s)}>{n}: {s!r}')
    return s+' '*(n-vis(s))
def side(left,right,lw,cols):
    """left column lw wide, rule, right."""
    n=max(len(left),len(right));out=[]
    for i in range(n):
        l=left[i] if i<len(left) else '';r=right[i] if i<len(right) else ''
        out.append(pad(l,lw)+'<u>│</>'+pad(r,cols-lw-1))
    return out
def card(title,rows,w,right='',color='o'):
    """rows: tagged strings for the w-4 inner columns; 'SEP' draws a rule."""
    t=f' {title} ';r=f' {right} ' if right else ''
    out=[f'<cs><{color}>┌─{t}'+'─'*(w-3-width(t)-width(r))+f'{r}┐</></>']
    for x in rows:
        if x=='SEP': out.append(f'<cs><{color}>├'+'─'*(w-2)+'┤</></>')
        else: out.append(f'<cs><{color}>│</> '+pad(x,w-4)+f' <{color}>│</></>')
    return out+[f'<cs><{color}>└'+'─'*(w-2)+'┘</></>']
