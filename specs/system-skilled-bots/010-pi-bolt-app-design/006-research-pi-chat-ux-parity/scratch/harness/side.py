import sys
from PIL import Image, ImageDraw, ImageFont
# side.py out.png  label=path ...   (columns, equal width, label bar on top)
out=sys.argv[1]; items=[a.split('=',1) for a in sys.argv[2:]]
F=None
import glob
for p in glob.glob('/Users/*/Library/Fonts/JetBrainsMono*Regular*.ttf')+['/System/Library/Fonts/Menlo.ttc']:
    try: F=ImageFont.truetype(p,34); break
    except Exception: pass
ims=[(l,Image.open(p).convert('RGB')) for l,p in items]
g,b=28,64; H=max(i.height for _,i in ims)+b; W=sum(i.width for _,i in ims)+g*(len(ims)-1)
c=Image.new('RGB',(W,H),(90,90,90)); d=ImageDraw.Draw(c); x=0
for l,i in ims:
    d.rectangle([x,0,x+i.width,b-6],fill=(240,240,240)); d.text((x+20,8),l,font=F,fill=(20,20,20)); c.paste(i,(x,b)); x+=i.width+g
if W>4200: c=c.resize((4200,int(H*4200/W)),Image.LANCZOS)
c.save(out,optimize=True)
