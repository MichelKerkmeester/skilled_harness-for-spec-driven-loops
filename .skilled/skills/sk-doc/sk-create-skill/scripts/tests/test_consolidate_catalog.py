#!/usr/bin/env python3
"""Tests for the feature catalog consolidator."""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SCRIPT_ROOT = Path(__file__).resolve().parents[1]
CONSOLIDATOR = SCRIPT_ROOT / 'consolidate_catalog.py'
sys.path.insert(0, str(SCRIPT_ROOT))

from consolidate_catalog import (  # noqa: E402
    build_plan,
    compute_external_edits,
    check_loss,
    slug_base,
    assign_slugs,
    parse_frontmatter,
    iter_headings,
    strip_section_number,
)


def _run(tmp: Path, *args: str) -> subprocess.CompletedProcess:
    env = dict(os.environ)
    env['PYTHONDONTWRITEBYTECODE'] = '1'
    return subprocess.run(
        [sys.executable, str(CONSOLIDATOR), *args],
        check=False, capture_output=True, text=True, env=env, cwd=str(tmp),
    )


def _write_feature(catalog: Path, category: str, stem: str, title: str,
                   description: str = '', phrases: list = None,
                   version: str = '1.0.0.0', body_text: str = '') -> Path:
    d = catalog / category
    d.mkdir(parents=True, exist_ok=True)
    phrases = phrases or [title.lower()]
    lines = [
        '---',
        f'title: "{title}"',
    ]
    if description:
        lines.append(f'description: "{description}"')
    lines.append('trigger_phrases:')
    for p in phrases:
        lines.append(f'  - "{p}"')
    lines.extend([
        f'version: {version}',
        '---',
        '',
        f'# {title}',
        '',
        '## 1. OVERVIEW',
        '',
        body_text or f'Overview text for {title}.',
        '',
        '## 2. HOW IT WORKS',
        '',
        f'How {title} works.',
        '',
        '## 3. SOURCE FILES',
        '',
        '### Implementation',
        '',
        '| File | Layer | Role |',
        '|------|-------|------|',
        f'| `src/{stem}.py` | CLI | Does the work |',
        '',
        '### Validation And Tests',
        '',
        '| File | Type | Role |',
        '|------|------|------|',
        f'| `tests/{stem}.py` | Pytest | Covers {title} |',
        '',
        '## 4. SOURCE METADATA',
        '',
        f'- Group: {category}',
        '- Canonical catalog source: `feature-catalog.md`',
        f'- Feature file path: `{category}/{stem}.md`',
    ])
    path = d / f'{stem}.md'
    path.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    return path


def _write_root(catalog: Path, title: str, categories: list) -> Path:
    lines = [
        '---',
        f'title: "{title}"',
        'description: "Test catalog"',
        'version: 1.0.0.0',
        '---',
        '',
        f'# {title}',
        '',
        'Preamble text.',
        '',
        '---',
        '',
        '## 1. OVERVIEW',
        '',
        'Overview paragraph.',
        '',
    ]
    for idx, (heading, features) in enumerate(categories, start=2):
        lines.append(f'## {idx}. {heading}')
        lines.append('')
        lines.append(f'{len(features)} features in this category.')
        lines.append('')
        for feat_title, cat_dir, stem, summary in features:
            lines.append(f'### {feat_title}')
            lines.append(summary)
            lines.append('')
            lines.append(f'See [link](../feature-catalog/{cat_dir}/{stem}.md)')
            lines.append('')
    root = catalog / 'feature-catalog.md'
    root.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    return root


def _make_package(tmp: Path, name: str) -> Path:
    pkg = tmp / '.skilled' / 'skills' / name
    pkg.mkdir(parents=True, exist_ok=True)
    return pkg


def _git(tmp: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        ['git', '-C', str(tmp), *args],
        check=False, capture_output=True, text=True,
    )


def run() -> int:
    failures = []

    def check(name: str, condition: bool) -> None:
        print(('PASS ' if condition else 'FAIL ') + name)
        if not condition:
            failures.append(name)

    # Unit tests for helpers
    check('slug base lowercases and hyphenates', slug_base('Hello World') == 'hello-world')
    check('slug base keeps underscores', slug_base('clickup_create_task') == 'clickup_create_task')
    check('slug assign handles repeats', assign_slugs(['Foo', 'Foo', 'Bar']) == ['foo', 'foo-1', 'bar'])
    check('strip section number', strip_section_number('1. OVERVIEW') == 'OVERVIEW')
    check('strip section number paren', strip_section_number('2) HOW IT WORKS') == 'HOW IT WORKS')

    fm, body = parse_frontmatter('---\ntitle: "Test"\nversion: 1.0.0.0\n---\n\n# Hello\n')
    check('frontmatter title parsed', fm.get('title') == 'Test')
    check('frontmatter body extracted', body.strip() == '# Hello')

    headings = iter_headings('# H1\n\n```\n## not a heading\n```\n\n## H2\n')
    check('code fence headings ignored', len(headings) == 2)

    with tempfile.TemporaryDirectory(prefix='consolidate-test-') as tmp_name:
        tmp = Path(tmp_name)
        _git(tmp, 'init')
        _git(tmp, 'config', 'user.email', 'test@test')
        _git(tmp, 'config', 'user.name', 'test')

        # Build a small package: 2 categories, one with 2 features, one with 1
        pkg = _make_package(tmp, 'test-pkg')
        catalog = pkg / 'feature-catalog'
        catalog.mkdir(parents=True)

        _write_feature(catalog, 'cat-a', 'feat-one', 'Feature One',
                       description='First feature.', phrases=['feature one', 'feat one'])
        _write_feature(catalog, 'cat-a', 'feat-two', 'Feature Two',
                       description='Second feature.', phrases=['feature two'])
        _write_feature(catalog, 'cat-b', 'feat-three', 'Feature Three',
                       description='Third feature.', phrases=['feature three'])

        _write_root(catalog, 'Test Pkg: Feature Catalog', [
            ('Category A', [
                ('Feature One', 'cat-a', 'feat-one', 'Summary one.'),
                ('Feature Two', 'cat-a', 'feat-two', 'Summary two.'),
            ]),
            ('Category B', [
                ('Feature Three', 'cat-b', 'feat-three', 'Summary three.'),
            ]),
        ])

        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'initial')

        # Test 1: dry run produces correct file count
        result = _run(tmp, str(pkg))
        check('dry run exits zero', result.returncode == 0)
        check('dry run shows 4 -> 2 files', '4 -> 2 files' in result.stdout)

        # Test 2: merge - category with 2 features becomes one file
        plan = build_plan(pkg)
        check('merge: cat-a becomes one file',
              'references/feature-catalog/features.md' in plan.target_files)
        cat_a_content = plan.target_files.get('references/feature-catalog/features.md', '')
        check('merge: both features in cat-a file',
              '## Feature One' in cat_a_content and '## Feature Two' in cat_a_content)

        # Test 2b: spacing after the frontmatter and in the index
        check('layout: one blank line between frontmatter and H1',
              all(re.search(r'\n---\n\n# ', c) for c in plan.target_files.values()))
        spaced = plan.target_files['references/feature-catalog/feature-catalog.md']
        check('layout: no loose rule and no double blank line in the index',
              '\n\n---\n' not in spaced and '\n\n\n' not in spaced)

        check('frontmatter: every file has the fields a reference document needs',
              all(parse_frontmatter(c)[0].get(name) for c in plan.target_files.values()
                  for name in ('title', 'description', 'trigger_phrases', 'importance_tier', 'contextType', 'version')))
        check('layout: the index opens with its overview',
              [t for level, t, _ in iter_headings(spaced) if level == 2][0] == 'OVERVIEW')

        # Test 3: fold - single-feature category folds into root
        check('fold: cat-b feature is folded',
              'cat-b/feat-three' in plan.folded_features)
        root_content = plan.target_files.get('references/feature-catalog/feature-catalog.md', '')
        check('fold: root has H3 with detail',
              '### Feature Three' in root_content and 'How It Works' in root_content)

        # Test 4: no fold with leafRoots
        (pkg / 'leaf-manifest.config.json').write_text(
            json.dumps({'leafRoots': ['references', 'feature-catalog']}),
            encoding='utf-8',
        )
        plan2 = build_plan(pkg)
        check('no fold with leafRoots: cat-b not folded',
              'cat-b/feat-three' not in plan2.folded_features)
        check('no fold with leafRoots: cat-b gets category file',
              'references/feature-catalog/features--cat-b.md' in plan2.target_files)
        (pkg / 'leaf-manifest.config.json').unlink()

        # Test 5: pinned file untouched
        pinned_pkg = _make_package(tmp, 'system-skilled-advisor')
        pinned_catalog = pinned_pkg / 'feature-catalog'
        pinned_catalog.mkdir(parents=True)
        _write_feature(pinned_catalog, 'cli-surface', 'advisor-recommend',
                       'advisor_recommend Command',
                       description='Pinned feature.', phrases=['advisor recommend'])
        _write_root(pinned_catalog, 'Advisor: Feature Catalog', [
            ('CLI Surface', [
                ('advisor_recommend Command', 'cli-surface', 'advisor-recommend', 'Summary.'),
            ]),
        ])
        pinned_route = pinned_pkg / 'ROUTER.md'
        pinned_route.write_text('Loads `feature-catalog/cli-surface/advisor-recommend.md`.\n', encoding='utf-8')
        _git(tmp, 'add', '-A')
        plan3 = build_plan(pinned_pkg)
        route_edits, _hand, _count = compute_external_edits(plan3, tmp.resolve())
        check('pinned: a route names the file without a heading',
              'Loads `references/feature-catalog/features.md`.\n' in route_edits.values())
        check('pinned: advisor-recommend is pinned',
              'cli-surface/advisor-recommend' in plan3.pinned_features)
        check('pinned: gets own file',
              'references/feature-catalog/features.md' in plan3.target_files)
        check('pinned: not folded',
              'cli-surface/advisor-recommend' not in plan3.folded_features)

        # Test 5b: pinned file shape - H1, then the feature as H2, sections one level deeper
        pinned_content = plan3.target_files.get(
            'references/feature-catalog/features.md', '')
        pinned_headings = iter_headings(pinned_content)
        check('pinned: H1 then H2 feature heading',
              len(pinned_headings) >= 2
              and pinned_headings[0][0] == 1
              and pinned_headings[1][0] == 2
              and pinned_headings[1][1] == 'advisor_recommend Command')
        check('pinned: sections one level below the H2',
              '### How It Works' in pinned_content)

        # Test 6: split by topic (oversize category)
        big_pkg = _make_package(tmp, 'big-pkg')
        big_catalog = big_pkg / 'feature-catalog'
        big_catalog.mkdir(parents=True)
        big_features = []
        long_text = 'This is a long overview text that repeats to fill space. ' * 30
        for i in range(20):
            stem = f'feat-{i:02d}'
            _write_feature(big_catalog, 'big-cat', stem, f'Feature {i:02d}',
                           description=f'Feature {i} description.',
                           phrases=[f'feature {i}'],
                           body_text=long_text)
            big_features.append((f'Feature {i:02d}', 'big-cat', stem, f'Summary {i}.'))
        _write_root(big_catalog, 'Big Pkg: Feature Catalog', [
            ('Big Category', big_features),
        ])

        # Verify the unsplit category would be oversize
        plan_big = build_plan(big_pkg)
        check('oversize: category needs topics without map',
              len(plan_big.needs_topics) > 0)

        topics = {
            'big-pkg': {
                'big-cat': {
                    'topic-one': [f'feat-{i:02d}' for i in range(10)],
                    'topic-two': [f'feat-{i:02d}' for i in range(10, 20)],
                },
            },
        }
        plan4 = build_plan(big_pkg, topics)
        check('split: two topic files created',
              'references/feature-catalog/features--big-cat-topic-one.md' in plan4.target_files
              and 'references/feature-catalog/features--big-cat-topic-two.md' in plan4.target_files)
        check('split: no needs_topics with map',
              len(plan4.needs_topics) == 0)

        topics['big-pkg']['big-cat']['topic-two'].remove('feat-19')
        check('split: a feature the map forgets stops the write',
              build_plan(big_pkg, topics).needs_topics == ['Big Category'])

        # Test 6b: folding stops before the index passes the size limit
        heavy_pkg = _make_package(tmp, 'heavy-pkg')
        heavy_catalog = heavy_pkg / 'feature-catalog'
        heavy_catalog.mkdir(parents=True)
        for stem, size in (('small', 10), ('large', 700)):
            _write_feature(heavy_catalog, f'cat-{stem}', stem, f'Feature {stem}',
                           body_text='This text fills the space of one feature. ' * size)
        _write_feature(heavy_catalog, 'cat-middle', 'middle', 'Feature middle',
                       body_text='This text fills the space of one feature. ' * 400)
        _write_root(heavy_catalog, 'Heavy Pkg: Feature Catalog', [
            (f'Category {s}', [(f'Feature {s}', f'cat-{s}', s, f'Summary {s}.')])
            for s in ('small', 'large', 'middle')
        ])
        plan_heavy = build_plan(heavy_pkg)
        check('fold: the largest feature leaves an index that would be too big',
              sorted(plan_heavy.folded_features) == ['cat-middle/middle', 'cat-small/small']
              and set(plan_heavy.target_files) == {'references/feature-catalog/feature-catalog.md', 'references/feature-catalog/features.md'})

        # Test 7: code fence containing "## 1. OVERVIEW"
        fence_pkg = _make_package(tmp, 'fence-pkg')
        fence_catalog = fence_pkg / 'feature-catalog'
        fence_catalog.mkdir(parents=True)
        fence_feat = fence_catalog / 'cat-x' / 'fence-feat.md'
        fence_feat.parent.mkdir(parents=True)
        fence_lines = [
            '---',
            'title: "Fence Feature"',
            'version: 1.0.0.0',
            '---',
            '',
            '# Fence Feature',
            '',
            '## 1. OVERVIEW',
            '',
            'Text before fence.',
            '',
            '```',
            '## 1. OVERVIEW',
            'This is inside a code fence and must not be parsed as a heading.',
            '```',
            '',
            'Text after fence.',
            '',
            '## 2. HOW IT WORKS',
            '',
            'How it works.',
        ]
        fence_feat.write_text('\n'.join(fence_lines) + '\n', encoding='utf-8')
        _write_root(fence_catalog, 'Fence: Feature Catalog', [
            ('Cat X', [
                ('Fence Feature', 'cat-x', 'fence-feat', 'Fence summary.'),
            ]),
        ])
        plan6 = build_plan(fence_pkg)
        fence_content = ''
        for relpath, content in plan6.target_files.items():
            if 'fence' in relpath and 'feature-catalog.md' not in relpath:
                fence_content = content
                break
        if not fence_content:
            fence_content = plan6.target_files.get('references/feature-catalog/feature-catalog.md', '')
        check('code fence: how it works appears once',
              fence_content.count('How It Works') == 1)

        # Test 8: second run changes nothing
        plan7a = build_plan(pkg)
        plan7b = build_plan(pkg)
        check('second run: same target files',
              set(plan7a.target_files.keys()) == set(plan7b.target_files.keys()))
        check('second run: same content',
              all(plan7a.target_files[k] == plan7b.target_files[k]
                  for k in plan7a.target_files))

        # Test 9: --write on a copy then --check
        copy_pkg = tmp / '.skilled' / 'skills' / 'copy-pkg'
        shutil.copytree(pkg, copy_pkg)
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add copy')

        write_result = _run(tmp, str(copy_pkg), '--write')
        check('write: exits zero', write_result.returncode == 0)

        if write_result.returncode == 0:
            check_result = _run(tmp, str(copy_pkg), '--check', 'HEAD')
            check('check: exits zero after clean write', check_result.returncode == 0)

            # Remove a line and check again
            new_file = copy_pkg / 'references' / 'feature-catalog' / 'features.md'
            if new_file.exists():
                content = new_file.read_text(encoding='utf-8')
                lines = content.splitlines()
                for i, line in enumerate(lines):
                    if 'Overview text for Feature One' in line:
                        del lines[i]
                        break
                new_file.write_text('\n'.join(lines) + '\n', encoding='utf-8')
                check_result2 = _run(tmp, str(copy_pkg), '--check', 'HEAD')
                check('check: exits 1 after line removed', check_result2.returncode == 1)

        # Test 10: link rewrite in a playbook file
        playbook_pkg = _make_package(tmp, 'playbook-pkg')
        playbook_catalog = playbook_pkg / 'feature-catalog'
        playbook_catalog.mkdir(parents=True)
        _write_feature(playbook_catalog, 'cat-a', 'feat-one', 'Feature One',
                       description='First.', phrases=['one'])
        _write_feature(playbook_catalog, 'cat-a', 'feat-two', 'Feature Two',
                       description='Second.', phrases=['two'])
        _write_root(playbook_catalog, 'Playbook: Feature Catalog', [
            ('Category A', [
                ('Feature One', 'cat-a', 'feat-one', 'Summary one.'),
                ('Feature Two', 'cat-a', 'feat-two', 'Summary two.'),
            ]),
        ])
        playbook_dir = playbook_pkg / 'manual-testing-playbook'
        playbook_dir.mkdir(parents=True, exist_ok=True)
        playbook = playbook_dir / 'scenario.md'
        playbook.write_text(
            'See [feature one](../feature-catalog/cat-a/feat-one.md) for details.\n',
            encoding='utf-8',
        )
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add playbook pkg')

        playbook_write = _run(tmp, str(playbook_pkg), '--write')
        check('playbook write: exits zero', playbook_write.returncode == 0)
        if playbook_write.returncode == 0:
            scenario_text = playbook.read_text(encoding='utf-8')
            check('playbook write: scenario link rewritten',
                  '[feature one](../references/feature-catalog/features.md#feature-one)' in scenario_text)
            check('playbook write: old path gone',
                  '../feature-catalog/cat-a/feat-one.md' not in scenario_text)

        # Test 11: same-named category in another package untouched
        other_pkg = _make_package(tmp, 'other-pkg')
        other_catalog = other_pkg / 'feature-catalog'
        other_catalog.mkdir(parents=True)
        _write_feature(other_catalog, 'cat-a', 'other-feat', 'Other Feature',
                       description='Other.', phrases=['other'])
        _write_feature(other_catalog, 'cat-a', 'other-feat-two', 'Other Feature Two',
                       description='Other two.', phrases=['other two'])
        _write_root(other_catalog, 'Other: Feature Catalog', [
            ('Category A', [
                ('Other Feature', 'cat-a', 'other-feat', 'Other summary.'),
                ('Other Feature Two', 'cat-a', 'other-feat-two', 'Other summary two.'),
            ]),
        ])
        plan_other = build_plan(other_pkg)
        check('same-named category: other package planned independently',
              'references/feature-catalog/features.md' in plan_other.target_files)
        other_content = plan_other.target_files.get('references/feature-catalog/features.md', '')
        check('same-named category: other package has own feature',
              'Other Feature' in other_content and 'Feature One' not in other_content)

        # Test 12: link rewriting across the repository
        link_pkg = _make_package(tmp, 'link-pkg')
        link_catalog = link_pkg / 'feature-catalog'
        link_catalog.mkdir(parents=True)
        feat_one = link_catalog / 'cat-a' / 'feat-one.md'
        feat_one.parent.mkdir(parents=True)
        feat_one.write_text('\n'.join([
            '---',
            'title: "Feature One"',
            'trigger_phrases:',
            '  - "feature one"',
            'version: 1.0.0.0',
            '---',
            '',
            '# Feature One',
            '',
            '## 1. OVERVIEW',
            '',
            'Overview one. See [two](../../feature-catalog/cat-a/feat-two.md), '
            '[three](../../feature-catalog/cat-b/feat-three.md) and [router](../../ROUTER.md).',
            '',
            '## 2. HOW IT WORKS',
            '',
            'How one works.',
            '',
            '### Limits (from [the router](../../ROUTER.md))',
            '',
            'Limits of one, measured in [`../../data/run.json`](../../data/run.json).',
            '',
            '## 3. SOURCE FILES',
            '',
            '### Implementation',
            '',
            '| File | Layer | Role |',
            '|------|-------|------|',
            '| `a.py` | CLI | Does one |',
        ]) + '\n', encoding='utf-8')
        _write_feature(link_catalog, 'cat-a', 'feat-two', 'Feature Two', phrases=['two'])
        _write_feature(link_catalog, 'cat-b', 'feat-three', 'Feature Three', phrases=['three'])
        _write_feature(link_catalog, 'cat-b', 'feat-four', 'Feature Four', phrases=['four'])
        _write_root(link_catalog, 'Link: Feature Catalog', [
            ('Category A', [
                ('Feature One', 'cat-a', 'feat-one', 'Summary one.'),
                ('Feature Two', 'cat-a', 'feat-two', 'Summary two.'),
            ]),
            ('Category B', [
                ('Feature Three', 'cat-b', 'feat-three', 'Summary three.'),
                ('Feature Four', 'cat-b', 'feat-four', 'Summary four.'),
            ]),
        ])
        link_root = link_catalog / 'feature-catalog.md'
        link_root.write_text(link_root.read_text(encoding='utf-8').replace(
            '. Category B\n', '. Category B\n\nOne more case is in [one](cat-a/feat-one.md).\n'), encoding='utf-8')
        (link_pkg / 'ROUTER.md').write_text('# Router\n', encoding='utf-8')
        scenario_dir = link_pkg / 'manual-testing-playbook' / 'group'
        scenario_dir.mkdir(parents=True)
        scenario = scenario_dir / 'scenario.md'
        scenario.write_text(
            '# Scenario\n\nSee [`../../feature-catalog/cat-a/feat-one.md`]'
            '(../../feature-catalog/cat-a/feat-one.md) for details.\n',
            encoding='utf-8',
        )
        references_dir = link_pkg / 'references'
        references_dir.mkdir(parents=True)
        notes = references_dir / 'notes.md'
        notes.write_text(
            'See `feature-catalog/cat-a/feat-one.md` for the feature.\n'
            'The catalog is `feature-catalog/`.\n',
            encoding='utf-8',
        )
        nested_guide = link_pkg / 'nested' / 'SKILL.md'
        nested_guide.parent.mkdir(parents=True)
        nested_text = ('An old catalog keeps `feature-catalog/` and `feature-catalog/feature-catalog.md`.\n'
                       'Its files are `feature-catalog/<category>/<feature>.md`.\n')
        fenced = link_pkg / 'TREE.md'
        fenced.write_text('# Tree\n\n```text\nfeature-catalog/\n```\n', encoding='utf-8')
        nested_guide.write_text(nested_text, encoding='utf-8')
        scripts_dir = link_pkg / 'scripts'
        scripts_dir.mkdir(parents=True)
        tool_py = scripts_dir / 'tool.py'
        tool_py.write_text('CATALOG = "feature-catalog/cat-a/feat-one.md"\n', encoding='utf-8')

        other2_pkg = _make_package(tmp, 'other2-pkg')
        other2_catalog = other2_pkg / 'feature-catalog' / 'cat-x'
        other2_catalog.mkdir(parents=True)
        (other2_catalog / 'feat-x.md').write_text('# Other X\n', encoding='utf-8')
        other2_docs = other2_pkg / 'docs.md'
        other2_docs.write_text(
            'See [one](../link-pkg/feature-catalog/cat-a/feat-one.md) and '
            '[own](../other2-pkg/feature-catalog/cat-x/feat-x.md).\n',
            encoding='utf-8',
        )
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add link pkg')

        fresh = other2_pkg / 'fresh.md'
        fresh.write_text('See [two](../link-pkg/feature-catalog/cat-a/feat-two.md).\n', encoding='utf-8')
        refused = _run(tmp, str(link_pkg), '--write')
        check('links: a file with uncommitted work stops the write', refused.returncode == 1 and 'fresh.md' in refused.stderr)
        link_write = _run(tmp, str(link_pkg), '--write', '--allow-uncommitted')
        check('links: write exits zero', link_write.returncode == 0)
        if link_write.returncode == 0:
            new_cat_a = (link_pkg / 'references' / 'feature-catalog' / 'features--cat-a.md').read_text(encoding='utf-8')
            check('links: same-file link becomes fragment',
                  '[two](#feature-two)' in new_cat_a)
            check('links: cross-file link points to new file and slug',
                  '[three](features--cat-b.md#feature-three)' in new_cat_a)
            check('links: a link inside a heading is recomputed too',
                  '(from [the router](../../ROUTER.md))' in new_cat_a)
            check('links: a data file keeps its label and gets the new path',
                  '[`../../data/run.json`](../../data/run.json)' in new_cat_a)
            check('links: a feature named in the text of another category is not copied there',
                  '## Feature One' not in (link_pkg / 'references' / 'feature-catalog' / 'features--cat-b.md').read_text(encoding='utf-8'))
            check('links: unmoved target recomputed from new location',
                  '[router](../../ROUTER.md)' in new_cat_a)
            scenario_text = scenario.read_text(encoding='utf-8')
            check('links: playbook path-as-text link rewritten',
                  '[Feature One](../../references/feature-catalog/features--cat-a.md#feature-one)' in scenario_text)
            notes_text = notes.read_text(encoding='utf-8')
            check('links: plain mention rewritten',
                  '`references/feature-catalog/features--cat-a.md#feature-one`' in notes_text)
            check('links: a file git does not track yet is rewritten',
                  'features--cat-a.md#feature-two' in fresh.read_text(encoding='utf-8'))
            check('links: an old path in a code block is named for a hand edit',
                  'TREE.md:4' in link_write.stdout)
            check('links: own folder mention names the index',
                  'The catalog is `references/feature-catalog/feature-catalog.md`.' in notes_text)
            check('links: a nested guide about the layout stays as it is',
                  nested_guide.read_text(encoding='utf-8') == nested_text)
            check('links: code file untouched',
                  tool_py.read_text(encoding='utf-8') == 'CATALOG = "feature-catalog/cat-a/feat-one.md"\n')
            check('links: code file flagged for hand edit',
                  'needs a hand edit:' in link_write.stdout and 'tool.py:1' in link_write.stdout)
            docs_text = other2_docs.read_text(encoding='utf-8')
            check('links: cross-package link rewritten',
                  '[one](../link-pkg/references/feature-catalog/features--cat-a.md#feature-one)' in docs_text)
            check('links: unconverted package link untouched',
                  '[own](../other2-pkg/feature-catalog/cat-x/feat-x.md)' in docs_text)
            check('links: summary printed',
                  'links in' in link_write.stdout)
            check('links: old catalog removed',
                  not (link_pkg / 'feature-catalog').exists())

        # Test 13: feature target record - exact file and slug per feature
        rec_pkg = _make_package(tmp, 'rec-pkg')
        rec_catalog = rec_pkg / 'feature-catalog'
        rec_catalog.mkdir(parents=True)
        _write_feature(rec_catalog, 'cat-1', 'auth-advanced', 'Auth Advanced', phrases=['aa'])
        _write_feature(rec_catalog, 'cat-1', 'other-one', 'Other One', phrases=['oo'])
        _write_feature(rec_catalog, 'cat-2', 'auth', 'Auth', phrases=['au'])
        _write_feature(rec_catalog, 'cat-2', 'other-two', 'Other Two', phrases=['ot'])
        _write_feature(rec_catalog, 'cat-3', 'repeat-a', 'Repeat Feature', phrases=['ra'])
        _write_feature(rec_catalog, 'cat-3', 'repeat-b', 'Repeat Feature', phrases=['rb'])
        _write_root(rec_catalog, 'Rec: Feature Catalog', [
            ('Category One', [
                ('Auth Advanced', 'cat-1', 'auth-advanced', 'S1.'),
                ('Other One', 'cat-1', 'other-one', 'S2.'),
            ]),
            ('Category Two', [
                ('Auth', 'cat-2', 'auth', 'S3.'),
                ('Other Two', 'cat-2', 'other-two', 'S4.'),
            ]),
            ('Category Three', [
                ('Repeat Feature', 'cat-3', 'repeat-a', 'S5.'),
                ('Repeat Feature', 'cat-3', 'repeat-b', 'S6.'),
            ]),
        ])
        plan_rec = build_plan(rec_pkg)
        rec_root = plan_rec.target_files.get('references/feature-catalog/feature-catalog.md', '')
        check('record: prefix title links to its own file',
              '](features--cat-2.md#auth)' in rec_root)
        check('record: repeated title gets -1 slug',
              '](features--cat-3.md#repeat-feature)' in rec_root
              and '](features--cat-3.md#repeat-feature-1)' in rec_root)
        rec_ml, rec_mp, rec_mk, _rec_details = check_loss(plan_rec)
        check('record: loss check passes with exact targets',
              rec_ml == 0 and rec_mp == 0 and rec_mk == 0)

        # Test 14: frontmatter values stay valid YAML
        yaml_pkg = _make_package(tmp, 'system-skilled-bots')
        yaml_catalog = yaml_pkg / 'feature-catalog'
        yaml_catalog.mkdir(parents=True)
        desc = 'He said "hi" and left C:\\temp'
        yaml_feat = yaml_catalog / 'factory' / 'software-factory.md'
        yaml_feat.parent.mkdir(parents=True)
        yaml_feat.write_text('\n'.join([
            '---',
            'title: "Software Factory"',
            'description: "He said \\"hi\\" and left C:\\\\temp"',
            'trigger_phrases:',
            '  - "say \\"hi\\""',
            'version: 1.0.0.0',
            '---',
            '',
            '# Software Factory',
            '',
            '## 1. OVERVIEW',
            '',
            'Overview text.',
            '',
            '## 2. HOW IT WORKS',
            '',
            'How it works.',
        ]) + '\n', encoding='utf-8')
        _write_root(yaml_catalog, 'Bots: Feature Catalog', [
            ('Factory', [
                ('Software Factory', 'factory', 'software-factory', 'Summary.'),
            ]),
        ])
        plan_yaml = build_plan(yaml_pkg)
        yaml_rel = 'references/feature-catalog/features.md'
        yaml_content = plan_yaml.target_files.get(yaml_rel, '')
        yaml_fm, _yaml_body = parse_frontmatter(yaml_content)
        check('yaml: description round-trips quotes and backslashes',
              yaml_fm.get('description') == desc)
        check('yaml: description line is escaped',
              'description: "He said \\"hi\\" and left C:\\\\temp"' in yaml_content)
        check('yaml: trigger phrase round-trips quotes',
              yaml_fm.get('trigger_phrases') == 'say "hi"')

        # Test 15: code fences stay verbatim in every section
        fence2_pkg = _make_package(tmp, 'fence2-pkg')
        fence2_catalog = fence2_pkg / 'feature-catalog'
        fence2_catalog.mkdir(parents=True)
        fence2_feat = fence2_catalog / 'cat-f' / 'feat-f.md'
        fence2_feat.parent.mkdir(parents=True)
        fence2_feat.write_text('\n'.join([
            '---',
            'title: "Fence Feature"',
            'version: 1.0.0.0',
            '---',
            '',
            '# Fence Feature',
            '',
            '## 1. OVERVIEW',
            '',
            'Text before.',
            '',
            '```bash',
            '# note',
            'echo hi',
            'echo hi',
            '```',
            '',
            '```',
            'x',
            '```',
            '',
            '## 2. HOW IT WORKS',
            '',
            '```',
            '# comment',
            '```',
            '',
            'How it works.',
            '',
            '## 3. SOURCE FILES',
            '',
            '```',
            '### Implementation',
            '```',
            '',
            '### Implementation',
            '',
            '| File | Layer | Role |',
            '|------|-------|------|',
            '| `a.py` | CLI | Same |',
            '| `a.py` | CLI | Same |',
        ]) + '\n', encoding='utf-8')
        _write_feature(fence2_catalog, 'cat-f', 'feat-g', 'Feature G', phrases=['g'])
        _write_root(fence2_catalog, 'Fence2: Feature Catalog', [
            ('Category F', [
                ('Fence Feature', 'cat-f', 'feat-f', ' Sf.'),
                ('Feature G', 'cat-f', 'feat-g', ' Sg.'),
            ]),
        ])
        plan_f15 = build_plan(fence2_pkg)
        f15_rel = 'references/feature-catalog/features.md'
        f15_content = plan_f15.target_files.get(f15_rel, '')
        check('fence: repeated line inside fence kept',
              f15_content.count('echo hi') == 2)
        check('fence: bash block verbatim',
              '```bash\n# note\necho hi\necho hi\n```' in f15_content)
        check('fence: second block keeps its closing fence',
              '```\nx\n```' in f15_content)
        check('fence: heading inside fence not re-leveled',
              '# comment' in f15_content and '#### comment' not in f15_content)
        check('fence: source-files fence verbatim',
              '```\n### Implementation\n```' in f15_content)
        check('fence: repeated table row kept',
              f15_content.count('| `a.py` | CLI | Same |') == 2)

        # Test 16: loss check catches fence damage and repeated-line drops
        plan_f16 = build_plan(fence2_pkg)
        good_content = plan_f16.target_files[f15_rel]
        clean_ml, clean_mp, clean_mk, _clean = check_loss(plan_f16)
        check('loss: clean plan passes', clean_ml == 0 and clean_mp == 0 and clean_mk == 0)

        plan_f16.target_files[f15_rel] = good_content.replace('echo hi\necho hi', 'echo hi', 1)
        dml, dmp, dmk, _dd = check_loss(plan_f16)
        check('loss: dropped repeated fence line is caught', dml + dmk > 0)

        plan_f16b = build_plan(fence2_pkg)
        plan_f16b.target_files[f15_rel] = good_content.replace('\n# comment\n', '\n#### comment\n', 1)
        dml2, dmp2, dmk2, _dd2 = check_loss(plan_f16b)
        check('loss: re-leveled fence heading is caught', dml2 + dmk2 > 0)

        # Test 17: --write refuses unlinked and non-Markdown files
        orphan_pkg = _make_package(tmp, 'orphan-pkg')
        orphan_catalog = orphan_pkg / 'feature-catalog'
        orphan_catalog.mkdir(parents=True)
        _write_feature(orphan_catalog, 'cat-o', 'feat-o', 'Feature O', phrases=['o'])
        _write_feature(orphan_catalog, 'cat-o', 'feat-p', 'Feature P', phrases=['p'])
        _write_root(orphan_catalog, 'Orphan: Feature Catalog', [
            ('Category O', [
                ('Feature O', 'cat-o', 'feat-o', 'So.'),
                ('Feature P', 'cat-o', 'feat-p', 'Sp.'),
            ]),
        ])
        (orphan_catalog / 'cat-o' / 'orphan.md').write_text('# Orphan\n', encoding='utf-8')
        (orphan_catalog / 'cat-o' / 'notes.txt').write_text('notes\n', encoding='utf-8')
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add orphan pkg')
        orphan_result = _run(tmp, str(orphan_pkg), '--write')
        check('unlinked: write exits 1', orphan_result.returncode == 1)
        check('unlinked: names the markdown file', 'orphan.md' in orphan_result.stderr)
        check('unlinked: names the non-markdown file', 'notes.txt' in orphan_result.stderr)

        # Test 18: a failure before the first write leaves the tree untouched
        atomic_pkg = _make_package(tmp, 'atomic-pkg')
        atomic_catalog = atomic_pkg / 'feature-catalog'
        atomic_catalog.mkdir(parents=True)
        _write_feature(atomic_catalog, 'cat-t', 'feat-t1', 'Feature T1', phrases=['t1'])
        _write_feature(atomic_catalog, 'cat-t', 'feat-t2', 'Feature T2', phrases=['t2'])
        _write_root(atomic_catalog, 'Atomic: Feature Catalog', [
            ('Category T', [
                ('Feature T1', 'cat-t', 'feat-t1', 'St1.'),
                ('Feature T2', 'cat-t', 'feat-t2', 'St2.'),
            ]),
        ])
        (atomic_catalog / 'cat-t' / 'orphan.md').write_text('# Orphan\n', encoding='utf-8')
        atomic_play_dir = atomic_pkg / 'manual-testing-playbook'
        atomic_play_dir.mkdir(parents=True)
        atomic_play = atomic_play_dir / 's.md'
        atomic_play.write_text(
            'See [t1](../feature-catalog/cat-t/feat-t1.md).\n', encoding='utf-8')
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add atomic pkg')
        atomic_before = atomic_play.read_text(encoding='utf-8')
        atomic_result = _run(tmp, str(atomic_pkg), '--write')
        check('atomic: write exits 1', atomic_result.returncode == 1)
        check('atomic: old folder intact',
              (atomic_catalog / 'cat-t' / 'orphan.md').exists()
              and (atomic_catalog / 'cat-t' / 'feat-t1.md').exists())
        check('atomic: no references dir created', not (atomic_pkg / 'references').exists())
        check('atomic: external file untouched',
              atomic_play.read_text(encoding='utf-8') == atomic_before)

        # Test 18b: uncommitted changes in a link target stop the write
        dirty_pkg = _make_package(tmp, 'dirty-pkg')
        dirty_catalog = dirty_pkg / 'feature-catalog'
        dirty_catalog.mkdir(parents=True)
        _write_feature(dirty_catalog, 'cat-d', 'feat-d1', 'Feature D1', phrases=['d1'])
        _write_feature(dirty_catalog, 'cat-d', 'feat-d2', 'Feature D2', phrases=['d2'])
        _write_root(dirty_catalog, 'Dirty: Feature Catalog', [
            ('Category D', [
                ('Feature D1', 'cat-d', 'feat-d1', 'Sd1.'),
                ('Feature D2', 'cat-d', 'feat-d2', 'Sd2.'),
            ]),
        ])
        dirty_play_dir = dirty_pkg / 'manual-testing-playbook'
        dirty_play_dir.mkdir(parents=True)
        dirty_play = dirty_play_dir / 's.md'
        dirty_play.write_text(
            'See [d1](../feature-catalog/cat-d/feat-d1.md).\n', encoding='utf-8')
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add dirty pkg')
        dirty_play.write_text(
            'See [d1](../feature-catalog/cat-d/feat-d1.md). Uncommitted edit.\n',
            encoding='utf-8')
        dirty_result = _run(tmp, str(dirty_pkg), '--write')
        check('atomic: dirty link target stops the write', dirty_result.returncode == 1)
        check('atomic: dirty write leaves old catalog intact',
              (dirty_catalog / 'cat-d' / 'feat-d1.md').exists())
        check('atomic: dirty write creates no references dir',
              not (dirty_pkg / 'references').exists())
        _git(tmp, 'checkout', '--', '.skilled/skills/dirty-pkg/manual-testing-playbook/s.md')

        # Test 19: --check reports a link lost across files, allows proven same-file drops
        check_pkg = _make_package(tmp, 'check-pkg')
        check_catalog = check_pkg / 'feature-catalog'
        check_catalog.mkdir(parents=True)
        check_feat_one = check_catalog / 'cat-a' / 'feat-one.md'
        check_feat_one.parent.mkdir(parents=True)
        check_feat_one.write_text('\n'.join([
            '---',
            'title: "Feature One"',
            'trigger_phrases:',
            '  - "feature one"',
            'version: 1.0.0.0',
            '---',
            '',
            '# Feature One',
            '',
            '## 1. OVERVIEW',
            '',
            'Overview one.',
            '',
            '## 2. HOW IT WORKS',
            '',
            'How one works.',
            '',
            '## 3. SOURCE FILES',
            '',
            '### Implementation',
            '',
            '| File | Layer | Role |',
            '|------|-------|------|',
            '| `a.py` | CLI | Does one |',
            '',
            'It strips a leading `./` and a `../` from each hub `GUIDE.md`.',
            'Read `docs/deep.md` and `../../docs/deep.md`.',
            '',
            '## 4. SOURCE METADATA',
            '',
            '- Group: cat-a',
            'Related references:',
            '- [feat-two.md](../../feature-catalog/cat-a/feat-two.md) — Feature two',
            '- [feat-three.md](../../feature-catalog/cat-b/feat-three.md) — Third',
        ]) + '\n', encoding='utf-8')
        (check_pkg / 'docs').mkdir()
        (check_pkg / 'docs' / 'deep.md').write_text('# Deep\n', encoding='utf-8')
        (check_pkg / 'GUIDE.md').write_text('# Guide\n', encoding='utf-8')
        _write_feature(check_catalog, 'cat-a', 'feat-two', 'Feature Two', phrases=['two'])
        _write_feature(check_catalog, 'cat-b', 'feat-three', 'Feature Three', phrases=['three'])
        _write_feature(check_catalog, 'cat-b', 'feat-four', 'Feature Four', phrases=['four'])
        _write_root(check_catalog, 'Check: Feature Catalog', [
            ('Category A', [
                ('Feature One', 'cat-a', 'feat-one', 'Summary one.'),
                ('Feature Two', 'cat-a', 'feat-two', 'Summary two.'),
            ]),
            ('Category B', [
                ('Feature Three', 'cat-b', 'feat-three', 'Summary three.'),
                ('Feature Four', 'cat-b', 'feat-four', 'Summary four.'),
            ]),
        ])
        check_root = check_catalog / 'feature-catalog.md'
        check_root.write_text(check_root.read_text(encoding='utf-8').replace(
            'Summary one.', 'Summary one, limited to three as the [guide](../GUIDE.md) says for every reader.', 1,
        ) + '\n### Index Only\n\n#### Description\n\nThis fact stands in the index alone.\n', encoding='utf-8')
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add check pkg')

        check_write = _run(tmp, str(check_pkg), '--write')
        check('check-links: write exits zero', check_write.returncode == 0)
        if check_write.returncode == 0:
            clean_check = _run(tmp, str(check_pkg), '--check', 'HEAD')
            check('check-links: clean write passes check', clean_check.returncode == 0)

            cat_a_file = check_pkg / 'references' / 'feature-catalog' / 'features--cat-a.md'
            good_cat_a = cat_a_file.read_text(encoding='utf-8')
            new_index = (check_pkg / 'references' / 'feature-catalog' / 'feature-catalog.md').read_text(encoding='utf-8')
            check('index: a paragraph with a link to another document is kept',
                  'Summary one, limited to three as the [guide](../../GUIDE.md) says for every reader.' in new_index)
            check('index: an entry without a feature file is kept',
                  '### Index Only\n\nThis fact stands in the index alone.\n\nNo category file holds this entry.\n' in new_index)
            check('mentions: a dot folder and a bare name stay text',
                  'It strips a leading `./` and a `../` from each hub `GUIDE.md`.\n' in good_cat_a)
            check('mentions: only a path that would break is recomputed',
                  'Read `docs/deep.md` and `../../docs/deep.md`.\n' in good_cat_a)
            check('check-links: same-file related link kept as fragment',
                  '- [Feature Two](#feature-two)\n' in good_cat_a)
            check('check-links: cross-file related link rewritten',
                  '[Feature Three](features--cat-b.md#feature-three)' in good_cat_a)

            # (a) delete the cross-file link: --check must report it
            lines = [l for l in good_cat_a.splitlines() if 'Feature Three](' not in l]
            cat_a_file.write_text('\n'.join(lines) + '\n', encoding='utf-8')
            lost_result = _run(tmp, str(check_pkg), '--check', 'HEAD')
            check('check-links: lost cross-file link reported',
                  lost_result.returncode == 1 and 'missing link' in lost_result.stdout)

            # (b) restore, delete the same-file link: provable same new file, allowed
            cat_a_file.write_text(good_cat_a, encoding='utf-8')
            lines = [l for l in good_cat_a.splitlines() if 'Feature Two](' not in l]
            cat_a_file.write_text('\n'.join(lines) + '\n', encoding='utf-8')
            same_result = _run(tmp, str(check_pkg), '--check', 'HEAD')
            check('check-links: proven same-file drop allowed', same_result.returncode == 0)

        # Test 20: --keep-folder converts in place, flat layout in feature-catalog/
        keep_pkg = _make_package(tmp, 'keep-pkg')
        keep_catalog = keep_pkg / 'feature-catalog'
        keep_catalog.mkdir(parents=True)
        _write_feature(keep_catalog, 'cat-a', 'feat-one', 'Feature One',
                       description='First.', phrases=['one'])
        _write_feature(keep_catalog, 'cat-a', 'feat-two', 'Feature Two',
                       description='Second.', phrases=['two'])
        _write_feature(keep_catalog, 'cat-b', 'feat-three', 'Feature Three',
                       description='Third.', phrases=['three'])
        _write_root(keep_catalog, 'Keep: Feature Catalog', [
            ('Category A', [
                ('Feature One', 'cat-a', 'feat-one', 'Summary one.'),
                ('Feature Two', 'cat-a', 'feat-two', 'Summary two.'),
            ]),
            ('Category B', [
                ('Feature Three', 'cat-b', 'feat-three', 'Summary three.'),
            ]),
        ])
        (keep_pkg / 'ROUTER.md').write_text('# Router\n', encoding='utf-8')
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add keep pkg')

        keep_write = _run(tmp, str(keep_pkg), '--write', '--keep-folder')
        check('keep-folder: write exits zero', keep_write.returncode == 0)
        if keep_write.returncode == 0:
            check('keep-folder: feature-catalog/ still exists',
                  keep_catalog.is_dir())
            check('keep-folder: no references/ created',
                  not (keep_pkg / 'references').exists())
            check('keep-folder: root index at feature-catalog/feature-catalog.md',
                  (keep_catalog / 'feature-catalog.md').is_file())
            check('keep-folder: category file flat in feature-catalog/',
                  (keep_catalog / 'features.md').is_file())
            check('keep-folder: no category subfolder stays',
                  not (keep_catalog / 'cat-a').exists()
                  and not (keep_catalog / 'cat-b').exists())
            cat_a_text = (keep_catalog / 'features.md').read_text(encoding='utf-8')
            check('keep-folder: category file has H2 feature headings',
                  '## Feature One' in cat_a_text and '## Feature Two' in cat_a_text)

            # --check works with --keep-folder
            keep_check = _run(tmp, str(keep_pkg), '--check', 'HEAD', '--keep-folder')
            check('keep-folder: --check passes after clean write', keep_check.returncode == 0)

        # Test 21: --keep-folder rewrites a feature link to a file outside the folder
        ext_pkg = _make_package(tmp, 'ext-pkg')
        ext_catalog = ext_pkg / 'feature-catalog'
        ext_catalog.mkdir(parents=True)
        ext_feat = ext_catalog / 'cat-a' / 'feat-one.md'
        ext_feat.parent.mkdir(parents=True)
        ext_feat.write_text('\n'.join([
            '---',
            'title: "Feature One"',
            'trigger_phrases:',
            '  - "feature one"',
            'version: 1.0.0.0',
            '---',
            '',
            '# Feature One',
            '',
            '## 1. OVERVIEW',
            '',
            'See [the router](../../ROUTER.md) for details.',
            '',
            '## 2. HOW IT WORKS',
            '',
            'How one works.',
        ]) + '\n', encoding='utf-8')
        _write_feature(ext_catalog, 'cat-a', 'feat-two', 'Feature Two', phrases=['two'])
        _write_root(ext_catalog, 'Ext: Feature Catalog', [
            ('Category A', [
                ('Feature One', 'cat-a', 'feat-one', 'Summary one.'),
                ('Feature Two', 'cat-a', 'feat-two', 'Summary two.'),
            ]),
        ])
        (ext_pkg / 'ROUTER.md').write_text('# Router\n', encoding='utf-8')
        _git(tmp, 'add', '-A')
        _git(tmp, 'commit', '-m', 'add ext pkg')

        ext_write = _run(tmp, str(ext_pkg), '--write', '--keep-folder')
        check('keep-folder external link: write exits zero', ext_write.returncode == 0)
        if ext_write.returncode == 0:
            ext_cat_a = (ext_catalog / 'features.md').read_text(encoding='utf-8')
            check('keep-folder external link: link to outside file still resolves',
                  '[the router](../ROUTER.md)' in ext_cat_a)

        # Test 22: a repository path with spaces and an em dash converts
        space_root = tmp
        space_pkg = space_root / 'z — Loop' / 'sk-cli--demo'
        space_catalog = space_pkg / 'feature-catalog'
        space_catalog.mkdir(parents=True)
        _write_feature(space_catalog, 'cat-a', 'feat-one', 'Feature One', phrases=['one'])
        _write_feature(space_catalog, 'cat-a', 'feat-two', 'Feature Two', phrases=['two'])
        _write_root(space_catalog, 'Space: Feature Catalog', [
            ('Category A', [
                ('Feature One', 'cat-a', 'feat-one', 'Summary one.'),
                ('Feature Two', 'cat-a', 'feat-two', 'Summary two.'),
            ]),
        ])
        space_feature = space_catalog / 'cat-a' / 'feat-one.md'
        pattern = 'The name matches `^[a-z0-9]([a-z0-9_-]{0,14}/[a-z0-9])?$`.'
        space_feature.write_text(space_feature.read_text(encoding='utf-8') + f'\n{pattern}\n', encoding='utf-8')
        space_scene = space_pkg / 'manual-testing-playbook' / 'one' / 'scene.md'
        space_scene.parent.mkdir(parents=True)
        space_scene.write_text('# Scene\n\nSee [one](../../feature-catalog/cat-a/feat-one.md).\n', encoding='utf-8')
        _git(space_root, 'add', '-A')
        _git(space_root, 'commit', '-m', 'add a package below a folder with a dash')

        space_write = _run(space_root, str(space_pkg), '--write', '--keep-folder')
        check('spaces and dash: write exits zero', space_write.returncode == 0)
        if space_write.returncode == 0:
            check('spaces and dash: flat file created',
                  (space_catalog / 'features.md').is_file())
            check('spaces and dash: no subfolder stays',
                  not (space_catalog / 'cat-a').exists())
            check('spaces and dash: a link from the playbook is rewritten',
                  '(../../feature-catalog/features.md#feature-one)' in space_scene.read_text(encoding='utf-8'))
            check('a pattern inside a code span is no link',
                  pattern in (space_catalog / 'features.md').read_text(encoding='utf-8'))

    print(f"\n{'ALL PASS' if not failures else f'{len(failures)} FAILED'}")
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(run())
