import base64,io,json,os
from PIL import Image
I={}
for f in sorted(os.listdir('img')):
    b=io.BytesIO(); Image.open('img/'+f).convert('RGB').save(b,'WEBP',lossless=True,method=6); I[f[:-4]]='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
s=open('index.html').read(); a="im=n=>'img/'+n+'.png'"; assert s.count(a)==1
s=s.replace(a,'I='+json.dumps(I)+',im=n=>I[n]').replace('href="${im(n)}" data-n','href="#" data-n').replace("$('link').href=im(c[w+1]);","$('link').href='#';")
open('pack.html','w').write(s); print(len(s)//1024,'KB',len(I))
