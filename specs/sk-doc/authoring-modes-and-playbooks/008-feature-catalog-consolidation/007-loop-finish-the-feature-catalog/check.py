#!/usr/bin/env python3
"""Answer one yes or no question about the state of a loop step. Exit 0 means yes.

The checks read git and the files. They do not trust what a worker reported, and the
loss check does not use the converter it judges.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import unquote

W = Path('/Volumes/ExternalSSD/worktrees/skilled/831-feature-catalog-consolidation')
HERE = Path(__file__).resolve().parent
AI = Path('/Users/michelkerkmeester/MEGA/Development/AI Systems')
BASE = '2c6074704f9ccb224260498c94867be871072845'
SK = '.skilled/skills/'
FC = SK + 'sk-doc/sk-create-skill/scripts/'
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
    out = run(['git', '-c', 'core.quotePath=false', 'ls-tree', '-r', ref, '--', prefix], cwd)[1]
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
        files = sorted((home / 'references/feature-catalog').rglob('*.md'))
        need((home / 'references/feature-catalog/feature-catalog.md').is_file(), f'{name}: no references/feature-catalog/feature-catalog.md')
        need(not list((home / 'references').glob('feature-catalog*.md')), f'{name}: catalog files stand loose in references/')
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
            'assert kind(r + "feature-catalog/a.md") == "feature_catalog", kind(r + "feature-catalog/a.md"); '
            'assert kind(r + "feature-catalog/feature-catalog.md") == "readme"; assert kind(r + "other.md") == "reference"')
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


def convert(home, skill, tool=None, *options):
    for cmd in (['git', 'init', '-q'], ['git', 'add', '-A'],
                ['git', '-c', 'user.name=check', '-c', 'user.email=check@example.invalid', '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'sample']):
        code, out = run(cmd, home)
        need(code == 0, f'the sample repository could not be made: {out[-200:]}')
    return run(['python3', tool or str(W / FC / 'consolidate_catalog.py'), str(skill), '--write', *options], home)


def converter():
    passes('python3', FC + 'tests/test_consolidate_catalog.py')
    committed(FC)
    with tempfile.TemporaryDirectory() as temp:
        home = Path(temp).resolve() / 'good'
        skill, code_block = sample(home)
        code, out = convert(home, skill)
        need(code == 0, f'the converter exited {code}: {out.strip()[-300:]}')
        need(not (skill / 'feature-catalog').exists(), 'the old folder is still there')
        files = sorted((skill / 'references').rglob('*.md'))
        names = [str(f.relative_to(skill / 'references')) for f in files]
        need(names == ['feature-catalog/alpha.md', 'feature-catalog/beta.md', 'feature-catalog/feature-catalog.md'], f'files: {names}')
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
        need('(../../references/feature-catalog/alpha.md#read-fast)' in scene.read_text(encoding='utf-8'), 'the playbook link was not rewritten')
        index = (skill / 'references/feature-catalog/feature-catalog.md').read_text(encoding='utf-8') if files else ''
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
    left = [path for path in tree('HEAD', '.skilled/skills') if re.search(r'(?<!/references)/feature-catalog/', path) or re.search(r'/references/feature-catalog[^/]*\.md$', path)]
    need(not left, f'{len(left)} files still stand in an old catalog folder')
    count = len([path for path in tree('HEAD', '.skilled/skills') if re.search(r'/references/feature-catalog/[^/]+\.md$', path)])
    need(100 <= count <= 120, f'{count} catalog files, expected about 111')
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
    missing = [name for name in ALL if f'{SK}{name}/references/feature-catalog/feature-catalog.md' not in there]
    need(not missing, f'not on origin/main: {missing[:3]}')
    old = [p for p in there if re.match(r'\.skilled/skills/.*(?<!/references)/feature-catalog/', p) or re.match(r'\.skilled/skills/.*/references/feature-catalog[^/]*\.md$', p)]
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
            body = same_report(name, body)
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
    # The rule that keeps the folder out is recorded as **/z_benchmark/** and names no report.
    named = run(['git', 'grep', '-l', 'z_benchmark/[^*]', 'HEAD', '--', '*leaf-manifest.json', '*trigger-index.json', '*corpus-manifest.json'])[1]
    need(not named.strip(), f'a generated index names a report: {named.strip()[:200]}')
    passes('node', LINKS)
    passes('npx', 'vitest', 'run', 'tests/public-export.vitest.ts', cwd=W / SK / 'system-skilled-bots/backend')


def merge_mode():
    need(not (W / SK / 'sk-doc/sk-create-feature-catalog').exists(), 'the old mode folder is still there')
    registry = (W / SK / 'sk-doc/mode-registry.json').read_text(encoding='utf-8')
    need('sk-create-feature-catalog' not in registry, 'the registry still names the old mode')
    code, out = run(['git', 'grep', '-l', 'sk-create-feature-catalog', '--', '.skilled', '.github', ':!*changelog*', ':!*z_benchmark*', ':!*trigger-index*', ':!*corpus-manifest*', ':!*phrase-variants*', ':!*generation-diagnostics*'])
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
               for p in (home / top).rglob('feature-catalog*')
               if (p.parent.name != 'references' if p.is_dir() else p.parent.name == 'references')]
        need(not old, f'{name}: old catalog places {old[:3]}')
        need((home / 'mcp-click-up/references/feature-catalog/feature-catalog.md').is_file(), f'{name}: no new ClickUp catalog')
        # Other vendored tools may be behind for reasons of their own, so only packages with a catalog count.
        status = run(['python3', 'scripts/vendor-sync.py', 'status'], home)[1]
        states = dict(re.findall(r'^([\w-]+): (.+)$', status, re.M))
        shared = {name.split('/')[-1] for name in ALL} | {name.split('/')[0] for name in ALL}
        need('mcp-click-up' in states, f'{name}: the vendor status names no ClickUp package')
        for entry, state in states.items():
            need(entry not in shared or state.startswith('in step'), f'{name}: {entry} is {state[:80]}')
        committed(str(home / 'mcp-click-up'), str(home / 'mcp-browser-use'), cwd=AI)


# ── The six other systems ──────────────────────────────────────

APPS = AI / 'AI Systems'
SKILLED = Path('/Users/michelkerkmeester/MEGA/Development/Skilled')
MERGED = SK + 'sk-doc/sk-create-skill/scripts/'
LOOP_HOME = 'AI Systems/z — Claude Project Sync Loop'
SYSTEMS = {
    'other-holyarrs': {
        'repo': APPS / 'Skilled - HolyArrs x Sofa Time', 'ref': 'origin/sofa-time', 'base': '721e99846', 'home': '',
        'catalogs': ['sk-cli--holyarrs', 'sk-code--holyarrs', 'sk-git--holyarrs', 'sk-nas--holyarrs'],
        'reports': ['sk-cli--holyarrs', 'sk-code--holyarrs', 'sk-git--holyarrs', 'sk-nas--holyarrs'],
        'own': [['bash', 'fork/check-skills.sh']],
        'alone': [['bash', 'fork/test-check-skills.sh']],
    },
    'other-transcriber': {
        'repo': APPS / 'Skilled - Meeting Transcriber', 'ref': 'origin/main', 'base': '4dea827a9', 'home': '',
        'catalogs': ['app', 'sk-cli--skilled-transcriber'],
        'reports': ['sk-code--skilled-transcriber', 'sk-setup--skilled-transcriber', 'sk-cli--skilled-transcriber'],
        'own': [['python3', '-I', 'scripts/checks/check_catalog_anchors.py', '--catalog', 'app/feature-catalog', '--root', 'app', '--features', 'app/maintenance/features.tsv'],
                ['python3', '-I', 'scripts/checks/check_playbook_scenarios.py', '--playbook', 'app/manual-testing-playbook', '--catalog', 'app/feature-catalog'],
                ['python3', '-I', 'scripts/checks/check_readme_images.py', '--root', '.'],
                ['python3', '-I', 'scripts/checks/test_check_catalog_anchors.py'], ['python3', '-I', 'scripts/checks/test_check_playbook_scenarios.py']],
        'mirror': 'AI Systems/Skilled - Meeting Transcriber/',
    },
    'other-moneybird': {
        'repo': APPS / 'Skilled - Moneybird Accountant', 'ref': 'origin/main', 'base': 'b0b76fb', 'home': '',
        'catalogs': ['cli-moneybird', 'cli-jortt', 'sk-moneybird-accountant'],
        'reports': ['cli-moneybird', 'cli-jortt', 'sk-moneybird-accountant'],
        # A generated count of the tokens in the skill files. It follows each change of them, and its own script checks it in CI.
        'counted': ['sk-moneybird-accountant/benchmark/token-baseline.json'],
        'own': [['python3', '-I', 'scripts/privacy-gate.py', '--tree']]
               + [['python3', '-I', f'sk-moneybird-accountant/scripts/{name}.py'] for name in ('check-route-table', 'check-fragments', 'check-ci-suites', 'write-contract-check')]
               + [['python3', '-I', f'sk-moneybird-accountant/scripts/{name}.py', '--check'] for name in ('build-reference-index', 'build-source-library')]
               + [['bash', f'sk-moneybird-accountant/scripts/{name}-test.sh'] for name in ('reference-index', 'source-library', 'route-table')],
    },
    'other-proton': {
        'repo': APPS / 'Skilled - Proton Suite', 'ref': 'origin/main', 'base': '09979ba', 'home': '',
        'catalogs': ['', 'cli-proton-drive', 'cli-proton-mail-bridge', 'cli-proton-mail-export', 'cli-proton-pass', 'cli-proton-vpn'],
        'reports': [''],
        'own': [['python3', '-I', 'scripts/check-structure.py'], ['python3', '-I', 'scripts/check-routing.py'], ['python3', '-I', 'scripts/privacy-check.py', '--history']],
    },
    'other-media': {
        'repo': APPS / 'Media Editor', 'ref': 'origin/main', 'base': '3c269af', 'home': '',
        'catalogs': ['sk-media-editor'], 'reports': [], 'mirror': 'AI Systems/Media Editor/',
        'own': [['python3', str(W / MERGED / 'package_skill.py'), 'sk-media-editor', '--check']],
    },
    'other-sync-loop': {
        'repo': AI, 'ref': 'origin/main', 'base': '26f68aca0', 'home': LOOP_HOME,
        'catalogs': [''], 'reports': [''], 'own': [],
        'barter': [['python3', f'{LOOP_HOME}/{name}.py'] for name in ('episode_selftest', 'prove_kernel_review', 'prove_kernel_restore', 'prove_nested_history', 'prove_rename_drift')]
            + [['python3', f'{LOOP_HOME}/residency_check.py', '--all'], ['python3', f'{LOOP_HOME}/verification_backlog.py', '--quiet'],
               ['node', f'{LOOP_HOME}/reference-parity.cjs'],
               ['bash', f'{LOOP_HOME}/run_fixtures.sh', 'AI Systems/Barter - Copywriter/benchmark/format/validate-output-format.cjs', 'advisory']],
        # These were red before the move. Their output from then is saved, and they may not get worse.
        'red': {'carrier_query_evidence': ['python3', f'{LOOP_HOME}/carrier_query_evidence.py'], 'pair_divergence': ['python3', f'{LOOP_HOME}/pair_divergence.py', '--all'],
                'prove_review_expiry': ['python3', f'{LOOP_HOME}/prove_review_expiry.py'], 'record_claims': ['python3', f'{LOOP_HOME}/record_claims.py'],
                'residency_report': ['python3', f'{LOOP_HOME}/residency_report.py'], 'replay': ['bash', f'{LOOP_HOME}/run_episode.sh', '--replay']},
    },
}
HISTORY = re.compile(r'(^|/)(specs|changelog|episodes|z_benchmark|node_modules)/')


def fetch(repo, remote, branch):
    env = dict(os.environ)
    if 'Barter-BV/' in run(['git', 'remote', 'get-url', remote], repo)[1]:
        # Only this account can read that remote. The token stays in the environment of the one call.
        env['GH_TOKEN'] = run(['gh', 'auth', 'token', '--user', 'michelkerkmeester-barter'])[1].strip()
    done = subprocess.run(['git', 'fetch', '--quiet', remote, branch], cwd=str(repo), env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    need(done.returncode == 0, f'{remote} {branch} could not be fetched in {repo.name}')


def join(*parts):
    return '/'.join(part for part in parts if part)


def texts(repo, ref, paths):
    """Read many files of one commit in one call."""
    paths = [path for path in paths]
    feed = ''.join(f'{ref}:{path}\n' for path in paths).encode()
    raw = subprocess.run(['git', 'cat-file', '--batch'], cwd=str(repo), input=feed, capture_output=True).stdout
    found, at = {}, 0
    for path in paths:
        end = raw.index(b'\n', at)
        size = int(raw[at:end].split()[-1])
        found[path] = raw[end + 1:end + 1 + size]
        at = end + 2 + size
    return found


def loose(line):
    """Compare a sentence without its links and paths, because a move rewrites those."""
    line = re.sub(r'\[[^\]]*\]\([^)]*\)', '', line)
    return ' '.join(re.sub(r'\S*/\S*|\S+\.md\S*', '', plain(line)).split())


def links_of(text):
    """List each link outside code as its text and its target."""
    for block in blocks(text):
        text = text.replace(block, '')
    return re.findall(r'\[([^\]]*)\]\(<?([^)>]+)>?\)', re.sub(r'`[^`\n]*`(?!\])', '', text))


def short_title(title):
    """Drop the name in brackets at the end, because the new heading keeps it in the line below."""
    return re.sub(r'\s*\([^()]*\)$', '', plain(title))


def feature_sections(files, titles):
    """Collect the text below each feature heading, up to the next heading of the same level."""
    found = {title: [] for title in titles}
    for text in files:
        here, level, last, fence = None, 0, 0, None
        for line in text.splitlines():
            mark = re.match(r'^\s*(`{3,}|~{3,})', line)
            if mark:
                fence = None if fence and mark.group(1).startswith(fence) else fence or mark.group(1)
            heading = None if fence else re.match(r'^(#{1,4})\s+(.+)$', line)
            if heading and here is not None and len(heading.group(1)) <= level:
                here = None
            # A feature whose page and index entry had two titles keeps the one of its page in bold below the heading.
            named = heading.group(2) if heading else line if re.match(r'^\*\*[^*]+\*\*$', line) else ''
            if short_title(named) in found and not fence:
                level = len(heading.group(1)) if heading else level if here is not None else last
                here = []
                found[short_title(named)].append(here)
            if heading:
                last = len(heading.group(1))
            if here is not None:
                here.append(line)
    return {title: ['\n'.join(lines) for lines in held] for title, held in found.items()}


def leads_somewhere(path, target, before):
    """Tell whether a link of a file pointed at something the repository held."""
    name = unquote(target).partition('#')[0]
    goal = os.path.normpath(os.path.join(os.path.dirname(path), name)) if name else path
    return bool(re.match(r'[a-z]+:', target)) or goal in before or any(other.startswith(goal + '/') for other in before)


def link_inventory(text, folder, held=lambda target: True):
    """Count the links by text and file name. A link into a catalog folder may get a new text and target, so only its kind counts.
    A text that is a path counts by its file name, because the move rewrites it with the target."""
    found = Counter()
    for label, target in filter(lambda link: held(link[1]), links_of(text)):
        path = unquote(target).partition('#')[0]
        name = path.rsplit('/', 1)[-1]
        page = not re.match(r'[a-z]+:', target) and (re.fullmatch(r'feature-catalog[^/]*\.md', name)
                                                     or 'feature-catalog' in os.path.normpath(os.path.join(folder, path)).split('/') or not name)
        found['a link to a catalog page' if page else (plain(label).rsplit('/', 1)[-1], name)] += 1
    return found


def report_links_hold(root, old, new, before, old_dir, new_dir, was, now):
    """A link of a report that led to a file before the move leads to a file after it."""
    for path in (path for path in old if path.endswith('.md')):
        twin = new_dir + path[len(old_dir):]
        if twin not in new:
            continue
        pairs = zip(links_of(was[path].decode('utf-8', 'replace')), links_of(now[twin].decode('utf-8', 'replace')))
        for (_, target), (_, moved) in pairs:
            name = unquote(target).partition('#')[0]
            if not name or re.match(r'[a-z]+:', target):
                continue
            if leads_somewhere(path, target, before):
                there = (root / twin).parent / unquote(moved).partition('#')[0]
                need(there.exists(), f'{twin}: the link {moved} led to a file before the move')


def same_report(path, body):
    if not path.endswith('.md'):
        return body
    # The text around a repaired path counts, and so do the links: how many there are and the file each one names.
    text = body.decode('utf-8', 'replace')
    names = [unquote(target).partition('#')[0].rstrip('/').rsplit('/', 1)[-1] for _, target in links_of(text)]
    return (re.sub(r'\S*/\S*', '', re.sub(r'\]\([^)]*\)', ']', text)) + f'\nlinks: {names}').encode()


# The strict validator knows five types of test rows, and reads "not available" as a promise. These words had to follow.
REWORDED = (('| unit test |', '| unit |'), ('| test helper |', '| fixture |'), ('| automated render |', '| automated test |'),
            ('| rendered fixture |', '| fixture |'), ('| reference pictures |', '| reference |'), ('not available', 'unavailable'))


def reworded(words):
    for before, after in REWORDED:
        words = words.replace(before, after)
    return words


def catalog_kept(repo, base, ref, home, skill, here, before, after, everything):
    label = join(home, skill) or 'root'
    old_dir = join(home, skill, 'feature-catalog') + '/'
    old = [path for path in before if path.startswith(old_dir)]
    need(old, f'{label}: nothing to compare at the base commit')
    need(all(path.endswith('.md') for path in old), f'{label}: files that are not Markdown need a decision')
    app = skill == 'app'
    kept_dir = join(home, here, 'feature-catalog') + '/'
    references = join(home, here, 'references') + '/'
    new_dir = kept_dir if app else references + 'feature-catalog/'
    left = [path for path in after if path.startswith((old_dir, kept_dir)) and (not app or '/' in path[len(old_dir):])]
    left += [path for path in after if path.startswith(references) and re.fullmatch(r'feature-catalog[^/]*\.md', path[len(references):])]
    need(not left, f'{label}: {len(left)} files still stand in the old layout')
    files = [path for path in after if path.startswith(new_dir)]
    odd = [path for path in files if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*\.md', path[len(new_dir):])]
    need(not odd, f'{label}: names that are not short Markdown names beside the index: {odd[:3]}')
    need(new_dir + 'feature-catalog.md' in files, f'{label}: no index in {new_dir}')
    was = {path: body.decode('utf-8') for path, body in texts(repo, base, old).items()}
    now = {path: body.decode('utf-8') for path, body in texts(repo, ref, files).items()}
    groups = {path[len(old_dir):].split('/')[0] for path in old if '/' in path[len(old_dir):]}
    limit = 1 + len(groups) + sum(map(len, was.values())) // 20000
    need(len(files) <= limit, f'{label}: {len(files)} files, expected at most {limit}')
    for path, text in now.items():
        need(path.endswith('/feature-catalog.md') or len(text.encode()) <= 40000, f'{path} is over 40000 bytes')
    whole = '\n'.join(now.values())
    have = {loose(line) for line in whole.splitlines()}
    kept = Counter(block for text in now.values() for block in blocks(text))
    wanted = Counter()
    for path, text in was.items():
        if path == old_dir + 'feature-catalog.md':
            continue
        head, _, body = text[4:].partition('\n---\n')
        for block in blocks(body):
            wanted[block] += 1
        for phrase in re.findall(r'^  - ["\']?(.+?)["\']?\s*$', head, re.M):
            need(phrase.casefold() in whole.casefold(), f'{path}: lost phrase {phrase}')
        for line in body.split('SOURCE METADATA')[0].splitlines():
            words = loose(line)
            if len(words) >= 20 and not re.match(r'^[\s|:-]+$', line) and words not in have and reworded(words) not in have:
                problems.append(f'{path}: lost line {line.strip()[:120]}')
    titles = {path: short_title(re.search(r'^#\s+(.+)$', text, re.M).group(1)) for path, text in was.items() if path != old_dir + 'feature-catalog.md'}
    sections = feature_sections(now.values(), set(titles.values()))
    for path, title in titles.items():
        # Each old page named its index in one fixed line, which has no use in a file of many features.
        body = re.sub(r'(?im)^- *(canonical|root)[^\n]*catalog[^\n]*$', '', was[path][4:].partition('\n---\n')[2])
        # A link that led nowhere before, for example to a built file, may become plain text.
        wanted_links = link_inventory(body, os.path.dirname(path), lambda target: leads_somewhere(path, target, everything))
        # Two features may share a title, and the index names each feature once more, so the best match counts.
        gone = min((wanted_links - link_inventory(text, new_dir) for text in sections[title]), key=lambda left: sum(left.values()), default=None)
        need(gone is not None, f'{path}: no heading {title!r} in the new files')
        need(not gone, f'{path}: {sum((gone or Counter()).values())} links lost or changed, for example {list(gone or [])[:3]}')
    for block, count in wanted.items():
        if 'feature-catalog' not in block:
            need(kept[block] >= count, f'{label}: code block changed or lost: {block[:120]!r}')
    return files


def links_hold(root, home, files):
    """Every link to a catalog or a report, and every link inside one, leads to a file and a heading."""
    top = root / home if home else root
    cache = {}
    for path in files:
        text = (root / path).read_text(encoding='utf-8', errors='replace')
        for block in blocks(text):
            text = text.replace(block, '')
        text = re.sub(r'`[^`\n]*`', '', text)
        inside = re.search(r'(^|/)feature-catalog/[^/]+\.md$', path)
        for target in re.findall(r'\]\(<?([^)>]+)>?\)', text):
            if re.match(r'[a-z]+:', target) or not (inside or 'feature-catalog' in target or 'benchmark/' in target):
                continue
            name, _, slug = unquote(target).partition('#')
            goal = ((root / path).parent / name).resolve() if name else (root / path).resolve()
            need(goal.exists(), f'{path}: the link {target} leads nowhere')
            if slug and goal.is_file() and goal.parent.name == 'feature-catalog':
                if goal not in cache:
                    cache[goal] = slugs(goal.read_text(encoding='utf-8'))
                need(slug in cache[goal], f'{path}: no heading for {target}')
    need(top.is_dir(), f'{top} is not there')


def side_by_side(commands, cwd):
    """Run independent checks together and report each one that fails."""
    with ThreadPoolExecutor(max_workers=6) as pool:
        for cmd, (code, out) in zip(commands, pool.map(lambda cmd: run(cmd, cwd), commands)):
            need(code == 0, f'{" ".join(cmd)[:140]} exited {code}: {out.strip()[-300:]}')


def other(step):
    system = SYSTEMS[step]
    repo, ref, base, home = system['repo'], system['ref'], system['base'], system['home']
    remote, branch = ref.split('/', 1)
    fetch(repo, remote, branch)
    passes('git', 'merge-base', '--is-ancestor', base, ref, cwd=repo)
    before, after = tree(base, home or '.', repo), tree(ref, home or '.', repo)
    # A link may lead out of the home folder, so its goal is looked up in the whole repository.
    everything = tree(base, '.', repo) if home else before
    renamed = {old: new for old, new in system.get('renamed', {}).items() if any(path.startswith(join(home, new) + '/') for path in after)}
    for skill in system['catalogs']:
        catalog_kept(repo, base, ref, home, skill, renamed.get(skill, skill), before, after, everything)
    moved = []
    for skill in system['reports']:
        old_dir, new_dir = join(home, skill, 'benchmark') + '/', join(home, renamed.get(skill, skill), 'manual-testing-playbook/z_benchmark') + '/'
        old, new = [p for p in before if p.startswith(old_dir)], [p for p in after if p.startswith(new_dir)]
        for path in (path for path in system.get('counted', []) if path in old):
            need(new_dir + path[len(old_dir):] in new, f'{path} has not moved')
            old.remove(path)
        need(old and not [p for p in after if p.startswith((old_dir, join(home, renamed.get(skill, skill), 'benchmark') + '/'))], f'{old_dir} has not moved')
        there = Counter(same_report(p, body) for p, body in texts(repo, ref, new).items())
        was, now = texts(repo, base, old), texts(repo, ref, new)
        gone = Counter(same_report(p, body) for p, body in was.items()) - there
        need(not gone, f'{old_dir}: {sum(gone.values())} reports lost or changed')
        moved.append((old, set(new), everything, old_dir, new_dir, was, now))
    changed = [p for p in run(['git', '-c', 'core.quotePath=false', 'diff', '--name-only', base, ref, '--', home or '.'], repo)[1].splitlines()]
    # The Sync Loop keeps no changelog.
    need(step == 'other-sync-loop' or any(re.search(r'(^|/)changelog/', p) for p in changed if p in after and p not in before), f'{step}: no new changelog entry')
    with tempfile.TemporaryDirectory() as temp:
        # What the remote holds is checked out apart, so work in progress in the shared checkout does not count.
        root = Path(temp).resolve() / 'copy'
        passes('git', '-c', 'core.hooksPath=/dev/null', 'worktree', 'add', '--quiet', '--detach', str(root), ref, cwd=repo)
        try:
            if not (root / '.skilled').exists():
                (root / '.skilled').symlink_to(SKILLED / '.skilled')
            pages = [p for p in after if p.endswith('.md') and not HISTORY.search(p)]
            links_hold(root, home, pages)
            for reports in moved:
                report_links_hold(root, *reports)
            for path in (p for p in after if p.endswith(('.md', '.json')) and not HISTORY.search(p) and not p.startswith('app/')):
                # Beside the new folder, its bare name is the right relative path.
                beside = re.search(r'(^|/)references/[^/]+$', path)
                for line in (root / path).read_text(encoding='utf-8', errors='replace').splitlines():
                    if beside and '](feature-catalog/' in line:
                        continue
                    if re.search(r'(?<!app/)(?<!references/)(?<![\w-])feature-catalog/|references/feature-catalog(-[\w-]+)?\.md', line):
                        problems.append(f'{path} still names the old folder: {line.strip()[:110]}')
            packages = [root / join(home, renamed.get(skill, skill)) for skill in system['catalogs']]
            side_by_side([['python3', str(W / MERGED / 'validate_catalog_package.py'), '--repo-root', str(root), '--skills-root', str(package.parent),
                           '--package', package.name, '--strict'] for package in packages] + system['own'], root)
            side_by_side(system.get('alone', []), root)
        finally:
            run(['git', 'worktree', 'remove', '--force', str(root)], repo)
    if 'mirror' in system:
        fetch(AI, 'origin', 'main')
        prefix = system['mirror']
        copy, copy_before = tree('origin/main', prefix, AI), tree('26f68aca0', prefix, AI)
        for path in changed:
            if path in before and prefix + path not in copy_before:
                continue
            need(copy.get(prefix + path) == after.get(path), f'the Barter copy differs in {path}')
    if 'barter' in system:
        committed(f'{LOOP_HOME}', cwd=AI)
        passes('git', 'merge-base', '--is-ancestor', 'HEAD', 'origin/main', cwd=AI)
        side_by_side(system['barter'], AI)
    if 'red' in system:
        def lines(text):
            return {re.sub(r'\d+(\.\d+)?', '#', ' '.join(line.split())) for line in text.splitlines()}
        names = list(system['red'])
        with ThreadPoolExecutor(max_workers=6) as pool:
            for name, (code, out) in zip(names, pool.map(lambda name: run(system['red'][name], AI), names)):
                then = (HERE / 'sync-loop-before' / f'{name.replace("_", "-")}.txt').read_text(encoding='utf-8')
                new = [line for line in lines(out) - lines(then) if re.search(r'feature-catalog|benchmark|No such file|Traceback|' + re.escape(LOOP_HOME), line)]
                need(out.strip() and not new, f'{name} reports something new after the move: {new[:2]}')


LOOSE = 'b346253d5f7'  # the last commit with the catalog files loose in references/


def moved_whole(names):
    """Compare the catalogs with the commit before they got their subfolder: lines, phrases, code blocks and links."""
    for name in names:
        folder = f'{SK}{name}/references/'
        old = [path for path in tree(LOOSE, folder) if re.fullmatch(r'feature-catalog[^/]*\.md', path[len(folder):])]
        new = sorted((W / folder / 'feature-catalog').glob('*.md'))
        need(old and new and len(new) <= len(old), f'{name}: {len(old)} files became {len(new)}')
        for file in new:
            need(file.name == 'feature-catalog.md' or file.stat().st_size <= 40000, f'{name}: {file.name} is over 40000 bytes')
        was = [body.decode('utf-8') for body in texts(W, LOOSE, old).values()]
        now = [file.read_text(encoding='utf-8') for file in new]
        for kind, count in (('line', lambda text, _: Counter(filter(None, map(loose, text[4:].partition('\n---\n')[2].splitlines())))),
                            ('phrase', lambda text, _: Counter(set(re.findall(r'^  - (.+)$', text[4:].partition('\n---\n')[0], re.M)))),
                            ('code block', lambda text, _: Counter(block for block in blocks(text) if 'feature-catalog' not in block)),
                            ('link', link_inventory)):
            before = sum((count(text, folder) for text in was), Counter())
            after = sum((count(text, folder + 'feature-catalog') for text in now), Counter())
            # One file keeps one title and one copy of a phrase, where two merged files had one each.
            gone = before - after if kind != 'phrase' else Counter(set(before) - set(after))
            titles = {loose(line) for text in was for line in re.findall(r'^# .+$', text, re.M)}
            gone = {what: n for what, n in gone.items() if what not in titles}
            need(not gone, f'{name}: {len(gone)} times a lost {kind}, for example {list(gone)[:2]}')


def other_tools():
    there = landed()
    # The catalogs of this repository stand in the same layout, with every line they had before they moved.
    land_catalog()
    index()
    moved_whole(ALL)
    need(MERGED + 'consolidate_catalog.py' in there, 'origin/main misses the converter')
    passes('python3', MERGED + 'tests/test_consolidate_catalog.py')
    passes('python3', MERGED + 'validate_catalog_package.py')
    with tempfile.TemporaryDirectory() as temp:
        # An app keeps the folder of its catalog, and the validator must read it there.
        home = Path(temp).resolve() / 'app-sample'
        app, code_block = sample(home)
        code, out = convert(home, app, str(W / MERGED / 'consolidate_catalog.py'), '--keep-folder')
        need(code == 0, f'the converter exited {code} for a kept folder: {out.strip()[-300:]}')
        folder = app / 'feature-catalog'
        names = sorted(str(path.relative_to(app)) for path in app.rglob('*.md') if 'manual-testing-playbook' not in path.parts)
        need(names == ['feature-catalog/alpha.md', 'feature-catalog/beta.md', 'feature-catalog/feature-catalog.md'], f'a kept folder holds {names}')
        text = '\n'.join(path.read_text(encoding='utf-8') for path in folder.rglob('*.md'))
        need(code_block in text, 'a code block changed in a kept folder')
        for title in ('Read', 'Read Fast', 'Write', 'Write Fast'):
            need(f'This sentence of {title} must arrive in the new file.' in text, f'the text of {title} is lost in a kept folder')
        links_hold(home, '', [str(path.relative_to(home)) for path in home.rglob('*.md')])
        validate = ['python3', str(W / MERGED / 'validate_catalog_package.py'), '--repo-root', str(home), '--skills-root', str(app.parent), '--package', app.name, '--strict']
        # The sample names a source file, and the validator wants it to exist.
        for source in (home / 'tool.py', app / 'tool.py'):
            source.write_text('', encoding='utf-8')
        code, out = run(validate, home)
        need(code == 0, f'the validator refuses a correct catalog in a kept folder: {out.strip()[-300:]}')
        for page in (folder / 'alpha.md', folder / 'beta.md'):
            page.write_text(page.read_text(encoding='utf-8').replace('### ', '#### ').replace('## ', '### '), encoding='utf-8')
        need(run(validate, home)[0] != 0, 'the validator accepts a kept folder whose features lost their headings')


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
    'other-tools': other_tools,
}
for batch, members in BATCHES.items():
    STEPS[batch] = lambda members=members: converted(members)

for name in SYSTEMS:
    STEPS[name] = lambda name=name: other(name)

if len(sys.argv) != 2 or sys.argv[1] not in STEPS:
    sys.exit(f'usage: check.py <{"|".join(STEPS)}>')
STEPS[sys.argv[1]]()
print(json.dumps({'step': sys.argv[1], 'ok': not problems, 'problems': problems[:12], 'count': len(problems)}, indent=1))
sys.exit(1 if problems else 0)
