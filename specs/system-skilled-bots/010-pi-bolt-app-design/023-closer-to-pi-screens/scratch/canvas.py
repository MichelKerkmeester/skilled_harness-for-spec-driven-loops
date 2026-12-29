#!/usr/bin/env python3
"""canvas.py <mock folder>: writes the Design canvas files under canvas/project from ref/*.ans and the
mockups in the folder. Rows = topics, columns = today, Pi-Bolt, proposal. A picture that is missing is left out."""
import re,sys,os,json,html,datetime
S=os.path.dirname(os.path.abspath(__file__));M=sys.argv[1];P=S+'/canvas/project';os.makedirs(P,exist_ok=True)
# topic, title, app state, pi state
T=[('done','1. A finished turn','rest','done'),('command','2. A run at work','command','command'),('queued','3. A second message waits','queued','steer'),('failed','4. A failed run','failed','failed'),('group','5. Calls folded into one line','group','grouped'),('group-open','6. The same calls opened','group-open','expanded'),
('ask','7. A question','ask','ask'),('ask-many','8. Several questions at once',None,'askmulti'),('ask-send','9. The answer before it goes out','ask-send',None),('ask-many-send','10. Several answers before they go out',None,'askreview'),('approve','11. A permission','approve',None),('approve-send','12. A standing yes before it goes out','approve-send',None),
('bots','13. The bots list','bots','resume'),('settings','14. Settings','settings','settings'),('health','15. Health','health',None),('run','16. One run in detail',None,None),('start','17. A bot without a conversation','empty','empty')]
BASE=['#616161','#ff8272','#b4fa72','#fefdc2','#a5d5fe','#ff8ffd','#d0d1fe','#f1f1f1','#8e8e8e','#ffc4bd','#d6fcb9','#fefdd5','#c1e3fe','#ffb1fe','#e5e6fe','#feffff']
FG,BG='#f0f0f0','#141110';hx=lambda r:'#%02x%02x%02x'%tuple(int(x) for x in r)
def spans(t):
    st={};out=[];
    def put(s):
        if not s: return
        fg,bg=st.get('fg'),st.get('bg')
        if st.get('rev'): fg,bg=bg or BG,fg or FG
        c=[]
        if fg and fg!=FG: c.append('color:'+fg)
        if bg: c.append('background:'+bg)
        if st.get('b'): c.append('font-weight:700')
        if st.get('i'): c.append('font-style:italic')
        if st.get('dim'): c.append('opacity:.6')
        k=';'.join(c)
        if out and out[-1][0]==k: out[-1][1]+=s
        else: out.append([k,s])
    p=0
    for m in re.finditer(r'\x1b\[([0-9;:]*)m',t):
        put(t[p:m.start()]);p=m.end();a=[int(x or 0) for x in re.split('[;:]',m[1])];i=0
        while i<len(a):
            n=a[i]
            if n==0: st.clear()
            elif n in(1,3,2,7): st[{1:'b',3:'i',2:'dim',7:'rev'}[n]]=1
            elif n==22: st.pop('b',0);st.pop('dim',0)
            elif n in(23,27): st.pop({23:'i',27:'rev'}[n],0)
            elif n in(38,48):
                w='fg' if n==38 else 'bg'
                if a[i+1]==2: st[w]=hx(a[i+2:i+5]);i+=4
                else:
                    v=a[i+2];i+=2
                    if v<16: st[w]=BASE[v]
                    elif v<232: v-=16;l=(0,95,135,175,215,255);st[w]=hx((l[v//36],l[v//6%6],l[v%6]))
                    else: st[w]=hx([8+10*(v-232)]*3)
            elif n in(39,49): st.pop('fg' if n==39 else 'bg',0)
            elif 30<=n<38 or 40<=n<48: st['fg' if n<40 else 'bg']=BASE[n%10]
            elif 90<=n<98 or 100<=n<108: st['fg' if n<100 else 'bg']=BASE[n%10+8]
            i+=1
    put(re.sub(r'\x1b[^m]*m?','',t[p:]))
    def esc(s): return ''.join(f'<i class="g">{c}</i>' if ord(c)>0x2010 and c not in '…–—‘’“”•·' and not 0x2500<=ord(c)<0x25a0 else html.escape(c) for c in s)
    if out and out[-1][0]=='' : out[-1][1]=out[-1][1].rstrip()
    return ''.join(f'<span style="{k}">{esc(s)}</span>' if k else esc(s) for k,s in out)
def board(src,title,w):
    rows=open(src).read().rstrip('\n').split('\n');n=40 if w==120 else 24;rows=(rows+['']*n)[:n];W,H=(1040,752) if w==120 else (704,464)
    body=''.join(f'<div style="height:18px">{spans(r)}</div>' for r in rows)
    return W,H,f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{html.escape(title)}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,400;0,700;1,400&amp;display=swap">
<style>
body{{margin:0}}
.g{{display:inline-block;width:8.4px;font-style:normal;text-align:center;line-height:18px;white-space:pre}}
</style>
</helmet>
<div style="width:{W}px;height:{H}px;box-sizing:border-box;padding:16px;overflow:hidden;background:{BG};color:{FG};font:14px/18px 'JetBrains Mono',Menlo,monospace;white-space:pre;font-variant-ligatures:none">{body}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{W},"height":{H}}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
boards={};order=[];notes={};pages=[{'id':'wide','name':'120 columns'},{'id':'narrow','name':'80 columns'}]
for w,pg in((120,'wide'),(80,'narrow')):
    y=0
    for key,title,app,pi in T:
        x=0;got=0
        for col,label,src in((0,'Today',app and f'{S}/ref/app-{w}-{app}.ans'),(1,'Pi-Bolt',pi and f'{S}/ref/pi-{w}-{pi}.ans'),(2,'Proposal',f'{M}/{key}-{w}.ans')):
            W,H=(1040,752) if w==120 else (704,464)
            if src and os.path.exists(src):
                name='Main.dc.html' if (key,w,col)==('done',120,2) else f'{key}-{w}-{["today","pi","new"][col]}.dc.html'
                _,_,h=board(src,f'{label}: {title}',w);open(f'{P}/{name}','w').write(h)
                boards[name]=dict(x=col*(W+80),y=y,w=W,h=H,title=label,page=pg);order.append(name);got=1
        if got:
            notes[f't-{key}-{w}']=dict(x=0,y=y-240,text=title,kind='title1',maxW=3*W+160,page=pg);y+=H+400
order.sort(key=lambda n:n!='Main.dc.html')
idx=dict(v=3,createdOnFiles=dict(v=1,at=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')),title='Bots terminal closer to Pi-Bolt',launch=dict(view='canvas',page='wide'),pages=pages,boards=boards,order=order,notes=notes,designSystems=[])
json.dump(idx,open(P+'/canvas.json','w'),indent=1)
fs=['canvas.json']+order
json.dump([{'as':'project/'+n,'path':f'{P}/{n}'} for n in fs],open(S+'/canvas/files.json','w'))
print(len(order),'artboards',max(os.path.getsize(f'{P}/{n}') for n in order),'bytes the largest')
