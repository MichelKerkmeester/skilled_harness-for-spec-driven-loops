"""Move every page of the two hub packages to its home, split both indexes and repair each link.

Usage: python3 move.py --repo <dir>
Runs once on a tree whose five modes hold neither package. It refuses any other tree.
"""
import argparse, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from homes import HUB, CATALOG, PLAYBOOK, MODES, home, new_path, root_pages
from texts import MODE, SPLIT_INTRO

ap = argparse.ArgumentParser(); ap.add_argument('--repo', required=True); a = ap.parse_args()
R = os.path.abspath(a.repo); H = os.path.join(R, HUB)
read = lambda p: open(p, encoding='utf-8').read()
def write(p, t):
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf-8').write(t)
for m in MODES.values():
    for package in (CATALOG, PLAYBOOK):
        if os.path.exists(os.path.join(H, m, package)): sys.exit(f'{m}/{package} stands already')

# 1. The moves, as hub-relative paths.
moves = {}
for package in (CATALOG, PLAYBOOK):
    for page in root_pages(R, package):
        old, new = f'{package}/{page}.md', new_path(package, page)
        if old != new: moves[old] = new
GROUP_TITLE = {'status-and-inbox': 'Status And Inbox', 'terminal-screen': 'Terminal Screen', 'foundations': 'Foundations'}

def bump(text):
    return re.sub(r'^(version: *)(\d+)\.(\d+)\.(\d+)\.(\d+)', lambda m: f'{m[1]}{m[2]}.{m[3]}.{int(m[4]) + 1}.0', text, count=1, flags=re.M)

def relink(text, old_file, new_file):
    """Repoint every relative link of a file that stood at old_file and stands at new_file, both hub-relative."""
    od, nd = os.path.dirname(old_file), os.path.dirname(new_file)
    own_index = os.path.basename(old_file) in (CATALOG + '.md', PLAYBOOK + '.md')
    def one(m):
        label, target, tail = m[1], m[2], m[3] or ''
        if re.match(r'[a-z]+:', target) or target.startswith(('#', '/')) or ' ' in target: return m[0]
        was = os.path.normpath(os.path.join(od, target))
        if was in (f'{CATALOG}/{CATALOG}.md', f'{PLAYBOOK}/{PLAYBOOK}.md') and nd != od and not own_index:
            return m[0]  # a moved page keeps pointing at the index beside it
        if not os.path.exists(os.path.join(H, was)) and was not in moves: return m[0]
        now = moves.get(was, was)
        if was.startswith('../'): pass
        fresh = os.path.relpath(os.path.join(H, now), os.path.join(H, nd))
        if target.startswith('./') and not fresh.startswith('.'): fresh = './' + fresh
        if os.path.normpath(target) == os.path.normpath(fresh): return m[0]
        bare = label.strip('`')
        if bare == target: label = label.replace(target, fresh)
        return f'[{label}]({fresh}{tail})'
    return re.sub(r'\[([^\]\n]*)\]\(([^)#\s]+)(#[^)\s]*)?\)', one, text)

FULL = {f'{HUB}/{o}': f'{HUB}/{n}' for o, n in moves.items()}
FULL_RE = re.compile('|'.join(sorted(map(re.escape, FULL), key=len, reverse=True)))
full = lambda t: FULL_RE.sub(lambda m: FULL[m[0]], t)

# 2. Split the two indexes before any file moves.
def sections(text):
    parts = re.split(r'(?m)^(?=## \d+\. )', text)
    return parts[0], parts[1:]

def entries(section):
    parts = re.split(r'(?m)^(?=### )', section)
    return parts[0], parts[1:]

def ids_of(entry_list):
    nums = sorted(int(re.match(r'### BOT-(\d+)', e)[1]) for e in entry_list)
    runs = []
    for n in nums:
        if runs and n == runs[-1][1] + 1: runs[-1][1] = n
        else: runs.append([n, n])
    return ', '.join(f'`BOT-{x:03}`' if x == y else f'`BOT-{x:03}..BOT-{y:03}`' for x, y in runs)

def clean(entry): return re.sub(r'\n+(---\n*)?\Z', '\n', entry.rstrip() + '\n')

def split(package, group_order):
    """Every home's groups in index order: {mode: {group: (title, intro, [entries])}} and the leftover sections."""
    head, secs = sections(read(os.path.join(H, package, package + '.md')))
    out, rest = {k: {} for k in ['', *MODES]}, []
    seen = set()
    for sec in secs:
        intro, ents = entries(sec)
        placed = []
        for e in ents:
            m = re.search(r'\]\(([a-z-]+/[a-z0-9-]+)\.md\)', e)
            if m: placed.append((m[1], e))
        if not placed: rest.append(sec); continue
        title = re.sub(r' \(.*\)$', '', re.match(r'## \d+\. (.*)', sec)[1])
        text = re.sub(r'^## .*\n', '', intro).strip()
        for page, e in placed:
            seen.add(page)
            mode, group = home(package, page)
            own = page.split('/')[0]
            slot = out[mode].setdefault(group, [title if group == own else GROUP_TITLE[group].upper(), None, []])
            if group == own and slot[1] is None: slot[1] = text
            slot[2].append(clean(e))
    missing = set(root_pages(R, package)) - seen
    if missing: sys.exit(f'{package}: no index entry for {sorted(missing)}')
    for mode in out:
        for group, slot in out[mode].items():
            slot[1] = SPLIT_INTRO.get((mode, group), slot[1])
    return head, out, rest

cat_head, cats, cat_rest = split(CATALOG, None)
pb_head, books, pb_rest = split(PLAYBOOK, None)

def catalog_body(groups, start):
    text = ''
    for n, (title, intro, ents) in enumerate(groups.values(), start):
        text += f'## {n}. {title}\n\n' + (intro + '\n\n' if intro else '') + '\n---\n\n'.join(ents) + '\n---\n\n'
    return text

def playbook_body(groups, start):
    text = ''
    for n, (title, intro, ents) in enumerate(groups.values(), start):
        ents = sorted(ents, key=lambda e: int(re.match(r'### BOT-(\d+)', e)[1])) if title != 'HUB ROUTING' else ents
        rng = '' if title == 'HUB ROUTING' else f' ({ids_of(ents)})'
        text += f'## {n}. {title}{rng}\n\n{intro}\n\n' + '\n'.join(ents) + '\n---\n\n'
    return text

def tables(mode, start):
    """The automated test table and the catalog index of one home, from the rows of the hub's two tables."""
    tests = next(s for s in pb_rest if 'AUTOMATED TEST CROSS-REFERENCE' in s)
    index = next(s for s in pb_rest if 'FEATURE CATALOG CROSS-REFERENCE INDEX' in s)
    mine = {re.match(r'### (BOT-\d+)', e)[1] for g in books[mode].values() for e in g[2]}
    group_of = {re.match(r'### (BOT-\d+)', e)[1]: g[0].title() for g in books[mode].values() for e in g[2]}
    rows = []
    for line in tests.splitlines():
        m = re.match(r'(\| `[^|]*\| [^|]*\|)(.*)\|$', line)
        if not m: continue
        spans, keep = re.findall(r'BOT-\d+(?: to BOT-\d+)?', m[2]), []
        for span in spans:
            lo, hi = (re.findall(r'\d+', span) * 2)[:2]
            keep += [f'BOT-{n:03}' for n in range(int(lo), int(hi) + 1) if f'BOT-{n:03}' in mine]
        if keep: rows.append(f"{m[1]} {', '.join(dict.fromkeys(keep))} |")
    out = f'## {start}. AUTOMATED TEST CROSS-REFERENCE\n\nThe runtime\'s automated suites cover the same behavior with stubbed hosts.\n\n| Test Module | Coverage | Playbook Overlap |\n|---|---|---|\n' + '\n'.join(rows) + '\n\n---\n\n'
    irows = []
    for line in index.splitlines():
        m = re.match(r'\| (BOT-\d+) \|', line)
        if m and m[1] in mine:
            cells = line.split(' | '); cells[2] = group_of[m[1]] if m[1] in ('BOT-149', 'BOT-150', 'BOT-151', 'BOT-152', 'BOT-183') else cells[2]
            irows.append(' | '.join(cells))
    return out, irows

def playbook_index(mode):
    t = MODE[mode]; base = f'{HUB}/{t["name"]}'
    groups = books[mode]
    n = 7 + len(groups)
    tests, irows = tables(mode, n)
    bullets = lambda xs: '\n'.join(f'- {x}' for x in xs)
    return f'''---
title: "{t['name']}: Manual Testing Playbook"
description: "Operator index for the {t['name']} mode: {t['playbook'].replace('`', '')}."
version: 1.0.0.0
---

# {t['name']}: Manual Testing Playbook

> **EXECUTION POLICY**: {t['policy']} The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `{HUB}/benchmark/reports/<dated-run-label>/` by the recorder command in `{HUB}/benchmark/README.md` section 4, with `--playbook {base}/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

This is the operator index for {t['playbook']}. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

---

## 1. OVERVIEW

Each scenario stands in one file with its prompt, its commands and its expected signals. A scenario id is unique across the hub playbook and all five mode playbooks, so a new scenario takes the next free number of the hub.

### Realistic Test Model

1. An operator phrases a request the way a user would.
2. The operator runs the commands of the scenario and records each command, its output and its exit status.
3. The scenario passes only when every expected signal appears and nothing contradicts it.

---

## 2. GLOBAL PRECONDITIONS

- The working directory is the repository root.
{bullets(t['pre'])}

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- The full terminal transcript of the scenario's command block, with every `exit=` line.
- Whatever the scenario's Evidence section names, such as a `records` line, a folder listing or a status output.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 70 internal error.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.
- {t['ready']}

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

{bullets(t['waves'])}
- No wave may run from inside an AI runtime session.

---

{playbook_body(groups, 7)}{tests}## {n + 1}. FEATURE CATALOG CROSS-REFERENCE INDEX

The feature inventory of this mode lives in [`../feature-catalog/feature-catalog.md`](../feature-catalog/feature-catalog.md). Every row names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
''' + '\n'.join(irows) + '\n'

def catalog_index(mode):
    t = MODE[mode]
    return f'''---
title: "{t['name']}: Feature Catalog"
description: "Current-state inventory of the {t['name']} mode: {t['catalog'].replace('`', '')}."
trigger_phrases:
  - "{t['name']} feature catalog"
  - "{t['title'].lower()} features"
  - "{t['title'].lower()} inventory"
version: 1.0.0.0
---

# {t['name']}: Feature Catalog

This document is the current feature inventory for {t['catalog']}. Each entry summarizes one shipped capability and links to a per-feature reference that carries its source files and tests. The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../feature-catalog/feature-catalog.md).

---

## 1. OVERVIEW

{t['catalog_overview']}

---

''' + re.sub(r'\n---\n+\Z', '\n', catalog_body(cats[mode], 2))

# An index of a mode is written as if it stood at the hub root and then moved, so one link rule serves both.
fresh = {}
for mode, folder in MODES.items():
    for package, make in ((CATALOG, catalog_index), (PLAYBOOK, playbook_index)):
        text = make(mode)
        body_at = text.index('\n## 7. ' if package == PLAYBOOK else '\n## 2. ')
        fresh[f'{folder}/{package}/{package}.md'] = (text[:body_at], text[body_at:], package)

# The hub indexes keep their own words and gain the way to the modes.
def hub_playbook():
    head, secs = sections(read(os.path.join(H, PLAYBOOK, PLAYBOOK + '.md')))
    keep = ''.join(secs[:6]); n = 7 + len(books[''])
    tests, irows = tables('', n)
    rows = '\n'.join(f'| `{f}` | {MODE[m]["playbook"][0].upper() + MODE[m]["playbook"][1:]} | [{f}/{PLAYBOOK}/{PLAYBOOK}.md](../{f}/{PLAYBOOK}/{PLAYBOOK}.md) |' for m, f in MODES.items())
    index = next(s for s in pb_rest if 'FEATURE CATALOG CROSS-REFERENCE INDEX' in s)
    return head + keep + playbook_body(books[''], 7) + tests + f'''## {n + 1}. MODE PLAYBOOKS

Each mode holds the scenarios of its own work. A scenario id is unique across this playbook and the five below.

| Mode | What It Tests | Playbook |
|---|---|---|
{rows}

---

## {n + 2}. FEATURE CATALOG CROSS-REFERENCE INDEX

The hub's feature inventory lives in [`../feature-catalog/feature-catalog.md`](../feature-catalog/feature-catalog.md). Each scenario maps to the catalog entry it exercises most directly, and every row names that entry. Repository config and identity and state layout have no dedicated scenario. `identity.vitest.ts`, `repo-config.vitest.ts` and `state-root.vitest.ts` cover them.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
''' + '\n'.join(irows) + '\n'

def hub_catalog():
    head, secs = sections(read(os.path.join(H, CATALOG, CATALOG + '.md')))
    rows = '\n'.join(f'| `{f}` | {MODE[m]["catalog"][0].upper() + MODE[m]["catalog"][1:]} | [{f}/{CATALOG}/{CATALOG}.md](../{f}/{CATALOG}/{CATALOG}.md) |' for m, f in MODES.items())
    n = 2 + len(cats[''])
    return head + secs[0] + catalog_body(cats[''], 2) + f'''## {n}. MODE CATALOGS

Each mode holds the inventory of its own work.

| Mode | What It Lists | Catalog |
|---|---|---|
{rows}
'''
hub_index = {f'{PLAYBOOK}/{PLAYBOOK}.md': hub_playbook(), f'{CATALOG}/{CATALOG}.md': hub_catalog()}

# 3. Every tracked text file that may name a page, relinked from its old place while the old tree still stands.
tracked = subprocess.run(['git', '-C', R, 'ls-files', '--', '.skilled', '.github', 'README.md'], check=True, capture_output=True, text=True).stdout.split('\n')
skip = re.compile(r'/changelog/|/benchmark/reports/|^\.skilled/changelog/|trigger-index\.json$|/retrieval/fixtures/')
out, changed = {}, []
for path in tracked:
    if not path or skip.search(path) or os.path.islink(os.path.join(R, path)) or not os.path.isfile(os.path.join(R, path)): continue
    inside = path.startswith(HUB + '/')
    rel = path[len(HUB) + 1:] if inside else None
    if rel in hub_index: continue
    try: text = read(os.path.join(R, path))
    except UnicodeDecodeError: continue
    new = full(text)
    if inside and path.endswith('.md'): new = relink(new, rel, moves.get(rel, rel))
    if rel in moves and rel.split('/')[-2] != moves[rel].split('/')[-2]:
        og, ng = rel.split('/')[-2], moves[rel].split('/')[-2]
        new = new.replace(f'{og}/{os.path.basename(rel)}', f'{ng}/{os.path.basename(rel)}')
        new = re.sub(r'(?m)^- Group: .*$', f'- Group: {GROUP_TITLE[ng]}', new)
    if new != text or rel in moves:
        if path.endswith('.md'): new = bump(new)
        out[path] = new; changed.append(path)
for rel, text in hub_index.items(): out[f'{HUB}/{rel}'] = bump(relink(full(text), rel, rel))
for rel, (own, body, package) in fresh.items():
    out[f'{HUB}/{rel}'] = own + relink(full(body), f'{package}/{package}.md', rel).replace(f'../../{CATALOG}/{CATALOG}.md', f'../{CATALOG}/{CATALOG}.md')

# 4. Move, then write.
for old, new in moves.items():
    os.makedirs(os.path.dirname(os.path.join(H, new)), exist_ok=True)
    os.rename(os.path.join(H, old), os.path.join(H, new))
for path, text in out.items():
    rel = path[len(HUB) + 1:] if path.startswith(HUB + '/') else None
    write(os.path.join(H, moves[rel]) if rel in moves else os.path.join(R, path), text)
for package in (CATALOG, PLAYBOOK):
    for g in os.listdir(os.path.join(H, package)):
        d = os.path.join(H, package, g)
        if os.path.isdir(d) and not os.listdir(d): os.rmdir(d)
print(f'moved {len(moves)}, wrote {len(out)}')
for path in changed:
    rel = path[len(HUB) + 1:] if path.startswith(HUB + '/') else None
    if rel not in moves and not (rel or '').startswith((CATALOG, PLAYBOOK)): print('  reader', path)
