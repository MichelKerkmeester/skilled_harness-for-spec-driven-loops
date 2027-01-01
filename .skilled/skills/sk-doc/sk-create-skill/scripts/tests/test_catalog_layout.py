#!/usr/bin/env python3
"""Tests for the step that gives a flat feature catalog its reading layout."""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

SCRIPT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPT_ROOT))

from validate_catalog_package import (  # noqa: E402
    _category_documents,
    check_category_root_matching,
    check_detail_layout,
    check_index_layout,
)

HEAD = '---\ntitle: "{0}"\ndescription: "{0}"\ntrigger_phrases:\n  - "{0}"\nversion: 1.0.0.0\n---\n\n'
INDEX = HEAD.format('tool: Feature Catalog') + '''# tool: Feature Catalog

## OVERVIEW

The tool lists tasks.

## FEATURE COUNTS

| Category | Count |
|---|---|
| Tasks | 2 |

## TASK LISTING

### Filter today

Lists tasks due today, a | b.

See [features--tasks.md#filter-today](features--tasks.md#filter-today).

### Sign in

Saves the token.

#### How It Works

The token goes to the keychain.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `auth.py` | Script | Saves the token |
'''
TASKS = HEAD.format('Tasks') + '''# TASKS

## Filter today

Use this for your daily list.

### How It Works

Counts from midnight.

```text
| File | not a table |

### not a heading
```

### Implementation

| File | Layer | Role |
|---|---|---|
| `tasks.py` | Script | Filters by date |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `test_tasks.py` | Unit | Checks the date |
'''
GUIDE = 'See [sign in](pkg/references/feature-catalog/feature-catalog.md#sign-in) and [tasks](pkg/references/feature-catalog/feature-catalog.md#task-listing).\n'

failures = []


def check(name: str, passed: bool, detail: object = '') -> None:
    print(f'{"PASS" if passed else "FAIL"} {name}{"" if passed else f": {detail}"}')
    if not passed:
        failures.append(name)


def run(package: Path, *args: str) -> 'subprocess.CompletedProcess[str]':
    return subprocess.run([sys.executable, str(SCRIPT_ROOT / 'catalog_layout.py'), str(package), *args],
                          capture_output=True, text=True, check=False)


with tempfile.TemporaryDirectory() as folder:
    root = Path(folder).resolve()
    package = root / 'pkg'
    catalog = package / 'references' / 'feature-catalog'
    catalog.mkdir(parents=True)
    (catalog / 'feature-catalog.md').write_text(INDEX, encoding='utf-8')
    (catalog / 'features--tasks.md').write_text(TASKS, encoding='utf-8')
    (root / 'guide.md').write_text(GUIDE, encoding='utf-8')
    for name in ('auth.py', 'tasks.py', 'test_tasks.py'):
        (package / name).write_text('', encoding='utf-8')
    subprocess.run(['git', 'init', '-q'], cwd=root, check=True)
    subprocess.run(['git', 'add', '-A'], cwd=root, check=True)

    before = {p: p.read_text(encoding='utf-8') for p in root.rglob('*.md')}
    dry = run(package)
    check('a run without --write changes nothing', dry.returncode == 0 and all(p.read_text(encoding='utf-8') == t for p, t in before.items()), dry.stderr)

    (catalog / 'features--setup.md').write_text(TASKS.replace('Filter today', 'Other').replace('# TASKS', '# SETUP'), encoding='utf-8')
    lost = run(package, '--write')
    check('detail in the index without a home is refused', lost.returncode == 1 and 'Sign in' in lost.stderr, lost.stderr)
    (catalog / 'features--setup.md').unlink()

    homes = root / 'homes.json'
    homes.write_text(json.dumps({'homes': {'Sign in': 'features--tasks.md'}}), encoding='utf-8')
    done = run(package, '--homes', str(homes), '--write')
    index = (catalog / 'feature-catalog.md').read_text(encoding='utf-8')
    tasks = (catalog / 'features--tasks.md').read_text(encoding='utf-8')
    documents = _category_documents(catalog)
    found = (check_index_layout('pkg', catalog / 'feature-catalog.md')
             + check_category_root_matching('pkg', catalog / 'feature-catalog.md', documents)
             + check_detail_layout('pkg', catalog, catalog / 'feature-catalog.md', documents, root))
    left = [item['message'] for item in found if item['type'] != 'repeated_summary']
    check('the result has the shape the validator asks for', done.returncode == 0 and not left, done.stderr or left)
    check('a pipe in a summary stays inside its cell', r'a \| b' in index, index)
    check('the count table goes and the category keeps its row', 'Count' not in index and '| [Task listing](#task-listing) | 2 |' in index, index)
    check('detail from the index stands in the detail file', 'The token goes to the keychain.' in tasks and 'keychain' not in index, tasks)
    check('both file tables become one Source table', '| `tasks.py` | Code | Filters by date |\n| `test_tasks.py` | Test | Checks the date |' in tasks, tasks)
    check('a feature without a test says so', tasks.rstrip().endswith('No test.'), tasks[-200:])
    check('text in a code fence stays as it was', '| File | not a table |\n\n### not a heading\n```' in tasks, tasks)
    check('links from other files follow the feature',
          (root / 'guide.md').read_text(encoding='utf-8') == GUIDE.replace('feature-catalog.md#sign-in', 'features--tasks.md#sign-in'),
          (root / 'guide.md').read_text(encoding='utf-8'))
    again = run(package, '--write')
    check('a second run changes nothing', 'already' in again.stdout and (catalog / 'features--tasks.md').read_text(encoding='utf-8') == tasks, again.stdout)

print(f'{len(failures)} failed' if failures else 'ALL PASS')
sys.exit(bool(failures))
