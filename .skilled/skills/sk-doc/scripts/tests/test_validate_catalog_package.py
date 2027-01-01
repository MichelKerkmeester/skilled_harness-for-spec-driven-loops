#!/usr/bin/env python3
"""Fixture-based test for the strict feature-catalog package validator.

Builds an isolated temp .skilled/skills tree (never reads or writes the live repo
corpus) with one fake hub (identified via hub-router.json, the same structural signal
the validator uses on the real fleet) plus the hardcoded advisor-central package, then
proves:
  - a fully clean fixture reports zero violations across all three checks
  - a seeded missing leaf (root catalog links a leaf that does not exist) is caught,
    naming the specific package and path
  - a seeded orphan leaf (a leaf file the root catalog never links) is caught by name
  - a seeded missing SOURCE FILES path is caught by name
  - a seeded missing root catalog (package-existence half of the bijection check) is
    caught, naming the specific package
  - an absent path ignored by a repository .gitignore is surfaced as a note rather than
    passing silently, while a path ignored only through .git/info/exclude is missing
  - a dangling symlink passes only when its resolved target is ignored by a repository
    .gitignore; a broken target is reported missing

Run: python3 test_validate_catalog_package.py
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Dict, List, Set

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'sk-create-skill' / 'scripts'))
from validate_catalog_package import check_root_catalog_bijection, run_all_checks  # type: ignore  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'shared' / 'scripts'))
from validate_document import load_template_rules  # type: ignore  # noqa: E402

VALIDATOR = Path(__file__).resolve().parents[2] / 'sk-create-skill' / 'scripts' / 'validate_catalog_package.py'
REAL_IMPL_PATH = '.skilled/skills/fake-hub-alpha/lib/widget.ts'


def _write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding='utf-8')


def _init_repo(tmp: Path) -> None:
    subprocess.run(
        ['git', 'init', '-q', str(tmp)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def _run_validator(tmp: Path) -> subprocess.CompletedProcess:
    env = dict(os.environ)
    env['PYTHONDONTWRITEBYTECODE'] = '1'
    return subprocess.run(
        [sys.executable, str(VALIDATOR),
         '--repo-root', str(tmp),
         '--skills-root', str(tmp / '.skilled' / 'skills'),
         '--package', 'fake-hub-alpha'],
        capture_output=True,
        text=True,
        check=False,
        env=env,
    )


def build_clean_fixture(root: Path) -> None:
    """A minimal but structurally complete 2-package tree: one fake hub + advisor-central."""
    skills = root / '.skilled' / 'skills'

    _write(root / REAL_IMPL_PATH, '// fixture target\n')

    _write(skills / 'fake-hub-alpha' / 'hub-router.json', '{}')
    _write(
        skills / 'fake-hub-alpha' / 'feature-catalog' / 'feature-catalog.md',
        '# Fake Hub Alpha: Feature Catalog\n\n'
        '## 1. WIDGETS\n\n'
        '| Widget | Link |\n|---|---|\n'
        '| Widget A | [widget-category/widget-a.md](./widget-category/widget-a.md) |\n',
    )
    _write(
        skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md',
        '# Widget A\n\n## 3. SOURCE FILES\n\n### Implementation\n\n'
        '| File | Layer | Role |\n|---|---|---|\n'
        f'| `{REAL_IMPL_PATH}` | Library | Source reference |\n\n'
        '### Validation And Tests\n\n'
        '| File | Type | Role |\n|---|---|---|\n'
        '| `tests/widget-a.vitest.ts` | Vitest | Coverage |\n',
    )

    _write(
        skills / 'system-skilled-advisor' / 'feature-catalog' / 'feature-catalog.md',
        '# Skill Advisor: Feature Catalog\n\n'
        '## 1. ROUTING\n\n'
        '| Feature | Link |\n|---|---|\n'
        '| Routing A | [routing-category/routing-a.md](./routing-category/routing-a.md) |\n',
    )
    _write(
        skills / 'system-skilled-advisor' / 'feature-catalog' / 'routing-category' / 'routing-a.md',
        '# Routing A\n\n## 3. SOURCE FILES\n\n### Validation And Tests\n\n'
        '| File | Type | Role |\n|---|---|---|\n'
        '| `tests/routing-a.vitest.ts` | Automated test | Coverage |\n',
    )


def _in_temp_fixture(fn):
    """Run fn(tmp_root) in a fresh temp dir seeded with the clean fixture, always cleaned up."""
    tmp = Path(tempfile.mkdtemp(prefix='catalog-package-fixture-'))
    try:
        build_clean_fixture(tmp)
        return fn(tmp)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def run() -> int:
    fails = []

    def check(name: str, cond: bool) -> None:
        print(('PASS ' if cond else 'FAIL ') + name)
        if not cond:
            fails.append(name)

    rules = load_template_rules(Path(__file__).resolve().parents[2] / 'shared' / 'scripts')

    # ---- Positive fixture: fully clean tree -> zero violations across all checks. ----
    def _clean(tmp: Path):
        return run_all_checks(tmp / '.skilled' / 'skills', tmp, rules)
    violations = _in_temp_fixture(_clean)
    check('clean fixture reports zero violations', violations == [])

    # ---- Negative: seeded missing leaf (root catalog links a leaf that does not exist). ----
    def _missing_leaf(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        root_catalog = skills / 'fake-hub-alpha' / 'feature-catalog' / 'feature-catalog.md'
        text = root_catalog.read_text(encoding='utf-8')
        text += '| Widget B | [widget-category/widget-b.md](./widget-category/widget-b.md) |\n'
        root_catalog.write_text(text, encoding='utf-8')  # widget-b.md is deliberately never created
        return check_root_catalog_bijection(skills)
    violations = _in_temp_fixture(_missing_leaf)
    missing = [v for v in violations if v['type'] == 'missing_leaf_file']
    check('seeded missing leaf is caught exactly once', len(missing) == 1)
    check('seeded missing leaf names the specific path',
          bool(missing) and missing[0]['path'] == 'widget-category/widget-b.md')
    check('seeded missing leaf names the specific package',
          bool(missing) and missing[0]['package'] == 'fake-hub-alpha')

    # ---- Negative: seeded orphan leaf (a leaf file the root catalog never links). ----
    def _orphan_leaf(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        _write(skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-orphan.md', '# Orphan Widget\n')
        return check_root_catalog_bijection(skills)
    violations = _in_temp_fixture(_orphan_leaf)
    orphans = [v for v in violations if v['type'] == 'orphan_leaf_file']
    check('seeded orphan leaf is caught exactly once', len(orphans) == 1)
    check('seeded orphan leaf names the specific path',
          bool(orphans) and orphans[0]['path'] == 'widget-category/widget-orphan.md')

    # ---- Negative: seeded missing SOURCE FILES path. ----
    def _missing_source_path(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text = text.replace(
            f'| `{REAL_IMPL_PATH}` | Library | Source reference |',
            f'| `{REAL_IMPL_PATH}` | Library | Source reference |\n'
            '| `.skilled/skills/fake-hub-alpha/lib/does-not-exist.ts` | Library | Stale reference |',
        )
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules)
    violations = _in_temp_fixture(_missing_source_path)
    missing_paths = [v for v in violations if v['type'] == 'missing_source_path']
    check('seeded missing source path is caught exactly once', len(missing_paths) == 1)
    check('seeded missing source path names the specific path',
          bool(missing_paths) and missing_paths[0]['path'] == '.skilled/skills/fake-hub-alpha/lib/does-not-exist.ts')

    # ---- Negative: a dead path in a two-column File table, which the template does not use. ----
    def _two_column_missing_path(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text += ('\n### Related\n\n| File | Role |\n|------|------|\n'
                 '| `.skilled/commands/fake/gone.md` | Moved command |\n')
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules)
    violations = _in_temp_fixture(_two_column_missing_path)
    two_column = [v for v in violations if v['type'] == 'missing_source_path']
    check('dead path in a two-column File table is caught',
          [v['path'] for v in two_column] == ['.skilled/commands/fake/gone.md'])

    # ---- Negative: seeded missing root catalog (package-existence half of bijection). ----
    def _missing_root_catalog(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        (skills / 'system-skilled-advisor' / 'feature-catalog' / 'feature-catalog.md').unlink()
        return check_root_catalog_bijection(skills)
    violations = _in_temp_fixture(_missing_root_catalog)
    missing_root = [v for v in violations if v['type'] == 'missing_root_catalog']
    check('seeded missing root catalog is caught exactly once', len(missing_root) == 1)
    check('seeded missing root catalog names the advisor-central package',
          bool(missing_root) and missing_root[0]['package'] == 'system-skilled-advisor')

    # ---- Negative-adjacent: a dangling symlink whose target is gitignored is a legitimate link. ----
    dangling_link = '.skilled/skills/fake-hub-alpha/lib/linked-build-output.ts'
    dangling_target = 'build-output-not-in-checkout.ts'

    def _dangling_symlink(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        _init_repo(tmp)
        (tmp / '.gitignore').write_text(f'{dangling_target}\n', encoding='utf-8')
        os.symlink(dangling_target, tmp / dangling_link)
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text = text.replace(
            f'| `{REAL_IMPL_PATH}` | Library | Source reference |',
            f'| `{REAL_IMPL_PATH}` | Library | Source reference |\n'
            f'| `{dangling_link}` | Library | Committed symlink |',
        )
        text += f'\nThe plugin entry point is `{dangling_link}`.\n'
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules)

    violations = _in_temp_fixture(_dangling_symlink)
    dangling_findings = [v for v in violations
                         if v['type'] in {'missing_prose_path', 'missing_source_path', 'ignored_path_absent'}
                         and v.get('path') == dangling_link]
    check('dangling symlink whose target is gitignored is not reported missing', dangling_findings == [])

    # ---- Negative-adjacent: a gitignored path is deliberately uncommittable, not missing. ----
    ignored_path = '.skilled/skills/fake-hub-alpha/lib/ignored-runtime.env'
    unignored_path = '.skilled/skills/fake-hub-alpha/lib/still-missing.ts'

    def _gitignored_path(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        subprocess.run(
            ['git', 'init', '-q', str(tmp)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        (tmp / '.gitignore').write_text(f'{ignored_path}\n', encoding='utf-8')
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text += f'\nRuntime flags live in `{ignored_path}`.\n'
        text += f'\nThe retired helper lived at `{unignored_path}`.\n'
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules)

    violations = _in_temp_fixture(_gitignored_path)
    ignored_findings = [v for v in violations
                        if v['type'] in {'missing_prose_path', 'missing_source_path'}
                        and v.get('path') == ignored_path]
    check('gitignored path mentioned by a leaf is not reported missing', ignored_findings == [])
    unignored_findings = [v for v in violations
                          if v['type'] == 'missing_prose_path' and v.get('path') == unignored_path]
    check('non-ignored missing path in the same leaf is still reported', len(unignored_findings) == 1)

    # ---- Absent path under a gitignored directory: reported as a note, never a silent pass. ----
    ignored_dir = '.skilled/skills/fake-hub-alpha/lib/generated-cache/'
    ignored_typo = f'{ignored_dir}typo-never-existed.js'

    def _ignored_typo(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        _init_repo(tmp)
        (tmp / '.gitignore').write_text(f'{ignored_dir}\n', encoding='utf-8')
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text += f'\nCached output lives under `{ignored_typo}`.\n'
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules), _run_validator(tmp)

    violations, completed = _in_temp_fixture(_ignored_typo)
    ignored_notes = [v for v in violations
                     if v['type'] == 'ignored_path_absent' and v.get('path') == ignored_typo]
    check('typo under a gitignored directory is reported as one ignored_path_absent note',
          len(ignored_notes) == 1)
    check('ignored_path_absent carries note severity and is not reported missing',
          bool(ignored_notes) and ignored_notes[0]['severity'] == 'note'
          and [v for v in violations if v.get('path') == ignored_typo
               and v['type'] != 'ignored_path_absent'] == [])
    check('ignored_path_absent is printed by the validator', 'ignored_path_absent' in completed.stdout)
    check('ignored_path_absent note does not change the validator exit code', completed.returncode == 0)

    # ---- A dangling symlink whose target is not ignored is still a missing path. ----
    broken_link = '.skilled/skills/fake-hub-alpha/lib/broken-build-output.ts'

    def _broken_symlink(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        _init_repo(tmp)
        (tmp / '.gitignore').write_text('unrelated-ignore-pattern/\n', encoding='utf-8')
        os.symlink('build-output-not-created.ts', tmp / broken_link)
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text += f'\nThe retired entry point is `{broken_link}`.\n'
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules)

    violations = _in_temp_fixture(_broken_symlink)
    broken_findings = [v for v in violations
                       if v['type'] == 'missing_prose_path' and v.get('path') == broken_link]
    check('dangling symlink whose target is not ignored is reported missing', len(broken_findings) == 1)

    # ---- A dangling symlink whose target sits under an ignored directory stays a pass. ----
    linked_output = '.skilled/skills/fake-hub-alpha/lib/linked-dist-output.js'
    linked_target_dir = 'linked-dist/'

    def _ignored_link_target(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        _init_repo(tmp)
        (tmp / '.gitignore').write_text(f'{linked_target_dir}\n', encoding='utf-8')
        os.symlink(f'{linked_target_dir}generated.js', tmp / linked_output)
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text += f'\nGenerator output is linked at `{linked_output}`.\n'
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules)

    violations = _in_temp_fixture(_ignored_link_target)
    linked_findings = [v for v in violations if v.get('path') == linked_output]
    check('dangling symlink whose target is ignored passes', linked_findings == [])

    # ---- .git/info/exclude is machine-local and never grants the exemption. ----
    local_excluded = '.skilled/skills/fake-hub-alpha/lib/local-only-overrides.env'

    def _local_exclude(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        _init_repo(tmp)
        (tmp / '.git' / 'info' / 'exclude').write_text(f'{local_excluded}\n', encoding='utf-8')
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text += f'\nLocal overrides live in `{local_excluded}`.\n'
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules)

    violations = _in_temp_fixture(_local_exclude)
    local_findings = [v for v in violations
                      if v['type'] == 'missing_prose_path' and v.get('path') == local_excluded]
    check('path ignored only through .git/info/exclude is reported missing', len(local_findings) == 1)

    # ---- A negated .gitignore rule un-ignores: it never grants the exemption. ----
    negated_path = '.skilled/skills/fake-hub-alpha/lib/specs/typo-as-negated.md'

    def _negated_only(tmp: Path):
        skills = tmp / '.skilled' / 'skills'
        _init_repo(tmp)
        (tmp / '.gitignore').write_text(f'!{negated_path}\n', encoding='utf-8')
        leaf = skills / 'fake-hub-alpha' / 'feature-catalog' / 'widget-category' / 'widget-a.md'
        text = leaf.read_text(encoding='utf-8')
        text += f'\nHistorical notes live at `{negated_path}`.\n'
        leaf.write_text(text, encoding='utf-8')
        return run_all_checks(skills, tmp, rules)

    violations = _in_temp_fixture(_negated_only)
    negated_findings = [v for v in violations
                        if v['type'] == 'missing_prose_path' and v.get('path') == negated_path]
    check('path matched only by a negated .gitignore rule is reported missing', len(negated_findings) == 1)

    # ---- New layout (references/feature-catalog/feature-catalog.md) table-driven cases. ----
    # Each case builds a small package in a temp folder from inline strings.
    def _index(rows: List[str], count: int, files: str) -> str:
        """An index with one category named Widgets."""
        return ('# Catalog\n\n## Overview\n\nIt makes widgets.\n\n'
                '| Category | Features | Details |\n|---|---|---|\n'
                f'| [Widgets](#widgets) | {count} | {files} |\n\n---\n\n## Widgets\n\n'
                '| Feature | What it does |\n|---|---|\n' + ''.join(f'{row}\n' for row in rows)
                + '\n---\n\n## Notes\n\n### Areas\n\n| Area | Text |\n|---|---|\n| One | `../SKILL.md` |\n')

    def _row(title: str, target: str, summary: str = 'Short summary.') -> str:
        return f'| [{title}]({target}) | {summary} |'

    def _detail(*features: str, titles: str = 'ab') -> str:
        links = ' · '.join(['[All features](feature-catalog.md)'] + [f'[Feature {x.upper()}](#feature-{x})' for x in titles])
        return '---\ntitle: Widgets\ndescription: Widget category\n---\n\n# Widgets\n\n' + links + '\n\n---\n\n' + '\n---\n\n'.join(features)

    def _feature(title: str, impl: str) -> str:
        return (f'## {title}\n\nUse it to make one widget.\n\n### How it works\n\n- It makes a widget.\n\n'
                f'### Source\n\n| File | Type | Role |\n|---|---|---|\n| `{impl}` | Code | Source |\n\nNo test.\n')

    def _build_new_layout(tmp: Path, root_text: str, files: Dict[str, str], impl_paths: List[str]) -> Path:
        skills = tmp / '.skilled' / 'skills'
        pkg = skills / 'new-layout-pkg'
        refs = pkg / 'references' / 'feature-catalog'
        refs.mkdir(parents=True)
        (refs / 'feature-catalog.md').write_text(root_text, encoding='utf-8')
        for rel, content in files.items():
            (refs / rel).write_text(content, encoding='utf-8')
        for impl in impl_paths:
            target = tmp / impl
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text('// impl\n', encoding='utf-8')
        return skills

    impl_ok = '.skilled/skills/new-layout-pkg/lib/widget.ts'
    one = '[features.md](features.md)'
    feat_a, feat_b = _feature('Feature A', impl_ok), _feature('Feature B', impl_ok)
    cat_clean = _detail(feat_a, feat_b)
    row_a, row_b = _row('Feature A', 'features.md#feature-a'), _row('Feature B', 'features.md#feature-b')
    root_clean = _index([row_a, row_b], 2, one)
    empty_detail = '---\ntitle: Widgets\n---\n\n# Widgets\n\n[All features](feature-catalog.md)\n\nNo features here.\n'

    def _case(name: str, expect: Set[str], root: str = root_clean, files: Dict[str, str] = None, impl: List[str] = None) -> Dict:
        return {'name': name, 'root': root, 'files': {'features.md': cat_clean} if files is None else files,
                'impl': [impl_ok] if impl is None else impl, 'expect': expect}

    def _changed(old: str, new: str) -> Dict[str, str]:
        assert old in cat_clean, old
        return {'features.md': cat_clean.replace(old, new, 1)}

    def _two(a: str, b: str) -> Dict[str, str]:
        return {a: _detail(feat_a, titles='a'), b: _detail(feat_b, titles='b')}

    def _two_root(a: str, b: str) -> str:
        return _index([_row('Feature A', f'{a}#feature-a'), _row('Feature B', f'{b}#feature-b')], 2, f'[{a}]({a}), [{b}]({b})')

    scenario = '.skilled/skills/new-layout-pkg/manual-testing-playbook/make.md'
    new_layout_cases = [
        _case('clean new layout passes', set()),
        _case('category file without H2 fails', {'empty_category_file', 'missing_feature_anchor'}, files={'features.md': empty_detail}),
        _case('duplicate slugs in one file fail', {'duplicate_feature_slug'},
              root=_index([row_a, _row('Feature A', 'features.md#feature-a-1')], 2, one),
              files={'features.md': _detail(feat_a, feat_a, titles='a').replace('\n\n---', ' · [Feature A](#feature-a-1)\n\n---', 1)}),
        _case('root link to missing anchor fails', {'missing_feature_anchor', 'unlinked_category_feature'},
              root=_index([_row('Feature A', 'features.md#nonexistent'), row_b], 2, one)),
        _case('unlinked category feature fails', {'unlinked_category_feature'}, root=_index([row_a], 1, one)),
        _case('a feature title that differs from its row fails', {'category_title_mismatch'},
              root=_index([_row('Wrong Title', 'features.md#feature-a'), row_b], 2, one)),
        _case('a row whose name is no link fails', {'unlinked_root_entry', 'unlinked_category_feature'},
              root=_index(['| Feature A | Short summary. |', row_b], 2, one)),
        _case('a row may lead to another document that exists', set(),
              root=_index([row_a, row_b, _row('Contract', '../other.md')], 3, one),
              files={'features.md': cat_clean, '../other.md': '# Other\n'}),
        _case('a row that leads to a missing document fails', {'unlinked_root_entry'},
              root=_index([row_a, row_b, _row('Contract', '../gone.md')], 3, one)),
        _case('a category without a table of features fails', {'index_without_table', 'unlinked_category_feature', 'category_table'},
              root=root_clean.replace('## Notes', '## Gadgets').replace('| Area | Text |\n|---|---|\n| One | `../SKILL.md` |\n', 'Text.\n').replace(row_b + '\n', '')),
        _case('a wrong count in the overview table fails', {'category_table'}, root=_index([row_a, row_b], 3, one)),
        _case('a heading in capitals fails', {'heading_in_capitals'}, root=root_clean.replace('[Widgets]', '[WIDGETS]').replace('## Widgets', '## WIDGETS')),
        _case('a summary of two sentences fails', {'summary_shape'},
              root=_index([_row('Feature A', 'features.md#feature-a', 'It makes one. It also stops.'), row_b], 2, one)),
        _case('a summary over 160 characters fails, link targets apart', {'summary_shape'},
              root=_index([_row('Feature A', 'features.md#feature-a', 'x' * 161), row_b], 2, one)),
        _case('a summary of 160 characters passes', set(),
              root=_index([_row('Feature A', 'features.md#feature-a', 'x' * 160), row_b], 2, one)),
        _case('an opening that repeats the index sentence fails', {'repeated_summary'}, files=_changed('Use it to make one widget.', 'Short summary. More text.')),
        _case('a feature without an opening fails', {'feature_opening'}, files=_changed('Use it to make one widget.\n\n', '')),
        _case('a part with another name fails', {'feature_sections'}, files=_changed('### How it works', '### Behavior')),
        _case('a feature without Source fails', {'feature_sections', 'missing_test'}, files=_changed('### Source', '### Limits')),
        _case('a feature that names no test and does not say so fails', {'missing_test'}, files=_changed('\nNo test.\n', '')),
        _case('a test row that names a folder fails', {'test_path'}, impl=[impl_ok, scenario],
              files=_changed('\nNo test.\n', '| `manual-testing-playbook/` | Playbook | Tries it |\n')),
        _case('a test row that names a scenario of the package passes', set(), impl=[impl_ok, scenario],
              files=_changed('\nNo test.\n', '| `manual-testing-playbook/make.md` | Playbook | Tries it |\n')),
        _case('a test row under specs/ passes in a checkout without specs/', set(),
              files=_changed('\nNo test.\n', '| `specs/demo/trial.sh` | Test | Tries it |\n')),
        _case('a test row under specs/ that names no file fails when specs/ is there', {'test_path'}, impl=[impl_ok, 'specs/demo/other.sh'],
              files=_changed('\nNo test.\n', '| `specs/demo/trial.sh` | Test | Tries it |\n')),
        _case('a paragraph over 90 words fails', {'long_paragraph'}, files=_changed('It makes a widget.', 'word ' * 91)),
        _case('a detail file without a feature list fails', {'detail_navigation'}, files=_changed(' · [Feature B](#feature-b)', '')),
        _case('a file name as link text fails', {'file_name_as_link_text'}, files=_changed('It makes a widget.', 'See [features.md](#feature-b).')),
        _case('a Type outside the list fails', {'off_taxonomy_validation_type'}, files=_changed('| Code |', '| Library |')),
        _case('missing source path in category feature section fails', {'missing_source_path'}, files=_changed(impl_ok, impl_ok + 'x')),
        _case('a catalog that stands in references/ itself is refused', {'loose_catalog'},
              files={'features.md': cat_clean, '../feature-catalog.md': root_clean}),
        _case('a single detail file with a subject name is refused', {'detail_file_name'},
              root=root_clean.replace('features.md', 'features--widgets.md'), files={'features--widgets.md': cat_clean}),
        _case('several detail files with a subject name pass', set(),
              root=_two_root('features--one.md', 'features--two.md'), files=_two('features--one.md', 'features--two.md')),
        _case('several detail files without the features-- start are refused', {'detail_file_name'},
              root=_two_root('features.md', 'two.md'), files=_two('features.md', 'two.md')),
    ]

    for case in new_layout_cases:
        with tempfile.TemporaryDirectory(prefix='new-layout-') as tmp_name:
            tmp = Path(tmp_name)
            skills = _build_new_layout(tmp, case['root'], case['files'], case['impl'])
            violations = run_all_checks(skills, tmp, rules, ['new-layout-pkg'])
            found_types = {v['type'] for v in violations if v.get('severity') != 'note'}
            expected = case['expect']
            if found_types == expected:
                print(f"PASS new layout: {case['name']}")
            else:
                print(f"FAIL new layout: {case['name']}: expected {expected}, got {found_types}")
                fails.append(f"new layout: {case['name']}")

    # ---- A kept feature-catalog/ folder outside references/: same checks ----
    def _build_flat_catalog(tmp: Path, root_text: str, files: Dict[str, str],
                            subfolder_files: Dict[str, str], impl_paths: List[str]) -> Path:
        skills = tmp / '.skilled' / 'skills'
        pkg = skills / 'flat-pkg'
        catalog = pkg / 'feature-catalog'
        catalog.mkdir(parents=True)
        (catalog / 'feature-catalog.md').write_text(root_text, encoding='utf-8')
        for rel, content in files.items():
            (catalog / rel).write_text(content, encoding='utf-8')
        for rel, content in subfolder_files.items():
            target = catalog / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding='utf-8')
        for impl in impl_paths:
            target = tmp / impl
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text('// impl\n', encoding='utf-8')
        return skills

    flat_impl = '.skilled/skills/flat-pkg/lib/widget.ts'
    flat_cat_clean = _detail(_feature('Feature A', flat_impl), _feature('Feature B', flat_impl))
    flat_root_clean = root_clean

    flat_cases = [
        {
            'name': 'validator accepts flat kept folder',
            'root': flat_root_clean,
            'files': {'features.md': flat_cat_clean},
            'subfolder_files': {},
            'impl': [flat_impl],
            'expect': set(),
        },
        {
            'name': 'validator refuses a mix of old and flat',
            'root': flat_root_clean,
            'files': {'features.md': flat_cat_clean},
            'subfolder_files': {'widget-category/old-feat.md': '# Old Feature\n'},
            'impl': [flat_impl],
            'expect': {'mixed_catalog_layout', 'orphan_leaf_file', 'phantom_root_row'},
        },
        {
            'name': 'validator refuses a category file whose feature headings are gone',
            'root': flat_root_clean,
            'files': {'features.md': empty_detail},
            'subfolder_files': {},
            'impl': [flat_impl],
            'expect': {'empty_category_file', 'missing_feature_anchor'},
        },
        {
            'name': 'a single detail file with a subject name is refused',
            'root': flat_root_clean.replace('features.md', 'features--widgets.md'),
            'files': {'features--widgets.md': flat_cat_clean},
            'subfolder_files': {},
            'impl': [flat_impl],
            'expect': {'detail_file_name'},
        },
    ]

    for case in flat_cases:
        with tempfile.TemporaryDirectory(prefix='flat-layout-') as tmp_name:
            tmp = Path(tmp_name)
            skills = _build_flat_catalog(
                tmp, case['root'], case['files'], case['subfolder_files'], case['impl'],
            )
            violations = run_all_checks(skills, tmp, rules, ['flat-pkg'])
            found_types = {v['type'] for v in violations if v.get('severity') != 'note'}
            expected = case['expect']
            if found_types == expected:
                print(f"PASS flat layout: {case['name']}")
            else:
                print(f"FAIL flat layout: {case['name']}: expected {expected}, got {found_types}")
                fails.append(f"flat layout: {case['name']}")

    print(f"\n{'ALL PASS' if not fails else f'{len(fails)} FAILED'}")
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(run())
