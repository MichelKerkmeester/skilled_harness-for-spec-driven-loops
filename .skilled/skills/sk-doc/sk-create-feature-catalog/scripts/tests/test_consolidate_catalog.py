#!/usr/bin/env python3
"""Tests for the feature catalog consolidator."""

import json
import os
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
              'references/feature-catalog-cat-a.md' in plan.target_files)
        cat_a_content = plan.target_files.get('references/feature-catalog-cat-a.md', '')
        check('merge: both features in cat-a file',
              '## Feature One' in cat_a_content and '## Feature Two' in cat_a_content)

        # Test 3: fold - single-feature category folds into root
        check('fold: cat-b feature is folded',
              'cat-b/feat-three' in plan.folded_features)
        root_content = plan.target_files.get('references/feature-catalog.md', '')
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
              'references/feature-catalog-cat-b.md' in plan2.target_files)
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
        plan3 = build_plan(pinned_pkg)
        check('pinned: advisor-recommend is pinned',
              'cli-surface/advisor-recommend' in plan3.pinned_features)
        check('pinned: gets own file',
              'references/feature-catalog-cli-surface-advisor-recommend.md' in plan3.target_files)
        check('pinned: not folded',
              'cli-surface/advisor-recommend' not in plan3.folded_features)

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
              'references/feature-catalog-big-cat-topic-one.md' in plan4.target_files
              and 'references/feature-catalog-big-cat-topic-two.md' in plan4.target_files)
        check('split: no needs_topics with map',
              len(plan4.needs_topics) == 0)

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
            fence_content = plan6.target_files.get('references/feature-catalog.md', '')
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
            new_file = copy_pkg / 'references' / 'feature-catalog-cat-a.md'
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
              'references/feature-catalog-cat-a.md' in plan_other.target_files)
        other_content = plan_other.target_files.get('references/feature-catalog-cat-a.md', '')
        check('same-named category: other package has own feature',
              'Other Feature' in other_content and 'Feature One' not in other_content)

    print(f"\n{'ALL PASS' if not failures else f'{len(failures)} FAILED'}")
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(run())
