#!/usr/bin/env python3
"""Judge one row of the loop table. Exit 0 answers yes. Exit 1 prints each problem on its own line.

Every check reads git, the files and the output of the tools it runs itself. It never
trusts a report, a changelog or a ticked box, because those are written by the same
hand that did the work. A file that merely exists proves nothing, so each check looks
at content, at history or at the behavior of a tool on faults this file plants itself.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path


def _repo_root():
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / '.git').exists() and (parent / '.skilled' / 'skills').is_dir():
            return parent
    raise SystemExit('check.py must stand inside the repository it judges')


W = _repo_root()
HERE = Path(__file__).resolve().parent
PACKET = HERE.parent
AI = (Path.home() / 'MEGA/Development/AI Systems/AI Systems')
HOLYARRS = AI / 'Skilled - HolyArrs x Sofa Time'
TRANSCRIBER = AI / 'Skilled - Meeting Transcriber'
MONEYBIRD = AI / 'Skilled - Moneybird Accountant'
PROTON = AI / 'Skilled - Proton Suite'
MEDIA = AI / 'Media Editor'
PRODUCT_OWNER = AI / 'Barter - Product Owner'
DOCUMENT_WRITER = AI / 'Barter - Document Writer'
AI_REPO = AI.parent
LOOP_HOME = 'AI Systems/z — Claude Project Sync Loop'

BASE = '615281006f4d06780dfdf7cdec57845a7b6c403a'
REPAIR_BASE = '1e41dbed8229fcd508b48c509436cb81985b5716'
PHASE10 = (Path.home() / 'MEGA/Development/Skilled/specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/scratch/phase10/rev/work')
# A read of origin/main apart needs more than .skilled: the validator checks cited paths
# against the repository root and asks git check-ignore, so the copy carries the cited
# top-level folders and the root .gitignore, and is a repository of its own.
ARCHIVE_PATHS = ('.skilled', '.opencode', '.claude', '.codex', '.github', '.vibe', '.gitignore')
SK = '.skilled/skills/'
CATALOG_SKILL = SK + 'sk-doc/sk-create-skill'
PLAYBOOK_SKILL = SK + 'sk-doc/sk-create-manual-testing-playbook'
OLD_BENCHMARK = SK + 'sk-doc/sk-create-benchmark'
CATALOG_TOOL = CATALOG_SKILL + '/scripts/catalog.py'
PLAYBOOK_TOOL = PLAYBOOK_SKILL + '/scripts/playbook.cjs'
VALIDATOR = CATALOG_SKILL + '/scripts/validate_catalog_package.py'
HOOK = '.skilled/scripts/git-hooks/pre-commit'
COMMANDS = '.skilled/commands/create'
SAMPLE = SK + 'sk-git'
# The settled markers of the generated index block and the pilot that carries it first.
MARKER_START = '<!-- playbook-index:start, written by playbook.cjs sync -->'
MARKER_END = '<!-- playbook-index:end -->'
PILOT_ROOT = SK + 'mcp-browser-use/mcp-chrome-devtools/manual-testing-playbook/manual-testing-playbook.md'
PILOT_TAGS = ('chrome-devtools', 'pilot')
ACCEPTED_LOSSES = PACKET / '013-automate-the-playbook' / 'accepted-losses.txt'
ROLLOUT_MIN_ROOTS = 57
SHARED = SK + 'sk-doc/shared'
HOOKS = '.skilled/hooks'
CATALOG_COMMAND = ['feature-catalog.md', 'assets/create-feature-catalog.yaml',
                   'assets/create-feature-catalog-presentation.txt']
PLAYBOOK_COMMAND = ['manual-testing-playbook.md', 'assets/create-manual-testing-playbook.yaml',
                    'assets/create-manual-testing-playbook-presentation.txt']
BENCH_COMMAND = ['benchmark.md', 'assets/create-benchmark.yaml',
                 'assets/create-benchmark-presentation.txt']
# The footprint of the benchmark merge: what must stand committed on the current branch.
MERGE_PATHS = ([OLD_BENCHMARK, PLAYBOOK_SKILL, SK + 'sk-doc/mode-registry.json', SK + 'sk-doc/hub-router.json']
               + [COMMANDS + '/' + rel for rel in BENCH_COMMAND])
CATALOG_SUBCOMMANDS = ['check', 'sync', 'add', 'drift', 'facts', 'convert']
PLAYBOOK_SUBCOMMANDS = ['check', 'sync', 'add', 'drift', 'facts', 'run', 'record', 'benchmark']
BUDGET_CATALOG = 30 * 1024
BUDGET_PLAYBOOK = 60 * 1024
GATE_SECONDS = 5.0
# A red run that also stood red before this work is not a regression. This one test is
# red for a reason outside this loop, so it is named here with its reason instead of
# being rediscovered on every run.
KNOWN_RED = [('Spec-Kit Check', 'generate-context-board-refresh', 'known red from another session')]
# The marks a failed log carries on its failing lines: a vitest failure badge, a pytest
# verdict, a tap verdict or the step error GitHub appends.
FAIL_MARK = re.compile(r'(❯|✗|×|\bFAIL\b|\bFAILED\b|not ok|##\[error\])')

DEADLINE = time.monotonic() + 90.0
problems = []


def need(ok, text):
    if not ok:
        problems.append(text)


def run(cmd, cwd=W, timeout=90):
    left = DEADLINE - time.monotonic()
    if left <= 0:
        return 124, 'the time budget of this check is spent'
    try:
        done = subprocess.run([str(c) for c in cmd], cwd=str(cwd), capture_output=True, text=True,
                              stdin=subprocess.DEVNULL, timeout=min(timeout, left))
        return done.returncode, done.stdout + done.stderr
    except subprocess.TimeoutExpired:
        return 124, f'{" ".join(str(c) for c in cmd)[:120]} ran past its time bound'
    except OSError as error:
        return 127, f'{cmd[0]} could not start: {error}'


def run_timed(cmd, cwd=W, timeout=90):
    start = time.monotonic()
    code, out = run(cmd, cwd, timeout)
    return code, out, time.monotonic() - start


def rev(ref, cwd=W):
    return run(['git', 'rev-parse', ref], cwd)[1].strip()


def tree(ref, prefix, cwd=W):
    out = run(['git', '-c', 'core.quotePath=false', 'ls-tree', '-r', ref, '--', prefix], cwd)[1]
    return {line.split('\t', 1)[1]: line.split()[2] for line in out.splitlines() if '\t' in line}


def texts(repo, ref, paths):
    """Read many files of one commit in one call."""
    paths = list(paths)
    if not paths:
        return {}
    feed = ''.join(f'{ref}:{path}\n' for path in paths).encode()
    raw = subprocess.run(['git', 'cat-file', '--batch'], cwd=str(repo), input=feed,
                         capture_output=True).stdout
    found, at = {}, 0
    for path in paths:
        end = raw.index(b'\n', at)
        size = int(raw[at:end].split()[-1])
        found[path] = raw[end + 1:end + 1 + size]
        at = end + 2 + size
    return found


def strip_links(text):
    return re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', text)


def norm(text):
    return ' '.join(text.split())


def slug(title):
    return re.sub(r'\s', '-', re.sub(r'[^\w\s-]', '', title.lower()))


def ignored(repo, paths):
    """The paths git refuses to track here, so a copy cannot be asked to hold them."""
    if not paths:
        return set()
    done = subprocess.run(['git', 'check-ignore', '--stdin'], cwd=str(repo), input='\n'.join(paths) + '\n',
                          capture_output=True, text=True)
    # Paths carry spaces, so only a newline separates them.
    return set(done.stdout.splitlines())


def fetch(repo, remote, branch):
    env = dict(os.environ)
    if 'Barter-BV/' in run(['git', 'remote', 'get-url', remote], repo)[1]:
        # Only this account can read that remote. The token stays in the environment of the one call.
        env['GH_TOKEN'] = run(['gh', 'auth', 'token', '--user', 'michelkerkmeester-barter'])[1].strip()
    left = DEADLINE - time.monotonic()
    done = subprocess.run(['git', 'fetch', '--quiet', remote, branch], cwd=str(repo), env=env,
                          capture_output=True, text=True, stdin=subprocess.DEVNULL,
                          timeout=max(1.0, min(120.0, left)))
    need(done.returncode == 0, f'{remote} {branch} could not be fetched in {repo.name}: {done.stderr.strip()[-200:]}')


def side_by_side(jobs, workers=6):
    """Run independent callables together. Each job appends its own problems."""
    with ThreadPoolExecutor(max_workers=workers) as pool:
        list(pool.map(lambda job: job(), jobs))


# ── Facts ────────────────────────────────────────────────────────────
# A rewrite by a model drops small things first: a command in backticks, a path, a
# number, or the sentence that carries an exception. These are extracted here rather
# than by the tool under judgment, so the judge does not grade itself.
CONSTRAINT = re.compile(r'\b(except|unless|only|never|at most)\b', re.I)
SPAN = re.compile(r'`([^`\n]+)`')
PATH_TOKEN = re.compile(r'(?<![\w.-])([\w.-]+(?:/[\w.-]+)+)')
NUMBER = re.compile(r'(?<![\w.])\d+(?:\.\d+)*(?![\w.])')


def facts_of(text):
    found = set()
    for span in SPAN.findall(text):
        span = span.strip()
        if span:
            found.add(('span', span))
    plain = strip_links(text)
    for token in PATH_TOKEN.findall(plain):
        found.add(('path', token.rstrip('.,;:')))
    for number in NUMBER.findall(plain):
        found.add(('number', number))
    for sentence in re.split(r'(?<=[.!?])\s+|\n', plain):
        if CONSTRAINT.search(sentence) and len(sentence.strip()) > 15:
            found.add(('rule', norm(sentence)))
    return found


def missing_facts(old_text, new_texts):
    """Facts of the old text that stand nowhere in the new texts."""
    hay = norm(strip_links('\n'.join(new_texts)))
    lost = []
    for kind, value in sorted(facts_of(old_text)):
        if kind == 'number':
            if not re.search(r'(?<![\w.])' + re.escape(value) + r'(?![\w.])', hay):
                lost.append(f'number {value}')
        elif value not in hay:
            lost.append(f'{kind} {value[:110]}')
    return lost


# ── What a command tells a model to load ─────────────────────────────
# The budget is measured from the command texts themselves, so a slimmed command
# measures small and a bloated one measures large without anyone editing this file.
VERB = re.compile(r'\b(load|read|open|consult|review)s?\b', re.I)
LOAD_TOKEN = re.compile(r'`?([\w./{}-]+\.(?:md|py|cjs|mjs|yaml|yml|txt|json|sh|ts))`?')
DIR_TOKEN = re.compile(r'`?((?:\.[\w.-]+|[\w.-]+)(?:/[\w.-]+)+/)`?')


def command_load(tellers):
    """Bytes of the files the tellers tell a model to load, and the names that resolve nowhere."""
    texts = {}
    for rel in tellers:
        file = W / COMMANDS / rel
        if file.is_file():
            texts[rel] = file.read_text(encoding='utf-8', errors='replace')
    roots = [W, W / COMMANDS / 'assets'] + [(W / COMMANDS / rel).parent for rel in texts]
    search = [W / COMMANDS / 'assets']
    for text in texts.values():
        for match in DIR_TOKEN.findall(text):
            directory = W / match
            if directory.is_dir() and str(directory).startswith(str(W / '.skilled')):
                roots.append(directory)
                search.append(directory)
    seen, unresolved = {}, set()

    def resolve(token):
        for root in roots:
            candidate = root / token
            if candidate.is_file():
                return candidate
        if '/' in token:
            # A relative path may stand under any skill, so the shortest match under .skilled wins.
            best = None
            skilled = W / '.skilled'
            if skilled.is_dir():
                for candidate in skilled.glob(f'**/{token}'):
                    if candidate.is_file() and (best is None or len(str(candidate)) < len(str(best))):
                        best = candidate
            return best
        best = None
        for root in search:
            if not root.is_dir():
                continue
            for candidate in root.rglob(token):
                if candidate.is_file() and (best is None or len(str(candidate)) < len(str(best))):
                    best = candidate
        return best

    for rel, text in texts.items():
        for line in text.splitlines():
            if '{' in line or not VERB.search(line):
                continue
            for token in LOAD_TOKEN.findall(line):
                if '{' in token:
                    continue
                target = resolve(token)
                if target is None:
                    unresolved.add(token)
                else:
                    seen[str(target)] = target.stat().st_size
    return sum(seen.values()), seen, sorted(unresolved)


# ── Temporary repositories ──────────────────────────────────────────
# Every tool is judged on a copy, so a fault this file plants never touches the real
# repository and a half-done tool cannot damage real work.
GIT_ENV = ['-c', 'user.name=check', '-c', 'user.email=check@example.invalid',
           '-c', 'core.hooksPath=/dev/null', '-c', 'core.excludesFile=/dev/null', '-c', 'gc.auto=0', '-c', 'maintenance.auto=false']


def git(repo, *args):
    return run(['git', *GIT_ENV, *args], repo)


def commit_all(repo, message):
    code, out = git(repo, 'add', '-A')
    need(code == 0, f'could not stage the copy: {out.strip()[-200:]}')
    # A copy that needed no repair has nothing to commit, and that is the state every step works towards.
    code, out = git(repo, 'commit', '-q', '--allow-empty', '-m', message)
    need(code == 0, f'could not commit the copy: {out.strip()[-200:]}')


def copy_sources(repo, pkg_rel):
    """Copy the files a package names in backticks, so source paths resolve in the copy."""
    pkg = repo / pkg_rel
    copied = 0
    for file in sorted(pkg.rglob('*.md')):
        if 'z_benchmark' in file.parts or copied > 400:
            continue
        real = W / file.relative_to(repo)
        for span in SPAN.findall(file.read_text(encoding='utf-8', errors='replace')):
            span = span.strip()
            if '/' not in span or ' ' in span:
                continue
            for source, rel in ((W / span, span), ((real.parent / span).resolve(), None)):
                try:
                    inside = source.is_file() and str(source).startswith(str(W) + os.sep)
                except OSError:
                    inside = False
                if not inside:
                    continue
                rel = rel or str(source.relative_to(W))
                target = repo / rel
                if not target.exists():
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(source, target)
                    copied += 1
                break


def build_package_repo(root, tool_rel):
    """A temporary git repository holding one real package and the tool that judges it."""
    repo = root / 'repo'
    repo.mkdir(parents=True)
    shutil.copytree(W / SAMPLE, repo / SAMPLE, ignore=shutil.ignore_patterns('node_modules', '.git'))
    tool_path = Path(tool_rel)
    shutil.copytree(W / tool_path.parent, repo / tool_path.parent,
                    ignore=shutil.ignore_patterns('node_modules', '.git'))
    # Both tools import the shared scripts and the hook flags and read the templates of their own
    # skill, so the copy carries all three.
    for extra in (SHARED, HOOKS, tool_path.parent.parent / 'assets'):
        shutil.copytree(W / extra, repo / extra,
                        ignore=shutil.ignore_patterns('node_modules', '.git', '__pycache__'))
    if tool_path == Path(PLAYBOOK_TOOL):
        # The playbook tool writes the catalog side through catalog.py, so the copy carries
        # that tool and the scripts it imports.
        catalog_scripts = Path(CATALOG_TOOL).parent
        shutil.copytree(W / catalog_scripts, repo / catalog_scripts,
                        ignore=shutil.ignore_patterns('node_modules', '.git', '__pycache__'))
    # The node tools resolve packages that git does not track, so the copy borrows them,
    # the same depths the gate clone borrows.
    for pattern in ('.skilled/*/node_modules', '.skilled/skills/*/node_modules'):
        for direction in sorted(W.glob(pattern)):
            link = repo / direction.relative_to(W)
            link.parent.mkdir(parents=True, exist_ok=True)
            if not link.exists():
                link.symlink_to(direction)
    copy_sources(repo, SAMPLE)
    git(repo, 'init', '-q', '-b', 'main')
    commit_all(repo, 'sample')
    return repo


def old_layout_repo(root, name, tool_rel):
    """A temporary repository holding one package as it stood before the reading layout."""
    repo = root / name
    repo.mkdir(parents=True)
    ref = rev(REPAIR_BASE + '^')
    files = tree(ref, SAMPLE)
    need(bool(files), f'no package stands at the commit before the reading layout ({ref[:8]})')
    for path, body in texts(W, ref, list(files)).items():
        target = repo / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)
    tool_path = Path(tool_rel)
    shutil.copytree(W / tool_path.parent, repo / tool_path.parent,
                    ignore=shutil.ignore_patterns('node_modules', '.git', '__pycache__'))
    for extra in (SHARED, HOOKS):
        shutil.copytree(W / extra, repo / extra,
                        ignore=shutil.ignore_patterns('node_modules', '.git', '__pycache__'))
    git(repo, 'init', '-q', '-b', 'main')
    commit_all(repo, 'old layout')
    return repo


def run_tool(repo, tool_rel, runner, *args):
    return run([runner, str(repo / tool_rel), *args], repo)


def clone_of(base, root, name):
    target = root / name
    code, out = run(['git', 'clone', '--quiet', str(base), str(target)], root)
    need(code == 0, f'could not clone the copy: {out.strip()[-200:]}')
    return target


def edit(file, old, new, label, count=1):
    """Plant one fault. A string that is not there means the copy moved under this check."""
    text = file.read_text(encoding='utf-8')
    if old not in text:
        need(False, f'could not plant {label}: the expected text is not in {file.name}')
        return False
    file.write_text(text.replace(old, new, count), encoding='utf-8')
    return True


def hashes(repo):
    """The content hashes of a copy, without its git state or its borrowed packages."""
    found = {}
    for dirpath, dirnames, filenames in os.walk(repo):
        dirnames[:] = [d for d in dirnames if d not in ('.git', 'node_modules')]
        for name in filenames:
            file = Path(dirpath) / name
            found[str(file.relative_to(repo))] = hashlib.sha256(file.read_bytes()).hexdigest()
    return found


def clone_state(root):
    """A temporary clone that holds the working state of W, hooks included."""
    repo = root / 'repo'
    code, out = run(['git', 'clone', '--quiet', str(W), str(repo)], root)
    need(code == 0, f'could not clone the repository: {out.strip()[-200:]}')
    if code != 0:
        return None
    status = run(['git', 'status', '--porcelain', '-uall'], W)[1]
    for line in status.splitlines():
        if len(line) < 4:
            continue
        flag, path = line[:2], line[3:]
        if ' -> ' in path:
            path = path.split(' -> ', 1)[1]
        target = repo / path
        if 'D' in flag:
            if target.exists():
                target.unlink()
        elif (W / path).is_file():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(W / path, target)
    # The gates call node tools whose packages are not tracked, so the clone borrows them.
    for direction in sorted(W.glob('.skilled/**/node_modules'), key=lambda p: len(str(p))):
        if len(direction.relative_to(W).parts) > 4:
            continue
        link = repo / direction.relative_to(W)
        link.parent.mkdir(parents=True, exist_ok=True)
        if not link.exists():
            link.symlink_to(direction)
    commit_all(repo, 'working state')
    # The hooks run in place, because the message hook finds its validator beside itself.
    hooks = repo / '.skilled/scripts/git-hooks'
    (hooks / 'pre-commit').chmod(0o755)
    git(repo, 'config', 'core.hooksPath', str(hooks))
    git(repo, 'config', 'skilled.trustRepoHooks', 'true')
    return repo


# ── Origin and CI ────────────────────────────────────────────────────
_run_cache = {}


def gh_runs(commit):
    if commit in _run_cache:
        return _run_cache[commit]
    code, out = run(['gh', 'run', 'list', '--commit', commit, '--limit', '100', '--json',
                     'databaseId,name,displayTitle,status,conclusion,workflowName,headSha'], W, timeout=60)
    try:
        runs = json.loads(out) if code == 0 else []
    except ValueError:
        runs = []
    _run_cache[commit] = runs
    return runs


def known_red(run_row):
    """The reason a red run is excused, or None. An excuse covers only the named test:
    a failed log that names any other failing test or failing job makes the run a fault."""
    for workflow, test, reason in KNOWN_RED:
        if run_row.get('workflowName') != workflow:
            continue
        if test in (run_row.get('name', '') + run_row.get('displayTitle', '')):
            return reason
        code, out = run(['gh', 'run', 'view', str(run_row['databaseId']), '--log-failed'], W, timeout=60)
        if code != 0 or test not in out:
            continue
        # A log line carries its job and step before the text, and a continuation line
        # inherits them. The excuse holds only when every failing line stands in a job
        # and step that also names the named test.
        named, other = set(), set()
        where = ('?', '?')
        for line in out.splitlines():
            parts = line.split('\t', 2)
            if len(parts) == 3:
                where = (parts[0], parts[1])
            if test in line:
                named.add(where)
            elif FAIL_MARK.search(line):
                other.add(where)
        stray = other - named
        if stray:
            need(False, f'{workflow}: run {run_row.get("databaseId")} fails outside {test}, '
                        f'in {sorted(stray)[:3]}')
            return None
        return reason
    return None


def ci_green(tip, label):
    runs = gh_runs(tip)
    need(bool(runs), f'{label}: no CI run stands for {tip[:8]}')
    before = {row['workflowName']: row['conclusion'] for row in gh_runs(BASE)}
    for row in runs:
        name = row.get('workflowName', '?')
        if row.get('status') != 'completed':
            need(False, f'{label}: {name} is {row.get("status")} on {tip[:8]}')
            continue
        conclusion = row.get('conclusion')
        if conclusion in (None, 'success', 'neutral', 'skipped'):
            continue
        if known_red(row):
            continue
        was = before.get(name)
        if was not in (None, 'success', 'neutral', 'skipped'):
            continue
        stood = was if was else 'no run'
        need(False, f'{label}: {name} ended {conclusion} on {tip[:8]} and stood {stood} on the base commit')


def origin_tip():
    fetch(W, 'origin', 'main')
    return rev('origin/main')


def landed(label, paths, proof):
    """The work is on origin/main and its CI is green. proof reads the tree of origin/main."""
    tip = origin_tip()
    need(tip != BASE, f'{label}: origin/main still stands at the measured base')
    code, out = run(['git', 'log', '--format=%H', f'{BASE}..{tip}', '--', *paths], W)
    commits = out.split()
    need(bool(commits), f'{label}: no commit on origin/main touches {paths[0]}')
    if commits:
        code, out = run(['git', 'branch', '-r', '--contains', commits[0]], W)
        need('origin/main' in out, f'{label}: the newest commit touching {paths[0]} is not on origin/main')
    there = tree(tip, '.skilled')
    proof(there, tip)
    ci_green(tip, label)


# ── Root playbooks and catalogs ─────────────────────────────────────
SKIP_PARTS = {'specs', 'scratch', 'z_benchmark', 'node_modules', '.git'}


def walk_named(root, name):
    """Directories called name under root, without descending into generated or vendored trees."""
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_PARTS]
        if os.path.basename(dirpath) == name:
            yield Path(dirpath)


def search_roots(root):
    return [candidate for candidate in (root / '.skilled/skills', root / '.pi/extensions') if candidate.is_dir()]


def root_playbooks(root):
    """Every playbook root file: a Markdown file directly inside a manual-testing-playbook folder."""
    found = []
    for base in search_roots(root):
        for direction in walk_named(base, 'manual-testing-playbook'):
            found.extend(sorted(direction.glob('*.md')))
    return found


def catalog_packages(root):
    """Package roots that hold a catalog in the references layout."""
    found = []
    for base in search_roots(root):
        for direction in walk_named(base, 'feature-catalog'):
            if direction.parent.name == 'references' and (direction / 'feature-catalog.md').is_file():
                found.append(direction.parent.parent)
    return found


def skill_arg(root, package):
    """The name a tool takes for a package: its path under the skills root."""
    return str(package.relative_to(root / SK.rstrip('/')))


# A repair report skips the entries about front matter or titles: those fields carry
# their own was and now direction, so the sentence test below does not apply to them.
REPAIR_SKIP = re.compile(r'front ?matter|\btitle\b', re.I)
SENTENCE_END = re.compile(r'''[.!?]["'`)\]]*`?$''')
BULLET_START = re.compile(r'^([-*+]\s|\||\*\*)')


def adjacent_capitals(line):
    """Two words in capitals of four letters and more next to each other, or None."""
    words = []
    for token in line.split():
        word = token.strip('"\'`,:;()[]{}<>*!?')
        letters = [c for c in word if c.isalpha()]
        words.append((word, len(letters)) if letters and all(c.isupper() for c in letters) else (None, 0))
    for (first, n1), (second, n2) in zip(words, words[1:]):
        if first and second and n1 >= 4 and n2 >= 4:
            return f'{first} {second}'
    return None


def whole_units(text):
    """The normalized whole lines and table cells of a file, for the sentence shape test."""
    units = set()
    for line in text.splitlines():
        s = norm(line).strip()
        if not s:
            continue
        units.add(s)
        stripped = re.sub(r'^([-*+]\s+|\|\s*)', '', s)
        stripped = re.sub(r'\s*\|$', '', stripped)
        if stripped:
            units.add(norm(stripped))
        for cell in s.split('|'):
            cell = norm(cell).strip().strip('`').strip()
            if cell:
                units.add(cell)
    return units


def feature_text(text, feature):
    """The text of one feature in a catalog file: its H2 section, or its row in an index table."""
    lines = text.splitlines()
    want = norm(feature).casefold()
    for i, line in enumerate(lines):
        match = re.match(r'^##\s+(.+?)\s*$', line)
        if match and norm(match.group(1)).casefold() == want:
            end = next((j for j in range(i + 1, len(lines)) if re.match(r'^##\s+', lines[j])), len(lines))
            return '\n'.join(lines[i:end])
    rows = []
    for line in lines:
        if any(norm(label).casefold() == want for label in re.findall(r'\[([^\]]+)\]\(', line)):
            rows.append(line)
    return '\n'.join(rows)


# ── The rows ────────────────────────────────────────────────────────

# The lead rejected these repairs. Five put the scenario back as words beside a link, which hides
# the row type, and one adds a historical note to a sentence it leaves as it was.
REJECTED_REPAIRS = {
    ('features.md', 'The board line of a handover'),
    ('features--scorer-fusion.md', 'Analytical Lane Fusion'),
    ('features--scorer-fusion.md', 'Registry Projection Drift Guard and workflowMode Publication'),
    ('features--scorer-fusion.md', 'Top-2 Ambiguity Window'),
    ('features--scorer-fusion.md', 'Lane Contribution Attribution'),
    ('features--scorer-fusion.md', 'Lane Weights Configuration'),
}


def read_skilled():
    """The repairs are on origin/main, the packages pass, no title shouts, rows are links."""
    tip = origin_tip()
    code, out = run(['git', 'log', '--format=%H', '--name-only', f'{BASE}..{tip}', '--', SK], W)
    touched = [line for line in out.splitlines()
               if '/references/feature-catalog/' in line or ('/manual-testing-playbook/' in line and '/z_benchmark/' not in line)]
    need(bool(touched), 'no commit on origin/main after the measured base touches a catalog or playbook file')
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp) / 'main'
        root.mkdir()
        # A worktree of the whole repository takes minutes. The archive of the paths the
        # validator and the scans read takes seconds and proves the same tree.
        present = set(run(['git', 'ls-tree', '--name-only', tip], W)[1].splitlines())
        archive = Path(temp) / 'main.tar'
        code, out = run(['git', 'archive', '--format=tar', '-o', str(archive), tip,
                         *[p for p in ARCHIVE_PATHS if p in present]], W)
        need(code == 0, f'could not archive origin/main apart: {out.strip()[-200:]}')
        if code != 0:
            return
        code, out = run(['tar', '-xf', str(archive), '-C', str(root)], W)
        need(code == 0, f'could not unpack the archive of origin/main: {out.strip()[-200:]}')
        if code != 0:
            return
        # The validator asks git check-ignore for the paths a catalog cites, so the copy
        # is a repository of its own.
        run(['git', 'init', '-q'], root)

        def validate():
            code, out = run(['python3', str(root / VALIDATOR)], root, timeout=100)
            need(code == 0, f'the package validator refuses origin/main: {out.strip()[-300:]}')

        def count_packages():
            found = catalog_packages(root)
            need(len(found) == 30, f'{len(found)} packages hold a catalog on origin/main, the plan measured 30')

        def capitals():
            # The validator asks this of the category titles of a root index, so the scan reads those alone.
            for package in catalog_packages(root):
                index = package / 'references/feature-catalog/feature-catalog.md'
                if not index.is_file():
                    continue
                text = index.read_text(encoding='utf-8', errors='replace')
                if text.startswith('---'):
                    text = text[3:].partition('\n---')[2]
                for level, title in re.findall(r'^(#{1,6})\s+(.+?)\s*$', text, re.M):
                    if len(level) != 2 or title.casefold() in ('overview', 'notes'):
                        continue
                    name = strip_links(title)
                    if name == name.upper() and len(re.findall(r'[A-Z]', name)) > 4:
                        need(False, f'{index.relative_to(root)} shouts a title: {title[:80]}')
            # The front matter title and the H1 of every catalog file may not shout either:
            # two words in capitals of four letters and more next to each other are a fault.
            for package in catalog_packages(root):
                for file in sorted((package / 'references/feature-catalog').rglob('*.md')):
                    lines = file.read_text(encoding='utf-8', errors='replace').splitlines()
                    targets = []
                    if lines and lines[0].strip() == '---':
                        for line in lines[1:]:
                            if line.strip() == '---':
                                break
                            match = re.match(r'title:\s*(.*)', line)
                            if match:
                                targets.append(('the front matter title', match.group(1)))
                    for line in lines:
                        match = re.match(r'^#\s+(.+?)\s*$', line)
                        if match:
                            targets.append(('the H1', match.group(1)))
                            break
                    for kind, value in targets:
                        shout = adjacent_capitals(value)
                        if shout:
                            need(False, f'{file.relative_to(root)} shouts {kind}: {shout}')

        def rows_are_links():
            # A Playbook row that names its scenario as words hides it from a reader who clicks.
            for package in catalog_packages(root):
                for file in sorted((package / 'references/feature-catalog').glob('features*.md')):
                    in_source = False
                    for number, line in enumerate(file.read_text(encoding='utf-8', errors='replace').splitlines(), 1):
                        heading = re.match(r'^#{2,6}\s+(.+?)\s*$', line)
                        if heading:
                            in_source = heading.group(1).strip().casefold() == 'source'
                            continue
                        if not in_source or not line.startswith('|'):
                            continue
                        cells = [cell.strip() for cell in line.strip().strip('|').split('|')]
                        if len(cells) < 3:
                            continue
                        if cells[0] == 'File' or (cells[0] and set(cells[0]) <= set('-: ')):
                            continue
                        if cells[1].casefold() != 'playbook':
                            continue
                        cell = cells[0]
                        # The file cell carries a markdown link or a plain path, never only the
                        # words that name the scenario, because words hide the file from a click.
                        bare = cell.strip('`')
                        linked = re.search(r'\[[^\]]*\]\([^)]+\)', cell)
                        pathed = re.search(r'\S+/\S+', bare) or re.search(r'\S+\.[A-Za-z0-9]{1,8}\b', bare)
                        if not linked and not pathed:
                            need(False, f'{file.relative_to(root)}:{number} names the scenario as words, '
                                         f'not as a link or a plain path: {cell[:60]}')

        def repairs():
            """Every repair the second reader recorded stands on origin/main: the old sentence is gone."""
            if not PHASE10.is_dir():
                need(False, f'the reading-layout repair reports are not at {PHASE10}')
                return
            reports = sorted(PHASE10.glob('skilled__*.json'))
            need(bool(reports), f'no repair report stands in {PHASE10}')
            # The file name of a report is the path with / written as __ and .md written as .json.
            paths = {report.name[len('skilled__'):-len('.json')].replace('__', '/') + '.md': report
                     for report in reports}
            at_base = tree(REPAIR_BASE, SK)
            old_texts = {path: body.decode('utf-8', 'replace')
                         for path, body in texts(W, REPAIR_BASE, [p for p in paths if p in at_base]).items()}
            for path, report in sorted(paths.items()):
                old = old_texts.get(path)
                tip_file = root / path
                if old is None:
                    if not tip_file.is_file():
                        need(False, f'{report.name} maps to {path}, which stands neither at '
                                     f'{REPAIR_BASE[:8]} nor on origin/main')
                    continue
                if not tip_file.is_file():
                    continue
                new = tip_file.read_text(encoding='utf-8', errors='replace')
                try:
                    data = json.loads(report.read_text(encoding='utf-8'))
                except ValueError:
                    need(False, f'{report.name} is not valid JSON')
                    continue
                old_n, units = norm(old), whole_units(old)
                for entry in data.get('fixed', []):
                    feature = entry.get('feature', '')
                    if REPAIR_SKIP.search(feature):
                        continue
                    if (Path(path).name, feature) in REJECTED_REPAIRS:
                        continue
                    was, now = entry.get('was', ''), entry.get('now', '')
                    if not was or not now:
                        continue
                    was_n = norm(was).strip()
                    if was_n not in old_n:
                        continue
                    # Only a whole sentence or bullet that stood word for word is judged.
                    if not (SENTENCE_END.search(was_n) or BULLET_START.match(was_n) or was_n in units):
                        continue
                    if was_n in norm(now):
                        continue
                    if was_n in norm(feature_text(new, feature)):
                        need(False, f'{path}: the repair of {feature!r} is not on origin/main, '
                                     f'it still holds: {was_n[:80]}')

        side_by_side([validate, count_packages, capitals, rows_are_links, repairs], workers=5)


def land_transcriber():
    """The Transcriber remote holds the landed versions, the layout and its own green checks."""
    need(TRANSCRIBER.is_dir(), f'{TRANSCRIBER} is not there')
    if problems:
        return
    fetch(TRANSCRIBER, 'origin', 'main')
    tip = rev('origin/main', TRANSCRIBER)
    pins = {'sk-cli--skilled-transcriber/SKILL.md': '0.1.23.0', 'sk-code--skilled-transcriber/SKILL.md': '0.1.11.0'}
    for path, wanted in pins.items():
        code, out = run(['git', 'show', f'{tip}:{path}'], TRANSCRIBER)
        found = re.search(r'^version:\s*["\']?([\d.]+)', out, re.M)
        need(code == 0 and found and [int(n) for n in found.group(1).split('.')] >= [int(n) for n in wanted.split('.')],
             f'the Transcriber holds {path} at {found and found.group(1) or "no version"}, the landed state is {wanted} or newer')
    there = tree(tip, '.', TRANSCRIBER)
    for path in ('app/feature-catalog/feature-catalog.md',
                 'sk-cli--skilled-transcriber/references/feature-catalog/feature-catalog.md'):
        need(path in there, f'the Transcriber remote has no catalog at {path}')
    if problems:
        return
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp) / 'transcriber'
        code, out = run(['git', 'worktree', 'add', '--quiet', '--detach', str(root), tip], TRANSCRIBER)
        need(code == 0, f'could not check out the Transcriber apart: {out.strip()[-200:]}')
        if code != 0:
            return
        try:
            own = [['python3', '-I', 'scripts/checks/check_catalog_anchors.py', '--catalog', 'app/feature-catalog',
                    '--root', 'app', '--features', 'app/maintenance/features.tsv'],
                   ['python3', '-I', 'scripts/checks/check_playbook_scenarios.py', '--playbook', 'app/manual-testing-playbook',
                    '--catalog', 'app/feature-catalog'],
                   ['python3', '-I', 'scripts/checks/check_readme_images.py', '--root', '.'],
                   ['python3', '-I', 'scripts/checks/test_check_catalog_anchors.py'],
                   ['python3', '-I', 'scripts/checks/test_check_playbook_scenarios.py']]

            def run_own(cmd):
                code, out = run(cmd, root, timeout=100)
                need(code == 0, f'the Transcriber own check {cmd[2]} exited {code}: {out.strip()[-200:]}')

            def validate():
                for package in ('app', 'sk-cli--skilled-transcriber'):
                    code, out = run(['python3', str(W / VALIDATOR), '--repo-root', str(root), '--skills-root', str(root),
                                     '--package', package, '--strict'], root, timeout=100)
                    need(code == 0, f'the catalog validator refuses the Transcriber package {package}: {out.strip()[-200:]}')

            side_by_side([lambda cmd=cmd: run_own(cmd) for cmd in own] + [validate], workers=6)
        finally:
            run(['git', 'worktree', 'remove', '--force', str(root)], TRANSCRIBER)


# A move rewrites the paths inside a file, so old text is read through this map before its facts are compared.
REMAP = [(OLD_BENCHMARK, PLAYBOOK_SKILL),
         ('references/behavior-benchmark/', 'references/benchmark/'),
         ('references/shared/', 'references/benchmark/'),
         ('assets/behavior-benchmark/', 'assets/benchmark/'),
         ('assets/shared/', 'assets/benchmark/'),
         ('manual-testing-playbook/family-routing/', 'manual-testing-playbook/benchmark-family-routing/'),
         ('sk-create-benchmark', 'sk-create-manual-testing-playbook-benchmark')]


def remapped(text):
    for old, new in REMAP:
        text = text.replace(old, new)
    return text


def plain(line):
    line = re.sub(r'\]\([^)]*\)', ']', line)
    line = re.sub(r'^\s*#+\s*(\d+\.\s*)?', '', line)
    return ' '.join(re.sub(r'[`*\[\]>]', '', line).split()).casefold()


def loose(line):
    """Compare a sentence without its links and paths, because a move rewrites those."""
    line = re.sub(r'\[[^\]]*\]\([^)]*\)', '', line)
    return ' '.join(re.sub(r'\S*/\S*|\S+\.md\S*', '', plain(line)).split())


OLD_NAME = Path(OLD_BENCHMARK).name


def routing_phrases(old_texts):
    """The phrases that must still reach a routing surface: the trigger_phrases entries of the
    old files, the keywords of the old ROUTER.md intents, the aliases of the old registry mode
    and of the old hub router signal, and the keywords of the old SKILL.md trigger list.
    A description is not a routing phrase."""
    found = {}

    def add(phrase, rel):
        if len(phrase) > 3:
            found.setdefault(phrase, rel)

    for path, text in old_texts.items():
        rel = path[len(OLD_BENCHMARK) + 1:]
        head = text[3:].partition('\n---')[0] if text.startswith('---') else ''
        active = False
        for line in head.splitlines():
            if re.match(r'^trigger_phrases:\s*$', line):
                active = True
                continue
            if not active:
                continue
            match = re.match(r'^\s*-\s*["\'](.+?)["\']\s*$', line)
            if match:
                add(match.group(1), rel)
            elif line.strip() and not line.startswith(' '):
                active = False
        if rel == 'ROUTER.md':
            for line in text.splitlines():
                if 'fires on' in line:
                    after = line.split('fires on', 1)[1].split(' at weight')[0]
                    for span in re.findall(r'`([^`]+)`', after):
                        add(span, rel)
            for match in re.finditer(r'"keywords":\s*\[([^\]]*)\]', text):
                for span in re.findall(r'"([^"]+)"', match.group(1)):
                    add(span, rel)
        if rel == 'SKILL.md':
            for line in text.splitlines():
                if re.search(r'keyword triggers', line, re.I):
                    for span in re.findall(r'`([^`]+)`', line):
                        add(span, rel)
    code, out = run(['git', 'show', f'{BASE}:{SK}sk-doc/mode-registry.json'], W)
    if code == 0:
        for mode in json.loads(out).get('modes', []):
            if OLD_NAME in (mode.get('workflowMode'), mode.get('packet'), mode.get('packetSkillName')):
                for alias in mode.get('aliases', []):
                    add(alias, 'mode-registry.json')
    code, out = run(['git', 'show', f'{BASE}:{SK}sk-doc/hub-router.json'], W)
    if code == 0:
        hub = json.loads(out)
        classes = set()
        for name, signal in hub.get('routerSignals', {}).items():
            if name == OLD_NAME:
                classes.update(signal.get('classes', []))
        for cls in sorted(classes):
            for keyword in hub.get('vocabularyClasses', {}).get(cls, {}).get('keywords', []):
                add(keyword, 'hub-router.json')
    return found


# Rules the merge restated in other words. Each row names the old sentence, the file under
# the new owner that holds it now and the exact new sentence. The check reads that file and
# refuses when the new sentence is not there. A rule that stands nowhere stays a fault and
# is not in this table.
# The old router pointed at a sibling for its code pattern. The merged router holds that code itself.
OBSOLETE_RULES = ('only family keys and tiered fallback vary:',)

MOVED_RULES = [
    ('Commands are read-only unless the scenario states a recovery path.',
     'manual-testing-playbook/manual-testing-playbook.md',
     '8. Commands are read-only unless the scenario states a recovery path.'),
    ('It never runs or scores a benchmark.',
     'README.md',
     'The packet never runs a benchmark and never writes a scorer.'),
    ('It authors files only.',
     'README.md',
     'The packet never runs a benchmark and never writes a scorer.'),
    ('Use a completed benchmark only when testing MCP promotion.',
     'manual-testing-playbook/manual-testing-playbook.md',
     'Benchmark scenarios BMR-001 to BMR-003 use a completed benchmark only when they test MCP promotion.'),
    ('A scenario passes only when its output matches the named contract.',
     'manual-testing-playbook/manual-testing-playbook.md',
     'The scenario passes only when its output matches the named contract.'),
]


def moved_rule(sentence, owner):
    """True when the rule stands in the new owner in other words, and records a fault when
    the new sentence has gone from the file that holds it."""
    key = norm(re.sub(r'^\s*[-*]\s+', '', sentence)).casefold()
    if key in OBSOLETE_RULES:
        return True
    for old, file_rel, new in MOVED_RULES:
        if norm(re.sub(r'^\s*[-*]\s+', '', old)).casefold() != key:
            continue
        target = owner / file_rel
        held = target.read_text(encoding='utf-8', errors='replace') if target.is_file() else ''
        need(norm(new) in norm(held),
             f'the moved rule no longer stands in {file_rel}: {new[:80]!r}')
        return True
    return None


def benchmark_merge():
    """The old benchmark skill is gone and its words, templates and rules stand in the new owner."""
    need(not (W / OLD_BENCHMARK).exists(), 'the old benchmark skill folder is still there')
    owner = W / PLAYBOOK_SKILL
    need(owner.is_dir(), f'{PLAYBOOK_SKILL} is not there')
    if problems:
        return
    # The merge must stand committed on the current branch, not only in the working tree.
    # This ask never gates the comparison below: the faults stand side by side.
    branch = run(['git', 'rev-parse', '--abbrev-ref', 'HEAD'], W)[1].strip()
    status = run(['git', 'status', '--porcelain', '-uall', '--', *MERGE_PATHS], W)[1]
    dirty = sorted(line[3:] for line in status.splitlines() if len(line) > 3)
    need(not dirty, f'the benchmark merge is not committed on the branch {branch}: '
                    f'{len(dirty)} paths stand uncommitted, for example {dirty[:2]}; '
                    f'commit the merge on this branch')
    registry = json.loads((W / SK / 'sk-doc/mode-registry.json').read_text(encoding='utf-8'))
    modes = [mode.get('workflowMode') for mode in registry.get('modes', [])]
    need('sk-create-manual-testing-playbook-benchmark' in modes, 'the registry has no benchmark mode of the playbook skill')
    need('sk-create-benchmark' not in modes, 'the registry still names the old benchmark mode')
    owner_files = [file for file in sorted(owner.rglob('*'))
                   if file.is_file() and 'node_modules' not in file.parts]
    owner_whole = '\n'.join(file.read_text(encoding='utf-8', errors='replace') for file in owner_files)
    owner_loose = '\n'.join(loose(line) for file in owner_files
                            for line in file.read_text(encoding='utf-8', errors='replace').splitlines())
    names = {}
    for file in owner_files:
        names.setdefault(file.name, []).append(file)
    # The surfaces a phrase must reach: the new owner, the routers and the command.
    routing = owner_whole
    for rel in (SK + 'sk-doc/mode-registry.json', SK + 'sk-doc/hub-router.json'):
        file = W / rel
        if file.is_file():
            routing += '\n' + file.read_text(encoding='utf-8', errors='replace')
    for rel in BENCH_COMMAND:
        file = W / COMMANDS / rel
        if file.is_file():
            routing += '\n' + file.read_text(encoding='utf-8', errors='replace')
    routing_cf = norm(routing).casefold()
    old_files = tree(BASE, OLD_BENCHMARK)
    need(bool(old_files), 'nothing to compare at the base commit')
    old_texts = {path: body.decode('utf-8', 'replace') for path, body in texts(W, BASE, old_files).items()}
    # Every routing phrase of the old skill still leads to the new owner, word for word.
    # A phrase that names the old skill itself is excused: the new owner has another name.
    for phrase, rel in sorted(routing_phrases(old_texts).items()):
        if OLD_NAME.casefold() in phrase.casefold():
            continue
        need(norm(phrase).casefold() in routing_cf,
             f'{rel}: the phrase {phrase[:60]!r} reaches no routing surface')
    for path, text in old_texts.items():
        rel = path[len(OLD_BENCHMARK) + 1:]
        raw_body = text[4:].partition('\n---\n')[2] if text.startswith('---') else text
        if rel.startswith('changelog/'):
            # Release notes move whole and are never edited, so a twin must stand unchanged.
            twins = names.get(Path(rel).name, [])
            need(any(norm(twin.read_text(encoding='utf-8', errors='replace')) == norm(text) for twin in twins),
                 f'{rel} has no unchanged twin under the new owner')
            continue
        # Every old file keeps a counterpart under the new owner, apart from the guide that takes a new name.
        if rel == 'SKILL.md':
            need((owner / 'references/benchmark/benchmark-workflow.md').is_file(),
                 'the old guide has no benchmark-workflow.md under the new owner')
        else:
            need(Path(rel).name in names, f'{rel} has no counterpart under the new owner')
        body = remapped(raw_body)
        # A template keeps every placeholder it had.
        if rel.startswith('assets/'):
            for span in SPAN.findall(body):
                span = span.strip()
                if span:
                    need(span in owner_whole, f'{rel}: the template lost the placeholder {span[:60]!r}')
        # A rule survives when its sentence stands or when every command, path and number in it stands.
        fence = None
        for line in body.splitlines():
            mark = re.match(r'^\s*(`{3,}|~{3,})', line)
            if mark:
                fence = None if fence and mark.group(1).startswith(fence) else fence or mark.group(1)
                continue
            if fence or line.lstrip().startswith('#'):
                continue
            for sentence in re.split(r'(?<=[.!?])\s+', line):
                if not CONSTRAINT.search(sentence) or len(sentence.strip()) <= 15:
                    continue
                tokens = [span.strip() for span in SPAN.findall(sentence) if span.strip()] + NUMBER.findall(sentence)
                if loose(sentence) in owner_loose:
                    continue
                if tokens and all(token in owner_whole for token in tokens):
                    continue
                if moved_rule(sentence, owner):
                    continue
                problems.append(f'{rel}: a rule is lost: {norm(sentence)[:110]}')
    # The command stays with the options it had and names only files that exist.
    for rel in BENCH_COMMAND:
        file = W / COMMANDS / rel
        need(file.is_file(), f'the benchmark command lost {rel}')
        old = run(['git', 'show', f'{BASE}:{COMMANDS}/{rel}'], W)[1]
        new = file.read_text(encoding='utf-8', errors='replace') if file.is_file() else ''
        for option in set(re.findall(r'(?<![\w-])(--[a-z][a-z-]+|:[a-z]+)', old)):
            need(option in new, f'the benchmark command lost the option {option}')
        for named in set(re.findall(r'\.skilled/[\w./-]+\.(?:md|py|cjs|mjs|yaml|txt|json)\b', new)):
            need((W / named).is_file(), f'{rel} names a file that is not there: {named}')


def land_benchmark():
    def proof(there, tip):
        need(not any(path.startswith(OLD_BENCHMARK + '/') for path in there),
             'origin/main still carries the old benchmark skill folder')
        need(PLAYBOOK_SKILL + '/references/benchmark/benchmark-workflow.md' in there,
             'origin/main has no benchmark guide under the playbook skill')
    landed('land-benchmark', [OLD_BENCHMARK, PLAYBOOK_SKILL + '/references/benchmark'], proof)


# ── Tool judgment on planted faults ─────────────────────────────────
IDX = SAMPLE + '/references/feature-catalog/feature-catalog.md'
D1 = SAMPLE + '/references/feature-catalog/features--sessions-and-worktrees.md'
D2 = SAMPLE + '/references/feature-catalog/features--workflows-and-remotes.md'
PB_ROOT = SAMPLE + '/manual-testing-playbook/manual-testing-playbook.md'
SCENARIO = SAMPLE + '/manual-testing-playbook/commit-formation/conventional-commit-from-diff.md'


def drop_never_line(file):
    """Plant a lost fact: delete one sentence that carries a hard word."""
    lines = file.read_text(encoding='utf-8').splitlines(keepends=True)
    for number, line in enumerate(lines):
        if re.search(r'\bnever\b', line, re.I) and len(line) > 40:
            del lines[number]
            file.write_text(''.join(lines), encoding='utf-8')
            return True
    need(False, f'could not plant a lost fact: no sentence with never stands in {file.name}')
    return False


def expect_find(code, out, file_rel, label, extra=()):
    """A fault is found when the tool exits nonzero and names the faulty file."""
    need(code != 0, f'{label}: the tool accepted the planted fault')
    names = [Path(file_rel).name, file_rel] + list(extra)
    need(any(name and name in out for name in names),
         f'{label}: the tool named no faulty file in its output: {out.strip()[-160:]}')


def catalog_tool():
    need((W / CATALOG_TOOL).is_file(), f'{CATALOG_TOOL} is not there')
    if problems:
        return
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        repo = build_package_repo(root, CATALOG_TOOL)
        if problems:
            return
        code, out = run_tool(repo, CATALOG_TOOL, 'python3', 'sync', 'sk-git', '--write')
        need(code == 0, f'sync --write refused an unmodified package: {out.strip()[-200:]}')
        code, out = run_tool(repo, CATALOG_TOOL, 'python3', 'check', 'sk-git')
        need(code == 0, f'check refuses an unmodified package after sync: {out.strip()[-300:]}')
        need(len(out.strip().splitlines()) <= 1, 'check prints more than one line when all is well')
        if problems:
            return
        commit_all(repo, 'normalized')

        def round_trip(name, plant, file_rel, computable, repaired):
            def job():
                work = clone_of(repo, root, name)
                if not plant(work):
                    return
                code, out = run_tool(work, CATALOG_TOOL, 'python3', 'check', 'sk-git')
                expect_find(code, out, file_rel, name)
                code, out = run_tool(work, CATALOG_TOOL, 'python3', 'sync', 'sk-git', '--write')
                if computable:
                    need(code == 0, f'{name}: sync --write exited {code}: {out.strip()[-160:]}')
                    need(repaired(work), f'{name}: sync --write left the fault in place')
                else:
                    code, out = run_tool(work, CATALOG_TOOL, 'python3', 'check', 'sk-git')
                    need(code != 0, f'{name}: sync repaired a fault that needs a writer')
            return job

        def plant_count(work):
            return edit(work / IDX, '| [Worktree naming](#worktree-naming) | 2 |',
                        '| [Worktree naming](#worktree-naming) | 3 |', 'a wrong count')

        def count_repaired(work):
            text = (work / IDX).read_text(encoding='utf-8')
            cell = re.search(r'\| \[Worktree naming\]\(#worktree-naming\) \| (\d+) \|', text)
            return bool(cell) and cell.group(1) == '2'

        def plant_row(work):
            file = work / IDX
            lines = file.read_text(encoding='utf-8').splitlines(keepends=True)
            kept = [line for line in lines if '#worktree-reaper)' not in line]
            if len(kept) == len(lines):
                need(False, 'could not plant a missing row: no row names the reaper')
                return False
            file.write_text(''.join(kept), encoding='utf-8')
            return True

        def row_repaired(work):
            return '#worktree-reaper)' in (work / IDX).read_text(encoding='utf-8')

        def plant_h2(work):
            return edit(work / D1, '## fsmonitor daemon reaper\n', '## fsmonitor daemon reaper and sweeper\n',
                        'a renamed heading')

        def h2_repaired(work):
            return '#fsmonitor-daemon-reaper-and-sweeper' in (work / IDX).read_text(encoding='utf-8')

        def plant_list(work):
            return edit(work / D2, ' · [Large reorg playbook](#large-reorg-playbook)', '', 'a feature list gap')

        def list_repaired(work):
            for line in (work / D2).read_text(encoding='utf-8').splitlines():
                if line.startswith('[All features]'):
                    return '[Large reorg playbook](#large-reorg-playbook)' in line
            return False

        def plant_summary(work):
            file = work / IDX
            text = file.read_text(encoding='utf-8')
            match = re.search(r'(\| \[Launch-wrapper session isolation\]\([^)]+\) \| )[^|]+(\|)', text)
            if not match:
                need(False, 'could not plant an empty summary: no row names the launch wrapper')
                return False
            file.write_text(text[:match.start()] + match.group(1) + '  ' + match.group(2) + text[match.end():],
                            encoding='utf-8')
            return True

        def plant_source(work):
            return edit(work / D1, '.skilled/skills/sk-git/scripts/worktree-naming.sh',
                        '.skilled/skills/sk-git/scripts/worktree-naming-gone.sh', 'a gone source path')

        def plant_backlink(work):
            with (work / SCENARIO).open('a', encoding='utf-8') as held:
                held.write('\nFeature: [Worktree reaper](../../references/feature-catalog/'
                           'features--sessions-and-worktrees.md#worktree-reaper)\n')
            return True

        def backlink_repaired(work):
            return 'conventional-commit-from-diff.md' in (work / D1).read_text(encoding='utf-8')

        jobs = [round_trip('fault-count', plant_count, IDX, True, count_repaired),
                round_trip('fault-row', plant_row, IDX, True, row_repaired),
                round_trip('fault-h2', plant_h2, D1, True, h2_repaired),
                round_trip('fault-list', plant_list, D2, True, list_repaired),
                round_trip('fault-summary', plant_summary, IDX, False, None),
                round_trip('fault-source', plant_source, D1, False, None)]
        side_by_side(jobs, workers=6)

        def fact_round():
            work = clone_of(repo, root, 'fault-fact')
            if not drop_never_line(work / D1):
                return
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'facts', 'sk-git', '--against', 'HEAD')
            need(code != 0, 'facts accepted a deleted sentence')
            need('features--sessions-and-worktrees.md' in out or 'never' in out.lower(),
                 f'facts did not name the lost fact: {out.strip()[-160:]}')
            lost = [line for line in (repo / D1).read_text(encoding='utf-8').splitlines()
                    if re.search(r'\bnever\b', line, re.I) and line not in (work / D1).read_text(encoding='utf-8')]
            accepted = work / 'accepted.txt'
            accepted.write_text('\n'.join(f'{line} -- accepted: the rule stands elsewhere in the rewrite'
                                          for line in lost[:3]) + '\n', encoding='utf-8')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'facts', 'sk-git', '--against', 'HEAD',
                                 '--accepted', str(accepted))
            need(code == 0, f'facts still refuses a loss listed with a reason: {out.strip()[-160:]}')

        def backlink_round():
            work = clone_of(repo, root, 'fault-backlink')
            plant_backlink(work)
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'check', 'sk-git')
            expect_find(code, out, SCENARIO, 'fault-backlink')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'sync', 'sk-git', '--write')
            need(backlink_repaired(work), 'fault-backlink: sync wrote no back link on the catalog side')

        def combined_round():
            work = clone_of(repo, root, 'combined')
            plant_count(work)
            plant_row(work)
            plant_h2(work)
            plant_list(work)
            plant_summary(work)
            plant_source(work)
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'check', 'sk-git')
            need(code != 0, 'combined: check accepted a copy with six planted faults')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'sync', 'sk-git', '--write')
            before = hashes(work)
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'sync', 'sk-git', '--write')
            need(hashes(work) == before, 'combined: a second sync --write changed files again')
            # A writer repairs what no tool may invent, then check stays silent.
            file = work / IDX
            text = file.read_text(encoding='utf-8')
            match = re.search(r'(\| \[Launch-wrapper session isolation\]\([^)]+\) \| )[^|]*(\|)', text)
            if match:
                file.write_text(text[:match.start()] + match.group(1) +
                                'Gives each session its own worktree so sessions never share state. ' +
                                match.group(2) + text[match.end():], encoding='utf-8')
            edit(work / D1, '.skilled/skills/sk-git/scripts/worktree-naming-gone.sh',
                 '.skilled/skills/sk-git/scripts/worktree-naming.sh', 'a restored source path')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'check', 'sk-git')
            need(code == 0, f'combined: check still refuses a repaired copy: {out.strip()[-200:]}')
            need(len(out.strip().splitlines()) <= 1, 'combined: check prints more than one line when all is well')

        def add_round():
            work = clone_of(repo, root, 'add')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'add', 'sk-git', '--category', 'Worktree naming',
                                 '--feature', 'Judge added feature', '--source',
                                 '.skilled/skills/sk-git/scripts/worktree-naming.sh')
            need(code == 0, f'add exited {code}: {out.strip()[-200:]}')
            whole = '\n'.join(file.read_text(encoding='utf-8', errors='replace')
                              for file in sorted((work / SAMPLE / 'references/feature-catalog').rglob('*.md')))
            need('Judge added feature' in whole, 'add wrote no skeleton that names the new feature')
            need('worktree-naming.sh' in whole, 'add wrote no Source row typed from the given path')

        def drift_round():
            work = clone_of(repo, root, 'drift')
            source = work / SAMPLE / 'scripts/worktree-naming.sh'
            if not source.is_file():
                need(False, 'drift: the copy holds no source file to change')
                return
            with source.open('a', encoding='utf-8') as held:
                held.write('\n# a later change\n')
            commit_all(work, 'a source changes after its section')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'drift', 'sk-git')
            need(code == 0, f'drift exited {code} without --strict: {out.strip()[-160:]}')
            need('worktree-naming' in out or 'Numbered' in out,
                 f'drift named no feature whose source moved: {out.strip()[-160:]}')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'drift', 'sk-git', '--strict')
            need(code != 0, 'drift --strict accepted a feature whose source moved after its section')

        def convert_round():
            work = clone_of(repo, root, 'convert')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'convert', 'sk-git')
            need(code == 0, f'convert exited {code} on an already converted package: {out.strip()[-160:]}')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', 'check', 'sk-git')
            need(code == 0, f'convert left the package invalid: {out.strip()[-160:]}')
            code, out = run_tool(work, CATALOG_TOOL, 'python3', '--help')
            for name in CATALOG_SUBCOMMANDS:
                need(name in out, f'--help names no {name} command')
            # Also convert a copy of a package in the layout before the reading layout,
            # taken from the commit before the reading layout landed.
            held = len(problems)
            old = old_layout_repo(root, 'convert-old', CATALOG_TOOL)
            if len(problems) > held:
                return
            before = hashes(old)
            code, out = run_tool(old, CATALOG_TOOL, 'python3', 'convert', 'sk-git')
            need(code == 0, f'convert refused a package in the old layout: {out.strip()[-200:]}')
            index = old / IDX
            text = index.read_text(encoding='utf-8', errors='replace') if index.is_file() else ''
            need(re.search(r'^\|\s*Feature\s*\|\s*What it does\s*\|', text, re.M) is not None,
                 'convert left the old-layout index without the reading layout table')
            need(hashes(old) != before, 'convert changed nothing on an old-layout package')

        side_by_side([fact_round, backlink_round, combined_round, add_round, drift_round, convert_round], workers=6)


def playbook_tool():
    need((W / PLAYBOOK_TOOL).is_file(), f'{PLAYBOOK_TOOL} is not there')
    if problems:
        return
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        repo = build_package_repo(root, PLAYBOOK_TOOL)
        if problems:
            return
        code, out = run_tool(repo, PLAYBOOK_TOOL, 'node', 'sync', 'sk-git', '--write')
        need(code == 0, f'sync --write refused an unmodified package: {out.strip()[-200:]}')
        code, out = run_tool(repo, PLAYBOOK_TOOL, 'node', 'check', 'sk-git')
        need(code == 0, f'check refuses an unmodified package after sync: {out.strip()[-300:]}')
        need(len(out.strip().splitlines()) <= 1, 'check prints more than one line when all is well')
        if problems:
            return
        commit_all(repo, 'normalized')

        def round_trip(name, plant, file_rel, computable, repaired, extra=()):
            def job():
                work = clone_of(repo, root, name)
                if not plant(work):
                    return
                code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'check', 'sk-git')
                expect_find(code, out, file_rel, name, extra)
                code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'sync', 'sk-git', '--write')
                if computable:
                    need(code == 0, f'{name}: sync --write exited {code}: {out.strip()[-160:]}')
                    need(repaired(work), f'{name}: sync --write left the fault in place')
                else:
                    code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'check', 'sk-git')
                    need(code != 0, f'{name}: sync repaired a fault that needs a writer')
            return job

        def plant_dup(work):
            source = work / SCENARIO
            shutil.copy2(source, source.parent / 'judge-duplicate-id.md')
            return True

        def plant_count(work):
            return edit(work / PB_ROOT, 'This category covers 3 scenarios.',
                        'This category covers 4 scenarios.', 'a wrong count')

        def count_repaired(work):
            return 'This category covers 3 scenarios.' in (work / PB_ROOT).read_text(encoding='utf-8')

        def plant_orphan(work):
            target = work / SAMPLE / 'manual-testing-playbook/commit-formation/judge-orphan-scenario.md'
            target.write_text('---\ntitle: "GIT-999 -- Judge orphan"\ndescription: "Planted."\nversion: 1.0.0.0\n---\n\n'
                              '# GIT-999 -- Judge orphan\n\n## 1. OVERVIEW\n\nPlanted orphan scenario.\n',
                              encoding='utf-8')
            return True

        def orphan_repaired(work):
            return 'judge-orphan-scenario.md' in (work / PB_ROOT).read_text(encoding='utf-8')

        def plant_row_nofile(work):
            with (work / PB_ROOT).open('a', encoding='utf-8') as held:
                held.write('\n### GIT-997 | Judge missing file\n\n> **Feature File:** '
                           '[GIT-997](commit-formation/judge-missing-file.md)\n')
            return True

        def row_nofile_repaired(work):
            return 'judge-missing-file.md' not in (work / PB_ROOT).read_text(encoding='utf-8')

        def plant_prompt(work):
            file = work / PB_ROOT
            text = file.read_text(encoding='utf-8')
            match = re.search(r'(### GIT-004\b(?:(?!\n### ).)*?Prompt: `)[^`]+(`)', text, re.S)
            if not match:
                need(False, 'could not plant a prompt copy: no prompt stands in the GIT-004 section')
                return False
            file.write_text(text[:match.start()] + match.group(1) + 'A different prompt entirely. ' +
                            match.group(2) + text[match.end():], encoding='utf-8')
            return True

        def prompt_repaired(work):
            scenario = (work / SCENARIO).read_text(encoding='utf-8')
            match = re.search(r'Prompt: `([^`]+)`', scenario)
            return bool(match) and f'Prompt: `{match.group(1)}`' in (work / PB_ROOT).read_text(encoding='utf-8')

        def plant_oneway(work):
            file = work / D1
            text = file.read_text(encoding='utf-8')
            mark = re.search(r'(## Worktree reaper\n.*?### Source\n\n\| File \| Type \| Role \|\n\|---\|---\|---\|\n)',
                             text, re.S)
            if not mark:
                need(False, 'could not plant a one-way link: no Source table stands under the reaper')
                return False
            row = ('| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/'
                   'co-authored-by-footer.md` | Playbook | Planted one-way link |\n')
            file.write_text(text[:mark.end()] + row + text[mark.end():], encoding='utf-8')
            return True

        def oneway_repaired(work):
            scenario = work / SAMPLE / 'manual-testing-playbook/commit-formation/co-authored-by-footer.md'
            return scenario.is_file() and 'feature-catalog' in scenario.read_text(encoding='utf-8')

        jobs = [round_trip('pb-dup', plant_dup, 'judge-duplicate-id.md', False, None, extra=(Path(SCENARIO).name,)),
                round_trip('pb-count', plant_count, PB_ROOT, True, count_repaired),
                round_trip('pb-orphan', plant_orphan, 'judge-orphan-scenario.md', True, orphan_repaired),
                round_trip('pb-row', plant_row_nofile, PB_ROOT, True, row_nofile_repaired),
                round_trip('pb-prompt', plant_prompt, PB_ROOT, True, prompt_repaired),
                round_trip('pb-oneway', plant_oneway, D1, True, oneway_repaired)]
        side_by_side(jobs, workers=6)

        def facts_round():
            work = clone_of(repo, root, 'pb-facts')
            code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'facts', 'sk-git', '--against', 'HEAD')
            need(code == 0, f'facts refuses an unmodified package: {out.strip()[-160:]}')
            if not drop_never_line(work / PB_ROOT):
                return
            code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'facts', 'sk-git', '--against', 'HEAD')
            need(code != 0, 'facts accepted a deleted sentence in the root playbook')

        def commands_round():
            work = clone_of(repo, root, 'pb-commands')
            code, out = run_tool(work, PLAYBOOK_TOOL, 'node', '--help')
            for name in PLAYBOOK_SUBCOMMANDS:
                need(name in out, f'--help names no {name} command')
            source = (work / PLAYBOOK_TOOL).read_text(encoding='utf-8', errors='replace')
            need('record-playbook-run.cjs' in source, 'the tool calls no existing recorder')
            need('run-conversation-scenario.cjs' in source, 'the tool calls no existing runner')
            code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'drift', 'sk-git')
            need(code == 0, f'drift exited {code} without --strict: {out.strip()[-160:]}')
            need(len(out.strip().splitlines()) <= 20, 'drift printed more than a short list')
            # A drift that prints nothing passes a clean copy, so plant a fault: a scenario
            # whose feature is gone.
            gone = work / SAMPLE / 'manual-testing-playbook/commit-formation/find-commits-by-packet-and-id.md'
            if edit(gone, '#conventional-commit-workflows', '#judge-gone-feature',
                    'a scenario whose feature is gone'):
                code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'drift', 'sk-git')
                need(code == 0, f'drift exited {code} without --strict on a planted fault: {out.strip()[-160:]}')
                need('find-commits-by-packet-and-id' in out,
                     f'drift named no scenario whose feature is gone: {out.strip()[-160:]}')
                code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'drift', 'sk-git', '--strict')
                need(code != 0, 'drift --strict accepted a scenario whose feature is gone')
            code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'add', 'sk-git', '--category', 'Commit Formation',
                                 '--name', 'Judge added scenario')
            need(code == 0, f'add exited {code}: {out.strip()[-200:]}')
            added = [file for file in (work / SAMPLE / 'manual-testing-playbook').rglob('*.md')
                     if 'Judge added scenario' in file.read_text(encoding='utf-8', errors='replace')]
            need(bool(added), 'add wrote no scenario file that names the new scenario')
            # Each of run, record and benchmark is executed once on the copy, so a stub
            # that only answers --help fails here.
            # record writes a record file: a dated run folder with results.csv.
            results = work / 'judge-results.csv'
            results.write_text('scenario_id,verdict,reason,evidence\nGIT-004,PASS,,planted by the check\n',
                               encoding='utf-8')
            code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'record', '--playbook',
                                 str(work / SAMPLE / 'manual-testing-playbook'), '--results', str(results),
                                 '--label', 'judge--planted', '--date', '2027-01-01')
            record = work / SAMPLE / 'manual-testing-playbook/z_benchmark/reports/2027-01-01--judge--planted/results.csv'
            need(code == 0 and record.is_file() and 'Traceback' not in out,
                 f'record wrote no record file: exit {code}: {out.strip()[-160:]}')
            # run calls the runner, and the runner refuses this copy, so its own refusal answers.
            code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'run', '--scenario', str(work / SCENARIO),
                                 '--runtime', 'vibe', '--scratch', str(work / 'judge-scratch'),
                                 '--out', str(work / 'judge-out'))
            need(code == 2 and 'Traceback' not in out
                 and re.search(r'refused|usage|no json conversation|unknown runtime', out, re.I),
                 f'run invoked no runner: exit {code}: {out.strip()[-160:]}')
            # benchmark calls a benchmark family, so its answer names one.
            code, out = run_tool(work, PLAYBOOK_TOOL, 'node', 'benchmark', 'sk-git', '--family', 'mcp_promotion')
            need('Traceback' not in out and re.search(r'mcp[-_ ]?promotion|behavior', out, re.I) is not None,
                 f'benchmark called no family of phase 011: exit {code}: {out.strip()[-160:]}')

        side_by_side([facts_round, commands_round], workers=2)


# ── Gates ───────────────────────────────────────────────────────────

def gate_step(label, tool_rel, gate_name, fault_file, fault_old, fault_new):
    hook = (W / HOOK).read_text(encoding='utf-8', errors='replace') if (W / HOOK).is_file() else ''
    tool_name = Path(tool_rel).name
    need(re.search(rf'gate:{gate_name}\b', hook) is not None, f'the pre-commit hook holds no {gate_name} gate')
    need(tool_name in hook and '--staged' in hook, f'the hook runs no check --staged through {tool_name}')
    need(re.search(r'Bypass: [A-Z_]+', hook) is not None, 'the hook names no bypass variable')
    ci = '\n'.join(file.read_text(encoding='utf-8', errors='replace')
                   for file in sorted((W / '.github/workflows').glob('*.yml')))
    # One line that is no comment has to call the tool with both words, a mention elsewhere proves nothing.
    need(re.search(rf'^(?!\s*#)[^\n#]*{re.escape(tool_name)}[ \t]+check[ \t][^\n#]*--all(?![\w-])', ci, re.M) is not None,
         f'no CI workflow line runs {tool_name} check --all')
    if problems:
        return
    with tempfile.TemporaryDirectory() as temp:
        repo = clone_state(Path(temp))
        if repo is None:
            return
        target = repo / fault_file
        if not target.is_file():
            need(False, f'the clone holds no {fault_file}')
            return

        def bump(text):
            return re.sub(r'^(version:\s*["\']?)(\d+)\.(\d+)\.(\d+)\.(\d+)',
                          lambda m: m.group(1) + f'{m.group(2)}.{m.group(3)}.{m.group(4)}.{int(m.group(5)) + 1}',
                          text, count=1, flags=re.M)
        # The version gate also reads these files, so each commit carries its bump.
        target.write_text(bump(target.read_text(encoding='utf-8')).replace(fault_old, fault_new, 1), encoding='utf-8')
        git(repo, 'add', '-A')
        code, out, seconds = run_timed(['git', '-c', 'user.name=check', '-c', 'user.email=check@example.invalid',
                                        'commit', '-q', '-m', 'planted fault'], repo, timeout=100)
        need(code != 0, f'{label}: the hook accepted a commit with a planted fault')
        need(re.search(rf'gate:{gate_name}\b', out) is not None,
             f'{label}: the refusal names no {gate_name} gate: {out.strip()[-200:]}')
        need(Path(fault_file).name in out, f'{label}: the refusal names no faulty file: {out.strip()[-200:]}')
        need(re.search(r'(Next|Repair|Fix):', out) is not None, f'{label}: the refusal carries no repair line')
        git(repo, 'restore', '--staged', '--worktree', '--', fault_file)
        # The first commits after a fresh clone also pay for cold file caches, so the fastest of
        # three counts. Every one of them has to pass.
        took = []
        for _ in range(3):
            target.write_text(bump(target.read_text(encoding='utf-8')), encoding='utf-8')
            git(repo, 'add', '-A')
            code, out, seconds = run_timed(['git', '-c', 'user.name=check', '-c', 'user.email=check@example.invalid',
                                            'commit', '-q', '-m', 'docs(skills): raise the version of one page',
                                            '-m', 'The page carries its next version and no other change.'],
                                           repo, timeout=100)
            need(code == 0, f'{label}: the hook refused a clean commit: {out.strip()[-200:]}')
            took.append(seconds)
        need(min(took) < GATE_SECONDS,
             f'{label}: the fastest clean commit took {min(took):.1f}s, the budget is {GATE_SECONDS:.0f}s')


def catalog_gate():
    gate_step('catalog-gate', CATALOG_TOOL, 'catalog', IDX,
              '| [Worktree naming](#worktree-naming) | 2 |', '| [Worktree naming](#worktree-naming) | 9 |')


def playbook_gate():
    gate_step('playbook-gate', PLAYBOOK_TOOL, 'playbook', PB_ROOT,
              'This category covers 3 scenarios.', 'This category covers 9 scenarios.')


# ── Commands and budgets ────────────────────────────────────────────

def command_step(label, tellers, tool_rel, budget):
    before = len(problems)
    for rel in tellers:
        need((W / COMMANDS / rel).is_file(), f'the command lost {rel}')
    if len(problems) > before:
        return
    whole = '\n'.join((W / COMMANDS / rel).read_text(encoding='utf-8', errors='replace') for rel in tellers)
    need(Path(tool_rel).name in whole, f'the command texts never call {Path(tool_rel).name}')
    total, files, _unresolved = command_load(tellers)
    need(total < budget, f'{label}: the command loads {total} bytes in {len(files)} files, the budget is {budget}')
    if total >= budget:
        for name, size in sorted(files.items(), key=lambda row: -row[1])[:5]:
            problems.append(f'{label}: loads {size} bytes from {name.replace(str(W), "")}')


def catalog_command():
    command_step('catalog-command', CATALOG_COMMAND, CATALOG_TOOL, BUDGET_CATALOG)


def playbook_command():
    command_step('playbook-command', PLAYBOOK_COMMAND, PLAYBOOK_TOOL, BUDGET_PLAYBOOK)
    command_step('playbook-command', BENCH_COMMAND, PLAYBOOK_TOOL, BUDGET_PLAYBOOK)


# ── Links between scenarios and features ────────────────────────────

def resolve_mention(token, file, package, root):
    """The repository path a mention points at, or None. A link reads from its file, a bare path from its package."""
    token = token.strip().rstrip('.,;:')
    if not token or re.match(r'[a-z]+:', token):
        return None
    if token.startswith('.skilled/'):
        bases = [root]
    elif token.startswith(('manual-testing-playbook/', 'references/', 'assets/')):
        bases = [package, root]
    else:
        bases = [file.parent, package, root]
    for base in bases:
        goal = (base / token).resolve()
        try:
            rel = str(goal.relative_to(root))
        except ValueError:
            continue
        if (root / rel).is_file():
            return rel
    return None


def link_mentions(root):
    """Pairs of (feature, scenario) that each side names, extracted from the files themselves."""
    forward, backward = set(), set()
    for package in catalog_packages(root):
        catalog_dir = package / 'references/feature-catalog'
        for file in sorted(catalog_dir.rglob('*.md')):
            anchor = ''
            for line in file.read_text(encoding='utf-8', errors='replace').splitlines():
                heading = re.match(r'^##\s+(.+)$', line)
                if heading:
                    anchor = slug(strip_links(heading.group(1)))
                mentions = [path for path, _ in re.findall(r'\]\(([^)#\s]+)(?:#([^)|\s]+))?\)', line)]
                mentions += [span for span in SPAN.findall(line) if 'manual-testing-playbook' in span]
                for token in mentions:
                    if 'manual-testing-playbook' not in token:
                        continue
                    rel = resolve_mention(token.partition('#')[0], file, package, root)
                    # The root file of a playbook is its index, not a scenario, so it is judged nowhere.
                    # A mention that resolves into z_benchmark names a run report, and the backward
                    # pass skips those files, so the pair could never match.
                    # A tool whose name holds the folder name is no scenario, and neither is a README.
                    if (rel and 'manual-testing-playbook' in Path(rel).parts and Path(rel).name != 'README.md'
                            and 'z_benchmark' not in Path(rel).parts
                            and Path(rel).parent.name != 'manual-testing-playbook'):
                        forward.add(((str(file.relative_to(root)), anchor), rel))
    # A mode can have a playbook and no catalog of its own, and its scenarios name features of a hub.
    for package in sorted({file.parent.parent for file in root_playbooks(root)}):
        play_dir = package / 'manual-testing-playbook'
        if not play_dir.is_dir():
            continue
        for file in sorted(play_dir.rglob('*.md')):
            if 'z_benchmark' in file.parts or file.parent == play_dir:
                continue
            text = file.read_text(encoding='utf-8', errors='replace')
            targets = re.findall(r'\]\(([^)#\s]+)(?:#([^)|\s]+))?\)', text)
            for span in SPAN.findall(text):
                if 'feature-catalog' not in span:
                    continue
                path, _, fragment = span.partition('#')
                targets.append((path, fragment))
            for path, anchor in targets:
                if 'feature-catalog' not in path:
                    continue
                rel = resolve_mention(path.partition('#')[0], file, package, root)
                # A template whose name holds the folder name is no catalog.
                if rel and 'feature-catalog' in Path(rel).parts:
                    backward.add(((rel, anchor or ''), str(file.relative_to(root))))
    return forward, backward


def playbook_links():
    packages = catalog_packages(W)
    need(len(packages) == 30, f'{len(packages)} packages hold a catalog, the plan measured 30')
    forward, backward = link_mentions(W)

    def matches(left, right):
        (lfile, lanchor), lscenario = left
        (rfile, ranchor), rscenario = right
        return lscenario == rscenario and lfile == rfile and (lanchor == ranchor or not lanchor or not ranchor)

    one_way = [pair for pair in forward if not any(matches(pair, other) for other in backward)]
    other_way = [pair for pair in backward if not any(matches(pair, other) for other in forward)]
    need(not one_way, f'{len(one_way)} catalog rows name a scenario that names no feature back, for example {one_way[:2]}')
    need(not other_way, f'{len(other_way)} scenarios name a feature that names no scenario back, for example {other_way[:2]}')


# ── Pilot, approval and rollout ─────────────────────────────────────

def carries_index(text):
    """The settled markers stand once each and in order, so one generated block stands between them."""
    return (text.count(MARKER_START) == 1 and text.count(MARKER_END) == 1
            and text.index(MARKER_START) < text.index(MARKER_END))


def accepted_losses():
    """The losses the playbook phase accepted, as {root path: [fact, ...]}. A malformed line is a fault."""
    accepted = {}
    if not ACCEPTED_LOSSES.is_file():
        return accepted
    for number, line in enumerate(ACCEPTED_LOSSES.read_text(encoding='utf-8', errors='replace').splitlines(), 1):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        parts = [part.strip() for part in line.split('|')]
        if len(parts) != 3 or not all(parts):
            need(False, f'{ACCEPTED_LOSSES.name}:{number} is not <playbook root path> | <lost fact> | <reason>')
            continue
        accepted.setdefault(parts[0], []).append(parts[1])
    return accepted


def fact_match(accepted_fact, lost_fact):
    """An accepted line covers a loss when the two name the same fact."""
    left, right = norm(accepted_fact).casefold(), norm(lost_fact).casefold()
    return left == right or left in right or right in left


def judge_facts(label, root_file, accepted, judged, require_old=False):
    """The facts the base commit held that stand nowhere now, minus the accepted losses.

    judged collects {root path: [lost fact, ...]} so the caller can refuse an accepted
    line whose fact is not lost."""
    rel = str(root_file.relative_to(W))
    old = run(['git', 'show', f'{BASE}:{rel}'], W)[1]
    if not old.strip():
        if require_old:
            need(False, f'{rel} stood not at the base commit')
        return
    now = [file.read_text(encoding='utf-8', errors='replace') for file in sorted(root_file.parent.rglob('*.md'))
           if 'z_benchmark' not in file.parts]
    lost = missing_facts(old, now)
    judged[rel] = lost
    kept = [fact for fact in lost if not any(fact_match(line, fact) for line in accepted.get(rel, []))]
    need(not kept, f'{label}: {rel} lost {len(kept)} facts against the base, for example {kept[:3]}')


def check_accepted(accepted, judged):
    """An accepted line whose fact is not lost is a fault."""
    for rel, facts in accepted.items():
        if rel not in judged:
            continue
        for fact in facts:
            if not any(fact_match(fact, lost) for lost in judged[rel]):
                need(False, f'{ACCEPTED_LOSSES.name} accepts a loss of {rel} that is not lost: {fact[:80]}')


def row_text(row):
    """The text a transcript row carries: its message and the answers it chose."""
    parts = []
    content = row.get('message', {}).get('content')
    if isinstance(content, str):
        parts.append(content)
    elif isinstance(content, list):
        for part in content:
            if isinstance(part, dict):
                parts.append(str(part.get('text', '')) or str(part.get('input', '')))
    result = row.get('toolUseResult')
    if isinstance(result, dict) and isinstance(result.get('answers'), dict):
        parts.extend(str(answer) for answer in result['answers'].values())
    return '\n'.join(parts)


def playbook_pilot():
    """The pilot root carries the generated index, no fact is lost, and no other root
    carries the block before Michel's approval stands in the packet."""
    need((W / PLAYBOOK_TOOL).is_file(), f'{PLAYBOOK_TOOL} is not there')
    if problems:
        return
    pilot = W / PILOT_ROOT
    need(pilot.is_file(), f'the pilot root playbook is not at {PILOT_ROOT}')
    if problems:
        return
    text = pilot.read_text(encoding='utf-8', errors='replace')
    need(carries_index(text), f'{PILOT_ROOT} carries no generated index between the settled markers')
    # The other roots carry no block at this step, but after the rollout they do, so another
    # root that carries one asks only for the recorded approval.
    approval = PACKET / '013-automate-the-playbook' / 'approval.md'
    early = [str(file.relative_to(W)) for file in root_playbooks(W)
             if file != pilot and carries_index(file.read_text(encoding='utf-8', errors='replace'))]
    need(not early or approval.is_file(),
         f'{len(early)} other root playbooks carry the generated index before '
         f'013-automate-the-playbook/approval.md exists, for example {early[:3]}')
    package = pilot.parent.parent
    code, out = run_tool(W, PLAYBOOK_TOOL, 'node', 'check', skill_arg(W, package))
    need(code == 0, f'the pilot package fails its own check: {out.strip()[-200:]}')
    accepted = accepted_losses()
    judged = {}
    judge_facts('playbook-pilot', pilot, accepted, judged, require_old=True)
    check_accepted(accepted, judged)


def pilot_yes(row, day):
    """True when this one transcript row holds a yes to the question about the pilot, given on that day."""
    result = row.get('toolUseResult')
    answers = result.get('answers') if isinstance(result, dict) else None
    if row.get('type') != 'user' or not isinstance(answers, dict):
        return False
    try:
        stamp = datetime.fromisoformat(row.get('timestamp', '').replace('Z', '+00:00')).astimezone()
    except ValueError:
        return False
    return stamp.date().isoformat() == day and any(
        all(tag in question for tag in PILOT_TAGS) and re.match(r'Yes\b', str(answer))
        for question, answer in answers.items())


def pilot_approval():
    """Michel answered yes to a question that names the pilot package, in the question dialog."""
    folder = PACKET / '013-automate-the-playbook'
    approval = folder / 'approval.md'
    need(approval.is_file(), f'{folder.name}/approval.md is not there')
    if problems:
        return
    text = approval.read_text(encoding='utf-8', errors='replace')
    date = re.search(r'\b(\d{4}-\d{2}-\d{2})\b', text)
    need(date is not None, 'approval.md names no date')
    need(re.search(r'["“]Yes\b', text) is not None, 'approval.md quotes no yes')
    if problems:
        return
    home = Path.home() / '.claude/projects'
    code, out = run(['rg', '-l', '-g', '*.jsonl', '--', r'"answers":\{"[^"]*pilot', str(home)], W, timeout=60)
    for file in out.splitlines():
        with open(file, encoding='utf-8', errors='replace') as held:
            for line in held:
                if '"answers"' not in line or 'pilot' not in line:
                    continue
                try:
                    row = json.loads(line)
                except ValueError:
                    continue
                if pilot_yes(row, date.group(1)):
                    return
    need(False, f'no dialog answer of {date.group(1)} says yes to a question that names the pilot')


def playbook_rollout():
    """Every root playbook of a tracked package under .skilled/skills carries the generated
    index, and no fact is lost against the base commit."""
    need((W / PLAYBOOK_TOOL).is_file(), f'{PLAYBOOK_TOOL} is not there')
    if problems:
        return
    code, out = run_tool(W, PLAYBOOK_TOOL, 'node', 'check', '--all')
    need(code == 0, f'check --all refuses the tree: {out.strip()[-300:]}')
    tracked = set(run(['git', 'ls-files', '--', SK.rstrip('/')], W)[1].splitlines())
    roots = [file for file in root_playbooks(W) if str(file.relative_to(W)) in tracked]
    need(len(roots) >= ROLLOUT_MIN_ROOTS,
         f'{len(roots)} tracked root playbooks stand under {SK}, the rollout asks at least {ROLLOUT_MIN_ROOTS}')
    missing = [str(file.relative_to(W)) for file in roots
               if not carries_index(file.read_text(encoding='utf-8', errors='replace'))]
    need(not missing, f'{len(missing)} of {len(roots)} root playbooks carry no generated index, for example {missing[:3]}')
    accepted = accepted_losses()
    judged = {}
    for root_file in roots:
        judge_facts('playbook-rollout', root_file, accepted, judged)
    check_accepted(accepted, judged)


# ── Docs, landing, vendor and barter ────────────────────────────────

def help_flags(tool_rel, runner, subcommands):
    flags = set()
    code, out = run([runner, str(W / tool_rel), '--help'], W, timeout=60)
    need(code == 0, f'{Path(tool_rel).name} --help exited {code}: {out.strip()[-160:]}')
    flags.update(re.findall(r'(?<![\w-])(--[a-z][a-z-]+)', out))
    for name in subcommands:
        code, out = run([runner, str(W / tool_rel), name, '--help'], W, timeout=60)
        flags.update(re.findall(r'(?<![\w-])(--[a-z][a-z-]+)', out))
    return flags - {'--help'}


def readme_names():
    """The READMEs a reader opens name the two entry points or the three commands."""
    entry_points = ('catalog.py', 'playbook.cjs')
    commands = ('create:feature-catalog', 'create:manual-testing-playbook', 'create:benchmark')
    for rel in ('.skilled/commands/README.txt', COMMANDS + '/README.txt', 'README.md'):
        file = W / rel
        need(file.is_file(), f'{rel} is not there')
        if not file.is_file():
            continue
        text = file.read_text(encoding='utf-8', errors='replace')
        need(all(name in text for name in entry_points)
             or all(name in text for name in commands),
             f'{rel} names neither the two entry points nor the three commands')


def docs():
    need((W / CATALOG_TOOL).is_file(), f'{CATALOG_TOOL} is not there')
    need((W / PLAYBOOK_TOOL).is_file(), f'{PLAYBOOK_TOOL} is not there')
    if problems:
        return

    def options():
        catalog_flags = help_flags(CATALOG_TOOL, 'python3', CATALOG_SUBCOMMANDS)
        playbook_flags = help_flags(PLAYBOOK_TOOL, 'node', PLAYBOOK_SUBCOMMANDS)
        catalog_text = '\n'.join((W / COMMANDS / rel).read_text(encoding='utf-8', errors='replace')
                                 for rel in CATALOG_COMMAND)
        playbook_text = '\n'.join((W / COMMANDS / rel).read_text(encoding='utf-8', errors='replace')
                                  for rel in PLAYBOOK_COMMAND + BENCH_COMMAND)
        for label, text, flags in (('catalog', catalog_text, catalog_flags), ('playbook', playbook_text, playbook_flags)):
            named = set(re.findall(r'(?<![\w-])(--[a-z][a-z-]+)', text)) - {'--help'}
            need(named <= flags, f'{label} command texts name options --help does not: {sorted(named - flags)[:5]}')
            need(flags <= named, f'{label} --help names options the command texts never name: {sorted(flags - named)[:5]}')

    def readmes():
        for skill, tool in ((CATALOG_SKILL, 'catalog.py'), (PLAYBOOK_SKILL, 'playbook.cjs')):
            readme = W / skill / 'README.md'
            need(readme.is_file() and tool in readme.read_text(encoding='utf-8', errors='replace'),
                 f'{skill}/README.md never names {tool}')

    def catalog_entries():
        catalog = W / SK / 'sk-doc/references/feature-catalog'
        whole = '\n'.join(file.read_text(encoding='utf-8', errors='replace')
                          for file in sorted(catalog.rglob('*.md'))) if catalog.is_dir() else ''
        for tool in ('catalog.py', 'playbook.cjs'):
            need(tool in whole, f'the sk-doc catalog never names {tool}')

    def changelogs():
        changed = set(run(['git', 'diff', '--name-only', BASE], W)[1].splitlines())
        changed.update(line[3:] for line in run(['git', 'status', '--porcelain', '-uall'], W)[1].splitlines()
                       if len(line) > 3)
        skills = set()
        for path in changed:
            if not path.startswith(SK) or '/changelog/' in path or '/z_benchmark/' in path:
                continue
            file = W / path
            for parent in (file.parent, *file.parents):
                if parent == W / SK.rstrip('/'):
                    break
                if (parent / 'SKILL.md').is_file():
                    skills.add(parent)
                    break
        for skill in sorted(skills):
            rel = str(skill.relative_to(W))
            entries = [path for path in changed if path.startswith(rel + '/changelog/')]
            need(bool(entries), f'{rel} changed and carries no changelog entry')

    side_by_side([options, readmes, readme_names, catalog_entries, changelogs], workers=5)


def land_tools():
    def proof(there, tip):
        for path in (CATALOG_TOOL, PLAYBOOK_TOOL):
            need(path in there, f'origin/main has no {path}')
        hook = run(['git', 'show', f'{tip}:{HOOK}'], W)[1]
        need(re.search(r'gate:catalog\b', hook) is not None, 'origin/main holds no catalog gate in the hook')
        need(re.search(r'gate:playbook\b', hook) is not None, 'origin/main holds no playbook gate in the hook')
    landed('land-tools', [CATALOG_TOOL, PLAYBOOK_TOOL, HOOK], proof)


def vendor():
    for repo in (PRODUCT_OWNER, DOCUMENT_WRITER):
        need(repo.is_dir(), f'{repo} is not there')
    if problems:
        return
    # Only the packages that hold a catalog or a playbook must stand level. Another vendored
    # tool may be behind for reasons of its own. The status exits 1 when something is out of
    # step, so its lines carry the verdict and its exit code only says whether it ran.
    shared = {package.name for package in catalog_packages(W)}
    shared |= {root_file.parent.parent.name for root_file in root_playbooks(W)}

    def judge(repo):
        # Each thread watches its own delta, the shared list is written by both.
        before = len(problems)
        code, out = run(['python3', 'scripts/vendor-sync.py', 'status'], repo, timeout=90)
        need(code in (0, 1), f'{repo.name}: vendor-sync status exited {code}: {out.strip()[-160:]}')
        states = dict(re.findall(r'^([\w.-]+): (.+)$', out, re.M))
        need(bool(states), f'{repo.name}: vendor-sync status named no package')
        judged = [entry for entry in states if entry in shared]
        need(bool(judged), f'{repo.name}: vendor-sync status names none of the catalog packages')
        for entry in judged:
            need(states[entry].startswith('in step'), f'{repo.name}: {entry} is {states[entry][:80]}')
        if len(problems) > before:
            return
        with tempfile.TemporaryDirectory() as temp:
            clone = Path(temp) / 'repo'
            code, out = run(['git', 'clone', '--quiet', str(repo), str(clone)], Path(temp), timeout=90)
            need(code == 0, f'{repo.name}: could not clone for its own gates')
            if code != 0:
                return
            gates = [g for g in ('benchmark/gates/run_gates.sh', 'scripts/tests/test_vendor_sync.py')
                     if (clone / g).exists()]
            need(bool(gates), f'{repo.name}: no gate runner of its own stands in the clone')
            for gate in gates:
                cmd = ['bash', gate] if gate.endswith('.sh') else ['python3', gate]
                code, out = run(cmd, clone, timeout=100)
                need(code == 0, f'{repo.name}: its own gate {gate} exited {code}: {out.strip()[-200:]}')

    side_by_side([lambda repo=repo: judge(repo) for repo in (PRODUCT_OWNER, DOCUMENT_WRITER)], workers=2)


def judge_copy(name, repo, branch='main', only_if_tracked=False):
    """The copy equals the newest public main of its own repository."""
    need(repo.is_dir(), f'{repo} is not there')
    if not repo.is_dir():
        return
    prefix = f'AI Systems/{name}'
    tracked = tree(rev('origin/main', AI_REPO), prefix, AI_REPO)
    # ls-tree keeps the prefix in every key, so strip it before comparing with the public tree.
    copy = {path[len(prefix):].lstrip('/'): sha for path, sha in tracked.items() if path.startswith(prefix)}
    if not copy and only_if_tracked:
        # HolyArrs is judged only when the Barter repository carries a copy of it.
        return
    fetch(repo, 'origin', branch)
    from_ai = bool(copy)
    if not from_ai:
        head, remote = rev('HEAD', repo), rev(f'origin/{branch}', repo)
        need(head == remote, f'{name}: the working copy stands at {head[:8]} and its public repository at {remote[:8]}')
        # The copy lives only as a local clone: its committed tree is the copy.
        copy = tree('HEAD', '.', repo)
    public = tree(f'origin/{branch}', '.', repo)
    need(bool(copy), f'{name}: no copy stands under {prefix} or in {repo.name}')
    need(bool(public), f'{name}: the public repository holds no tree at origin/{branch}')
    missing = [path for path in public if path not in copy]
    if missing and from_ai:
        held = ignored(AI_REPO, [f'{prefix}/{path}' for path in missing])
        missing = [path for path in missing if f'{prefix}/{path}' not in held]
    need(not missing, f'{name}: the copy misses {len(missing)} public files, for example {missing[:3]}')
    differing = [path for path in public if path in copy and copy[path] != public[path]]
    need(not differing, f'{name}: the copy differs from the public repository in {differing[:3]}')
    # A file that stands only in the copy is a fault too, unless the public repository ignores it.
    extra = [path for path in copy if path not in public]
    if extra:
        held = ignored(repo, extra)
        extra = [path for path in extra if path not in held]
    need(not extra, f'{name}: the copy holds {len(extra)} files the public repository does not, '
                    f'for example {extra[:3]}')


def barter():
    need(AI_REPO.is_dir(), f'{AI_REPO} is not there')
    if problems:
        return
    fetch(AI_REPO, 'origin', 'main')
    side_by_side([lambda: judge_copy('Skilled - Meeting Transcriber', TRANSCRIBER),
                  lambda: judge_copy('Skilled - Moneybird Accountant', MONEYBIRD),
                  lambda: judge_copy('Skilled - Proton Suite', PROTON),
                  lambda: judge_copy('Media Editor', MEDIA),
                  lambda: judge_copy('Barter - Product Owner', PRODUCT_OWNER),
                  lambda: judge_copy('Barter - Document Writer', DOCUMENT_WRITER),
                  lambda: judge_copy('Skilled - HolyArrs x Sofa Time', HOLYARRS, branch='sofa-time',
                                     only_if_tracked=True)], workers=7)
    code, out = run(['git', 'merge-base', '--is-ancestor', 'HEAD', 'origin/main'], AI_REPO)
    need(code == 0, 'the AI repository holds commits its origin does not have')
    there = tree('origin/main', LOOP_HOME, AI_REPO)
    need(any('/references/feature-catalog/' in path for path in there),
         'the Sync Loop catalog is not on the origin of the AI repository')
    if problems:
        return
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp) / 'ai'
        code, out = run(['git', 'worktree', 'add', '--quiet', '--detach', str(root), 'origin/main'], AI_REPO)
        need(code == 0, f'could not check out the AI repository apart: {out.strip()[-200:]}')
        if code != 0:
            return
        try:
            code, out = run(['python3', str(W / VALIDATOR), '--repo-root', str(root),
                             '--skills-root', str(root / 'AI Systems'), '--package', 'z — Claude Project Sync Loop',
                             '--strict'], root, timeout=100)
            need(code == 0, f'the Sync Loop catalog fails the validator: {out.strip()[-200:]}')
        finally:
            run(['git', 'worktree', 'remove', '--force', str(root)], AI_REPO)


STEPS = {
    'read-skilled': read_skilled,
    'land-transcriber': land_transcriber,
    'benchmark-merge': benchmark_merge,
    'land-benchmark': land_benchmark,
    'catalog-tool': catalog_tool,
    'catalog-gate': catalog_gate,
    'catalog-command': catalog_command,
    'playbook-tool': playbook_tool,
    'playbook-links': playbook_links,
    'playbook-gate': playbook_gate,
    'playbook-command': playbook_command,
    'playbook-pilot': playbook_pilot,
    'pilot-approval': pilot_approval,
    'playbook-rollout': playbook_rollout,
    'docs': docs,
    'land-tools': land_tools,
    'vendor': vendor,
    'barter': barter,
}

if len(sys.argv) != 2 or sys.argv[1] not in STEPS:
    sys.exit(f'usage: check.py <{"|".join(STEPS)}>')
DEADLINE = time.monotonic() + 90.0
try:
    STEPS[sys.argv[1]]()
except Exception as error:
    problems.append(f'the check itself failed: {type(error).__name__}: {error}')
seen, shown = set(), 0
for problem in problems:
    if problem in seen:
        continue
    seen.add(problem)
    print(problem)
    shown += 1
    if shown >= 20:
        break
sys.exit(1 if problems else 0)
