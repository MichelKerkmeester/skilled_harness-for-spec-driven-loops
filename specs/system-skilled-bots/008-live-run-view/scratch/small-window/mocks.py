from term import *
M={}
def add(k,cols,rows,text): M[k]=(cols,rows,mock(cols,rows,text,k))
R=lambda n:'<u>'+'─'*n+'</>'
Q='The spec at specs/checkout/014-guest-checkout-address-validation/spec.md passed review, but plan.md changes packages/payments/src/providers/adyen/webhook-handler.ts, which is outside the approved scope. Should I widen the scope to include it, or split it into a second spec?'
A=['Widen the scope of 014 and keep building','Split it into a new spec 015-adyen-webhook-retries and finish 014 first','Stop the run and keep the branch','Deny','Type an answer']
def wrap(t,w):
    """Break at spaces. A path too long for a line breaks after a slash, then after a hyphen, never inside a name."""
    L=['']
    for word in t.split(' '):
        if width(word)<=w: seg=[word]
        else:
            seg=re.findall(r'^/[^/]+/?|[^/]+/?',word)
            seg=[x for s in seg for x in ([s] if width(s)<=w else re.findall(r'[^-]+-?',s))]
        for i,s in enumerate(seg):
            x=(' ' if i==0 and L[-1] else '')+s
            if width(L[-1]+x)<=w: L[-1]+=x
            else: L.append(s)
    assert all(width(x)<=w for x in L),(w,L)
    assert ''.join(L).replace(' ','')==t.replace(' ','')
    return L
def cut(t,w): return t if width(t)<=w else t[:w-1].rstrip()+'…'
def answers(w,pick,full=True):
    o=[]
    for i,a in enumerate(A):
        on=i==pick; body=wrap(a,w-5) if full or on else [cut(a,w-5)]
        for j,l in enumerate(body):
            head=('❯ ' if on else '  ')+f'{i+1}  ' if j==0 else '     '
            o.append(pad(f'<sel><b>{head}{l}</>\t</>' if on else f'<d>{head}{l}</>',w))
    return o
def foot(chip,keys,cls='c'): return f'<{cls} b> {chip} </>'+''.join(f'   <b>{k}</> <d>{v}</>' for k,v in keys)
who='<d>spec-factory-builder asks</>'
# ---- 1. question card -------------------------------------------------------
def narrow_card(cols,rows,scroll=None,full=True):
    w=cols-2; q=wrap(Q,w); a=answers(w,0,full)
    top=[(' <b>BOTS</>  ' if cols>=30 else ' ')+'<o>2 need you</>'+('  <r>1 failed</>' if cols>=40 else '')+'\t<b>Tab</> <d>List</> ']
    title='── QUESTION  2 of 2 '
    top.append(f'<cs><o>{title}'+'─'*(cols-width(title))+'</></>')
    if cols>=40: top.append(f'<cs> {who}\t<f>Expires in 4h</> </>'.replace('spec-factory-builder asks','spec-factory-builder') if cols<41 else f'<cs> {who}\t<f>Expires in 4h</> </>')
    else: top.append('<cs> <d>Expires in 4h</>\t</>')
    end=[f'<cs><o>'+'─'*cols+'</></>',f'<cs> <b>Enter</> <d>Send 1</>\t'+('<f>Nothing sent yet</>' if cols>=30 else '<f>Not sent</>')+' </>',foot('REVIEW',[('Enter','Send'),('Esc','Change')] if cols>=30 else [('Enter','Send')],'q')]
    room=rows-len(top)-len(end)-len(a)-1
    if len(q)>room:
        # The whole question must be read before an answer goes out, so Enter reads on first.
        hid=len(q)-room+1; q=[f'<b>{x}</>' for x in q[:room-1]]+[f'<f>↓ {hid} more lines</>']
        end[1]='<cs> <b>Enter</> <d>Read on</>\t<f>Not sent</> </>'; end[2]=foot('REVIEW',[('Enter','Read on')],'q')
    else: q=[f'<b>{x}</>' for x in q]
    body=q+['']+a+['']*max(0,room-len(q))
    return top+[f'<cs> {pad(x,w)} </>' for x in body]+end
add('q-24x24',24,24,narrow_card(24,24,full=False))
add('q-40x24',40,24,narrow_card(40,24))
add('q-60x24',60,24,narrow_card(60,24))
def plist(n,names2=False):
    """The bots panel, n columns wide, with the proposed rows."""
    def r(mark,cl,name,age,note,on=False):
        nm=mid(name,n-5); a=f'{"❯" if on else " "} <{cl}>{mark}</> '+(f'<b>{nm}</>' if on else nm)
        b=f'     <f>{age}</>  <d>{cut(note,n-8-width(age))}</>'
        return [f'<sel>{pad(a,n)}</>',f'<sel>{pad(b,n)}</>'] if on else [a,b]
    return r
def mid(s,w):
    if width(s)<=w: return s
    k=w-1; tail=min(len(s.rsplit('-',1)[-1])+1,k//2+2); return s[:k-tail]+'…'+s[-tail:]
def panel(n,rows,fold=True,roomy=False):
    r=plist(n); o=[f' <o b>NEEDS YOU</>  <o>2</>']
    o+=r('?','o','release-notes','21m','Publish the v4.3.0 release notes?')
    o+=r('?','o','spec-factory-builder','6m','Should I widen the scope to include it, or split it into a second spec?',True)
    o+=['',' <r b>FAILED</>  <r>1</>']+r('×','R','nightly-dependency-audit','6h','git push rejected: the remote branch moved')
    o+=['',' <y b>WORKING</>  <y>1</>']+r('◐','y','spec-factory-reviewer','14m','last output 24s ago')
    if fold: o+=['',' <d>▸ <b>SCHEDULED</>  1</>','',' <d>▸ </><g b>DONE</>  <g>2</>']
    else: o+=['',' <d b>SCHEDULED</>  <d>1</>']+r('◌','f','docs-sweep','1d','weekdays 09:00')+['',' <g b>DONE</>  <g>2</>']+r('✓','g','spec-factory-planner','41m','')+r('✓','g','archive','1h','')
    return o[:rows]+['']*(rows-len(o))
def wide_head(cols): return [' <b>BOTS</>    <b>Alt+N</> <d>Next question</>   <o>2 need you</>\t<f>Updated 3s ago</>     ',R(cols)]
def titles(lw,cols): return [pad(' <d b>BOTS</>  <f>7</>',lw)+'<u>│</> <v> ? spec-factory-builder × </>',R(lw)+'<u>┼</>'+R(cols-lw-1)]
def side_card(cols,rows,lw,cardw,full,blank):
    w=cardw-4; q=[f'<b>{x}</>' for x in wrap(Q,w)]; a=answers(w,0,full); n=rows-6
    rows_=q+['']*blank+a
    c=card('QUESTION  2 of 2',rows_+['SEP','<b>Enter</> <d>Send answer 1</>   <b>Esc</> <d>Change</>\t<f>Not sent yet</>'],cardw,'Expires in 4h')
    pre=[' <f>Schedule</>   <d>On demand</>','   ↑ 32 lines above · PgUp','']
    body=pre+['']*max(0,n-len(c)-3-1)+[' '+x for x in c] if n-len(c)>=4 else ['']*(n-len(c))+[' '+x for x in c]
    if len(body)<n: body+=[' <d>Close the question to write to spec-factory-builder.</>']
    assert len(body)<=n,(cols,len(body),n)
    return wide_head(cols)+titles(lw,cols)+side(panel(lw,n,fold=rows<30),body,lw,cols)+[R(cols),foot('REVIEW',[('Enter','Send answer 1'),('Esc','Change'),('Tab','Bots')],'q')]
add('q-80x24',80,24,side_card(80,24,25,52,False,0))
add('q-120x24',120,24,side_card(120,24,36,64,True,0))
# ---- 2. one thing at a time below 60 ---------------------------------------
def composer(cols,name=True):
    n=' SPEC-FACTORY-BUILDER '
    rule=' '+R(cols-2-len(n)-2)+f'<d>{n}</>'+R(2) if cols-2-len(n)-2>=6 else ' '+R(cols-2)
    return [rule,' <b>❯</> <d>  Message</>' if cols<30 else ' <b>❯</> <d>  Message this bot</>',R(cols)]
def page(cols,rows):
    w=cols-4
    head=' <b>BOTS</>  <o>2 need you</>  <r>1 failed</>\t<b>Tab</> <d>List</> ' if cols>=36 else ' <o>2 need you</>\t<b>Tab</> <d>List</> '
    tab=' <v> ? '+mid('spec-factory-builder',cols-9)+' × </>'
    if cols>=40: tab+='\t<f>On demand</> '
    ask=wrap('Should I widen the scope to include it, or split it into a second spec?',w)
    if len(ask)>3: ask=ask[:2]+[cut(ask[2]+' and more',w)]
    ask=[f'   <b>{x}</>' for x in ask]
    pin=[' <o>?</> <o>Question</> <f>· 3 choices</>'+('\t<f>Expires in 4h</> ' if cols>=40 else '')]+ask+['   <b>Alt+N</> <d>Read and answer</>']
    turns=[[' <f>13:30</>  <b>You</>']+['   '+x for x in wrap('Use the postcode service and cap retries at 3',w)],
      [' <f>13:31</>  <g>✓</> run done'],
      [' <f>13:46</>  <b>'+mid('spec-factory-builder',cols-9)+'</>']+['   '+x for x in wrap('Done. plan.md now has 3 phases and 22 files. Phase 1 is built on branch bots/spec-factory-builder-3f9d2b11 and 31 tests pass.',w)],
      [' <f>14:24  ⊘</> run stopped']]
    flat=[]
    for t in turns: flat+=t+['']
    room=rows-3-1-len(pin)-3-1
    flat=flat[-room:] if len(flat)>room else ['']*(room-len(flat))+flat
    keys=[('Enter','Send'),('Tab','List'),('?','Help')] if cols>=40 else [('Enter','Send')]
    return [head,R(cols),tab,'   <f>↑ earlier · PgUp</>']+flat+pin+composer(cols)+[foot('WRITE',keys)]
for c in (24,40,59): add(f'page-{c}x24',c,24,page(c,24))
def lst(cols,rows):
    head=(' <b>BOTS</>  <f>7</>  <o>2 need you</>\t<f>Updated 3s ago</> ' if cols>=40 else ' <o>2 need you</>  <r>1 failed</>')
    keys=[('Enter','Open'),('a','Answer'),('?','Help')] if cols>=40 else [('Enter','Open')]
    return [head,R(cols)]+panel(cols,rows-4)+[R(cols),foot('BOTS',keys)]
for c in (24,40,59): add(f'list-{c}x24',c,24,lst(c,24))
# ---- 3. rows ---------------------------------------------------------------
def pagebody(cols,lw,n):
    pw=cols-lw-1; w=pw-9
    pin=[(' <o>?</> <b>spec-factory-builder asks</> <f>·</> <o>Choice</>' if pw>48 else ' <o>?</> <b>Question</> <f>·</> <o>Choice</>')+('\t<f>Expires in 4h</> ' if pw>48 else '')]+['   <b>'+x+'</>' for x in wrap('Should I widen the scope to include it, or split it into a second spec?',pw-5)]+['   <b>Alt+N</> <d>Read and answer</>']
    nm=' SPEC-FACTORY-BUILDER '
    end=[' '+R(pw-4-len(nm))+f'<d>{nm}</>'+R(2),' <b>❯</> <d>  Message this bot</>']
    t=[[' <f>13:30</>  <b>You</>']+['        '+x for x in wrap('Use the postcode service and cap retries at 3',w)],[' <f>13:31</>  <g>✓</> run done'],[' <f>13:46</>  <b>spec-factory-builder</>']+['        '+x for x in wrap('Done. plan.md now has 3 phases and 22 files. Phase 1 is built on branch bots/spec-factory-builder-3f9d2b11 and 31 tests pass.',w)],[' <f>14:24  ⊘</> run stopped']]
    if n>24: t=[[' <f>12:20</>  <b>spec-factory-builder</>','        I wrote the spec with 12 requirements. Three of them need a decision:','        ◦ REQ-004 address lookup provider','        ◦ REQ-007 retry limit for the address service','        ◦ REQ-011 what a guest sees after three failed lookups'],[' <f>12:54</>  <R>×</> run failed <f>·</> executor-failed <f>·</> <b>r</> <d>Retry</> <f>·</> <b>a</> <d>Ask why</>','        <d>git push rejected: the remote branch moved while the run worked</>']]+t
    f=[]
    for x in t:f+=x+['']
    room=n-1-1-len(pin)-2
    f=f[-room:] if len(f)>room else ['']*(room-len(f))+f
    return [' <f>Schedule</>   <d>On demand</>','   <f>↑ earlier · PgUp</>']+f+pin+end
def full(cols,rows,lw):
    head=wide_head(cols) if cols>=70 else [' <b>BOTS</>    <o>2 need you</>\t<f>Updated 3s ago</>     ',R(cols)]
    keys=[('Enter','Send'),('Ctrl+J','New line'),('Tab','Bots'),('Alt+N','Next question')] if cols>=80 else [('Enter','Send'),('Ctrl+J','New line'),('Tab','Bots')]
    return head+titles(lw,cols)+side(panel(lw,rows-6,fold=rows<30),pagebody(cols,lw,rows-6),lw,cols)+[R(cols),foot('WRITE',keys)]
add('names-60x24',60,24,full(60,24,25)); add('names-80x24',80,24,full(80,24,25)); add('names-120x36',120,36,full(120,36,36))
# ---- 4. strips -------------------------------------------------------------
def strip(cols,h,f): add(f'strip-{cols}x2',cols,2,[h,f])
strip(24,' <o>2 need you</>\t<b>Tab</> <d>List</> ',foot('REVIEW',[('Enter','Send')],'q'))
strip(32,' <b>BOTS</>  <o>2 need you</>\t<b>Tab</> <d>List</> ',foot('REVIEW',[('Enter','Send'),('Esc','Back')],'q'))
strip(40,' <b>BOTS</>  <o>2 need you</>  <r>1 failed</>\t<b>Tab</> <d>List</> ',foot('REVIEW',[('Enter','Send'),('Esc','Change')],'q'))
strip(60,' <b>BOTS</>    <o>2 need you</>\t<f>Updated 3s ago</>     ',foot('REVIEW',[('Enter','Send answer 1'),('Esc','Change'),('Tab','Bots')],'q'))
# ---- 5. read everything ----------------------------------------------------
def run(cols,rows):
    w=cols-4; ev='/Users/ada/state/system-skilled-bots/runs/github.com_2facme_2fweb-platform/nightly-dependency-audit/20261222T020004Z-5e1a8b39'
    o=[' <r b>× FAILED</>    executor-failed']+['   <d>'+x+'</>' for x in wrap('git push rejected: the remote branch moved while the run worked',w)]+['']
    def f(l,v,c='t'):
        wide=cols>=60
        if wide:
            L=wrap(v,w-14); return [f'   <f>{l:<12}</>  {L[0]}']+[' '*17+x for x in L[1:]]
        L=wrap(v,w-2) ; return [f'   <f>{l}</>']+['     '+x for x in L]
    o+=f('Answer','Drafted the release notes and committed them. The push was rejected because main moved; the tree is kept for a retry.')
    o+=f('Kept','2 files changed, 14 insertions(+)')+f('Tree','/Users/ada/code/web-platform/.worktrees/bots/nightly-dependency-audit-5e1a8b39')+f('Branch','bots/nightly-dependency-audit-5e1a8b39')+f('Evidence',ev)+f('Delivery','Telegram / ops / message 4411')
    o+=['',' <d b>WHAT HAPPENED</>','   <g>✓</>  Started on schedule','   <g>✓</>  Sent message 4411 to ops','   <R>×</>  executor-failed','   <g>✓</>  Kept the working tree']
    n=rows-4; more=len(o)-n
    if more>0: o=o[:n-1]+[f'   <f>↓ {more+1} more lines · PgDn</>']
    o+=['']*(n-len(o))
    head=' <d b>RUN</>  <b>'+mid('nightly-dependency-audit',cols-14)+'</>\t<f>1 of 4</> ' if cols<50 else ' <d b>RUN DETAIL</>    <b>nightly-dependency-audit</>    <f>/</>    <f>24 Nov 21:50</>'
    keys=[('Esc','Back'),('↑↓','Scroll'),('a','Ask')] if cols<60 else [('Esc','Back'),('Up/Down','Scroll'),('a','Ask about this run')]
    return [head.replace('\t<f>1 of 4</> ',''),' '+R(cols-2)]+o+[' '+R(cols-2),foot('RUN',keys)]
add('run-40x24',40,24,run(40,24)); add('run-80x24',80,24,run(80,24))
def pal(cols,rows):
    items=[('run','start a run now'),('stop','stop the run at work'),('pause','hold its schedule'),('resume','start its schedule again'),('enable','let it run'),('disable','keep it from running'),('print','copy chat to the shell'),('health','what each bot needs'),None,('run 6m ago','<f>⊘</> stopped, your answer'),('run 59m ago','<g>✓</> done'),('run 2h ago','<R>×</> failed, git push'),('run 3h ago','<g>✓</> done')]
    w=cols-4; o=[' <b>Commands</>\t<f>1 of 19</> ','',' /','']
    for i,x in enumerate(items):
        if x is None: o+=['',' <d b>RUNS OF THIS BOT</>'];continue
        row=f'{x[0]:<12}'+(x[1] if '<' in x[1] else f'<f>{x[1]}</>')
        o.append(f'<sel><b>❯ {x[0]:<12}</><f>{x[1]}</>\t</>' if i==0 else '  '+row)
    head=' <b>BOTS</>  <o>2 need you</>  <r>1 failed</>\t<b>Tab</> <d>List</> '
    end=[R(cols),' <f>bots run -- spec-factory-builder</>',foot('MENU',[('Enter','Run it'),('Esc','Close')])]
    n=rows-len(end)-2
    return [head,'<a b>'+'─'*cols+'</>']+o[:n]+['']*(n-len(o))+end
add('pal-40x24',40,24,pal(40,24))
add('fail-40x11',40,11,[' <b>BOTS</>  <r>Questions not read</>  <b>Tab</> <d>Page</>',R(40),' <o b>MAY NEED YOU</>  <o>2</>','  <o>?</> digest','     <f>26d</>  <d>Open question, text not read</>','  <o>?</> hello','     <f>26d</>  <d>Open question, text not read</>','',' <r>Index locked. Trying again.</>',R(40),foot('BOTS',[('Enter','Open'),('?','Help')])])
if __name__=='__main__':
    import sys
    for k,(c,r,g) in M.items():
        if len(sys.argv)<2 or any(k.startswith(a) for a in sys.argv[1:]): print('==',k);print('\n'.join(''.join(ch for ch,_ in x)+'¦' for x in g))
    print(len(M),'mockups, all rows match')
