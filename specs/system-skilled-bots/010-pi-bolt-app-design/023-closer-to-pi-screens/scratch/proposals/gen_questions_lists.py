# Writes the question, permission and list screens. The transcript is the one in mock/r2/done-*.mk.
import os,subprocess,sys
S=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D=lambda t:f'[[dim|{t}]]'
FOOT=['[[dim|~/storefront (main) · shop-helper]]','[[dim|↑74k ↓214 · $0.04]] >> [[dim|deepseek-v4.1-flash · high]]']
def done(w):
    raw=open(f'{S}/mock/r2/done-{w}.mk').read().rstrip('\n').split('\n')[1:]
    hidden=int(raw[0].split('↑ ')[1].split()[0])
    end=raw.index('%fill') if '%fill' in raw else raw.index('%rule accent')
    body=raw[1:end]
    while body and body[-1]=='': body.pop()
    body=[r.rstrip()+' ' if ' >> ' in r else r for r in body]
    return hidden,body
def ask_tail(w,prompt,sentence,row):
    t=['',f'%band band| [[dim|❯]] {prompt}','']
    if sentence:
        t+=[' ● Two codes on one cart can be handled in more than one way, so I need your choice.'] if w==120 else [
            ' ● Two codes on one cart can be handled in more than one way, so I need your','   choice.']
        t+=['']
    return t+[f' [[needs|●]] [[bold|Ask]] {row}','',' [[needs|✻ Waiting for your answer (asked 22:44)]]']
files=[]
def write(name,w,panel,tail=()):
    h=40 if w==120 else 24
    hidden,body=done(w)
    body=body+list(tail)+['']
    n=h-len(panel)-len(FOOT)-1
    above=hidden+len(body)-n
    rows=[f'[[subtle| ↑ {above} lines above · PgUp]]']+body[-n:]+panel+FOOT
    p=f'{S}/mock/r2/{name}-{w}.mk';open(p,'w').write(f'{w} {h}\n'+'\n'.join(rows)+'\n');files.append(p)

Q1='How should two codes on one cart combine?'
Q2='Where should the discount show first?'
Q3='Which line should the customer read?'
O1=[('Best code wins','Only the code that saves the customer most is applied.'),('Add them up','Every code counts once, on the full price.'),('Refuse the second','The cart keeps the first code and says why.'),('Something else','')]
O2=[('Cart page','Under the item list.'),('Checkout','Above the total.'),('Receipt mail','As its own line.'),('Something else','')]
def options(opts,w):
    out=[]
    for i,(a,d) in enumerate(opts,1):
        if w==120 or not d:
            out.append(f'   {i}. {a}')
            if d: out.append('      '+D(d))
        else: out.append(f'   {i}. {a:<19}'+D(d))
    return out
def head(n=1): return ' [[accent+bold|shop-helper asks'+(' 3 questions' if n==3 else '')+']] >> [[dim|Expires in 23h]] '
def tabs(done_,cur):
    out=' [[dim|←]] '
    for i in (1,2,3):
        mark='■' if i<=done_ else '□'
        style='done' if i<=done_ else ('text+on-select' if i==cur else 'dim')
        out+=f' [[{style}| {mark} Question {i} ]]'
    out+=' ' + ('[[text+on-select| ✓ Send ]]' if done_==3 else '[[dim| Send ]]')
    return out+' [[dim|→]]'
SEND='%band select|   [[bold|Enter to send]]   [[dim|Esc to change]]'
for w in (120,80):
    wide=w==120
    one=ask_tail(w,'Ask me how two codes should combine.',True,'1 question')
    three=ask_tail(w,'Ask me how two codes should combine.',True,'3 questions')
    perm=ask_tail(w,'Clean up the build output.',False,'permission to delete')
    hint=lambda t:['%rule accent',' '+D(t),'']
    write('ask',w,['%rule accent',head(),'',f' [[bold|{Q1}]]','',*options(O1,w),
        *hint('Nothing is chosen yet · 1-4 or ↑/↓ to choose · Esc for later')],one)
    write('ask-send',w,['%rule accent',head(),'',f' [[bold|{Q1}]]','',
        '%band select| [[accent+bold|❯ 1. Best code wins]]','%band select|      '+D(O1[0][1]),'%band select|      [[bold|Enter to send]]   [[dim|Esc to change]]','%rule accent'],one)
    write('ask-many',w,['%rule accent',head(3),'',tabs(1,2),'',f' [[bold|{Q2}]]','',*options(O2,w),
        *hint('1 of 3 answered · nothing is sent yet · 1-4 or ↑/↓ to choose · Tab for the next question · Esc for later' if wide
              else '1 of 3 answered · nothing sent · 1-4 or ↑/↓ choose · Tab next · Esc for later')],three)
    answers=[(Q1,1,*O1[0]),(Q2,2,*O2[1]),(Q3,1,'Short','One line, no code.')]
    qa=[]
    for q,i,a,d in answers:
        qa.append(f' [[bold|{q}]]')
        if wide: qa+=[f'   [[accent+bold|{i}. {a}]]','      '+D(d),'']
        else: qa.append(f'   [[accent+bold|{i}. {a:<19}]]'+D(d))
    if not wide: qa.append('')
    write('ask-many-send',w,['%rule accent',head(3),*([''] if wide else []),tabs(3,0),'',*qa,SEND,'%rule accent'],three)
    top=['%rule accent',' [[accent+bold|shop-helper wants to delete]] >> [[dim|Expires in 23h]] ','',
        ' [[bold|Delete the old build folders?]]','',' [[error+bold|rm -r dist/2025-*]]',' [[dim|in its own copy, branch main]]','']
    again="Yes, and don't ask again for this exact command until"
    write('approve',w,top+['   1. Yes',f'   2. {again} tomorrow 22:44','   3. No, and tell shop-helper what to do instead',
        *hint('Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later')],perm)
    write('approve-send',w,top+[f'%band select| [[accent+bold|❯ 2. {again} ‹ tomorrow 22:44 ›]]',
        '%band select|      [[bold|Enter to send]]   [[dim|←/→ to change the end   Esc to change]]','%rule accent'],perm)

    def row(sel,mark,ink,name,state,stink,detail,time=''):
        room=w-2-2-15-len(state)-len(time)-4
        if detail:
            detail=' · '+detail
            if len(detail)>room: detail=detail[:room-1].rstrip()+'…'
        nm=f'[[accent+bold|{name:<15}]]' if sel else f'{name:<15}'
        s=('[[accent+bold|›]] ' if sel else '  ')+f'[[{ink}|{mark}]] '+nm+(f'[[{stink}|{state}]]' if stink else state)+(D(detail) if detail else '')
        if time: s+=f' >> [[dim|{time} ]]'
        return ('%band select|' if sel else '')+s
    gap=[''] if wide else []
    write('bots',w,['%rule accent','[[bold|Bots]] [[dim|(3)]] >> [[needs|? 1 needs you]] ',
        D('type to search · '+('↑↓ move · ' if wide else '')+'Enter open · / actions · Esc close · Ctrl+N next question'),'',
        '> [[on-text| ]]','',
        row(1,'?','needs','shop-helper','Needs you','needs',Q1,'2m ago'),
        row(0,'●','working','release-notes','Working','working','Run ./scripts/test.sh','for 41s'),
        row(0,'×','error','price-watch','Run failed','error','Postcheck failed','4m ago'),
        '','%rule accent'],one)
    write('health',w,['%rule accent','[[bold|Health]] >> [[dim|4 problems]] ',
        D('↑↓ move · Enter open · i show ids · Esc close'),*gap,
        row(0,'?','needs','shop-helper','Needs you','needs',Q1,'2m ago'),
        row(0,'×','error','price-watch','Run failed','error','Postcheck failed','4m ago'),
        row(1,'●','working','release-notes','Its schedule needs a reinstall','',''),
        ' '*19+D('to fix it, run:'),' '*19+'[[accent|bots schedule install release-notes]]','',
        '  [[error|× listener down: telegram]]','','%rule accent'],one)
    def st(n,v,sel=0): return f'[[accent|→ {n:<34}{v}]]' if sel else f'  {n:<34}[[dim|{v}]]'
    write('settings',w,['%rule accent','> [[on-text| ]]','',st('Theme','system',1),st('Mouse','on'),st('Notices','off'),
        st('Motion','on'),st('Glyphs','unicode'),st('Editor','none'),'',
        D('  Colours of the screen: system, dark or mono'),'',
        D('  Type to search · Enter/Space to change · Esc to close'),'%rule accent'])
sys.exit(subprocess.run([sys.executable,'mk.py',*[os.path.relpath(f,S) for f in files]],cwd=S).returncode)
