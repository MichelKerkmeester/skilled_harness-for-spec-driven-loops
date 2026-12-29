# Writes the conversation screens into mock/r2. done-120, run and start are patched from mock/r1.
src=open('mock/r1/gen_conversation.py').read()
ns={}
exec(src.split("for w in (120,80):\n    rt=")[0],ns)
g=ns
d,a,b,dot,user,think,tool,child,out,answer,turn,hint,q,diff=[g[k] for k in 'd a b dot user think tool child out answer turn hint q diff'.split()]
T1,textwrap=g['T1'],g['textwrap']
CUR=' [[dim|❯]] [[on-text| ]]'
def hr(w): return '   [[rule|│ '+'─'*(w-6)+']]'
END='   [[rule|│]] [[dim| 12  ]][[rule|│]] [[dim|  }]]'
def edit(w):
    return [tool('done','Edit','src/cart/discount.ts',w),child('[[added|+3]] [[removed|-1]] '+d('at line 6'),'├'),hr(w)]+diff(w)+[END,hr(w),child('[[added|+3]] [[removed|-1]] '+d('· 1 place'))]
def shut(w): return [tool('done','Edit','src/cart/discount.ts',w),child('[[added|+3]] [[removed|-1]] '+d('at line 6 (Ctrl+O to toggle)'))]
def green(w): return [tool('done','Run','./scripts/test.sh',w,'2s'),child(d('Done (8 lines) (Ctrl+O to toggle)'))]
def work(what,facts,w):
    l=f' [[working|✶ {what}…]]'; f=d('('+facts+')')
    return [l+' '+f] if w==120 else [l,'   '+f]
def finish(rows):
    # a right-hand time ends one cell before the edge; the two footer rows stay at the edge
    return [r+' ' if ' >> ' in r and i<len(rows)-2 else CUR if r==' [[dim|❯]]' else r for i,r in enumerate(rows)]
def write(n,w,rows): open(f'mock/r2/{n}-{w}.mk','w').write('\n'.join([rows[0]]+finish(rows[1:]))+'\n')
def save(n,w,body,usage):
    h=40 if w==120 else 24
    room=h-5
    if '%fill' in body:
        i=body.index('%fill'); body=body[:i]+['']*(room-len(body)+1)+body[i+1:]
    else: body=body+['']*(room-len(body))
    assert len(body)==room,(n,w,len(body),room)
    write(n,w,[f'{w} {h}']+body+g['foot'](w,usage))
def scroll(rows,room):
    cut=len(rows)-(room-1); return [hint(cut)]+rows[cut:]
def r1(n,w): return open(f'mock/r1/{n}-{w}.mk').read().rstrip('\n').split('\n')

# done
x=r1('done',120); i=next(i for i,r in enumerate(x) if '| 11  ]]' in r)
x[i+1:i+2]=[END,hr(120)]; x=[hr(120) if r.startswith('   [[rule|│ ─') else r for r in x]
write('done',120,x)
save('done',80,[hint(22),END,hr(80),child('[[added|+3]] [[removed|-1]] '+d('· 1 place')),'']+green(80)+['']+answer(80)+['',turn('Turn took 21s (8 steps · 22:42)'),''],'↑74k ↓214 · $0.04')

for w in (120,80):
    room=(40 if w==120 else 24)-5
    # command
    old=['']+q(w)+['']+think('The total is wrong only when a code is entered twice. I will read how the discounts are applied.',w)+['',
        tool('done','Read','src/cart/discount.ts',w),child(d('Done (6 lines) (Ctrl+O to toggle)')),'']+shut(w)+['']+green(w)+['']+answer(w)+['',turn('Turn took 1m (5 steps · 22:27)')]
    new=['',user('Run the whole suite again.'),'']+think('The change touches every price, so the whole suite has to run.',w)+['',
        tool('working','Run','./scripts/test.sh 3',w,'5 lines · 15s')]
    tail=['']+work('Running ./scripts/test.sh 3','36s · ↓ 52 tokens · 2 steps · Ctrl+T shows them',w)+['']
    body=old+new+['%fill']+tail if len(old+new+tail)<=room else scroll(old+new+tail,room)
    save('command',w,body,'↑18k ↓52 · $0.01')
    # queued
    body=['']+q(w)+['']+think(T1,w)+['',f' {dot("working")} Read 2 files, running 1 shell command… {d("(Ctrl+O to toggle)")}',
        child(a('grep -rn applyDiscounts src')+' >> '+d('0 lines · 8s')),'%fill',
        ' '+d('Queued: Then look at the receipt mail.'),' '+d('↳ Sends when this reply is in · Alt+Up takes it back'),'']+work('Running grep -rn applyDiscounts src','36s · ↓ 52 tokens · 4 steps · Ctrl+T shows them',w)+['']
    save('queued',w,body,'')
    # failed
    lint=[tool('error','Run','npm run lint',w,'4s'),child('[[error|Exit 1]] '+d('(2 lines) (Ctrl+O to toggle)')),
          out('src/cart/checkout.ts'),out("  5:9  error  'retries' is assigned but never used")]
    end=['',f' [[error|✻ Turn failed after 21s]] {d("(8 steps · 22:42) · /ask why for the reason")}','']
    if w==120:
        body=['']+q(w)+['']+think(T1,w)+['',f' {dot("done")} Read 2 files, ran 1 shell command {d("(Ctrl+O to toggle)")}','']+think('applyDiscounts walks the whole list and never asks whether a code was already used.',w)+['',
          f' {dot("text")} The loop applies every entry in the list, so the same code counts twice. I will count each code once.','']+edit(w)+['']+lint+end
        if len(body)>room: body=scroll(body,room)
    else:
        body=[hint(20)]+diff(w)+[END,hr(w),child('[[added|+3]] [[removed|-1]] '+d('· 1 place')),'']+lint+end
    save('failed',w,body,'↑55k ↓102 · $0.02')
    # group
    line=f' {dot("error")} Read 2 files, searched for 2 patterns, ran 1 shell command · [[error|1 failed]]'
    gl=[line+' '+d('(Ctrl+O to toggle)')] if w==120 else [line]
    body=['']+q(w)+['']+think('Four lookups first, then the suite, so the answer rests on what the code really does.',w)+['']+gl+['']+shut(w)+['']+green(w)+['']+answer(w)+['',turn('Turn took 21s (9 steps · 22:42)')]
    if w==120: body+=['']
    if len(body)>room: body=scroll(body,room)
    save('group',w,body,'↑74k ↓214 · $0.04')
    # group open
    def read(path,n,lines): return [tool('done','Read',path,w),child(d(f'Done ({n} lines) (Ctrl+O to toggle)'))]+[out(x) for x in lines]+['']
    def search(what,hit): return [tool('done','Search',what,w),child(d('Done (1 line) (Ctrl+O to toggle)')),out(hit),'']
    head=['']+q(w)+['']+think('Four lookups first, then the suite, so the answer rests on what the code really does.',w)+['']
    head+=read('src/cart/checkout.ts',8,['import { applyDiscounts } from "./discount";','import type { Cart, Discount } from "./types";','','export function checkout(cart: Cart, discounts: Discount[]) {','  const total = applyDiscounts(cart, discounts);','  return { total, lines: cart.items.length };','}',''])
    head+=read('src/cart/discount.ts',12,['import type { Cart, Discount } from "./types";','','/** Applies every active discount to the cart total. */','export function applyDiscounts(cart: Cart, discounts: Discount[]): number {','  let total = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);','  for (const discount of discounts) {','    if (discount.active) {','      total = total - total * discount.rate;','    }','  }','  return total;','}'])
    head+=search('applyDiscounts','src/cart/checkout.ts:1:import { applyDiscounts } from "./discount";')
    head+=search('discount.active','src/cart/discount.ts:7:    if (discount.active) {')
    start=['> storefront@2.4.0 test','> vitest run',' ✓ tests/cart.test.ts (12 tests) 38ms']
    bad=['     [[error| ✗ tests/discount.test.ts (9 tests)]]','     [[error|   × counts one code once]]',
         '     [[dim| Test Files  ]][[error|1 failed]][[dim| | 5 passed (6)]]','     [[dim|      Tests  ]][[error|1 failed]][[dim| | 65 passed (66)]]',out('Took 1.5s')]
    good=[out(' Test Files  6 passed (6)'),out('      Tests  66 passed (66)'),out('Took 1.9s')]
    fh=[tool('error','Run','./scripts/test.sh',w,'2s'),child('[[error|Exit 1]] '+d('(8 lines) (Ctrl+O to toggle)'))]
    gh=green(w)
    if w==120:
        rows=fh+[out(x) for x in start]+bad+['']+shut(w)+['']+gh+[out(x) for x in start+[' ✓ tests/discount.test.ts (9 tests) 21ms','']]+good+['']+answer(w)+['',turn('Turn took 21s (9 steps · 22:42)'),'']
        body=[hint(len(head)+len(rows)-(room-1))]+(head+rows)[-(room-1):]
    else:
        # 80 by 24 holds both runs only with each output cut to its last lines
        rows=fh+[out('▸ 3 lines above')]+bad+['']+shut(w)+['']+gh+[out('▸ 5 lines above')]+good
        body=[hint(len(head))]+rows
    save('group-open',w,body,'↑74k ↓214 · $0.04')

# run
for w in (120,80):
    x=r1('run',w)
    foot=x[-5:]; foot[1]=CUR
    body=['', ' [[done|●]] [[bold|Start]] on schedule','',' [[done|●]] [[bold|Send]] Telegram / ops','   [[rule|└]] [[dim|Delivery sent · message 4411]]','',
      ' [[error|●]] [[bold|Postcheck]]','   [[rule|└]] [[error|Failed]] [[dim|· the check after the run (environment)]]','',
      '   [[error|The remote branch changed while this run was working.]]','',
      f'   {a("◉")} {b("Kept:")} 2 files changed, 14 lines added',f'   {a("◉")} {b("Folder:")} {a("/trees/price-watch-aa11bb22")}',f'   {a("◉")} {b("Branch:")} {a("bots/price-watch-aa11bb22")}','',
      ' [[error|✻ Run failed after 4m 12s]] '+d('(24 Nov 21:50 · 2 of 3 runs done since approval)'),'',d('   Run 20261124T205000Z-aa11bb22')]
    note=' '+d('/ask why for the reason · Ctrl+T shows the steps · Esc goes back')
    if w==80: body=body[1:]+['',note]
    else: body+=['']*(34-len(body))+[note]
    write('run',w,[x[0]]+body+foot)
    # start
    x=r1('start',w)
    x=[r.replace(' [[dim|v0.1.0]]','').replace('to see every bot','to see all 3 bots').replace('Option+N  ','Ctrl+N    ') for r in x]
    x=[' [[dim|shop-helper has no conversation yet. Write a message to start one.]]' if 'no conversation yet' in r else r for r in x]
    write('start',w,x)
