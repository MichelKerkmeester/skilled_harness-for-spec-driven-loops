import sys, os
OR='\x1b[38;2;217;119;87m'; RD='\x1b[38;2;232;90;90m'; YL='\x1b[38;2;230;190;60m'; DM='\x1b[38;2;140;140;140m'; WH='\x1b[38;2;235;235;235m'; BD='\x1b[1m'; RV='\x1b[7m'; X='\x1b[0m'; LN='\x1b[38;2;70;70;70m'
class G:
    def __init__(s,w,h): s.w,s.h=w,h; s.c=[[(' ','')]*w for _ in range(h)]
    def put(s,r,c,t,st=''):
        for i,ch in enumerate(t):
            if 0<=c+i<s.w and 0<=r<s.h: s.c[r][c+i]=(ch,st)
    def ans(s):
        out=[]
        for row in s.c:
            line='';cur=None
            for ch,st in row:
                if st!=cur: line+=X+st; cur=st
                line+=ch
            out.append(line+X)
        return '\r\n'.join(out)
def left(g,lw,small, sel='digest'):
    rows=[('h','Needs you 2'),('b','?','hello','17d',OR,'Ship the release?'),('b','?','digest','17d',OR,'Which channel?'),('s',),('h','Working 1'),('b','◐','backup','now',YL,'running · 2m'),('s',),('h','Failed 1'),('b','×','nightly-report','17d',RD,'error · environment'),('s',),('h','▸ Done 1')]
    r=1
    for it in rows:
        if it[0]=='h': g.put(r,1,it[1],DM); r+=1
        elif it[0]=='s':
            if not small: r+=1
        else:
            _,gl,name,age,col,sub=it
            st=RV if name==sel else ''
            if name==sel: g.put(r,0,' '*(lw-1),RV)
            g.put(r,1,gl,col if not st else RV); g.put(r,3,name,st+WH if not st else RV+BD); g.put(r,lw-1-len(age),age,(RV if st else DM))
            r+=1
            if not small: g.put(r,3,sub[:lw-4],col if gl!='◐' else DM); r+=1
    for rr in range(1,g.h-1): g.put(rr,lw,'│',LN)
def convo(g,x,top,bot,w,small):
    msgs=[(DM,'Mon 09:00'),(WH,'digest  Drafted the weekly digest from 14 merged PRs.'),(DM,'        3 sections · 412 words · ready to send'),('',''),(DM,'Mon 09:01')]
    r=top
    for col,t in (msgs if not small else msgs[1:3]):
        g.put(r,x,t[:w],col); r+=1
    # the question card, the one place the ask is shown
    r=bot-5 if not small else bot-4
    g.put(r,x,'? digest asks',OR+BD); g.put(r,x+14,'Which channel?',WH)
    opts=[' 1 #eng ',' 2 #general ',' 3 other… ']
    c=x+2
    for i,o in enumerate(opts):
        g.put(r+1,c,o,RV if i==0 else DM); c+=len(o)+2
    g.put(r+2,x,'─'*w,LN)
    g.put(r+3,x,'› Enter to type',DM)
def tabs_layout(w,h):
    small=w<=80; g=G(w,h); lw=24 if small else 34
    g.put(0,0,'bots',BD+WH)
    left(g,lw,small)
    x=lw+2; cw=w-x-1
    # tab strip: open bots, active one in reverse video, state glyph only, no repeated question
    c=x
    for name,gl,col,act in [('digest','?',OR,1),('hello','?',OR,0),('nightly-report','×',RD,0)]:
        t=' %s %s × '%(gl,name)
        if act: g.put(1,c,t,RV)
        else: g.put(1,c,t,DM)
        c+=len(t)+1
    g.put(2,x,'─'*cw,LN)
    g.put(3,x,'runs when you ask · no schedule',DM)
    if not small: g.put(3,w-1-len('e edit · p pause'),'e edit · p pause',DM)
    convo(g,x,5,h-2,cw,small)
    keys='Enter type  Tab bots  Ctrl+←→ tabs  Ctrl+W close  / commands  ? help' if not small else 'Enter type  Tab bots  ^←→ tabs  ^W close  / cmds'
    g.put(h-1,0,keys,DM)
    return g
def one_layout(w,h):
    small=w<=80; g=G(w,h); lw=24 if small else 34
    g.put(0,0,'bots',BD+WH)
    left(g,lw,small)
    x=lw+2; cw=w-x-1
    g.put(1,x,'digest',BD+WH); g.put(1,x+8,'runs when you ask · no schedule',DM)
    if not small: g.put(1,w-1-len('e edit · p pause'),'e edit · p pause',DM)
    g.put(2,x,'─'*cw,LN)
    convo(g,x,4,h-2,cw,small)
    keys='Enter type  Tab bots  ↑↓ scroll  / commands  ? help  Ctrl+D exit' if not small else 'Enter type  Tab bots  ↑↓ scroll  / cmds  ? help'
    g.put(h-1,0,keys,DM)
    return g
out=sys.argv[1]
for name,fn in [('A-bot-tabs',tabs_layout),('B-one-screen-trimmed',one_layout)]:
    for w,h,tag in [(120,32,'desktop'),(80,24,'80x24')]:
        p=os.path.join(out,'%s-%s'%(name,tag))
        open(p+'.ans','w').write(fn(w,h).ans())
