#!/usr/bin/env python3
"""Tests for catalog.py, the one entry point over the catalog tools.

Each case builds a small package in a temporary git repository, runs the tool as
a subprocess and checks one rule. A case can fail: every rule here is guarded by
one case that goes red when the rule is removed from the tool. Run one case by
name: python3 test_catalog_tool.py count. CATALOG_TOOL_PATH overrides the tool
under test, which is how the rules were mutation-tested.

The fixture is a repository of its own without the sk-doc skill, so every run also
proves that the tool judges a package outside the checkout it stands in.
"""

import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Dict, Optional, Sequence, Tuple

SCRIPT_ROOT = Path(__file__).resolve().parents[1]
TOOL = Path(os.environ.get('CATALOG_TOOL_PATH', str(SCRIPT_ROOT / 'catalog.py')))
SKILLS = '.skilled/skills'
PKG = SKILLS + '/demo'
CATALOG = PKG + '/references/feature-catalog'
INDEX = CATALOG + '/feature-catalog.md'
ALPHA = CATALOG + '/features--alpha.md'
BETA = CATALOG + '/features--beta.md'
SCENARIO = PKG + '/manual-testing-playbook/scenarios/scenario-one.md'
TOOL_SH = PKG + '/scripts/tool.sh'
OTHER = SKILLS + '/other'
OTHER_SCENARIO = OTHER + '/manual-testing-playbook/scenarios/other-scenario.md'

INDEX_TEXT = '''---
title: "demo: Feature Catalog"
description: "What demo does."
version: 1.0.0.0
---

# demo: Feature Catalog

## Overview

| Category | Features | Details |
|---|---|---|
| [Alpha bits](#alpha-bits) | 2 | [features--alpha.md](features--alpha.md) |
| [Beta bits](#beta-bits) | 1 | [features--beta.md](features--beta.md) |

---

## Alpha bits

| Feature | What it does |
|---|---|
| [Feature one](features--alpha.md#feature-one) | Does the first thing for the demo. |
| [Feature two](features--alpha.md#feature-two) | Does the second thing for the demo. |

---

## Beta bits

| Feature | What it does |
|---|---|
| [Feature three](features--beta.md#feature-three) | Does the third thing for the demo. |
'''

ALPHA_TEXT = '''---
title: "demo: Alpha"
description: "Alpha features."
version: 1.0.0.0
---

# demo: Alpha

[All features](feature-catalog.md) · [Feature one](#feature-one) · [Feature two](#feature-two)

---

## Feature one

Opening one tells what feature one does, and never shares state between sessions.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/demo/scripts/tool.sh` | Code | Does the work |

No test.

---

## Feature two

Opening two tells what feature two does for a reader.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/demo/scripts/tool.sh` | Code | Does the work |

No test.
'''

BETA_TEXT = '''---
title: "demo: Beta"
description: "Beta features."
version: 1.0.0.0
---

# demo: Beta

[All features](feature-catalog.md) · [Feature three](#feature-three)

---

## Feature three

Opening three tells what feature three does for a reader.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/demo/scripts/tool.sh` | Code | Does the work |

No test.
'''

SCENARIO_TEXT = '''# Scenario one

Steps for the demo live here.
'''

GUIDE_TEXT = '''# Guide

See [Feature two](.skilled/skills/demo/references/feature-catalog/features--alpha.md#feature-two) for the second thing.
'''

failures = []


def check(label: str, ok: bool, detail: object = '') -> None:
    if not ok:
        failures.append(label)
        print(f'FAIL {label}\n  {str(detail)[:400]}')
    else:
        print(f'PASS {label}')


def git(repo: Path, *args: str) -> Tuple[int, str]:
    done = subprocess.run(['git', '-C', str(repo), '-c', 'user.name=Test',
                           '-c', 'user.email=test@example.invalid', *args],
                          capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return done.returncode, done.stdout + done.stderr


def make_repo(root: Path) -> Path:
    """A small package in a git repository of its own, one commit in."""
    repo = root / 'repo'
    repo.mkdir(parents=True)
    files = {
        INDEX: INDEX_TEXT,
        ALPHA: ALPHA_TEXT,
        BETA: BETA_TEXT,
        SCENARIO: SCENARIO_TEXT,
        TOOL_SH: '#!/bin/sh\necho demo\n',
        'guide.md': GUIDE_TEXT,
    }
    for rel, text in files.items():
        path = repo / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8')
    code, out = git(repo, 'init', '-q', '-b', 'main')
    assert code == 0, out
    git(repo, 'add', '-A')
    code, out = git(repo, 'commit', '-q', '-m', 'fixture')
    assert code == 0, out
    code, out = git(repo, 'ls-files')
    assert code == 0 and len(out.strip().splitlines()) == len(files), out
    return repo


def run(repo: Path, *args: str, cwd: Optional[Path] = None) -> Tuple[int, str]:
    done = subprocess.run(['python3', str(TOOL), *args], cwd=str(cwd or repo),
                          capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return done.returncode, done.stdout + done.stderr


def hashes(repo: Path) -> Dict[str, str]:
    found = {}
    for path in sorted(repo.rglob('*')):
        if path.is_file() and '.git' not in path.parts:
            found[str(path.relative_to(repo))] = hashlib.sha256(path.read_bytes()).hexdigest()
    return found


def plant(repo: Path, rel: str, old: str, new: str, count: int = 1) -> None:
    path = repo / rel
    text = path.read_text(encoding='utf-8')
    assert old in text, f'cannot plant in {rel}: {old!r}'
    path.write_text(text.replace(old, new, count), encoding='utf-8')


def case_clean(repo: Path) -> None:
    code, out = run(repo, 'check', 'demo')
    check('clean check exits 0', code == 0, out)
    check('clean check prints one line', len(out.strip().splitlines()) == 1, out)
    code, out = run(repo, 'sync', 'demo')
    check('sync without --write reports nothing to do', code == 0 and 'nothing to do' in out, out)
    before = hashes(repo)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('sync --write on a clean package writes nothing',
          code == 0 and hashes(repo) == before, out)
    check('the fixture is a repository without sk-doc',
          not (repo / SKILLS / 'sk-doc' / 'shared').exists())


def case_count(repo: Path) -> None:
    plant(repo, INDEX, '| [Alpha bits](#alpha-bits) | 2 |', '| [Alpha bits](#alpha-bits) | 5 |')
    before = hashes(repo)
    code, out = run(repo, 'sync', 'demo')
    check('sync without --write refuses a wrong count', code == 1 and 'feature-catalog.md' in out, out)
    check('sync without --write writes nothing', hashes(repo) == before)
    code, out = run(repo, 'check', 'demo')
    check('check names the index for a wrong count', code == 1 and 'feature-catalog.md' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('sync --write repairs the count', code == 0, out)
    check('the count is back and the index is byte-identical',
          (repo / INDEX).read_text(encoding='utf-8') == INDEX_TEXT)
    before = hashes(repo)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('a second sync changes nothing', code == 0 and hashes(repo) == before, out)


def case_row(repo: Path) -> None:
    lines = (repo / INDEX).read_text(encoding='utf-8').splitlines(keepends=True)
    kept = [line for line in lines if '#feature-two)' not in line]
    assert len(kept) < len(lines)
    (repo / INDEX).write_text(''.join(kept), encoding='utf-8')
    code, out = run(repo, 'check', 'demo')
    check('check names the index for a missing row', code == 1 and 'feature-catalog.md' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('sync --write restores the row', code == 0, out)
    check('the restored row carries its own summary again',
          (repo / INDEX).read_text(encoding='utf-8') == INDEX_TEXT,
          (repo / INDEX).read_text(encoding='utf-8'))


def case_rename(repo: Path) -> None:
    plant(repo, ALPHA, '## Feature two\n', '## Feature two renamed\n')
    code, out = run(repo, 'check', 'demo')
    check('check names the detail file for a renamed heading',
          code == 1 and 'features--alpha.md' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('sync --write follows the rename', code == 0, out)
    index = (repo / INDEX).read_text(encoding='utf-8')
    check('the index row follows the new slug', '#feature-two-renamed' in index, index)
    guide = (repo / 'guide.md').read_text(encoding='utf-8')
    check('a link in another tracked file follows too', '#feature-two-renamed' in guide, guide)
    alpha = (repo / ALPHA).read_text(encoding='utf-8')
    check('the feature list follows the new slug', '[Feature two renamed](#feature-two-renamed)' in alpha, alpha)
    before = hashes(repo)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('a second sync after a rename changes nothing', code == 0 and hashes(repo) == before, out)


def case_rename_ambiguous(repo: Path) -> None:
    text = (repo / ALPHA).read_text(encoding='utf-8')
    head, _sep, body = text.partition('## Feature two\n')
    copy = '\n---\n\n## Feature two copy\n' + body
    (repo / ALPHA).write_text(head + '## Feature two renamed\n' + body + copy, encoding='utf-8')
    code, out = run(repo, 'sync', 'demo', '--write')
    check('an ambiguous rename is reported', code == 1 and 'ambiguous' in out, out)
    index = (repo / INDEX).read_text(encoding='utf-8')
    check('no link was guessed', '#feature-two)' in index and '#feature-two-renamed' not in index, index)


def case_list(repo: Path) -> None:
    plant(repo, ALPHA, ' · [Feature two](#feature-two)', '')
    code, out = run(repo, 'check', 'demo')
    check('check names the detail file for a list gap',
          code == 1 and 'features--alpha.md' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('sync --write closes the list gap', code == 0, out)
    check('the list line is byte-identical again, nothing reordered',
          (repo / ALPHA).read_text(encoding='utf-8') == ALPHA_TEXT,
          (repo / ALPHA).read_text(encoding='utf-8'))


def case_summary(repo: Path) -> None:
    plant(repo, INDEX,
          '| [Feature one](features--alpha.md#feature-one) | Does the first thing for the demo. |',
          '| [Feature one](features--alpha.md#feature-one) |  |')
    code, out = run(repo, 'check', 'demo')
    check('check refuses an empty summary', code == 1 and 'feature-catalog.md' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    index = (repo / INDEX).read_text(encoding='utf-8')
    check('sync never invents a summary',
          code == 0 and 'Does the first thing for the demo.' not in index, out + index)
    code, out = run(repo, 'check', 'demo')
    check('check still refuses after sync', code == 1, out)


def case_source(repo: Path) -> None:
    plant(repo, ALPHA, '.skilled/skills/demo/scripts/tool.sh',
          '.skilled/skills/demo/scripts/tool-gone.sh')
    code, out = run(repo, 'check', 'demo')
    check('check names the detail file for a gone source path',
          code == 1 and 'features--alpha.md' in out and 'tool-gone.sh' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    alpha = (repo / ALPHA).read_text(encoding='utf-8')
    check('sync does not repair a source path', 'tool-gone.sh' in alpha, out + alpha)
    code, out = run(repo, 'check', 'demo')
    check('check still refuses after sync', code == 1, out)


def case_backlink(repo: Path) -> None:
    with (repo / SCENARIO).open('a', encoding='utf-8') as held:
        held.write('\nFeature: [Feature one](../../references/feature-catalog/'
                   'features--alpha.md#feature-one)\n')
    code, out = run(repo, 'check', 'demo')
    check('check names the scenario for a missing back link',
          code == 1 and 'scenario-one.md' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('sync --write adds the back link', code == 0, out)
    alpha = (repo / ALPHA).read_text(encoding='utf-8')
    check('the Playbook row names the scenario',
          '| `.skilled/skills/demo/manual-testing-playbook/scenarios/scenario-one.md` | Playbook |' in alpha,
          alpha)
    code, out = run(repo, 'check', 'demo')
    check('check is clean after the back link', code == 0 and len(out.strip().splitlines()) == 1, out)


def case_add(repo: Path) -> None:
    code, out = run(repo, 'add', 'demo', '--category', 'Alpha bits', '--feature', 'Feature four',
                    '--source', '.skilled/skills/demo/scripts/tool.sh')
    check('add exits 0', code == 0, out)
    alpha = (repo / ALPHA).read_text(encoding='utf-8')
    check('add writes the skeleton', '## Feature four' in alpha, alpha)
    check('add types the source row',
          '| `.skilled/skills/demo/scripts/tool.sh` | Code |' in alpha, alpha)
    index = (repo / INDEX).read_text(encoding='utf-8')
    check('add writes the index row in its own category table',
          '## Alpha bits' in index and
          index.index('[Feature four](features--alpha.md#feature-four)') > index.index('## Alpha bits') and
          index.index('[Feature four](features--alpha.md#feature-four)') < index.index('## Beta bits'),
          index)
    check('sync after add updates the count', '| [Alpha bits](#alpha-bits) | 3 |' in index, index)
    check('sync after add extends the feature list', '[Feature four](#feature-four)' in alpha, alpha)


def case_drift(repo: Path) -> None:
    code, out = run(repo, 'drift', 'demo')
    check('drift is quiet on a clean package', code == 0 and 'nothing moved' in out, out)
    with (repo / TOOL_SH).open('a', encoding='utf-8') as held:
        held.write('\n# a later change\n')
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', 'a source changes after its section')
    code, out = run(repo, 'drift', 'demo')
    check('drift names the moved source', code == 0 and 'tool.sh' in out, out)
    code, out = run(repo, 'drift', 'demo', '--strict')
    check('drift --strict exits nonzero', code == 1, out)


def case_facts(repo: Path) -> None:
    lines = (repo / ALPHA).read_text(encoding='utf-8').splitlines(keepends=True)
    dropped = [line for line in lines if 'never' in line]
    assert len(dropped) == 1, dropped
    (repo / ALPHA).write_text(''.join(line for line in lines if 'never' not in line), encoding='utf-8')
    code, out = run(repo, 'facts', 'demo', '--against', 'HEAD')
    check('facts refuses a lost sentence', code == 1 and 'features--alpha.md' in out, out)
    accepted = repo / 'accepted.txt'
    accepted.write_text(dropped[0].rstrip('\n') + ' -- accepted: the rule stands elsewhere\n',
                        encoding='utf-8')
    code, out = run(repo, 'facts', 'demo', '--against', 'HEAD', '--accepted', str(accepted))
    check('facts accepts a loss listed with a reason', code == 0, out)


def case_facts_moved_to_new_file(repo: Path) -> None:
    text = (repo / ALPHA).read_text(encoding='utf-8')
    line = next(line for line in text.splitlines(keepends=True) if 'never' in line)
    (repo / ALPHA).write_text(text.replace(line, ''), encoding='utf-8')
    (repo / ALPHA).with_name('features--moved.md').write_text(line, encoding='utf-8')
    code, out = run(repo, 'facts', 'demo', '--against', 'HEAD')
    check('facts reads a new file git does not track yet', code == 0, out)


def case_facts_link_spelling(repo: Path) -> None:
    text = (repo / ALPHA).read_text(encoding='utf-8')
    (repo / ALPHA).write_text(text + '\n[here](../feature-catalog/only.md)\n', encoding='utf-8')
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', 'a link')
    (repo / ALPHA).write_text(text + '\n[here](only.md)\n', encoding='utf-8')
    code, out = run(repo, 'facts', 'demo', '--against', 'HEAD')
    check('facts takes two spellings of one link as one', code == 0, out)
    (repo / ALPHA).write_text(text + '\n[here](nowhere.md)\n', encoding='utf-8')
    code, out = run(repo, 'facts', 'demo', '--against', 'HEAD')
    check('facts names a link that really left', code == 1 and 'lost link' in out, out)


def case_facts_playbook_only(repo: Path) -> None:
    # Remove the catalog directory so only the playbook stands, then commit.
    shutil.rmtree(repo / CATALOG)
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', 'drop the catalog')
    code, out = run(repo, 'facts', 'demo', '--against', 'HEAD')
    check('facts works for a package with a playbook and no catalog', code == 0, out)
    scenario = repo / SCENARIO
    text = scenario.read_text(encoding='utf-8')
    scenario.write_text(text + '\nUse `demo-probe --first` only once.\n', encoding='utf-8')
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', 'add a fact to the playbook')
    scenario.write_text(text, encoding='utf-8')
    code, out = run(repo, 'facts', 'demo', '--against', 'HEAD')
    check('facts names a lost fact in a playbook-only package',
          code == 1 and 'scenario-one.md' in out and 'demo-probe' in out, out)


def case_facts_playbook_files(repo: Path) -> None:
    scenario = repo / SCENARIO
    text = scenario.read_text(encoding='utf-8')
    scenario.write_text(text + '\nRun `demo-verify --deep` never twice.\n', encoding='utf-8')
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', 'add a fact to the playbook')
    scenario.write_text(text, encoding='utf-8')
    code, out = run(repo, 'facts', 'demo', '--against', 'HEAD')
    check('facts judges a playbook markdown file as well as the catalog',
          code == 1 and 'scenario-one.md' in out and 'demo-verify' in out, out)


def case_convert(repo: Path) -> None:
    code, out = run(repo, 'convert', 'demo')
    check('convert accepts an already converted package', code == 0 and 'already converted' in out, out)
    code, out = run(repo, 'check', 'demo')
    check('check is clean after convert', code == 0, out)


def case_help(repo: Path) -> None:
    code, out = run(repo, '--help')
    check('--help exits 0', code == 0, out)
    for name in ('check', 'sync', 'add', 'drift', 'facts', 'convert'):
        check(f'--help names {name}', name in out, out)


def case_foreign(repo: Path) -> None:
    # A missing row is only restored through git, so this run needs the real
    # repository root, not the working folder it starts in.
    lines = (repo / INDEX).read_text(encoding='utf-8').splitlines(keepends=True)
    kept = [line for line in lines if '#feature-two)' not in line]
    (repo / INDEX).write_text(''.join(kept), encoding='utf-8')
    code, out = run(repo, 'sync', 'demo', '--write', '--repo-root', str(repo),
                    '--skills-root', str(repo / SKILLS), cwd=repo.parent)
    check('sync works from another working folder with explicit roots', code == 0, out)
    check('the row is restored through git from the foreign folder',
          (repo / INDEX).read_text(encoding='utf-8') == INDEX_TEXT,
          (repo / INDEX).read_text(encoding='utf-8'))


def case_staged(repo: Path) -> None:
    plant(repo, INDEX, '| [Alpha bits](#alpha-bits) | 2 |', '| [Alpha bits](#alpha-bits) | 5 |')
    git(repo, 'add', INDEX)
    code, out = run(repo, 'check', '--staged')
    check('check --staged finds the fault in the staged package',
          code == 1 and 'feature-catalog.md' in out, out)


def case_backlink_forms(repo: Path) -> None:
    """A backtick path with an anchor asks for a row, resolved from the file, the package and the root."""
    with (repo / SCENARIO).open('a', encoding='utf-8') as held:
        held.write('\nFeature: `../../references/feature-catalog/features--alpha.md#feature-one`\n')
        held.write('Feature: `.skilled/skills/demo/references/feature-catalog/'
                   'features--alpha.md#feature-two`\n')
    code, out = run(repo, 'check', 'demo')
    check('check names the scenario for a backtick mention', code == 1 and 'scenario-one.md' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('sync --write adds the backtick back links', code == 0, out)
    alpha = (repo / ALPHA).read_text(encoding='utf-8')
    check('each mention gets one row', alpha.count('` | Playbook |') == 2, alpha)
    code, out = run(repo, 'check', 'demo')
    check('check is clean after the backtick back links', code == 0, out)


def case_backlink_cross_package(repo: Path) -> None:
    """A scenario of another package names this catalog and asks for a row."""
    other = repo / OTHER_SCENARIO
    other.parent.mkdir(parents=True, exist_ok=True)
    other.write_text('# Other scenario\n\nFeature: `.skilled/skills/demo/references/'
                     'feature-catalog/features--alpha.md#feature-one`\n', encoding='utf-8')
    code, out = run(repo, 'check', 'demo')
    check('check names the cross-package scenario', code == 1 and 'other-scenario.md' in out, out)
    code, out = run(repo, 'check', '--all')
    check('check --all sees the cross-package scenario', 'other-scenario.md' in out, out)
    code, out = run(repo, 'sync', 'demo', '--write')
    check('sync --write writes the cross-package row', code == 0, out)
    alpha = (repo / ALPHA).read_text(encoding='utf-8')
    check('the row carries the full repository path', f'| `{OTHER_SCENARIO}` | Playbook |' in alpha, alpha)
    code, out = run(repo, 'check', 'demo')
    check('check is clean after the cross-package row', code == 0, out)


def case_backlink_scope(repo: Path) -> None:
    """The root page and z_benchmark ask for no row, an untracked scenario does."""
    root_page = repo / (PKG + '/manual-testing-playbook/manual-testing-playbook.md')
    root_page.write_text('# Playbook\n\nSee `../references/feature-catalog/'
                         'features--alpha.md#feature-one`.\n', encoding='utf-8')
    report = repo / (PKG + '/manual-testing-playbook/z_benchmark/run.md')
    report.parent.mkdir(parents=True, exist_ok=True)
    report.write_text('# Run report\n\nSee `../../references/feature-catalog/'
                      'features--alpha.md#feature-one`.\n', encoding='utf-8')
    code, out = run(repo, 'check', 'demo')
    check('a root page and a z_benchmark page ask for no row', code == 0, out)
    untracked = repo / (PKG + '/manual-testing-playbook/scenarios/untracked-scenario.md')
    untracked.write_text('# Untracked\n\nSee `../../references/feature-catalog/'
                         'features--alpha.md#feature-one`.\n', encoding='utf-8')
    code, out = run(repo, 'check', 'demo')
    check('an untracked scenario asks for a row', code == 1 and 'untracked-scenario.md' in out, out)


def case_backlink_no_anchor(repo: Path) -> None:
    """A mention without an anchor is a writer fault unless one feature fits."""
    with (repo / SCENARIO).open('a', encoding='utf-8') as held:
        held.write('\nSee `../../references/feature-catalog/features--alpha.md` for alpha.\n')
        held.write('See `../../references/feature-catalog/feature-catalog.md` for the index.\n')
        held.write('See `../../references/feature-catalog/features--beta.md` for beta.\n')
    code, out = run(repo, 'check', 'demo')
    check('check reports the anchor-less mentions as writer faults',
          code == 1 and 'without a feature' in out, out)
    check('the fault names the file and the fix',
          'features--alpha.md without a feature' in out and '#<feature>' in out, out)
    before = (repo / ALPHA).read_text(encoding='utf-8')
    run(repo, 'sync', 'demo', '--write')
    check('sync never guesses a feature for an anchor-less mention',
          (repo / ALPHA).read_text(encoding='utf-8') == before)
    beta = (repo / BETA).read_text(encoding='utf-8')
    check('a detail file with one feature lends that feature',
          f'| `{SCENARIO}` | Playbook |' in beta, beta)
    code, out = run(repo, 'check', 'demo')
    check('check still refuses the anchor-less mentions', code == 1 and 'without a feature' in out, out)


def case_new_needs_staged(repo: Path) -> None:
    """The flag --new without --staged is a usage error, exit 2."""
    code, out = run(repo, 'check', '--new')
    check('--new without --staged exits 2', code == 2, out)
    code, out = run(repo, 'check', 'demo', '--new')
    check('--new with a skill but no --staged exits 2', code == 2, out)
    code, out = run(repo, 'check', '--staged', '--new')
    check('--staged --new is accepted', code == 0, out)


def case_path_alias(repo: Path) -> None:
    """The flag --path is a second name of --skills-root on every command."""
    skills = str(repo / SKILLS)
    code, out = run(repo, 'check', 'demo', '--repo-root', str(repo), '--path', skills, cwd=repo.parent)
    check('check accepts --path', code == 0, out)
    code, out = run(repo, 'sync', 'demo', '--repo-root', str(repo), '--path', skills, cwd=repo.parent)
    check('sync accepts --path', code == 0 and 'nothing to do' in out, out)
    code, out = run(repo, 'drift', 'demo', '--repo-root', str(repo), '--path', skills, cwd=repo.parent)
    check('drift accepts --path', code == 0, out)


def case_staged_new(repo: Path) -> None:
    """--staged --new judges the staged content against HEAD and reports only added faults."""
    plant(repo, INDEX, '| [Alpha bits](#alpha-bits) | 2 |', '| [Alpha bits](#alpha-bits) | 5 |')
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', 'a fault already in HEAD')
    with (repo / TOOL_SH).open('a', encoding='utf-8') as held:
        held.write('# staged change\n')
    git(repo, 'add', TOOL_SH)
    code, out = run(repo, 'check', '--staged', '--new')
    check('an old fault in HEAD is not reported as new',
          code == 0 and 'feature-catalog.md' not in out, out)
    plant(repo, INDEX, '| [Alpha bits](#alpha-bits) | 5 |', '| [Alpha bits](#alpha-bits) | 9 |')
    git(repo, 'add', INDEX)
    code, out = run(repo, 'check', '--staged', '--new')
    check('an added fault is named', code == 1 and 'feature-catalog.md' in out, out)
    head_text = INDEX_TEXT.replace('| [Alpha bits](#alpha-bits) | 2 |', '| [Alpha bits](#alpha-bits) | 5 |')
    lines = head_text.splitlines(keepends=True)
    (repo / INDEX).write_text(''.join(line for line in lines if '#feature-two)' not in line),
                              encoding='utf-8')
    git(repo, 'add', INDEX)
    code, out = run(repo, 'check', '--staged', '--new')
    check('a deleted feature row is named', code == 1 and 'has no row' in out, out)
    (repo / INDEX).write_text(head_text, encoding='utf-8')
    git(repo, 'add', INDEX)
    plant(repo, INDEX, '| [Alpha bits](#alpha-bits) | 5 |', '| [Alpha bits](#alpha-bits) | 7 |')
    code, out = run(repo, 'check', '--staged', '--new')
    check('a fault only in the working tree is not reported',
          code == 0 and 'feature-catalog.md' not in out, out)


def case_staged_cross(repo: Path) -> None:
    """A staged scenario of another package selects the catalog it names."""
    other = repo / OTHER_SCENARIO
    other.parent.mkdir(parents=True, exist_ok=True)
    other.write_text('# Other scenario\n\nFeature: `.skilled/skills/demo/references/'
                     'feature-catalog/features--alpha.md#feature-one`\n', encoding='utf-8')
    git(repo, 'add', OTHER_SCENARIO)
    code, out = run(repo, 'check', '--staged')
    check('check --staged selects the named catalog', code == 1 and 'other-scenario.md' in out, out)
    code, out = run(repo, 'check', '--staged', '--new')
    check('check --staged --new names the added cross-package fault',
          code == 1 and 'other-scenario.md' in out, out)
    run(repo, 'sync', 'demo', '--write')
    git(repo, 'add', ALPHA)
    code, out = run(repo, 'check', '--staged', '--new')
    check('the staged row answers the cross-package fault', code == 0, out)


CASES = {
    'clean': case_clean,
    'count': case_count,
    'row': case_row,
    'rename': case_rename,
    'rename-ambiguous': case_rename_ambiguous,
    'list': case_list,
    'summary': case_summary,
    'source': case_source,
    'backlink': case_backlink,
    'add': case_add,
    'drift': case_drift,
    'facts': case_facts,
    'facts-link': case_facts_link_spelling,
    'facts-moved': case_facts_moved_to_new_file,
    'facts-playbook-only': case_facts_playbook_only,
    'facts-playbook-files': case_facts_playbook_files,
    'convert': case_convert,
    'help': case_help,
    'foreign': case_foreign,
    'staged': case_staged,
    'backlink-forms': case_backlink_forms,
    'backlink-cross-package': case_backlink_cross_package,
    'backlink-scope': case_backlink_scope,
    'backlink-no-anchor': case_backlink_no_anchor,
    'new-needs-staged': case_new_needs_staged,
    'path-alias': case_path_alias,
    'staged-new': case_staged_new,
    'staged-cross': case_staged_cross,
}


def main(argv: Optional[Sequence[str]]) -> int:
    names = argv or list(CASES)
    unknown = [name for name in names if name not in CASES]
    if unknown:
        print(f'unknown cases: {unknown}')
        return 2
    for name in names:
        print(f'--- {name} ---')
        with tempfile.TemporaryDirectory() as folder:
            repo = make_repo(Path(folder))
            CASES[name](repo)
    print(f'{len(failures)} failed' if failures else 'ALL PASS')
    return bool(failures)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
