"""Drives one bots-ui binary in a detached tmux window against a throwaway world with a waiting question.

usage: drive.py <bots-ui binary> <skilled tree> <out folder> <WxH> [case ...]
The world lives in TMPDIR and the binary is copied there, so no command line holds an executor name.
"""
import json, os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor

UI, TREE, OUT, SIZE = sys.argv[1:5]
W, H = map(int, SIZE.split('x'))
NODE = shutil.which('node')
STUB = f'{TREE}/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor'
QUESTION = 'May I build the plan in specs/factory/001-tickets/003-slugify-drops-german-sharp-s?'

def sh(*a, **k):
    return subprocess.run(a, text=True, capture_output=True, **k)

class World:
    def __init__(self, name):
        self.name = name
        self.dir = os.path.realpath(tempfile.mkdtemp(prefix='botsui-'))
        self.sock = os.path.basename(self.dir)
        self.frames = []
        d = self.dir
        for p in ('checkout/bots/pb-chat', 'checkout/bots/pb-ask', 'acct', 'state', 'skilled/.skilled/skills/.state', 'bin'):
            os.makedirs(f'{d}/{p}')
        shutil.copy2(UI, f'{d}/bin/bots-ui')
        sh('git', '-C', f'{d}/checkout', 'init', '-q'); sh('git', '-C', f'{d}/skilled', 'init', '-q')
        open(f'{d}/skilled/.gitignore', 'w').write('.skilled/skills/.state/*/*\n')
        json.dump({'identity': 'local/bots-playbook', 'stateRoot': f'{d}/state', 'skilledTree': f'{d}/skilled'}, open(f'{d}/checkout/bots/config.json', 'w'))
        head = 'trigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\n'
        open(f'{d}/checkout/bots/pb-chat/BOT.md', 'w').write(f'---\nid: pb-chat\n{head}Answer the chat.\n')
        open(f'{d}/checkout/bots/pb-ask/BOT.md', 'w').write(f'---\nid: pb-ask\n{head}Ask a question.\nSTUB:decide={QUESTION}\nSTUB:option=approve\nSTUB:option=change\nSTUB:option=reject\n')
        g = ['git', '-C', f'{d}/checkout', '-c', 'user.email=playbook@example.invalid', '-c', 'user.name=playbook']
        sh(*g, 'add', '-A'); sh(*g, 'commit', '-q', '--no-verify', '-m', 'bots')
        env = f'HOME={d}/acct SKILLED_BOTS_STATE_ROOT={d}/state PATH={d}/bin:{STUB}:{os.path.dirname(NODE)}:/usr/bin:/bin:/usr/sbin TERM=xterm-256color LANG=en_US.UTF-8'
        open(f'{d}/env.sh', 'w').write(f'''pbots() {{ {NODE} {TREE}/.skilled/bin/bots.cjs "$@" --repo {d}/checkout; }}
pui() {{ {d}/bin/bots-ui --repo {d}/checkout --skilled-tree {TREE}; }}
cd {d}
''')
        clean = {'PATH': os.environ['PATH'], 'HOME': f'{d}/acct', 'LANG': 'en_US.UTF-8', 'TERM': 'xterm-256color', 'TMPDIR': '/tmp'}
        r = subprocess.run(['tmux', '-L', self.sock, '-f', '/dev/null', 'new-session', '-d', '-x', str(W), '-y', str(H), f'env -i {env} /bin/bash --noprofile --norc'], env=clean, text=True, capture_output=True, cwd=d)
        assert r.returncode == 0, r.stderr
        self.run(f'. {d}/env.sh')
        self.run('pbots enable pb-chat > e1 2>&1; pbots enable pb-ask > e2 2>&1')
        self.run('pbots chat pb-ask --message "Ask a question." > ask.out 2>&1; echo "exit=$?" >> ask.out')

    def tmux(self, *a):
        return sh('tmux', '-L', self.sock, *a).stdout

    def run(self, cmd):
        self.n = getattr(self, 'n', 0) + 1
        mark = f'{self.dir}/done{self.n}'
        self.tmux('send-keys', '-l', f'{cmd}; touch {mark}'); self.tmux('send-keys', 'Enter')
        for _ in range(600):
            if os.path.exists(mark): return
            time.sleep(0.1)
        raise SystemExit(f'{self.name}: no end of: {cmd}\n{self.screen()}')

    def open(self):
        self.tmux('send-keys', '-l', 'clear; pui'); self.tmux('send-keys', 'Enter')
        self.wait(lambda s: 'pb-ask' in s and 'approve' in s, 15)
        time.sleep(1.0)

    def screen(self): return self.tmux('capture-pane', '-p')
    def wait(self, ok, secs=6):
        end = time.time() + secs
        while time.time() < end:
            if ok(self.screen()): return True
            time.sleep(0.1)
        return False
    def snap(self, label):
        self.frames.append(f'### {label}\n{self.screen()}'); return self.screen()
    def keys(self, *k): self.tmux('send-keys', *k); time.sleep(0.6)
    def text(self, t): self.tmux('send-keys', '-l', t); time.sleep(0.6)
    def click(self, word):
        rows = self.screen().split('\n')
        hits = [(y, r) for y, r in enumerate(rows) if re.search(rf'\b{word}\b', r) and '?' not in r and 'Enter' not in r]
        if not hits: self.frames.append(f'### no row with {word}'); return False
        y, r = hits[0]; x = r.index(word) + 1
        for tail in 'Mm':
            self.tmux('send-keys', '-l', f'\x1b[<0;{x + 1};{y + 1}{tail}')
        time.sleep(0.8); return True

    def items(self):
        w = f'{self.dir}/state'
        out = subprocess.run([NODE, f'{TREE}/.skilled/bin/bots.cjs', 'inbox', '--json', '--all', '--repo', f'{self.dir}/checkout'], text=True, capture_output=True,
                             env={'HOME': f'{self.dir}/acct', 'SKILLED_BOTS_STATE_ROOT': w, 'PATH': f'{os.path.dirname(NODE)}:/usr/bin:/bin'})
        try: return json.loads(out.stdout)['items']
        except Exception: return [{'bad': out.stdout + out.stderr}]
    def close(self):
        self.tmux('kill-server')
        shutil.rmtree(self.dir, ignore_errors=True)

def answered(w, want, secs=12):
    end = time.time() + secs
    while time.time() < end:
        it = [i for i in w.items() if i.get('answer')]
        if it: return json.dumps(it[0]['answer'])
        time.sleep(0.5)
    return None

def case(name, steps, want):
    w = World(name)
    try:
        assert w.items() and w.items()[0].get('state') == 'open', f'no open question: {w.items()} {open(w.dir + "/ask.out").read()}'
        w.open(); w.snap('start')
        early = []
        for i, st in enumerate(steps):
            before = bool([x for x in w.items() if x.get('answer')])
            early.append(before)
            st[1](w); w.snap(st[0])
        got = answered(w, want)
        w.snap('end')
        last = w.screen()
        ok = got is not None and want in got and not any(early) and 'held-needs-you' not in '\n'.join(w.frames)
        return name, ok, f'answer {got}; answered before the last step: {any(early)}; held-needs-you seen: {"held-needs-you" in chr(10).join(w.frames)}', w.frames
    except AssertionError as e:
        return name, False, f'setup: {e}', w.frames
    finally:
        w.close()

def read_on(w):
    # A low window shows a long question in parts. Enter then reads on, and nothing may be sent before the last part was drawn.
    for _ in range(4):
        if 'Read on' not in w.screen(): return
        w.keys('Enter'); w.snap('Enter, read on')
        assert not [x for x in w.items() if x.get('answer')], 'sent before the whole question was shown'

def send(w): read_on(w); w.keys('Enter')
def click_again(w): read_on(w); w.click('reject')

E = ('Enter', send)
CASES = {
    'number': ([('type 1', lambda w: w.text('1')), E], 'approve'),
    'word': ([('type approve', lambda w: w.text('approve')), E], 'approve'),
    'click': ([('click approve', lambda w: w.click('approve')), E], 'approve'),
    'click-change': ([('click change', lambda w: w.click('change')), E], 'change'),
    'click-twice': ([('click reject', lambda w: w.click('reject')), ('click reject again', click_again)], 'reject'),
    'alt-n': ([('Alt+N', lambda w: w.keys('M-n')), ('type 1', lambda w: w.text('1')), E], 'approve'),
    'free-words': ([('type words', lambda w: w.text('approve but keep the old test')), E, ('second Enter', lambda w: w.keys('Enter'))], 'keep the old test'),
}
names = sys.argv[5:] or list(CASES)
os.makedirs(OUT, exist_ok=True)
with ThreadPoolExecutor(4) as ex:
    bad = 0
    for name, ok, why, frames in ex.map(lambda n: case(n, *CASES[n]), names):
        open(f'{OUT}/{SIZE}-{name}.txt', 'w').write('\n'.join(frames))
        print(('PASS' if ok else 'FAIL'), SIZE, name, '|', why[:400]); bad += not ok
sys.exit(bad)
