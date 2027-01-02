#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# COMPONENT: FEATURE-CATALOG STRICT PACKAGE VALIDATOR
# ───────────────────────────────────────────────────────────────

"""Strict package-level validator for sk-doc feature catalogs.

Proves six things `validate_document.py`'s single-file scope cannot, because each
needs cross-file or cross-directory state:

  (a) Root<->leaf bijection for every discovered package: every leaf `.md` file under
      a package's `feature-catalog/` tree is linked from that package's root catalog,
      and every `.md` link the root catalog makes resolves to a real leaf file on disk.
  (b) Every SOURCE FILES table row's File path exists on disk (best-effort: a bare
      repo-root-relative path is checked directly; a prose cell with an embedded
      markdown link is checked relative to the leaf file's own directory; placeholder
      em-dash rows and unparseable prose are skipped, matching
      `validate_document.py`'s own placeholder-skip convention).
  (c) Every Source table Type value is a member of the canonical
      taxonomy, by re-running `validate_document.py`'s own `validate_feature_catalog_table`
      check (the taxonomy stays single-sourced in `template-rules.json`; this script
      never redefines it).
  (d) Both live sk-doc workflowMode inventories equal the key set projected by
      sk-doc/mode-registry.json.
  (e) A flat catalog has the reading layout: feature tables with short summaries in the
      index, and one shape for every feature section in the detail files.
  (f) Index entries match their detail files in title and description, and no feature
      carries packet history.

The default invocation is fail-closed for every package. Pass --report-only for advisory output; --strict remains an alias
for the default fail-closed behavior.

Usage:
  validate_catalog_package.py [--skills-root PATH] [--repo-root PATH] [--package ID]
      [--strict] [--report-only] [--json]
"""

import argparse
import json
import os
import posixpath
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional, Sequence, Set, Tuple

_SHARED_SCRIPTS = Path(__file__).resolve().parents[2] / 'shared' / 'scripts'
sys.path.insert(0, str(_SHARED_SCRIPTS))
from validate_document import load_template_rules, validate_feature_catalog_table  # type: ignore  # noqa: E402
from naming_root_resolver import CATALOG_ROOT_NAMES  # type: ignore  # noqa: E402
from validation_switch import exit_if_validation_off  # type: ignore  # noqa: E402

# ───────────────────────────────────────────────────────────────
# 1. CONSTANTS
# ───────────────────────────────────────────────────────────────

CATALOG_DIRNAME = CATALOG_ROOT_NAMES[0]  # 'feature-catalog'
ROOT_CATALOG_FILENAME = 'feature-catalog.md'
SINGLE_DETAIL_NAME = 'features.md'
SUBJECT_DETAIL_NAME = re.compile(r'features--[a-z0-9]+(?:-[a-z0-9]+)*\.md')
SK_DOC_NAME = 'sk-doc'

# Explicit rulings here exclude any runtime-data root that gains a same-named directory without a skill contract.
EXCLUDED_PACKAGE_PREFIXES = {}

# Record trees hold copies and run output, never a skill's own catalog. A research snapshot
# under specs/ repeats whole packages, so a walk that starts at a repository root must not
# enter one or it reports each stale copy as a package.
RECORD_TREE_NAMES = frozenset({'.git', 'node_modules', 'specs', 'export'})
RECORD_TREE_PATHS = frozenset({'benchmark/reports', 'z_benchmark/reports'})

WORKFLOW_MODE_INVENTORY_PATHS = {
    'packet-authored registry routing': Path('references') / CATALOG_DIRNAME / 'features--modes-and-routing.md',
}

DASH_VALUES = {'—', '-', '–', ''}
CATEGORY_FILE_MAX_BYTES = 40000
SUMMARY_MAX_CHARS = 160
PARAGRAPH_MAX_WORDS = 90
# Index headings that hold no features.
INDEX_TEXT_SECTIONS = frozenset({'overview', 'notes'})
FEATURE_PARTS = ('How it works', 'Limits', 'Source', 'Related')
TEST_TYPES = frozenset({'Test', 'Playbook'})
NO_TEST_LINE_RE = re.compile(r'^No test\.', re.MULTILINE)

MD_LINK_RE = re.compile(r'\]\(([^)]+)\)')
FULL_MD_LINK_RE = re.compile(r'\[[^\]]*\]\([^)]+\)')
BARE_PATH_HINT_RE = re.compile(r'\.[A-Za-z0-9]{1,8}$')
MD_PATH_TOKEN_RE = re.compile(r'(?<![\w])(?:[A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+\.md\b')
REPO_PATH_TOKEN_RE = re.compile(r'(?<![\w])(?:\.skilled|\.opencode|\.claude|\.codex)/[A-Za-z0-9_./-]+')
WORKFLOW_MODE_INVENTORY_RE = re.compile(
    r'`workflowMode`\s+is the public packet key:\s+(.*?)\.',
    re.DOTALL,
)
FRONTMATTER_RE = re.compile(r'\A---\s*\n(.*?)\n---(?:\s*\n|\Z)', re.DOTALL)
H3_RE = re.compile(r'^###\s+(.+?)\s*$', re.MULTILINE)
DESCRIPTION_HEADING_RE = re.compile(r'^####\s+Description\s*$', re.MULTILINE)
PACKET_HISTORY_RE = re.compile(
    r'^\s*(?:[-*]\s*)?(?:source\s+phase|feature[- ]?id(?:\s+history)?|origin\s+packet)\s*:',
    re.IGNORECASE,
)
UNSHIPPED_LABEL_RE = re.compile(
    r'\b(?:not[- ]yet[- ](?:implemented|shipped)|unshipped|planned[- ]only|not available)\b',
    re.IGNORECASE,
)
SHIPPED_LABEL_RE = re.compile(
    r'^\s*(?:[-*]\s*)?(?:status|shipping status|availability|state)\s*:\s*shipped\b',
    re.IGNORECASE | re.MULTILINE,
)
VOLATILE_SNAPSHOT_RE = re.compile(
    r'\b(?:as of\s+\d{4}-\d{2}-\d{2}|measured|measurement snapshot|snapshot|baseline)\b'
    r'.{0,120}\b\d+\s+(?:features?|leaves?|packages?|tools?|servers?|files?)\b',
    re.IGNORECASE,
)

# ───────────────────────────────────────────────────────────────
# 2. PACKAGE DISCOVERY
# ───────────────────────────────────────────────────────────────


def _is_record_tree(relative_parts: Sequence[str]) -> bool:
    return relative_parts[-1] in RECORD_TREE_NAMES or '/'.join(relative_parts[-2:]) in RECORD_TREE_PATHS


def discover_catalog_directories(skills_root: Path) -> List[Path]:
    """Discover every canonical feature-catalog directory under the skills root.

    The walk skips the record trees named above, judged by the path below the skills
    root, so a root that is itself a whole repository finds its packages only.
    """
    if not skills_root.exists():
        return []
    found: List[Path] = []
    for current, dirnames, _files in os.walk(skills_root):
        base = Path(current)
        dirnames[:] = [name for name in dirnames if not _is_record_tree((base / name).relative_to(skills_root).parts)]
        found.extend(base / name for name in dirnames if name == CATALOG_DIRNAME)
    return sorted(found, key=lambda path: path.as_posix())


def find_loose_catalogs(skills_root: Path) -> List[Path]:
    """Find catalog files that stand in references/ itself, outside their subfolder."""
    found: List[Path] = []
    for current, dirnames, filenames in os.walk(skills_root):
        base = Path(current)
        dirnames[:] = [name for name in dirnames if not _is_record_tree((base / name).relative_to(skills_root).parts)]
        if base.name == 'references':
            found.extend(base / name for name in filenames if name.casefold() == ROOT_CATALOG_FILENAME)
    return sorted(found, key=lambda path: path.as_posix())


def _catalog_layout(catalog_dir: Path) -> str:
    """Classify a feature-catalog/ directory as 'flat', 'old', or 'mixed'.

    Flat: the root index and its category files sit directly in the folder.
    Old: category subfolders hold one Markdown file per feature.
    Mixed: both shapes stand in the same folder, which is a failure.
    """
    if not catalog_dir.is_dir() or catalog_dir.name != CATALOG_DIRNAME:
        return 'old'
    root_name = ROOT_CATALOG_FILENAME.casefold()
    entries = list(catalog_dir.iterdir())
    if not any(p.is_file() and p.name.casefold() == root_name for p in entries):
        return 'old'
    has_category_files = any(
        p.is_file() and p.suffix == '.md' and p.name.casefold() != root_name for p in entries
    )
    has_subfolder_md = any(p.is_dir() and any(p.rglob('*.md')) for p in entries)
    if has_subfolder_md:
        return 'mixed' if has_category_files else 'old'
    return 'flat'


def _is_consolidated_layout(catalog_dir: Path) -> bool:
    """True when the category files sit directly in the catalog folder."""
    return _catalog_layout(catalog_dir) == 'flat'


def _package_id(catalog_dir: Path, skills_root: Path) -> str:
    """Name the package that owns a catalog, which stands in its references/ folder or beside it."""
    home = catalog_dir.parent
    if home.name == 'references':
        home = home.parent
    return home.relative_to(skills_root).as_posix()


def _is_excluded_package(package_id: str) -> bool:
    return any(
        package_id == prefix or package_id.startswith(f'{prefix}/')
        for prefix in EXCLUDED_PACKAGE_PREFIXES
    )


def expected_root_packages(skills_root: Path) -> List[Dict[str, str]]:
    """Return packages whose presence is proved by a catalog folder, old or new layout."""
    packages = []
    seen_ids: Set[str] = set()
    for catalog_dir in discover_catalog_directories(skills_root):
        package_id = _package_id(catalog_dir, skills_root)
        if _is_excluded_package(package_id) or package_id in seen_ids:
            continue
        seen_ids.add(package_id)
        packages.append({
            'name': package_id,
            'role': 'catalog-package',
            'catalog_dir': str(catalog_dir),
        })
    return packages


def check_discovery_coverage(
    skills_root: Path,
    ruled_packages: Optional[Sequence[Dict[str, str]]] = None,
) -> List[Dict[str, Any]]:
    """Fail if a present catalog directory is absent from the ruled package set."""
    packages = list(ruled_packages) if ruled_packages is not None else expected_root_packages(skills_root)
    ruled_ids = {pkg['name'] for pkg in packages}
    violations = []
    all_dirs = discover_catalog_directories(skills_root)
    for catalog_dir in all_dirs:
        package_id = _package_id(catalog_dir, skills_root)
        if _is_excluded_package(package_id) or package_id in ruled_ids:
            continue
        violations.append({
            'type': 'unruled_catalog_package',
            'package': package_id,
            'path': str(catalog_dir),
            'message': f'{package_id}: feature-catalog directory is present but not in the ruled discovery set',
        })
    return violations


# ───────────────────────────────────────────────────────────────
# 3. CHECK (a): ROOT<->LEAF BIJECTION
# ───────────────────────────────────────────────────────────────


def _extract_md_links(text: str) -> List[str]:
    """Every markdown link target ending in .md, excluding http(s) URLs."""
    return [
        target.split('#', 1)[0].strip() for target in MD_LINK_RE.findall(text)
        if target.split('#', 1)[0].strip().lower().endswith('.md')
        and not target.startswith(('http://', 'https://'))
    ]


def _path_key(path: Path) -> str:
    """Normalize an absolute path for case-insensitive catalog comparisons."""
    return posixpath.normpath(path.as_posix()).casefold()


def _root_catalog_candidates(catalog_dir: Path) -> List[Path]:
    return sorted(
        (path for path in catalog_dir.iterdir() if path.is_file()
         and path.name.casefold() == ROOT_CATALOG_FILENAME.casefold()),
        key=lambda path: path.as_posix(),
    )


def check_root_leaf_bijection(package_name: str, catalog_dir: Path, root_catalog_path: Path) -> List[Dict[str, Any]]:
    """Bijection between a root catalog's .md links and the leaf files that exist on disk."""
    violations: List[Dict[str, Any]] = []
    catalog_dir = catalog_dir.resolve()
    root_catalog_path = root_catalog_path.resolve()

    text = root_catalog_path.read_text(encoding='utf-8')
    linked_targets = {
        (root_catalog_path.parent / raw).resolve(): raw
        for raw in _extract_md_links(text)
    }
    linked_by_key = {_path_key(path): path for path in linked_targets}

    leaf_files = {
        p.resolve() for p in _iter_leaf_files(catalog_dir)
    }
    leaf_by_key = {_path_key(path): path for path in leaf_files}

    # Direction 1: the root catalog links a leaf that does not exist on disk.
    for key, target in sorted(linked_by_key.items()):
        if key in leaf_by_key:
            continue  # resolves to something real outside this catalog package; not this check's concern
        if target.exists():
            continue
        try:
            rel = target.relative_to(catalog_dir)
        except ValueError:
            continue  # dangling link points entirely outside this catalog package
        violations.append({
            'type': 'missing_leaf_file',
            'package': package_name,
            'path': str(rel),
            'message': f"{package_name}: root catalog links a leaf file that does not exist on disk: {rel}",
        })

    # Direction 2: a real leaf file that no root-catalog link references.
    for key, leaf in sorted(leaf_by_key.items()):
        if key in linked_by_key:
            continue
        rel = leaf.relative_to(catalog_dir)
        violations.append({
            'type': 'orphan_leaf_file',
            'package': package_name,
            'path': str(rel),
            'message': f"{package_name}: leaf file exists on disk but is not linked from the root catalog: {rel}",
        })

    return violations


def check_root_catalog_bijection(
    skills_root: Path,
    packages: Optional[Sequence[Dict[str, str]]] = None,
) -> List[Dict[str, Any]]:
    """Check every package's root catalog against its leaf files, in both directions."""
    violations: List[Dict[str, Any]] = []
    for pkg in packages or expected_root_packages(skills_root):
        catalog_dir = Path(pkg.get('catalog_dir', skills_root / pkg['name'] / CATALOG_DIRNAME))
        roots = _root_catalog_candidates(catalog_dir) if catalog_dir.exists() else []
        if not roots:
            violations.append({
                'type': 'missing_root_catalog',
                'package': pkg['name'],
                'role': pkg['role'],
                'message': f"{pkg['name']} ({pkg['role']}) has no {CATALOG_DIRNAME}/{ROOT_CATALOG_FILENAME}",
            })
            continue
        if len(roots) > 1:
            violations.append({
                'type': 'duplicate_root_catalog',
                'package': pkg['name'],
                'path': str(catalog_dir),
                'message': f"{pkg['name']}: multiple root catalogs differ only by filename case: {', '.join(path.name for path in roots)}",
            })
        violations.extend(check_root_leaf_bijection(pkg['name'], catalog_dir, roots[0]))
    return violations


# ───────────────────────────────────────────────────────────────
# 4. SHARED LEAF-TABLE WALKER (checks b + c both read '| File | ... | ... |' rows)
# ───────────────────────────────────────────────────────────────


def _iter_file_column_rows_with_lines(
    text: str, min_cells: int = 3,
) -> Iterator[Tuple[str, str, str, int]]:
    """Yield (file_cell, col2, col3, line_number) for every '| File | ... |' table row.

    Mirrors validate_document.py's validate_feature_catalog_table row walker so both
    scripts agree on table boundaries (header detection, separator-row skip, cell split).
    The template table has three columns, so rows shorter than min_cells are skipped by
    default; the path-existence check passes min_cells=2 so a two-column `| File | Role |`
    table still has its paths checked. A missing third cell is yielded as ''.
    """
    in_table = False
    for line_number, line in enumerate(text.splitlines(), start=1):
        stripped = line.strip()
        if re.match(r'^\|\s*File\s*\|', stripped):
            in_table = True
            continue
        if not in_table:
            continue
        if not stripped.startswith('|'):
            in_table = False
            continue
        if re.match(r'^\|[\s|:\-]+\|$', stripped):
            continue
        cells = [c.strip() for c in stripped.strip('|').split('|')]
        if len(cells) < min_cells:
            continue
        yield cells[0], cells[1], cells[2] if len(cells) > 2 else '', line_number


def _iter_file_column_rows(text: str, min_cells: int = 3) -> Iterator[Tuple[str, str, str]]:
    for file_cell, col2, col3, _line_number in _iter_file_column_rows_with_lines(text, min_cells):
        yield file_cell, col2, col3


def _iter_leaf_files(catalog_dir: Path) -> Iterator[Path]:
    """Yield every catalog leaf .md file, for either the old or the new layout.

    Old layout (feature-catalog/ directory): every .md file below the directory.
    New layout: every .md file sitting directly in the folder.
    """
    if _is_consolidated_layout(catalog_dir):
        root_name = ROOT_CATALOG_FILENAME.casefold()
        for path in sorted(catalog_dir.iterdir()):
            if not path.is_file() or path.suffix != '.md':
                continue
            if path.name.casefold() == root_name:
                continue
            yield path
        return
    for leaf in sorted(catalog_dir.rglob('*.md')):
        if leaf.name.casefold() != ROOT_CATALOG_FILENAME.casefold():
            yield leaf


def _iter_prose_lines(text: str) -> Iterator[Tuple[int, str]]:
    """Yield lines outside SOURCE FILES tables, where prose-path rules apply."""
    in_file_table = False
    for line_number, line in enumerate(text.splitlines(), start=1):
        stripped = line.strip()
        if re.match(r'^\|\s*File\s*\|', stripped):
            in_file_table = True
            continue
        if in_file_table and not stripped.startswith('|'):
            in_file_table = False
        if not in_file_table:
            yield line_number, line


def _trim_path_token(raw_path: str) -> str:
    return LINE_RANGE_SUFFIX_RE.sub('', raw_path.rstrip('.,;:)\u201d\u2019'))


def _frontmatter_fields(text: str) -> Dict[str, str]:
    match = FRONTMATTER_RE.search(text)
    if match is None:
        return {}
    fields: Dict[str, str] = {}
    for key in ('title', 'description'):
        field_match = re.search(rf'^{key}:\s*(.+?)\s*$', match.group(1), re.MULTILINE)
        if field_match:
            value = field_match.group(1).strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
                value = value[1:-1]
            fields[key] = value
    return fields


def _normalized_description(value: str) -> str:
    value = re.sub(r'[`*_>#]', ' ', value)
    value = re.sub(r'[^\w\s]+', ' ', value, flags=re.UNICODE)
    return ' '.join(value.casefold().split())


def _root_h3_entries(root_catalog_path: Path, catalog_dir: Path) -> List[Tuple[str, Path, Optional[str]]]:
    """Return (root title, linked leaf, root description) for H3 catalog entries."""
    text = root_catalog_path.read_text(encoding='utf-8')
    headings = list(H3_RE.finditer(text))
    entries: List[Tuple[str, Path, Optional[str]]] = []
    for index, heading in enumerate(headings):
        block_end = headings[index + 1].start() if index + 1 < len(headings) else len(text)
        next_h2 = re.search(r'^##\s+', text[heading.end():block_end], re.MULTILINE)
        if next_h2:
            block_end = heading.end() + next_h2.start()
        block = text[heading.end():block_end]
        description: Optional[str] = None
        description_heading = DESCRIPTION_HEADING_RE.search(block)
        if description_heading:
            description_start = description_heading.end()
            description_end_match = re.search(r'^(?:####|###|##)\s+', block[description_start:], re.MULTILINE)
            description_end = description_start + description_end_match.start() if description_end_match else len(block)
            paragraphs = [line.strip() for line in block[description_start:description_end].splitlines()]
            paragraphs = [line for line in paragraphs if line and line != '---']
            if paragraphs:
                description = ' '.join(paragraphs)
        if description is None:
            continue
        root_title = re.sub(r'[`*_]', '', heading.group(1)).strip()
        source_heading = re.search(r'^####\s+Source Files\s*$', block, re.MULTILINE)
        link_block = block[source_heading.end():] if source_heading else block
        next_subheading = re.search(r'^(?:####|###|##)\s+', link_block, re.MULTILINE)
        if next_subheading:
            link_block = link_block[:next_subheading.start()]
        for raw_target in _extract_md_links(link_block):
            target = (root_catalog_path.parent / raw_target).resolve()
            if not _is_relative_to(target, catalog_dir):
                continue
            if target.name.casefold() == ROOT_CATALOG_FILENAME.casefold():
                continue
            entries.append((root_title, target, description))
    return entries


@dataclass
class Feature:
    """One feature detail section, whichever catalog home holds it."""
    title: str
    description: Optional[str]
    text: str
    file: Path
    line: int
    home: str
    level: int
    slug: Optional[str] = None


@dataclass
class _RootEntry:
    """One row of a feature table in the index."""
    title: str
    line: int
    category: str
    summary: str
    link_refs: List[Tuple[str, str]]


@dataclass
class _CategoryDocument:
    path: Path
    features: List[Feature] = field(default_factory=list)
    heading_slugs: Set[str] = field(default_factory=set)
    duplicate_slugs: List[Tuple[int, str, str]] = field(default_factory=list)
    byte_size: int = 0


def _iter_headings(text: str) -> Iterator[Tuple[int, str, int, int]]:
    """Yield (level, title, line_number, line_index) for ATX headings outside fences."""
    fence_char: Optional[str] = None
    fence_len = 0
    for line_index, raw_line in enumerate(text.splitlines()):
        stripped = raw_line.lstrip()
        fence_match = re.match(r'^(`{3,}|~{3,})', stripped)
        if fence_match is not None:
            marker = fence_match.group(1)
            if fence_char is None:
                fence_char = marker[0]
                fence_len = len(marker)
                continue
            if marker[0] == fence_char and len(marker) >= fence_len and not stripped[len(marker):].strip():
                fence_char = None
                fence_len = 0
                continue
        if fence_char is not None:
            continue
        heading_match = re.match(r'^(#{1,6})\s+(.+?)\s*$', raw_line)
        if heading_match is None:
            continue
        level = len(heading_match.group(1))
        title = re.sub(r'\s+#+\s*$', '', heading_match.group(2)).strip()
        yield level, title, line_index + 1, line_index


def _clean_heading_title(title: str) -> str:
    return re.sub(r'[`*_]', '', title).strip()


def _slug_base(title: str) -> str:
    value = title.strip().lower()
    value = re.sub(r'[^\w\s-]', '', value, flags=re.UNICODE)
    return re.sub(r'\s', '-', value)


def _iter_headings_with_slugs(text: str) -> Iterator[Tuple[int, str, int, int, str, str]]:
    """Yield heading fields plus GitHub base slug and unique assigned slug."""
    occurrences: Dict[str, int] = {}
    for level, title, line_number, line_index in _iter_headings(text):
        base_slug = _slug_base(title)
        slug = base_slug
        while slug in occurrences:
            occurrences[base_slug] = occurrences.get(base_slug, 0) + 1
            slug = f'{base_slug}-{occurrences[base_slug]}'
        occurrences[slug] = 0
        yield level, title, line_number, line_index, base_slug, slug


def _extract_md_link_refs(text: str) -> List[Tuple[str, str]]:
    """Return (file_part, fragment) pairs for every non-URL markdown link to a .md file."""
    refs: List[Tuple[str, str]] = []
    for raw_target in MD_LINK_RE.findall(text):
        raw = raw_target.strip()
        if raw.startswith(('http://', 'https://')):
            continue
        file_part, separator, fragment = raw.partition('#')
        file_part = file_part.strip()
        if not file_part.lower().endswith('.md'):
            continue
        refs.append((file_part, fragment.strip() if separator else ''))
    return refs


def _table_cells(line: str) -> List[str]:
    """Split one table row on the pipes that are not escaped."""
    return [cell.strip() for cell in re.split(r'(?<!\\)\|', line.strip())[1:-1]]


def _index_tables(root_catalog_path: Path) -> Iterator[Tuple[str, int, List[str]]]:
    """Yield (category heading, line number, cells) for each body row of the tables in the index."""
    lines = root_catalog_path.read_text(encoding='utf-8').splitlines()
    headings = {line_index: title for level, title, _line, line_index in _iter_headings('\n'.join(lines)) if level == 2}
    section = ''
    for index, line in enumerate(lines):
        if index in headings:
            section = _clean_heading_title(headings[index])
        is_rule = re.match(r'^\|[\s|:\-]+\|$', line.strip())
        is_header = index + 1 < len(lines) and re.match(r'^\|[\s|:\-]+\|$', lines[index + 1].strip())
        if line.lstrip().startswith('|') and not is_rule and not is_header:
            yield section, index + 1, _table_cells(line)


def _iter_root_entries(root_catalog_path: Path) -> List[_RootEntry]:
    return [
        _RootEntry(
            title=_clean_heading_title(re.sub(r'^\[(.*)\]\([^)]*\)$', r'\1', cells[0])),
            line=line,
            category=section,
            summary=' '.join(cells[1:]),
            link_refs=_extract_md_link_refs(cells[0]),
        )
        for section, line, cells in _index_tables(root_catalog_path)
        if section.casefold() not in INDEX_TEXT_SECTIONS and cells
    ]


def _default_root_catalog(catalog_dir: Path) -> Optional[Path]:
    if not catalog_dir.exists():
        return None
    roots = _root_catalog_candidates(catalog_dir)
    return roots[0].resolve() if roots else None


def _direct_category_file_paths(catalog_dir: Path) -> List[Path]:
    """Category files sitting directly under the catalog root, in either layout."""
    if not catalog_dir.exists():
        return []
    root_name = ROOT_CATALOG_FILENAME.casefold()
    return sorted(
        (path.resolve() for path in catalog_dir.iterdir()
         if path.is_file() and path.suffix == '.md' and path.name.casefold() != root_name),
        key=lambda path: path.as_posix(),
    )


def _pinned_feature_paths(catalog_dir: Path) -> List[Path]:
    """Pinned feature files in subdirectories (old layout only).

    The consolidated layout keeps every detail file directly in the catalog
    folder, so a converted package has no pinned files in subdirectories.
    """
    if not catalog_dir.exists() or _is_consolidated_layout(catalog_dir):
        return []
    resolved_catalog = catalog_dir.resolve()
    root_name = ROOT_CATALOG_FILENAME.casefold()
    paths = []
    for path in sorted(catalog_dir.rglob('*.md')):
        resolved = path.resolve()
        if resolved.name.casefold() == root_name:
            continue
        if resolved.parent == resolved_catalog:
            continue
        paths.append(resolved)
    return paths


def _parse_category_document(path: Path) -> _CategoryDocument:
    resolved = path.resolve()
    text = resolved.read_text(encoding='utf-8')
    lines = text.splitlines()
    headings = list(_iter_headings_with_slugs(text))
    document = _CategoryDocument(
        path=resolved,
        heading_slugs={item[5] for item in headings},
        byte_size=len(text.encode('utf-8')),
    )
    seen_bases: Set[str] = set()
    for index, heading in enumerate(headings):
        level, raw_title, line_number, line_index, base_slug, slug = heading
        if level != 2:
            continue
        if base_slug in seen_bases:
            document.duplicate_slugs.append((line_number, _clean_heading_title(raw_title), base_slug))
        else:
            seen_bases.add(base_slug)
        end = len(lines)
        for later in headings[index + 1:]:
            if later[0] <= 2:
                end = later[3]
                break
        document.features.append(Feature(
            title=_clean_heading_title(raw_title),
            description=None,
            text='\n'.join(lines[line_index:end]),
            file=resolved,
            line=line_number,
            home='category',
            level=2,
            slug=slug,
        ))
    return document


def _category_documents(catalog_dir: Path) -> List[_CategoryDocument]:
    return [_parse_category_document(path) for path in _direct_category_file_paths(catalog_dir)]


def iter_features(
    catalog_dir: Path,
    root_catalog_path: Optional[Path] = None,
) -> Iterator[Feature]:
    """Yield every feature detail section of a catalog, in the flat or the old layout."""
    catalog_dir = Path(catalog_dir)
    if not catalog_dir.exists():
        return
    resolved_root = root_catalog_path.resolve() if root_catalog_path is not None else _default_root_catalog(catalog_dir)
    for document in _category_documents(catalog_dir):
        if document.features:
            yield from document.features
        elif resolved_root is None:
            text = document.path.read_text(encoding='utf-8')
            fields = _frontmatter_fields(text)
            yield Feature(
                title=fields.get('title', ''),
                description=fields.get('description'),
                text=text,
                file=document.path,
                line=1,
                home='pinned',
                level=2,
            )
    for pinned in _pinned_feature_paths(catalog_dir):
        text = pinned.read_text(encoding='utf-8')
        fields = _frontmatter_fields(text)
        yield Feature(
            title=fields.get('title', ''),
            description=fields.get('description'),
            text=text,
            file=pinned,
            line=1,
            home='pinned',
            level=2,
        )

def _is_category_feature_file(path: Path, catalog_dir: Path) -> bool:
    resolved = path.resolve()
    if resolved.parent != catalog_dir.resolve():
        return False
    if resolved.name.casefold() == ROOT_CATALOG_FILENAME.casefold() or not resolved.exists():
        return False
    return any(level == 2 for level, _title, _line, _index in _iter_headings(resolved.read_text(encoding='utf-8')))


def _match_category_feature_links(
    package_name: str,
    root_catalog_path: Path,
    root_entries: Sequence[_RootEntry],
    documents: Sequence[_CategoryDocument],
) -> Tuple[Dict[Tuple[str, str], List[_RootEntry]], List[Dict[str, Any]]]:
    links_by_feature: Dict[Tuple[str, str], List[_RootEntry]] = {}
    violations: List[Dict[str, Any]] = []
    documents_by_key = {_path_key(document.path): document for document in documents}
    for entry in root_entries:
        for file_part, fragment in entry.link_refs:
            target = (root_catalog_path.parent / file_part).resolve()
            key = _path_key(target)
            document = documents_by_key.get(key)
            if document is None:
                continue
            if not fragment:
                continue
            if fragment not in document.heading_slugs:
                violations.append({
                    'type': 'missing_feature_anchor',
                    'package': package_name,
                    'leaf': str(document.path),
                    'line': entry.line,
                    'slug': fragment,
                    'message': (
                        f'{package_name}/{document.path.name}:{entry.line}: root entry '
                        f'{entry.title!r} links to missing heading anchor #{fragment}'
                    ),
                })
                continue
            links_by_feature.setdefault((key, fragment), []).append(entry)
    return links_by_feature, violations


def check_category_file_structure(
    package_name: str,
    documents: Sequence[_CategoryDocument],
) -> List[Dict[str, Any]]:
    """Reject a category file with no H2 feature, duplicate slugs, or excessive size."""
    violations: List[Dict[str, Any]] = []
    for document in documents:
        if not document.features:
            violations.append({
                'type': 'empty_category_file',
                'package': package_name,
                'leaf': str(document.path),
                'message': f'{package_name}/{document.path.name}: category file has no H2 feature section',
            })
        for line_number, title, base_slug in document.duplicate_slugs:
            violations.append({
                'type': 'duplicate_feature_slug',
                'package': package_name,
                'leaf': str(document.path),
                'line': line_number,
                'message': (
                    f'{package_name}/{document.path.name}:{line_number}: '
                    f'feature {title!r} repeats slug {base_slug!r} in the same file'
                ),
            })
        if document.byte_size > CATEGORY_FILE_MAX_BYTES:
            violations.append({
                'type': 'category_file_too_large',
                'package': package_name,
                'leaf': str(document.path),
                'message': (
                    f'{package_name}/{document.path.name}: category file is '
                    f'{document.byte_size} bytes, over the {CATEGORY_FILE_MAX_BYTES} byte limit'
                ),
            })
    return violations


def check_category_root_matching(
    package_name: str,
    root_catalog_path: Path,
    documents: Sequence[_CategoryDocument],
) -> List[Dict[str, Any]]:
    """Require every category-file H2 to be linked by exactly one row of the index.

    Every root link with a fragment must hit a real heading slug in the target
    category file. The name in a row is always a link, to a feature section or to
    another document that exists.
    """
    violations: List[Dict[str, Any]] = []
    root_entries = _iter_root_entries(root_catalog_path)
    links_by_feature, link_violations = _match_category_feature_links(
        package_name, root_catalog_path, root_entries, documents,
    )
    violations.extend(link_violations)

    for document in documents:
        for feature in document.features:
            key = (_path_key(document.path), feature.slug or '')
            matching_entries = links_by_feature.get(key, [])
            if len(matching_entries) == 0:
                violations.append({
                    'type': 'unlinked_category_feature',
                    'package': package_name,
                    'leaf': str(document.path),
                    'line': feature.line,
                    'message': (
                        f'{package_name}/{document.path.name}:{feature.line}: '
                        f'feature {feature.title!r} is not linked from any root entry'
                    ),
                })
            elif len(matching_entries) > 1:
                lines = ', '.join(str(entry.line) for entry in matching_entries)
                violations.append({
                    'type': 'multiply_linked_category_feature',
                    'package': package_name,
                    'leaf': str(document.path),
                    'line': feature.line,
                    'message': (
                        f'{package_name}/{document.path.name}:{feature.line}: '
                        f'feature {feature.title!r} is linked by {len(matching_entries)} '
                        f'root entries (lines {lines})'
                    ),
                })
            else:
                entry = matching_entries[0]
                if entry.title != feature.title:
                    violations.append({
                        'type': 'category_title_mismatch',
                        'package': package_name,
                        'leaf': str(document.path),
                        'line': feature.line,
                        'expected': entry.title,
                        'actual': feature.title,
                        'message': (
                            f'{package_name}/{document.path.name}:{feature.line}: '
                            f'H2 title {feature.title!r} does not match index row {entry.title!r}'
                        ),
                    })

    for entry in root_entries:
        if any((root_catalog_path.parent / file_part).is_file() for file_part, _fragment in entry.link_refs):
            continue
        violations.append({
            'type': 'unlinked_root_entry',
            'package': package_name,
            'leaf': str(root_catalog_path),
            'line': entry.line,
            'message': (
                f'{package_name}/{root_catalog_path.name}:{entry.line}: '
                f'the name {entry.title!r} links to no existing file'
            ),
        })

    return violations


def check_phantom_rows(package_name: str, root_catalog_path: Path) -> List[Dict[str, Any]]:
    """Reject root-table rows that mention markdown targets without linking them."""
    violations: List[Dict[str, Any]] = []
    for line_number, line in enumerate(root_catalog_path.read_text(encoding='utf-8').splitlines(), start=1):
        if '|' not in line or line.lstrip().startswith('|---'):
            continue
        without_links = FULL_MD_LINK_RE.sub('', line)
        for raw_path in MD_PATH_TOKEN_RE.findall(without_links):
            violations.append({
                'type': 'phantom_root_row',
                'package': package_name,
                'path': raw_path,
                'line': line_number,
                'message': f'{package_name}/{root_catalog_path.name}:{line_number}: root table names {raw_path} as plain text instead of a markdown link',
            })
    return violations


# A cited path can be absent from a checkout and still be correct: a committed symlink
# whose target is a build output, or a gitignored runtime file that can never be
# committed. The exemption is deliberately narrow, so a broken link, a typo under an
# ignored directory, and machine-local excludes all stay reported rather than hidden.
_PATH_PRESENT = 'present'
_PATH_IGNORED_ABSENT = 'ignored_absent'
_PATH_MISSING = 'missing'


def _classify_cited_path(repo_root: Path, candidate: Path) -> str:
    """Classify a cited path as _PATH_PRESENT, _PATH_IGNORED_ABSENT or _PATH_MISSING.

    A path that exists is present. A dangling symlink is present only when its
    resolved target is ignored by the repository's own rules, because a committed
    link to a build output is expected while a genuinely broken link is not. An
    absent path those rules match is ignored-absent, so callers can surface a note
    instead of a silent pass and typos stay visible.

    The ignore query disables core.excludesFile and accepts a match only when the
    reported source is a .gitignore inside the repository, so .git/info/exclude and
    the user's global excludes never change the verdict. Any git failure (binary
    missing, not a repository, unparseable output) means not ignored, which keeps
    behavior outside a git checkout unchanged.
    """
    if os.path.lexists(candidate):
        if os.path.exists(candidate):
            return _PATH_PRESENT
        # The link itself exists, so probe the target the link resolves to.
        probe = Path(os.path.realpath(candidate))
    else:
        probe = candidate

    relative = os.path.relpath(probe, repo_root)
    if relative == os.pardir or relative.startswith(os.pardir + os.sep):
        return _PATH_MISSING
    git_excludes = ['git', '-C', str(repo_root), '-c', 'core.excludesFile=/dev/null', 'check-ignore']
    try:
        ignored = subprocess.run(
            [*git_excludes, '-q', '--', relative],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        # -q decides ignored or not. -v, which names the deciding rule, also exits 0
        # for a path a negated pattern un-ignores, so it never decides on its own.
        verbose = subprocess.run(
            [*git_excludes, '-v', '--', relative],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )
    except OSError:
        return _PATH_MISSING
    if ignored.returncode != 0 or verbose.returncode != 0:
        return _PATH_MISSING
    for line in verbose.stdout.decode('utf-8', errors='replace').splitlines():
        source_match = re.match(r'^(.+?):\d+:(.*)$', line.partition('\t')[0])
        if source_match is None:
            return _PATH_MISSING
        source = Path(source_match.group(1))
        pattern = source_match.group(2)
        source_path = source if source.is_absolute() else repo_root / source
        if (not pattern.startswith('!')
                and source.name == '.gitignore'
                and _is_relative_to(source_path, repo_root)):
            return _PATH_PRESENT if os.path.lexists(candidate) else _PATH_IGNORED_ABSENT
    return _PATH_MISSING


def check_prose_paths(
    package_name: str,
    catalog_dir: Path,
    repo_root: Path,
    root_catalog_path: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    """Check repo-relative paths and reject measurement snapshots in catalog prose."""
    violations: List[Dict[str, Any]] = []
    documents = [root_catalog_path] if root_catalog_path is not None else []
    documents += list(_iter_leaf_files(catalog_dir))
    repo_root = repo_root.resolve()
    for document in documents:
        if document is None or not document.exists():
            continue
        text = document.read_text(encoding='utf-8')
        for line_number, line in _iter_prose_lines(text):
            for raw_path in REPO_PATH_TOKEN_RE.findall(line):
                path = _trim_path_token(raw_path)
                resolved = (repo_root / path).resolve()
                if not _is_relative_to(resolved, repo_root):
                    violations.append({
                        'type': 'prose_path_outside_repo',
                        'package': package_name,
                        'leaf': str(document),
                        'line': line_number,
                        'path': path,
                        'message': f'{package_name}/{document.name}:{line_number}: prose path escapes the repository: {path}',
                    })
                else:
                    status = _classify_cited_path(repo_root, repo_root / path)
                    if status == _PATH_IGNORED_ABSENT:
                        violations.append({
                            'type': 'ignored_path_absent',
                            'package': package_name,
                            'leaf': str(document),
                            'line': line_number,
                            'path': path,
                            'message': f'{package_name}/{document.name}:{line_number}: prose path is absent and ignored by a repository .gitignore: {path}',
                        })
                    elif status == _PATH_MISSING:
                        violations.append({
                            'type': 'missing_prose_path',
                            'package': package_name,
                            'leaf': str(document),
                            'line': line_number,
                            'path': path,
                            'message': f'{package_name}/{document.name}:{line_number}: prose path does not exist on disk: {path}',
                        })
            if VOLATILE_SNAPSHOT_RE.search(line):
                violations.append({
                    'type': 'volatile_measurement_snapshot',
                    'package': package_name,
                    'leaf': str(document),
                    'line': line_number,
                    'message': f'{package_name}/{document.name}:{line_number}: prose contains a volatile measurement snapshot; derive structural rosters instead',
                })
    return violations


# ───────────────────────────────────────────────────────────────
# 5. CHECK (b): SOURCE FILES PATH EXISTENCE
# ───────────────────────────────────────────────────────────────


# Cells outside this allowlist are ambiguous (skill-root-relative shorthand, mixed
# conventions across older catalogs) rather than clearly repo-root-relative, so they are
# left unchecked instead of risking a false positive this script cannot substantiate.
REPO_RELATIVE_PREFIXES = ('.skilled/', '.opencode/', '.claude/', '.codex/')

# A trailing `:123` or `:123-145` line-range locator (a real, documented citation style
# in this corpus) is not part of the filesystem path and must be stripped before the
# existence check, or every line-anchored citation false-positives as missing.
LINE_RANGE_SUFFIX_RE = re.compile(r':\d+(?:-\d+)?$')


def _looks_like_bare_path(text: str) -> bool:
    if not text or ' ' in text or '\n' in text or '[' in text or ']' in text or '*' in text:
        return False
    return '/' in text or BARE_PATH_HINT_RE.search(text) is not None


def _extract_checkable_path(file_cell: str) -> Optional[Tuple[str, str]]:
    """Return (kind, path) for a File cell, or None when nothing checkable is present.

    kind is 'repo-relative' (resolve against repo_root — only for a recognized
    top-level-dir prefix; see REPO_RELATIVE_PREFIXES) or 'doc-relative' (resolve against
    the leaf file's own directory — a prose cell carrying an embedded markdown link,
    e.g. a playbook scenario reference). Placeholder em-dashes, un-filled template rows,
    glob patterns (`*`), and paths with no recognized base all return None: best-effort,
    not exhaustive — an unresolved cell is a coverage gap, never a false violation.
    """
    text = file_cell.strip()
    inner = text[1:-1].strip() if text.startswith('`') and text.endswith('`') and len(text) >= 2 else text
    if not inner or inner.strip('.,;: ') in DASH_VALUES or '{' in inner:
        return None
    link = MD_LINK_RE.search(inner)
    if link:
        return ('doc-relative', link.group(1))
    if _looks_like_bare_path(inner) and inner.startswith(REPO_RELATIVE_PREFIXES):
        return ('repo-relative', inner)
    return None


def check_source_file_paths(package_name: str, catalog_dir: Path, repo_root: Path) -> List[Dict[str, Any]]:
    """Check every feature section's File-table paths exist on disk."""
    violations: List[Dict[str, Any]] = []
    repo_root = repo_root.resolve()
    for feature in iter_features(catalog_dir):
        for file_cell, _col2, _col3, section_line in _iter_file_column_rows_with_lines(feature.text, min_cells=2):
            checkable = _extract_checkable_path(file_cell)
            if checkable is None:
                continue
            kind, raw_path = checkable
            check_path = LINE_RANGE_SUFFIX_RE.sub('', raw_path)
            base = repo_root if kind == 'repo-relative' else feature.file.parent
            status = _classify_cited_path(repo_root, base / check_path)
            if status != _PATH_PRESENT:
                line_number = feature.line + section_line - 1
                leaf_resolved = feature.file.resolve()
                leaf_label = (
                    str(leaf_resolved.relative_to(repo_root))
                    if _is_relative_to(leaf_resolved, repo_root)
                    else str(leaf_resolved)
                )
                if status == _PATH_IGNORED_ABSENT:
                    violations.append({
                        'type': 'ignored_path_absent',
                        'package': package_name,
                        'leaf': leaf_label,
                        'line': line_number,
                        'path': raw_path,
                        'message': f"{package_name}/{feature.file.name}:{line_number}: SOURCE FILES path is absent and ignored by a repository .gitignore: {raw_path}",
                    })
                else:
                    violations.append({
                        'type': 'missing_source_path',
                        'package': package_name,
                        'leaf': leaf_label,
                        'line': line_number,
                        'path': raw_path,
                        'message': f"{package_name}/{feature.file.name}:{line_number}: SOURCE FILES path does not exist on disk: {raw_path}",
                    })
    return violations


def _is_relative_to(path: Path, base: Path) -> bool:
    try:
        path.resolve().relative_to(base.resolve())
        return True
    except ValueError:
        return False


# ───────────────────────────────────────────────────────────────
# 6. CHECK (c): TYPE-COLUMN TAXONOMY CONFORMANCE (reuses validate_document.py)
# ───────────────────────────────────────────────────────────────


def check_taxonomy(package_name: str, catalog_dir: Path, rules: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Check the Type values of every Source table against the taxonomy."""
    violations: List[Dict[str, Any]] = []
    if not _is_consolidated_layout(catalog_dir):
        return violations
    doc_type_rules = rules.get('documentTypes', {}).get('feature_catalog', {})
    for feature in iter_features(catalog_dir):
        for err in validate_feature_catalog_table(feature.text, doc_type_rules):
            if err.get('type') != 'off_taxonomy_validation_type':
                continue  # placeholder_validation_row is validate_document.py's own single-file gate
            line_number = feature.line + (err.get('line') or 1) - 1
            violations.append({
                'type': 'off_taxonomy_validation_type',
                'package': package_name,
                'leaf': feature.file.name,
                'line': line_number,
                'message': f"{package_name}/{feature.file.name}:{line_number}: {err.get('message')}",
            })
    return violations


# ───────────────────────────────────────────────────────────────
# 7. CHECK (f): CATALOG ENTRY PARITY
# ───────────────────────────────────────────────────────────────


def check_root_leaf_parity(
    package_name: str,
    catalog_dir: Path,
    root_catalog_path: Path,
) -> List[Dict[str, Any]]:
    """Require H3 entry titles and normalized descriptions to match their leaves."""
    violations: List[Dict[str, Any]] = []
    leaves = {_path_key(leaf): leaf for leaf in _iter_leaf_files(catalog_dir)}
    for root_title, target, root_description in _root_h3_entries(root_catalog_path, catalog_dir):
        leaf = leaves.get(_path_key(target), target)
        fields = _frontmatter_fields(leaf.read_text(encoding='utf-8')) if leaf.exists() else {}
        leaf_title = fields.get('title')
        if leaf_title is None:
            violations.append({
                'type': 'missing_leaf_title',
                'package': package_name,
                'leaf': str(leaf),
                'message': f'{package_name}/{leaf.name}: leaf frontmatter has no title for root entry {root_title!r}',
            })
        elif leaf_title != root_title:
            violations.append({
                'type': 'root_leaf_title_mismatch',
                'package': package_name,
                'leaf': str(leaf),
                'expected': root_title,
                'actual': leaf_title,
                'message': f'{package_name}/{leaf.name}: leaf title {leaf_title!r} does not match root H3 {root_title!r}',
            })

        if root_description is None:
            continue
        leaf_description = fields.get('description')
        if leaf_description is None:
            violations.append({
                'type': 'missing_leaf_description',
                'package': package_name,
                'leaf': str(leaf),
                'message': f'{package_name}/{leaf.name}: leaf frontmatter has no description for root entry {root_title!r}',
            })
        elif _normalized_description(leaf_description) != _normalized_description(root_description):
            violations.append({
                'type': 'root_leaf_description_mismatch',
                'package': package_name,
                'leaf': str(leaf),
                'expected': root_description,
                'actual': leaf_description,
                'message': f'{package_name}/{leaf.name}: normalized leaf description does not match root H3 {root_title!r}',
            })
    return violations


# ───────────────────────────────────────────────────────────────
# 8. CHECK (f): PACKET HISTORY AND SHIPPED LABELS
# ───────────────────────────────────────────────────────────────


def check_packet_history(package_name: str, catalog_dir: Path) -> List[Dict[str, Any]]:
    """Reject packet-history metadata in every feature section."""
    violations: List[Dict[str, Any]] = []
    for feature in iter_features(catalog_dir):
        for section_line, line in enumerate(feature.text.splitlines(), start=1):
            if not PACKET_HISTORY_RE.search(line):
                continue
            line_number = feature.line + section_line - 1
            violations.append({
                'type': 'packet_history_metadata',
                'package': package_name,
                'leaf': str(feature.file),
                'line': line_number,
                'message': f'{package_name}/{feature.file.name}:{line_number}: packet-history metadata is not allowed in a feature catalog',
            })
    return violations


def _feature_implementation_rows(feature: Feature) -> List[Tuple[str, str, str]]:
    """Return the implementation rows of one feature: its Source rows without tests, or the
    Implementation table of a feature file in the old layout."""
    if feature.home == 'category':
        return [row for row in _source_rows(feature) if row[1] not in TEST_TYPES]
    expected_level = feature.level + 1
    prefix = '#' * expected_level
    match = re.search(rf'^{re.escape(prefix)}\s+Implementation\s*$', feature.text, re.MULTILINE)
    if match is None:
        return []
    section = feature.text[match.end():]
    next_heading = re.search(rf'^#{{1,{expected_level}}}\s+', section, re.MULTILINE)
    if next_heading:
        section = section[:next_heading.start()]
    return list(_iter_file_column_rows(section))


def _has_populated_implementation_table(feature: Feature) -> bool:
    for file_cell, _layer, _role in _feature_implementation_rows(feature):
        value = file_cell.strip().strip('`')
        if value and value not in DASH_VALUES and '{' not in value:
            return True
    return False


def check_shipped_labels(package_name: str, catalog_dir: Path) -> List[Dict[str, Any]]:
    """Judge each feature section's shipped label against its own Implementation table."""
    violations: List[Dict[str, Any]] = []
    for feature in iter_features(catalog_dir):
        populated = _has_populated_implementation_table(feature)
        unshipped = bool(UNSHIPPED_LABEL_RE.search(feature.text))
        shipped = bool(SHIPPED_LABEL_RE.search(feature.text))
        if populated and unshipped:
            violations.append({
                'type': 'unshipped_with_source_files',
                'package': package_name,
                'leaf': str(feature.file),
                'line': feature.line,
                'message': f'{package_name}/{feature.file.name}: feature {feature.title!r} is labeled unshipped but has populated implementation source files',
            })
        if shipped and not populated:
            violations.append({
                'type': 'shipped_without_source_files',
                'package': package_name,
                'leaf': str(feature.file),
                'line': feature.line,
                'message': f'{package_name}/{feature.file.name}: feature {feature.title!r} is labeled shipped but its implementation source table is empty or stub-only',
            })
    return violations


# ───────────────────────────────────────────────────────────────
# 9. CHECK (e): READING LAYOUT
# ───────────────────────────────────────────────────────────────


def _feature_parts(feature: Feature) -> List[Tuple[str, str, int]]:
    """Split a feature into (heading, text, line offset). The opening has an empty heading."""
    lines = feature.text.splitlines()
    marks = [(1, '')] + [(index + 1, title) for level, title, _line, index in _iter_headings(feature.text) if level == 3]
    ends = [start - 1 for start, _title in marks[1:]] + [len(lines)]
    return [(title, '\n'.join(lines[start:end]), start) for (start, title), end in zip(marks, ends)]


def _source_rows(feature: Feature) -> List[Tuple[str, str, str]]:
    return [row for title, text, _offset in _feature_parts(feature) if title == 'Source' for row in _iter_file_column_rows(text)]


def _prose_blocks(text: str) -> Iterator[str]:
    """Yield each paragraph and each list item outside code fences and tables."""
    prose = re.sub(r'^(`{3,}|~{3,}).*?^\1\s*$', '', text, flags=re.MULTILINE | re.DOTALL)
    for block in re.split(r'\n\s*\n|\n(?=\s*(?:[-*+]|\d+\w?[.)])\s)', prose):
        if block.strip() and not block.lstrip().startswith(('|', '#', '---')):
            yield block


def _test_file_exists(file_cell: str, catalog_dir: Path, repo_root: Path) -> bool:
    """True when a Test or Playbook row names one file that exists, from the repository, the package or a link."""
    link = MD_LINK_RE.search(file_cell)
    raw = link.group(1) if link else file_cell.strip().strip('`')
    path = LINE_RANGE_SUFFIX_RE.sub('', raw.partition('#')[0])
    if path.startswith('specs/') and not (repo_root / 'specs').is_dir():
        return True  # A checkout may leave out specs/, and then it cannot tell whether the file exists.
    package = catalog_dir.parent.parent if catalog_dir.parent.name == 'references' else catalog_dir.parent
    bases = [catalog_dir] if link else [repo_root, package, catalog_dir]
    return bool(path) and any((base / path).is_file() for base in bases)


def check_index_layout(package_name: str, root_catalog_path: Path) -> List[Dict[str, Any]]:
    """Require a category table that is right, and one table of short summaries per category."""
    found: List[Tuple[str, int, str]] = []
    entries = _iter_root_entries(root_catalog_path)
    rows = {cells[0]: cells for section, _line, cells in _index_tables(root_catalog_path)
            if section.casefold() == 'overview' and len(cells) == 3}
    for level, raw, line, _index, _base, slug in _iter_headings_with_slugs(root_catalog_path.read_text(encoding='utf-8')):
        title = _clean_heading_title(raw)
        if level != 2 or title.casefold() in INDEX_TEXT_SECTIONS:
            continue
        own = [entry for entry in entries if entry.category == title]
        if not own:
            found.append(('index_without_table', line, f'category {title!r} has no table of features'))
            continue
        if title == title.upper() and len(re.findall(r'[A-Z]', title)) > 4:
            found.append(('heading_in_capitals', line, f'write {title!r} in normal case'))
        files = {file_part for entry in own for file_part, fragment in entry.link_refs if fragment and '/' not in file_part}
        row = rows.get(f'[{raw}](#{slug})')
        if row is None or row[1] != str(len(own)) or {part for part, _ in _extract_md_link_refs(row[2])} != files:
            found.append(('category_table', line, f'the overview table needs the row [{raw}](#{slug}) with '
                          f'{len(own)} features and {", ".join(sorted(files)) or "no file"}'))
    for entry in entries:
        visible = re.sub(r'\]\([^)]*\)', '', entry.summary).replace('[', '').replace('`', '').strip()
        if not visible or len(visible) > SUMMARY_MAX_CHARS or re.search(r'[.!?]\s+[A-Z]', visible):
            found.append(('summary_shape', entry.line, f'the summary of {entry.title!r} is not one sentence of at most '
                          f'{SUMMARY_MAX_CHARS} characters ({len(visible)})'))
    return [{'type': kind, 'package': package_name, 'leaf': str(root_catalog_path), 'line': line,
             'message': f'{package_name}/{root_catalog_path.name}:{line}: {message}'} for kind, line, message in found]


def check_detail_layout(
    package_name: str,
    catalog_dir: Path,
    root_catalog_path: Path,
    documents: Sequence[_CategoryDocument],
    repo_root: Path,
) -> List[Dict[str, Any]]:
    """Require the link back, the feature list and the same parts in every feature section."""
    violations: List[Dict[str, Any]] = []
    summaries = {(file_part, fragment): entry.summary
                 for entry in _iter_root_entries(root_catalog_path) for file_part, fragment in entry.link_refs}

    for document in documents:
        found: List[Tuple[str, int, str]] = []
        text = document.path.read_text(encoding='utf-8')
        before = text.partition('\n## ')[0]
        targets = set(MD_LINK_RE.findall(before))
        missing = [target for target in [root_catalog_path.name] + [f'#{feature.slug}' for feature in document.features]
                   if target not in targets]
        if missing:
            found.append(('detail_navigation', 1, f'the text above the first feature lacks links to {", ".join(missing[:3])}'))
        for feature in document.features:
            parts = _feature_parts(feature)
            titles = [title for title, _text, _offset in parts[1:]]
            if 'Source' not in titles or titles != [part for part in FEATURE_PARTS if part in titles]:
                found.append(('feature_sections', feature.line, f'{feature.title!r} has the parts {titles}, '
                              f'allowed are {", ".join(FEATURE_PARTS)} in this order, and Source is required'))
            opening = parts[0][1].strip().strip('-').strip()
            summary = _normalized_description(summaries.get((document.path.name, feature.slug or ''), ''))
            if not opening:
                found.append(('feature_opening', feature.line, f'{feature.title!r} has no opening text'))
            elif summary and summary in _normalized_description(opening):
                found.append(('repeated_summary', feature.line, f'{feature.title!r} opens with the index sentence'))
            for title, part, offset in parts:
                if title in ('Source', 'Related'):
                    continue
                longest = max((len(block.split()) for block in _prose_blocks(part)), default=0)
                if longest > PARAGRAPH_MAX_WORDS:
                    found.append(('long_paragraph', feature.line + offset, f'{feature.title!r} has a paragraph of '
                                  f'{longest} words, the limit is {PARAGRAPH_MAX_WORDS}'))
            tests = [row for row in _source_rows(feature) if row[1] in TEST_TYPES]
            source = next((part for title, part, _offset in parts if title == 'Source'), '')
            if not tests and not NO_TEST_LINE_RE.search(source):
                found.append(('missing_test', feature.line, f'{feature.title!r} names no test, add one or the line "No test."'))
            for file_cell, kind, _role in tests:
                if not _test_file_exists(file_cell, catalog_dir, repo_root):
                    found.append(('test_path', feature.line, f'{feature.title!r} names no existing file in the {kind} row {file_cell}'))
        for line, content in _iter_prose_lines(text):
            for label in re.findall(r'\[([^\]]+)\]\([^)]+\)', content):
                if re.fullmatch(r'`?[\w./-]+\.md(?:#[\w-]+)?`?', label):
                    found.append(('file_name_as_link_text', line, f'name the subject in the link text, not {label}'))
        violations.extend({
            'type': kind, 'package': package_name, 'leaf': str(document.path), 'line': line,
            'message': f'{package_name}/{document.path.name}:{line}: {message}',
        } for kind, line, message in found)
    return violations


# ───────────────────────────────────────────────────────────────
# 10. CHECK (d): SK-DOC WORKFLOW-MODE SET PARITY
# ───────────────────────────────────────────────────────────────


def _parse_workflow_mode_inventory(text: str) -> Optional[List[str]]:
    """Extract inline-code keys from the declared workflowMode inventory sentence."""
    match = WORKFLOW_MODE_INVENTORY_RE.search(text)
    if match is None:
        return None
    return re.findall(r'`([^`]+)`', match.group(1))


def check_workflow_mode_parity(skills_root: Path) -> List[Dict[str, Any]]:
    """Require the sk-doc catalog inventory to equal the registry workflowMode set."""
    sk_doc_root = skills_root / SK_DOC_NAME
    if not sk_doc_root.exists():
        return []

    registry_path = sk_doc_root / 'mode-registry.json'
    if not registry_path.exists():
        return [{
            'type': 'missing_workflow_mode_registry',
            'package': SK_DOC_NAME,
            'path': str(registry_path.relative_to(skills_root)),
            'message': f'{SK_DOC_NAME}: workflowMode registry does not exist: {registry_path}',
        }]

    try:
        registry = json.loads(registry_path.read_text(encoding='utf-8'))
    except (OSError, json.JSONDecodeError) as exc:
        return [{
            'type': 'invalid_workflow_mode_registry',
            'package': SK_DOC_NAME,
            'path': str(registry_path.relative_to(skills_root)),
            'message': f'{SK_DOC_NAME}: cannot read workflowMode registry: {exc}',
        }]

    registry_keys = {
        mode['workflowMode']
        for mode in registry.get('modes', [])
        if isinstance(mode, dict) and isinstance(mode.get('workflowMode'), str)
    }
    if not registry_keys:
        return [{
            'type': 'empty_workflow_mode_registry',
            'package': SK_DOC_NAME,
            'path': str(registry_path.relative_to(skills_root)),
            'message': f'{SK_DOC_NAME}: workflowMode registry contains no keys',
        }]

    violations: List[Dict[str, Any]] = []
    for inventory_name, relative_path in WORKFLOW_MODE_INVENTORY_PATHS.items():
        inventory_path = sk_doc_root / relative_path
        if not inventory_path.exists():
            violations.append({
                'type': 'missing_workflow_mode_inventory',
                'package': SK_DOC_NAME,
                'path': str(inventory_path.relative_to(skills_root)),
                'message': f'{SK_DOC_NAME} {inventory_name}: inventory page does not exist: {inventory_path}',
            })
            continue

        try:
            inventory_keys = _parse_workflow_mode_inventory(inventory_path.read_text(encoding='utf-8'))
        except OSError as exc:
            violations.append({
                'type': 'unreadable_workflow_mode_inventory',
                'package': SK_DOC_NAME,
                'path': str(inventory_path.relative_to(skills_root)),
                'message': f'{SK_DOC_NAME} {inventory_name}: cannot read inventory page: {exc}',
            })
            continue

        if inventory_keys is None:
            violations.append({
                'type': 'unparseable_workflow_mode_inventory',
                'package': SK_DOC_NAME,
                'path': str(inventory_path.relative_to(skills_root)),
                'message': f'{SK_DOC_NAME} {inventory_name}: workflowMode inventory sentence was not found',
            })
            continue

        inventory_key_set = set(inventory_keys)
        if inventory_key_set == registry_keys:
            continue

        missing_keys = sorted(registry_keys - inventory_key_set)
        extra_keys = sorted(inventory_key_set - registry_keys)
        violations.append({
            'type': 'workflow_mode_inventory_mismatch',
            'package': SK_DOC_NAME,
            'path': str(inventory_path.relative_to(skills_root)),
            'missing': missing_keys,
            'extra': extra_keys,
            'message': (
                f'{SK_DOC_NAME} {inventory_name}: workflowMode inventory differs from mode-registry.json '
                f'(missing: {missing_keys or "none"}; extra: {extra_keys or "none"})'
            ),
        })

    return violations


# ───────────────────────────────────────────────────────────────
# 11. ORCHESTRATION
# ───────────────────────────────────────────────────────────────


# Notes are informational findings: they are printed, but they never count toward a
# package's verdict tier or the exit code.
NOTE_VIOLATION_TYPES = frozenset({'ignored_path_absent'})


def _apply_severity(violations: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    for violation in violations:
        if violation.get('type') in NOTE_VIOLATION_TYPES:
            violation['severity'] = 'note'
        else:
            violation['severity'] = 'fail'
    return violations


def check_mixed_layout(package_name: str, catalog_dir: Path) -> List[Dict[str, Any]]:
    """Reject a feature-catalog/ folder that mixes old and flat layouts."""
    if _catalog_layout(catalog_dir) != 'mixed':
        return []
    return [{
        'type': 'mixed_catalog_layout',
        'package': package_name,
        'path': str(catalog_dir),
        'message': (
            f'{package_name}: feature-catalog/ mixes category subfolders with '
            f'category files beside the root index; pick one layout'
        ),
    }]


def check_detail_names(package_name: str, catalog_dir: Path) -> List[Dict[str, Any]]:
    """Require features.md for a single detail file and features--<subject>.md for each of several."""
    if _catalog_layout(catalog_dir) != 'flat':
        return []
    paths = _direct_category_file_paths(catalog_dir)
    if len(paths) == 1:
        wrong = [path for path in paths if path.name != SINGLE_DETAIL_NAME]
        rule = f'the only detail file is named {SINGLE_DETAIL_NAME}'
    else:
        wrong = [path for path in paths if not SUBJECT_DETAIL_NAME.fullmatch(path.name)]
        rule = 'with more than one detail file, each is named features--<subject>.md in kebab-case'
    return [{
        'type': 'detail_file_name',
        'package': package_name,
        'path': str(path),
        'message': f'{package_name}/{path.name}: {rule}',
    } for path in wrong]


def check_loose_catalogs(skills_root: Path, package_ids: Set[str]) -> List[Dict[str, Any]]:
    """Reject a catalog that stands in references/ without its own subfolder."""
    violations = []
    for index in find_loose_catalogs(skills_root):
        package = index.parent.parent.relative_to(skills_root).as_posix()
        if package_ids and package not in package_ids:
            continue
        violations.append({
            'type': 'loose_catalog',
            'package': package,
            'path': str(index),
            'message': f'{package}: the catalog stands in references/ itself, move it to references/{CATALOG_DIRNAME}/',
        })
    return violations


def run_all_checks(
    skills_root: Path,
    repo_root: Path,
    rules: Dict[str, Any],
    package_ids: Optional[Sequence[str]] = None,
) -> List[Dict[str, Any]]:
    """Run every package-level check over the discovered catalogs and return all violations."""
    all_packages = expected_root_packages(skills_root)
    selected_ids = set(package_ids or ())
    packages = [pkg for pkg in all_packages if not selected_ids or pkg['name'] in selected_ids]
    violations: List[Dict[str, Any]] = []
    if not selected_ids or SK_DOC_NAME in selected_ids:
        violations.extend(check_workflow_mode_parity(skills_root))
    if not selected_ids:
        violations.extend(check_discovery_coverage(skills_root, all_packages))
    violations.extend(check_loose_catalogs(skills_root, selected_ids))
    violations.extend(check_root_catalog_bijection(skills_root, packages))
    for pkg in packages:
        catalog_dir = Path(pkg['catalog_dir'])
        violations.extend(check_mixed_layout(pkg['name'], catalog_dir))
        violations.extend(check_detail_names(pkg['name'], catalog_dir))
        roots = _root_catalog_candidates(catalog_dir) if catalog_dir.exists() else []
        root_catalog = roots[0] if roots else None
        if root_catalog is not None:
            if not _is_consolidated_layout(catalog_dir):
                violations.extend(check_phantom_rows(pkg['name'], root_catalog))
            violations.extend(check_prose_paths(pkg['name'], catalog_dir, repo_root, root_catalog))
            violations.extend(check_root_leaf_parity(pkg['name'], catalog_dir, root_catalog))
            documents = _category_documents(catalog_dir)
            if documents:
                violations.extend(check_category_file_structure(pkg['name'], documents))
                violations.extend(check_category_root_matching(pkg['name'], root_catalog, documents))
            if _is_consolidated_layout(catalog_dir):
                violations.extend(check_index_layout(pkg['name'], root_catalog))
                violations.extend(check_detail_layout(pkg['name'], catalog_dir, root_catalog, documents, repo_root))
        if not catalog_dir.exists():
            continue
        violations.extend(check_source_file_paths(pkg['name'], catalog_dir, repo_root))
        violations.extend(check_taxonomy(pkg['name'], catalog_dir, rules))
        violations.extend(check_packet_history(pkg['name'], catalog_dir))
        violations.extend(check_shipped_labels(pkg['name'], catalog_dir))
    return _apply_severity(violations)


def package_verdicts(
    packages: Sequence[Dict[str, str]],
    violations: Sequence[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Return a PASS or FAIL verdict per package, counting only fail-severity violations."""
    verdicts = []
    for package in packages:
        package_violations = [
            v for v in violations
            if v.get('package') == package['name'] and v.get('severity') != 'note'
        ]
        if not package_violations:
            verdicts.append({
                'package': package['name'],
                'tier': 'fail',
                'verdict': 'PASS',
                'violations': 0,
            })
            continue
        verdicts.append({
            'package': package['name'],
            'tier': 'fail',
            'verdict': 'FAIL',
            'violations': len(package_violations),
        })
    return verdicts


def format_report(
    violations: List[Dict[str, Any]],
    packages: Sequence[Dict[str, str]],
) -> str:
    """Format per-package verdicts and every violation as a text report."""
    verdicts = package_verdicts(packages, violations)
    lines = [
        f"PACKAGE {item['package']}: {item['verdict']} tier={item['tier']} violations={item['violations']}"
        for item in verdicts
    ]
    if not violations:
        lines.append('PASS: 0 violations (all enforced catalog checks).')
        return '\n'.join(lines)
    fail_count = sum(1 for v in violations if v.get('severity') == 'fail')
    note_count = len(violations) - fail_count
    final_label = 'FAIL' if fail_count else 'NOTE'
    lines.append(f'{final_label}: {len(violations)} violation(s) ({fail_count} fail, {note_count} note):')
    for v in violations:
        lines.append(f"  - [{v['severity']}] [{v['type']}] {v['message']}")
    return '\n'.join(lines)


# ───────────────────────────────────────────────────────────────
# 12. CLI
# ───────────────────────────────────────────────────────────────


def main(argv: List[str]) -> int:
    parser = argparse.ArgumentParser(
        description='Fail-closed package-level validator for sk-doc feature catalogs.',
    )
    parser.add_argument('--skills-root', default=None, help='Defaults to .skilled/skills at the repo root.')
    parser.add_argument('--repo-root', default=None, help='Defaults to the repo root containing .skilled/skills.')
    parser.add_argument('--package', dest='packages', action='append', help='Validate one package ID; repeatable.')
    parser.add_argument('--strict', action='store_true', help='Alias for the default fail-closed behavior.')
    parser.add_argument('--report-only', action='store_true', help='Print findings without failing on violations.')
    parser.add_argument('--json', action='store_true', help='Emit machine-readable JSON instead of text.')
    args = parser.parse_args(argv)
    exit_if_validation_off('validate_catalog_package.py', argv)

    default_repo_root = Path(__file__).resolve().parents[5]
    repo_root = Path(args.repo_root).resolve() if args.repo_root else default_repo_root
    skills_root = Path(args.skills_root).resolve() if args.skills_root else (repo_root / '.skilled' / 'skills')

    if not skills_root.exists():
        print(f'ERROR: skills root not found: {skills_root}', file=sys.stderr)
        return 2

    rules = load_template_rules(_SHARED_SCRIPTS)
    all_packages = expected_root_packages(skills_root)
    available_ids = {pkg['name'] for pkg in all_packages}
    unknown_ids = sorted(set(args.packages or ()) - available_ids)
    if unknown_ids:
        print(f"ERROR: package not found in feature-catalog discovery: {', '.join(unknown_ids)}", file=sys.stderr)
        return 2
    violations = run_all_checks(skills_root, repo_root, rules, args.packages)
    selected_packages = [
        pkg for pkg in all_packages
        if not args.packages or pkg['name'] in set(args.packages)
    ]
    fail_count = sum(1 for v in violations if v.get('severity') == 'fail')
    note_count = len(violations) - fail_count

    if args.json:
        print(json.dumps({
            'clean': not violations,
            'failed': fail_count > 0,
            'violationCount': len(violations),
            'failureCount': fail_count,
            'noteCount': note_count,
            'packagesSeen': len(selected_packages),
            'packageVerdicts': package_verdicts(selected_packages, violations),
            'violations': violations,
        }, indent=2))
    else:
        print(format_report(violations, selected_packages))

    if not args.report_only and fail_count:
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
