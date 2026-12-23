import re,sys,collections
for f in sys.argv[1:]:
    t=open(f,encoding='utf8').read(); fg=bg=None; c=collections.defaultdict(lambda:[0,''])
    for m in re.finditer(r'\x1b\[([\d;:]*)m|([^\x1b]+)',t):
        if m.group(2) is not None:
            s=m.group(2).replace('\n','')
            if s:
                k=(fg,bg); c[k][0]+=len(s); 
                if s.strip() and len(c[k][1])<60: c[k][1]+=s.strip()[:25]+'|'
            continue
        p=(m.group(1) or '0').split(';'); i=0
        while i<len(p):
            v=p[i] or '0'
            if v=='0': fg=bg=None
            elif v in('38','48') and i+1<len(p):
                if p[i+1]=='2': x='#%02x%02x%02x'%tuple(map(int,p[i+2:i+5])); i+=4
                else: x='idx'+p[i+2]; i+=2
                if v=='38': fg=x
                else: bg=x
            elif v=='39': fg=None
            elif v=='49': bg=None
            elif 30<=int(v)<=37 or 90<=int(v)<=97: fg='ansi'+v
            i+=1
    print('##',f)
    for k,(n,s) in sorted(c.items(),key=lambda z:-z[1][0])[:22]: print(k,n,s[:70])
