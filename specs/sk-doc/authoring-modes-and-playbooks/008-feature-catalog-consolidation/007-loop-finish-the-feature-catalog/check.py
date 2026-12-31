#!/usr/bin/env python3
"""Answer one yes or no question about the state of a loop step. Exit 0 means yes.

The checks read git and the files. They do not trust what a worker reported, and the
loss check does not use the converter it judges.
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

W = Path('/Volumes/ExternalSSD/worktrees/skilled/831-feature-catalog-consolidation')
HERE = Path(__file__).resolve().parent
AI = Path('/Users/michelkerkmeester/MEGA/Development/AI Systems')
BASE = '2c6074704f9ccb224260498c94867be871072845'
SK = '.skilled/skills/'
FC = SK + 'sk-doc/sk-create-feature-catalog/scripts/'
LINKS = SK + 'system-spec-kit/runtime/cli/check-markdown-links.cjs'
# Two files in the old folders are code that finds other files by counting folders upward.
# Each may change the one line that holds that count, and nothing else.
CODE_PATH_LINE = {
    SK + 'sk-prompt/benchmark/router/route_contract.py': 'ROUTER = ',
    SK + 'sk-code/benchmark/scripts/tests/render-report.test.cjs': 'const QUALITY_REPORTS = ',
}
BATCHES = {
    'batch-tools': ['mcp-browser-use/mcp-agent-browser', 'mcp-browser-use/mcp-aside-devtools', 'mcp-browser-use/mcp-bladebro',
                    'mcp-browser-use/mcp-chrome-devtools', 'mcp-tooling', 'mcp-tooling/mcp-figma', 'mcp-tooling/mcp-mobbin',
                    'mcp-tooling/mcp-notion', 'mcp-tooling/mcp-refero', 'sk-code', 'sk-design/sk-design-diagram',
                    'sk-design/sk-design-loop-artifact', 'sk-design/sk-design-md-generator', 'sk-doc'],
    'batch-advisor': ['system-skilled-advisor', 'sk-git', 'system-cli-orchestration'],
    'batch-deep-loop': ['system-deep-loop', 'system-deep-loop/deep-loop', 'system-deep-loop/deep-research',
                        'system-deep-loop/deep-review', 'system-deep-loop/runtime'],
    'batch-spec-kit': ['system-spec-kit'],
    'batch-bots': ['system-skilled-bots', 'system-skilled-bots/skilled-bot-cloud', 'system-skilled-bots/skilled-bot-creation',
                   'system-skilled-bots/skilled-bot-execution', 'system-skilled-bots/skilled-bot-scheduling',
                   'system-skilled-bots/skilled-bot-status'],
}
ALL = ['mcp-tooling/mcp-click-up'] + [name for batch in BATCHES.values() for name in batch]
problems = []


def need(ok, text):
    if not ok:
        problems.append(text)


def run(cmd, cwd=W):
    done = subprocess.run(cmd, cwd=str(cwd), capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return done.returncode, done.stdout + done.stderr


def passes(*cmd, cwd=W):
    code, out = run(list(cmd), cwd)
    need(code == 0, f'{" ".join(cmd)[:140]} exited {code}: {out.strip()[-300:]}')
    return out


def committed(*paths, cwd=W):
    out = run(['git', 'status', '--porcelain', '--', *paths], cwd)[1]
    need(out.strip() == '', f'not committed: {out.strip()[:300]}')


def tree(ref, prefix, cwd=W):
    out = run(['git', 'ls-tree', '-r', ref, '--', prefix], cwd)[1]
    return {line.split('\t', 1)[1]: line.split()[2] for line in out.splitlines() if '\t' in line}


def plain(line):
    line = re.sub(r'\]\([^)]*\)', ']', line)
    line = re.sub(r'^\s*#+\s*(\d+\.\s*)?', '', line)
    return ' '.join(re.sub(r'[`*\[\]>]', '', line).split()).casefold()


def blocks(text):
    """Return each fenced code block with its fences, exactly as written."""
    found, open_mark, held = [], None, []
    for line in text.splitlines():
        mark = re.match(r'^\s*(`{3,}|~{3,})', line)
        if open_mark is None:
            if mark:
                open_mark, held = mark.group(1), [line.rstrip()]
            continue
        held.append(line.rstrip())
        if mark and mark.group(1).startswith(open_mark) and not line.strip().strip('`~'):
            found.append('\n'.join(held))
            open_mark = None
    return found


def converted(names):
    for name in names:
        home = W / SK / name
        need(not (home / 'feature-catalog').exists(), f'{name}: the old folder is still there')
        files = sorted((home / 'references').glob('feature-catalog*.md'))
        need((home / 'references' / 'feature-catalog.md').is_file(), f'{name}: no references/feature-catalog.md')
        for file in files:
            if file.name != 'feature-catalog.md':
                need(file.stat().st_size <= 40000, f'{name}: {file.name} is over 40000 bytes')
        new = '\n'.join(file.read_text(encoding='utf-8') for file in files)
        have = {plain(line) for line in new.splitlines()}
        new_blocks = [block for file in files for block in blocks(file.read_text(encoding='utf-8'))]
        old_blocks = []
        stray = [path for path in tree(BASE, f'{SK}{name}/feature-catalog') if not path.endswith('.md')]
        need(not stray, f'{name}: files that are not Markdown need a decision: {stray[:3]}')
        old = [path for path in tree(BASE, f'{SK}{name}/feature-catalog') if path.endswith('.md')]
        need(old, f'{name}: nothing to compare at the base commit')
        for path in old:
            if path.lower().endswith('/feature-catalog/feature-catalog.md'):
                continue
            text = run(['git', 'show', f'{BASE}:{path}'])[1]
            head, _, body = text[4:].partition('\n---\n')
            old_blocks += blocks(body)
            for phrase in re.findall(r'^  - ["\']?(.+?)["\']?\s*$', head, re.M):
                need(phrase.casefold() in new.casefold(), f'{path}: lost phrase {phrase}')
            for line in body.split('SOURCE METADATA')[0].splitlines():
                words = plain(line)
                if len(words) < 25 or re.match(r'^[\s|:-]+$', line):
                    continue
                # A path of another catalog file may have been rewritten inside the line.
                if words not in have and 'feature-catalog' not in words and '.md' not in words:
                    problems.append(f'{path}: lost line {line.strip()[:120]}')
        for block in set(old_blocks):
            # A code block may hold the path of a moved catalog file.
            if 'feature-catalog' not in block:
                need(block in new_blocks, f'{name}: code block changed or lost: {block[:120]!r}')
    passes('python3', FC + 'validate_catalog_package.py')
    passes('node', LINKS)
    committed(*[SK + name for name in names])


def tooling():
    code = ('import sys; sys.path.insert(0, ".skilled/skills/sk-doc/shared/scripts"); import validate_document as v; '
            'rules = v.load_rules(); kind = lambda p: v.detect_document_type(p, "# X", rules); r = ".skilled/skills/x/references/"; '
            'assert kind(r + "feature-catalog-a.md") == "feature_catalog", kind(r + "feature-catalog-a.md"); '
            'assert kind(r + "feature-catalog.md") == "readme"; assert kind(r + "other.md") == "reference"')
    passes('python3', '-c', code)
    passes('python3', FC + 'validate_catalog_package.py')
    passes('python3', FC + 'tests/test_validator_fixtures.py')
    for name in ('test_validate_catalog_package', 'test_category_classification_denumbered', 'test_feature_catalog_validation'):
        passes('python3', f'{SK}sk-doc/scripts/tests/{name}.py')
    passes('python3', '.skilled/commands/create/assets/tests/test_emitted_name_contract.py')
    passes('node', LINKS, '--self-test')
    passes('node', LINKS)
    passes('npx', 'vitest', 'run', 'tests/capability-report.vitest.ts', cwd=W / SK / 'system-skilled-bots/backend')
    mode = SK + 'sk-doc/sk-create-feature-catalog/'
    guides = [mode + name for name in ('SKILL.md', 'README.md', 'references/examples.md', 'references/common-pitfalls.md',
                                       'assets/feature-catalog-template.md', 'assets/feature-catalog-snippet-template.md')]
    guides += [SK + 'sk-doc/shared/references/' + name for name in ('quick-reference.md', 'filesystem-naming-convention.md', 'evergreen-packet-id-rule.md')]
    guides += ['.skilled/commands/create/assets/create-feature-catalog.yaml', '.skilled/commands/create/assets/create-feature-catalog-presentation.txt']
    for file in guides:
        text = (W / file).read_text(encoding='utf-8')
        need('references/feature-catalog' in text, f'{file} does not teach the references location')
        for number, line in enumerate(text.splitlines(), 1):
            # The old folder may only be named beside a word that marks it as the old layout.
            # A folder tree shows what stands on disk today.
            if not line.startswith(('├', '└', '│')) and re.search(r'(?<![\w-])feature-catalog/', line) and not re.search(r'\b(old|unconverted|converted|until|existing|legacy|historical)\b', line, re.I):
                need('sk-create-feature-catalog/' in line or 'feature-catalog/**' in line, f'{file}:{number} still teaches the old folder: {line.strip()[:110]}')
    committed('.skilled')
    changed = run(['git', 'diff', '--name-only', BASE, 'HEAD'])[1]
    need(FC + 'validate_catalog_package.py' in changed, 'the validator has no committed change')
    need(SK + 'sk-doc/sk-create-feature-catalog/changelog/' in changed, 'no changelog entry')


def slugs(text):
    """Return the GitHub heading slugs of a Markdown text, without code blocks."""
    for block in blocks(text):
        text = text.replace(block, '')
    seen, result = Counter(), set()
    for title in re.findall(r'^#{1,6}\s+(.+?)\s*$', text, re.M):
        base = re.sub(r'\s', '-', re.sub(r'[^\w\s-]', '', title.lower()))
        result.add(f'{base}-{seen[base]}' if seen[base] else base)
        seen[base] += 1
    return result


FEATURE = """---
title: "{title}"
description: "{title} does one thing."
trigger_phrases:
  - "{phrase}"
version: 1.0.0.0
---

# {title}

## 1. OVERVIEW

{title} does one thing for the reader of this sample.

## 2. HOW IT WORKS

This sentence of {title} must arrive in the new file.

{extra}

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `tool.py` | Script | Runs {title} |

## 4. SOURCE METADATA

- Group: Alpha
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `x.md`
"""


def sample(home):
    """Write a small repository whose catalog holds the cases a careless converter breaks."""
    skill = home / SK / 'demo/tool'
    code = '```bash\n# a comment, not a heading\nrun\nrun\n```'
    parts = {
        'alpha/read.md': ('Read', 'read a sample', f'See [write](../beta/write.md).\n\n{code}'),
        'alpha/read-fast.md': ('Read Fast', 'read a sample fast', 'See [read](read.md).'),
        'beta/write.md': ('Write', 'write a sample', 'Nothing more.'),
        'beta/write-fast.md': ('Write Fast', 'write a sample fast', 'Nothing more.'),
    }
    for path, (title, phrase, extra) in parts.items():
        file = skill / 'feature-catalog' / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(FEATURE.format(title=title, phrase=phrase, extra=extra), encoding='utf-8')
    root = '---\ntitle: "Tool: Feature Catalog"\ndescription: "Sample."\ntrigger_phrases:\n  - "tool catalog"\nversion: 1.0.0.0\n---\n\n# Tool: Feature Catalog\n\nA sample.\n'
    for number, group in enumerate(('alpha', 'beta'), 1):
        root += f'\n## {number}. {group.upper()}\n'
        # The longer title comes first, so a search for the short one finds the wrong place.
        for path in sorted((p for p in parts if p.startswith(group)), key=len, reverse=True):
            root += f'\n### {parts[path][0]}\n\n{parts[path][0]} does one thing.\n\nSee [{path}]({path})\n'
    (skill / 'feature-catalog/feature-catalog.md').write_text(root, encoding='utf-8')
    for name, target in (('tool', 'read-fast'), ('other', 'read')):
        scene = home / SK / f'demo/{name}/manual-testing-playbook/one/scene.md'
        scene.parent.mkdir(parents=True, exist_ok=True)
        scene.write_text(f'# Scene\n\nFeature: [the feature](../../feature-catalog/alpha/{target}.md)\n', encoding='utf-8')
    other = home / SK / 'demo/other/feature-catalog/alpha/read.md'
    other.parent.mkdir(parents=True)
    other.write_text('# Read\n\nAnother tool.\n', encoding='utf-8')
    return skill, code


def convert(home, skill):
    for cmd in (['git', 'init', '-q'], ['git', 'add', '-A'],
                ['git', '-c', 'user.name=check', '-c', 'user.email=check@example.invalid', '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'sample']):
        code, out = run(cmd, home)
        need(code == 0, f'the sample repository could not be made: {out[-200:]}')
    return run(['python3', str(W / FC / 'consolidate_catalog.py'), str(skill), '--write'], home)


def converter():
    passes('python3', FC + 'tests/test_consolidate_catalog.py')
    committed(FC)
    with tempfile.TemporaryDirectory() as temp:
        home = Path(temp).resolve() / 'good'
        skill, code_block = sample(home)
        code, out = convert(home, skill)
        need(code == 0, f'the converter exited {code}: {out.strip()[-300:]}')
        need(not (skill / 'feature-catalog').exists(), 'the old folder is still there')
        files = sorted((skill / 'references').glob('feature-catalog*.md'))
        need([f.name for f in files] == ['feature-catalog-alpha.md', 'feature-catalog-beta.md', 'feature-catalog.md'], f'files: {[f.name for f in files]}')
        text = '\n'.join(f.read_text(encoding='utf-8') for f in files)
        need(code_block in text, 'a code block changed')
        for title in ('Read', 'Read Fast', 'Write', 'Write Fast'):
            need(f'This sentence of {title} must arrive in the new file.' in text, f'the text of {title} is lost')
        scene = skill / 'manual-testing-playbook/one/scene.md'
        links = 0
        for file in files + [scene]:
            for target in re.findall(r'\]\(([^)]+)\)', file.read_text(encoding='utf-8')):
                path, _, slug = target.partition('#')
                goal = (file.parent / path).resolve() if path else file
                links += 1
                need(goal.is_file(), f'{file.name}: the link {target} leads nowhere')
                need(goal.is_file() and slug in slugs(goal.read_text(encoding='utf-8')), f'{file.name}: no heading for {target}')
        need(links >= 7, f'{links} links in the result, expected 4 from the index, 2 inside features and 1 from the playbook')
        need('(../../references/feature-catalog-alpha.md#read-fast)' in scene.read_text(encoding='utf-8'), 'the playbook link was not rewritten')
        index = (skill / 'references/feature-catalog.md').read_text(encoding='utf-8') if files else ''
        for slug in ('alpha.md#read)', 'alpha.md#read-fast)', 'beta.md#write)', 'beta.md#write-fast)'):
            need(slug in index, f'the index does not link to {slug[:-1]}')
        other = home / SK / 'demo/other/manual-testing-playbook/one/scene.md'
        need('(../../feature-catalog/alpha/read.md)' in other.read_text(encoding='utf-8'), 'a link of another package was changed')
        home = Path(temp).resolve() / 'unlinked'
        skill, _ = sample(home)
        (skill / 'feature-catalog/alpha/forgotten.md').write_text('# Forgotten\n', encoding='utf-8')
        code, _ = convert(home, skill)
        need(code != 0 and (skill / 'feature-catalog/alpha/forgotten.md').is_file(), 'a file the index does not name is deleted without a word')


def approval():
    # The answer is read from the session record that Claude Code writes, so a note of the lead proves nothing.
    home = Path.home() / '.claude/projects/-Users-michelkerkmeester-MEGA-Development-AI-Systems'
    last = None
    for file in home.glob('*.jsonl'):
        with file.open(encoding='utf-8', errors='replace') as lines:
            for line in lines:
                if '"answers"' not in line or 'ClickUp pilot' not in line:
                    continue
                try:
                    row = json.loads(line)
                except ValueError:
                    continue
                result = row.get('toolUseResult')
                if row.get('type') != 'user' or not isinstance(result, dict) or not isinstance(result.get('answers'), dict):
                    continue
                for question, answer in result['answers'].items():
                    if question.startswith('Do you approve the converted ClickUp pilot'):
                        last = max(last or ('', ''), (row.get('timestamp', ''), str(answer)))
    need(last is not None, 'Michel has not answered the question about the ClickUp pilot')
    need(last is None or last[1].startswith('Approve'), f'the last answer is: {last and last[1][:120]}')


def index():
    left = [path for path in tree('HEAD', '.skilled/skills') if '/feature-catalog/' in path]
    need(not left, f'{len(left)} files still stand in an old catalog folder')
    count = len([path for path in tree('HEAD', '.skilled/skills') if re.search(r'/references/feature-catalog[^/]*\.md$', path)])
    need(160 <= count <= 180, f'{count} catalog files, expected about 170')
    passes('node', SK + 'system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs', '--check')
    passes('node', '.skilled/bin/compiled-route-guard.cjs')
    passes('npx', 'vitest', 'run', 'tests/public-export.vitest.ts', cwd=W / SK / 'system-skilled-bots/backend')


def landed():
    passes('git', 'fetch', '--quiet', 'origin', 'main')
    committed('.skilled', '.github')
    passes('git', 'merge-base', '--is-ancestor', 'HEAD', 'origin/main')
    return tree('origin/main', '.skilled')


def land_catalog():
    there = landed()
    missing = [name for name in ALL if f'{SK}{name}/references/feature-catalog.md' not in there]
    need(not missing, f'not on origin/main: {missing[:3]}')
    old = [p for p in there if re.match(r'\.skilled/skills/.*/feature-catalog/', p)]
    need(not old, f'origin/main still has {len(old)} old catalog files')


def land_rest():
    there = landed()
    moved = [p for p in there if '/manual-testing-playbook/z_benchmark/' in p]
    need(len(moved) >= len(old_reports()), f'{len(moved)} reports on origin/main')
    need(not any('/sk-create-feature-catalog/' in p and p.startswith(SK) and '/z_benchmark/' not in p for p in there), 'origin/main still has the old mode')
    need(SK + 'sk-doc/sk-create-skill/scripts/validate_catalog_package.py' in there, 'origin/main misses the merged validator')


def old_reports():
    return {p: s for p, s in tree(BASE, '.skilled/skills').items() if '/benchmark/' in p and '/manual-testing-playbook/' not in p}


def signatures(reports):
    """Count the reports by content. Link targets and paths may be repaired by the move, so they do not count."""
    names = sorted(reports)
    feed = ''.join(reports[name] + '\n' for name in names).encode()
    raw = subprocess.run(['git', 'cat-file', '--batch'], cwd=str(W), input=feed, capture_output=True).stdout
    found, at = {}, 0
    for name in names:
        end = raw.index(b'\n', at)
        size = int(raw[at:end].split()[2])
        body = raw[end + 1:end + 1 + size]
        at = end + 2 + size
        if name.endswith('.md'):
            text = re.sub(r'\]\([^)]*\)', ']', body.decode('utf-8', 'replace'))
            body = re.sub(r'\S*/\S*', '', text).encode()
        for path, start in CODE_PATH_LINE.items():
            if name in (path, path.replace('/benchmark/', '/manual-testing-playbook/z_benchmark/')):
                kept = [line for line in body.split(b'\n') if not line.startswith(start.encode())]
                need(len(kept) == body.count(b'\n'), f'{name}: expected one line that starts with {start}')
                body = b'\n'.join(kept)
        found[name] = body
    return found


def benchmark_tools():
    book = SK + 'sk-doc/sk-create-manual-testing-playbook/scripts/'
    passes('node', book + 'tests/record-playbook-run.test.cjs')
    passes('node', book + 'tests/validate-playbook-package.test.cjs')
    for file in (book + 'record-playbook-run.cjs', SK + 'sk-doc/sk-create-benchmark/SKILL.md'):
        need('z_benchmark' in (W / file).read_text(encoding='utf-8'), f'{file} does not know z_benchmark')
    committed('.skilled')
    with tempfile.TemporaryDirectory() as temp:
        # The recorder saves a real run of a sample playbook, and the files say where it went.
        skill = Path(temp).resolve() / 'skill'
        shutil.copytree(W / book / 'tests/fixtures/clean-package', skill / 'manual-testing-playbook')
        (skill / 'run.csv').write_text('scenario_id,verdict,reason,evidence\nFX-001,PASS,,log\n', encoding='utf-8')
        code, out = run(['node', str(W / book / 'record-playbook-run.cjs'), '--playbook', str(skill / 'manual-testing-playbook'), '--results', str(skill / 'run.csv'),
                         '--label', 'manual-testing-playbook--check', '--date', '2026-01-01', '--base', 'abc1234'])
        need(code == 0, f'the recorder exited {code}: {out.strip()[-200:]}')
        saved = [str(p.relative_to(skill)) for p in skill.rglob('results.csv')]
        need(len(saved) == 1 and saved[0].startswith('manual-testing-playbook/z_benchmark/'), f'a new run was saved in {saved}')
        need(not (skill / 'benchmark').exists(), 'the recorder still makes a benchmark folder')
    readers = {
        'trigger index': ['node', SK + 'system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs', '--check'],
        'leaf manifests': ['node', SK + 'sk-doc/sk-create-skill/scripts/ci-leaf-manifest-freshness.cjs'],
        'playbook topology': ['node', SK + 'sk-doc/sk-create-skill/scripts/validate-playbook-topology.cjs'],
        'playbook package': ['node', book + 'validate-playbook-package.cjs'],
        'naming': ['python3', SK + 'sk-doc/shared/scripts/check_no_hyphenated_catalog_content.py'],
        'numbered categories': ['python3', SK + 'sk-doc/shared/scripts/check_no_numbered_categories.py'],
    }
    before = {name: run(cmd) for name, cmd in readers.items()}
    for name, (code, out) in before.items():
        need(code == 0, f'{name}: exits {code} before a report is added: {out.strip()[-150:]}')
    # A report that looks like a scenario stands in two playbooks while every reader runs again.
    homes = [W / SK / name / 'manual-testing-playbook/z_benchmark/2026-01-01--check-probe' for name in ('mcp-tooling/mcp-click-up', 'sk-doc')]
    try:
        for home in homes:
            home.mkdir(parents=True)
            (home / 'probe-999.md').write_text(
                '---\ntitle: "PROBE-999 probe"\ndescription: "Probe."\ntrigger_phrases:\n  - "zzprobe report phrase"\nversion: 1.0.0.0\n---\n\n# PROBE-999 probe\n\n## 1. OVERVIEW\n\nProbe.\n', encoding='utf-8')
        for name, cmd in readers.items():
            code, out = run(cmd)
            need(code == before[name][0], f'{name}: exit {before[name][0]} without a report and {code} with one')
            need('z_benchmark' not in out and 'probe-999' not in out.lower(), f'{name}: reads a report')
            need(sorted(set(re.findall(r'corpus [0-9a-f]{64}', out))) == sorted(set(re.findall(r'corpus [0-9a-f]{64}', before[name][1]))), f'{name}: a report changes the index')
    finally:
        for home in homes:
            shutil.rmtree(home, ignore_errors=True)
            try:
                home.parent.rmdir()
            except OSError:
                pass


def benchmark_move():
    after = tree('HEAD', '.skilled/skills')
    old = [p for p in after if '/benchmark/' in p and '/manual-testing-playbook/' not in p]
    need(not old, f'{len(old)} files still stand in a benchmark folder, for example {old[:1]}')
    was = signatures(old_reports())
    left = Counter(signatures({p: s for p, s in after.items() if '/manual-testing-playbook/z_benchmark/' in p}).values())
    lost = []
    for name, body in was.items():
        if left[body]:
            left[body] -= 1
        else:
            lost.append(name)
    need(was and not lost, f'{len(lost)} reports lost or changed, for example {lost[:2]}')
    passes('bash', SK + 'sk-prompt/manual-testing-playbook/z_benchmark/router/run-fixtures.sh')
    passes('node', '--test', SK + 'sk-code/manual-testing-playbook/z_benchmark/scripts/tests/render-report.test.cjs')
    named = run(['git', 'grep', '-l', 'z_benchmark/', 'HEAD', '--', '*leaf-manifest.json', '*trigger-index.json', '*corpus-manifest.json'])[1]
    need(not named.strip(), f'a generated index names a report: {named.strip()[:200]}')
    passes('node', LINKS)
    passes('npx', 'vitest', 'run', 'tests/public-export.vitest.ts', cwd=W / SK / 'system-skilled-bots/backend')
    arrs = AI / 'AI Systems/Skilled - HolyArrs x Sofa Time/sk-git--holyarrs'
    need((arrs / 'manual-testing-playbook/z_benchmark').is_dir() and not (arrs / 'benchmark').exists(), 'the HolyArrs folder has not moved')


def merge_mode():
    need(not (W / SK / 'sk-doc/sk-create-feature-catalog').exists(), 'the old mode folder is still there')
    registry = (W / SK / 'sk-doc/mode-registry.json').read_text(encoding='utf-8')
    need('sk-create-feature-catalog' not in registry, 'the registry still names the old mode')
    code, out = run(['git', 'grep', '-l', 'sk-create-feature-catalog', '--', '.skilled', '.github', ':!*changelog*', ':!*z_benchmark*', ':!*trigger-index*', ':!*corpus-manifest*'])
    need(code == 1, f'the old mode is still named in: {out.strip()[:300]}')
    command = [W / '.skilled/commands/create' / name for name in
               ('feature-catalog.md', 'assets/create-feature-catalog.yaml', 'assets/create-feature-catalog-presentation.txt')]
    for file in command:
        need(file.is_file(), f'{file.name} is gone')
        for path in set(re.findall(r'\.skilled/[\w./-]+\.(?:md|py|cjs|mjs|yaml|txt|json)\b', file.read_text(encoding='utf-8') if file.is_file() else '')):
            need((W / path).is_file(), f'{file.name} names a file that is not there: {path}')
    for name in ('test_emitted_name_contract', 'test_skill_parent_router_parity', 'test_workflow_mode_contract'):
        passes('python3', f'.skilled/commands/create/assets/tests/{name}.py')
    passes('python3', SK + 'sk-doc/sk-create-skill/scripts/validate_catalog_package.py')
    passes('node', '.skilled/commands/doctor/scripts/parent-skill-check.cjs', SK + 'sk-doc')
    passes('node', '.skilled/bin/compiled-route-guard.cjs')
    committed('.skilled', '.github')


def barter():
    for name in ('Barter - Product Owner', 'Barter - Document Writer'):
        home = AI / 'AI Systems' / name
        need(home.is_dir(), f'{home} is not there')
        old = [str(p.relative_to(home)) for top in ('mcp-click-up', 'mcp-figma', 'mcp-browser-use') if (home / top).is_dir()
               for p in (home / top).rglob('feature-catalog') if p.is_dir()]
        need(not old, f'{name}: old folders {old[:3]}')
        need((home / 'mcp-click-up/references/feature-catalog.md').is_file(), f'{name}: no new ClickUp catalog')
        # Other vendored tools may be behind for reasons of their own, so only packages with a catalog count.
        status = run(['python3', 'scripts/vendor-sync.py', 'status'], home)[1]
        states = dict(re.findall(r'^([\w-]+): (.+)$', status, re.M))
        shared = {name.split('/')[-1] for name in ALL} | {name.split('/')[0] for name in ALL}
        need('mcp-click-up' in states, f'{name}: the vendor status names no ClickUp package')
        for entry, state in states.items():
            need(entry not in shared or state.startswith('in step'), f'{name}: {entry} is {state[:80]}')
        committed(str(home / 'mcp-click-up'), str(home / 'mcp-browser-use'), cwd=AI)


STEPS = {
    'tooling': tooling,
    'converter': converter,
    'pilot': lambda: converted(['mcp-tooling/mcp-click-up']),
    'approval': approval,
    'index': index,
    'land-catalog': land_catalog,
    'barter': barter,
    'benchmark-tools': benchmark_tools,
    'benchmark-move': benchmark_move,
    'merge-mode': merge_mode,
    'land-rest': land_rest,
}
for batch, members in BATCHES.items():
    STEPS[batch] = lambda members=members: converted(members)

if len(sys.argv) != 2 or sys.argv[1] not in STEPS:
    sys.exit(f'usage: check.py <{"|".join(STEPS)}>')
STEPS[sys.argv[1]]()
print(json.dumps({'step': sys.argv[1], 'ok': not problems, 'problems': problems[:12], 'count': len(problems)}, indent=1))
sys.exit(1 if problems else 0)
