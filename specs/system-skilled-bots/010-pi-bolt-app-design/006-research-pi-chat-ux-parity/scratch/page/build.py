import re,json,shutil,os,sys
P='/Volumes/ExternalSSD/worktrees/skilled/820-pi-chat-ux-parity/specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/pictures/'
D=os.path.dirname(os.path.abspath(__file__))+'/'
rev=open(sys.argv[1]).read()
ok=dict(); why={}
for m in re.finditer(r'^\W*(mock-[\w-]+)\W*\|\s*\**(NOT APPROVED|APPROVED)\**\s*(?:\|\s*(.*))?$',rev,re.M):
    ok[m[1]]=m[2]=='APPROVED'; why[m[1]]=m[3] or ''
have={f[:-4] for f in os.listdir(P+'mock')}
assert have==set(ok),(have^set(ok))
scenes=[["Finished turn","120-rest","120-03-done","120-03-rest","Same marks, columns and colours as Pi. Thoughts are grey, the edit shows its diff, the test run is one line."],
["Bot at work","120-work","120-02-grouped","120-02-work","The line above the input names what runs now."],
["Permission","120-approve",None,"120-40-approve","Pi has no such card. Nothing is chosen at the start, so Enter does nothing until you pick 1, 2 or 3. A second Enter confirms."],
["Question","120-ask","120-20-ask-single","120-20-ask-single","Several questions sit in tabs, as in Pi. You review all answers before they are sent."],
["Slash commands","120-slash","120-09-slash","120-11-slash","Type / and filter. The commands are ours, the look is Pi's."],
["Small window","80-ask","80-03-ask","80-ask","The same question at 80 columns. Every option keeps its explanation."]]
choices=[["Other bots","A list on demand","120-50-bots-a","A panel that stays","120-51b-bots-b-chat","A","Both the designer and the reviewers recommend A. The chat keeps the full width of Pi, and an orange line below says when a bot needs you. B costs 28 columns on every page."],
["One question alone","A short send line","120-31-ask-one-confirm-a","A full review","120-32-ask-one-confirm-b","A","Both keep the second step. A is the smallest change from Pi, which sends at once."],
["Old thoughts","Stay open","120-03-rest","Fold to one line","120-05-rest-thoughts-folded","A","A looks like your own Pi. Ctrl+T folds and opens them in both."],
["Output of a running command","Folded, as in Pi","120-07-command","Last five lines live","120-07b-command-tail","@CMD@","@CMDWHY@"]]
more=[["Working",["120-06-edit","120-08-command-open","120-04-rest-open","120-09-steer","120-10-failed","120-13-failed-open"]],["Typing",["120-01-empty","120-14-multiline","120-12-slash-filter"]],
["Answering",["120-21-ask-note","120-22-ask-multi","120-23-ask-multi-checked","120-24-ask-preview","120-25-ask-review","120-26-ask-sent","120-27-ask-folded","120-30-ask-one","120-33-ask-one-sent"]],
["Permission",["120-41-approve-confirm","120-42-approve-deny","120-43-approve-deny-typed","120-44-approve-sent"]],
["Other bots",["120-52-other-asks","120-53-other-asks-opened","120-54-bots-key","120-51-bots-b","120-51c-bots-b-typing","120-51d-bots-b-switched"]],
["At 80 columns",["80-work","80-edit","80-rest","80-command","80-command-tail","80-ask-multi","80-ask-preview","80-ask-review","80-ask-one","80-approve","80-approve-confirm","80-bots","80-slash","80-failed","80-multiline"]]]
cap=dict(re.findall(r'`mock/mock-([\w-]+)\.png`: (.*)',open(P+'index.md').read()))
good=lambda n:ok['mock-'+n]
use=set()
sc=[]
for t,a,b,m,x in scenes:
    if good(m): sc.append([t,'today-'+a,b and 'pi-'+b,'mock-'+m,x]); use|={'today/today-'+a,'mock/mock-'+m}|({'pi/pi-'+b} if b else set())
cmd=json.load(open(D+'cmd.json')); ch=[]
for c in choices:
    c=[cmd.get(v,v) for v in c]
    if good(c[2]) and good(c[4]): c[2]='mock-'+c[2]; c[4]='mock-'+c[4]; ch.append(c); use|={'mock/'+c[2],'mock/'+c[4]}
mo=[]
for t,l in more:
    l=[[('mock-'+n),cap[n]] for n in l if good(n)]; mo.append([t,l]); use|={'mock/'+n for n,_ in l}
bad=[[n,why[n]] for n in sorted(ok) if not ok[n]]
for f in os.listdir(D+'img'): os.remove(D+'img/'+f)
for u in use: shutil.copy(P+u+'.png',D+'img/')
h=open(D+'t.html').read().replace('/*DATA*/','const S=%s,C=%s,M=%s,B=%s;'%tuple(json.dumps(v,ensure_ascii=False).replace('<','\\u003c') for v in(sc,ch,mo,bad))).replace('@OK@',str(sum(ok.values()))).replace('@ALL@',str(len(ok)))
open(D+'index.html','w').write(h); json.dump(sorted(os.listdir(D+'img')),open(D+'files.json','w'))
print('approved',sum(ok.values()),'of',len(ok),'images',len(use),'scenes',len(sc),'choices',len(ch),'bad',bad)
