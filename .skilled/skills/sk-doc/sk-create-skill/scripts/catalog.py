#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# COMPONENT: FEATURE-CATALOG TOOL
# ───────────────────────────────────────────────────────────────

"""One entry point over the catalog tools: check, sync, add, drift, facts, convert.

A writer writes what a feature does. This tool writes and checks the parts that
can be computed: the feature rows of the index, the overview counts, the feature
list on top of a detail file, the links after a renamed heading, the back links
from a scenario to its feature, and the Source paths inside the package.

The parsing stays in the tools that own it. This file imports the package
validator for discovery, feature iteration, row matching and the writer-owned
checks, the consolidator for headings, slugs, links, fences and git reads, and
the layout script for the row builders. The validator's row matching stays the
single reader of index rows; this file reacts to what it finds.

Usage:
  catalog.py check [<skill>...] [--staged [--new] | --all] [--json]
  catalog.py sync <skill> [--write]
  catalog.py add <skill> --category <name> --feature <name> [--file <subject>] [--source <path>...]
  catalog.py drift <skill> | --all [--strict]
  catalog.py facts <skill> --against <rev> [--accepted <file>]
  catalog.py convert <skill>

Every command takes --repo-root and --skills-root (--path is a second name of
--skills-root). Without them the repository root is the git root of the working
folder and the skills root is .skilled/skills under it, so the tool runs in any
repository.
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from types import SimpleNamespace
from typing import Dict, List, Optional, Sequence, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent))

import catalog_layout as cl  # noqa: E402
import consolidate_catalog as cc  # noqa: E402
import validate_catalog_package as vp  # noqa: E402

INDEX_NAME = vp.ROOT_CATALOG_FILENAME
BACKLINK_ROLE = 'Scenario that names this feature'
# Records and generated trees keep their own history. A link rewrite never
# touches them, because rewriting a record rewrites what happened.
SKIP_LINK_REWRITE = re.compile(r'(^|/)(?:changelog|specs|z_benchmark)/|/reports?/')
CONSTRAINT = re.compile(r'\b(?:except|unless|only|never|at most)\b', re.I)
SPAN_RE = re.compile(r'`([^`\n]+)`')
PATH_TOKEN_RE = re.compile(r'(?<![\w.-])([\w.-]+(?:/[\w.-]+)+)')
NUMBER_RE = re.compile(r'(?<![\w.])\d+(?:\.\d+)*(?![\w.])')
LINK_RE = re.compile(r'\[([^\]]*)\]\(([^)]+)\)')
READING_LAYOUT_RE = re.compile(r'^\|\s*Feature\s*\|\s*What it does\s*\|', re.MULTILINE)
ANCHOR_RE = re.compile(r'\(#([^)]+)\)')

# ── small helpers ────────────────────────────────────────────────────

def _git(repo_root: Path, *args: str) -> Tuple[int, str]:
    """Run one git call in the repository and return (exit code, output)."""
    done = subprocess.run(['git', '-C', str(repo_root), *args],
                          capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return done.returncode, done.stdout

def _rel(path: Path, root: Path) -> str:
    try:
        return path.resolve().relative_to(root.resolve()).as_posix()
    except ValueError:
        return path.as_posix()

def _norm(text: str) -> str:
    return ' '.join(text.split())

def _strip_links(text: str) -> str:
    return re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', text)

def _read(path: Path) -> str:
    return path.read_text(encoding='utf-8', errors='replace')

def _inside(path: Path, root: Path) -> bool:
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False

def _is_ancestor(repo_root: Path, older: str, newer: str) -> bool:
    code, _out = _git(repo_root, 'merge-base', '--is-ancestor', older, newer)
    return code == 0

def _package_dir(pkg: Dict[str, str]) -> Path:
    home = Path(pkg['catalog_dir']).parent
    return home.parent if home.name == 'references' else home

# ── repository and package resolution ────────────────────────────────

def resolve_roots(args: argparse.Namespace) -> Tuple[Path, Path]:
    """The repository root from --repo-root or the working folder, and the skills root."""
    if args.repo_root:
        repo_root = Path(args.repo_root).resolve()
    else:
        code, out = _git(Path.cwd(), 'rev-parse', '--show-toplevel')
        repo_root = Path(out.strip()).resolve() if code == 0 and out.strip() else Path.cwd().resolve()
    skills_root = Path(args.skills_root).resolve() if args.skills_root else repo_root / '.skilled' / 'skills'
    return repo_root, skills_root

def parse_catalog(name: str, pkg: Dict[str, str], repo_root: Path, skills_root: Path) -> SimpleNamespace:
    """The parsed state of one package: its paths, detail files and index rows."""
    catalog_dir = Path(pkg['catalog_dir'])
    roots = vp._root_catalog_candidates(catalog_dir) if catalog_dir.is_dir() else []
    index_path = roots[0] if roots else None
    documents = vp._category_documents(catalog_dir) if catalog_dir.is_dir() else []
    return SimpleNamespace(
        name=name, pkg=pkg, repo_root=repo_root, skills_root=skills_root,
        package_dir=_package_dir(pkg),
        catalog_dir=catalog_dir, consolidated=vp._is_consolidated_layout(catalog_dir),
        index_path=index_path, documents=documents,
        entries=vp._iter_root_entries(index_path) if index_path else [],
        index_text=_read(index_path) if index_path else '',
        doc_texts={doc.path: _read(doc.path) for doc in documents},
        docs={doc.path.resolve(): doc for doc in documents})

def load_catalog(repo_root: Path, skills_root: Path, skill: str) -> Optional[SimpleNamespace]:
    pkg = next((p for p in vp.expected_root_packages(skills_root) if p['name'] == skill), None)
    if pkg is None:
        print(f'error: no catalog package named {skill!r} under {skills_root}', file=sys.stderr)
        return None
    return parse_catalog(skill, pkg, repo_root, skills_root)

def find_package_dir(skills_root: Path, skill: str) -> Optional[Path]:
    """The package directory for a skill name, with a catalog, a playbook or both.

    A catalog package stands in references/feature-catalog under the package
    directory. A playbook package stands in manual-testing-playbook under it.
    The first match wins, so a package with both resolves to the same directory.
    """
    for pkg in vp.expected_root_packages(skills_root):
        if pkg['name'] == skill:
            return _package_dir(pkg)
    playbook = skills_root / skill / 'manual-testing-playbook'
    if playbook.is_dir():
        return playbook.parent
    return None

# ── the computable parts: rows, counts, lists ───────────────────────

def _feature_link(entry: object, cat: SimpleNamespace) -> Optional[Tuple[Path, str]]:
    """The (detail file, slug) one index row points at, when it points at a feature."""
    docs = cat.docs
    for file_part, fragment in entry.link_refs:
        if not fragment:
            continue
        target = (cat.index_path.parent / file_part).resolve()
        if target in docs:
            return target, fragment
    return None

def _expected_cell0(title: str, doc_name: str, slug: str) -> str:
    return f'[{title}]({doc_name}#{slug})'

def _row_line(cell0: str, summary: str) -> str:
    return f'| {cell0} | {summary} |' if summary else f'| {cell0} |  |'

def _category_headings(cat: SimpleNamespace) -> List[Tuple[str, str, str, int]]:
    """(raw title, clean title, slug, line) for each category heading of the index."""
    found = []
    for level, raw, line, _index, _base, slug in vp._iter_headings_with_slugs(cat.index_text):
        if level != 2 or raw.casefold() in vp.INDEX_TEXT_SECTIONS:
            continue
        found.append((raw, vp._clean_heading_title(raw), slug, line))
    return found

def _head_entries(repo_root: Path, cat: SimpleNamespace) -> Tuple[Optional[str], List[object]]:
    """The index rows at HEAD, parsed with the validator's own reader."""
    if not cat.index_path:
        return None, []
    text = cc.git_show_file(repo_root, 'HEAD', _rel(cat.index_path, repo_root))
    if text is None:
        return None, []
    with tempfile.TemporaryDirectory() as folder:
        copy = Path(folder) / cat.index_path.name
        copy.write_text(text, encoding='utf-8')
        return text, vp._iter_root_entries(copy)

def _category_line(cat: SimpleNamespace, category: str) -> int:
    """The 1-based line of a category heading in the index, or 1 when it is absent."""
    return next((line for _raw, clean, _slug, line in _category_headings(cat) if clean == category), 1)

def _category_table_end(cat: SimpleNamespace, category: str) -> int:
    """The 0-based line index just after the last row of one category's table."""
    lines = cat.index_text.splitlines()
    rows = [e.line for e in cat.entries if e.category == category]
    if rows:
        return max(rows)
    heading = next((line for _raw, clean, _slug, line in _category_headings(cat) if clean == category), None)
    if heading is None:
        return len(lines)
    index = heading  # The 1-based heading line is the 0-based index of the next line
    while index < len(lines) and not lines[index].lstrip().startswith('|'):
        index += 1
    while index < len(lines) and lines[index].lstrip().startswith('|'):
        index += 1
    return index

def _row_insert_at(cat: SimpleNamespace, doc: object, feature: object, category: str) -> int:
    """The 0-based line index where a row for this feature goes, inside its category."""
    ordered = list(doc.features)
    position = {id(f): i for i, f in enumerate(ordered)}
    want = position.get(id(feature), len(ordered))
    best = None
    for entry in cat.entries:
        if entry.category != category:
            continue
        link = _feature_link(entry, cat)
        if not link or link[0] != doc.path.resolve():
            continue
        other = next((f for f in ordered if f.slug == link[1]), None)
        if other is None or position.get(id(other), -1) >= want:
            continue
        if best is None or entry.line > best:
            best = entry.line
    if best is not None:
        return best
    return _category_table_end(cat, category)

def diff_parts(cat: SimpleNamespace, repo_root: Path, restore: bool,
               hold_docs: frozenset = frozenset()) -> Tuple[List[dict], Dict[Path, List[tuple]]]:
    """Compare the index and the detail files with what the headings compute.

    Returns the faults and the line edits per file. A line edit is
    (line index, mode, lines) with mode 'replace' or 'insert', applied bottom up.
    Each fault carries a repair kind: 'edit' when an edit was generated, 'sync'
    when the rename pass may fix it, 'writer' when a person must decide, and
    'report' when two candidates fit and nothing may be guessed. With restore, a
    row that HEAD still holds comes back with its own summary, because the
    summary is a writer's sentence and sync never invents one. A document in
    hold_docs has an unsettled rename, so its rows and its list are left alone.
    """
    faults: List[dict] = []
    edits: Dict[Path, List[tuple]] = {}
    if not cat.index_path or not cat.consolidated:
        return faults, edits
    lines = cat.index_text.splitlines()
    docs = cat.docs
    head_text, head_entries = _head_entries(repo_root, cat) if restore else (None, [])
    sync_fix = f'catalog.py sync {cat.name} --write'

    def fault(path: Path, line: int, message: str, fix: Optional[str], repair: str) -> None:
        faults.append({'file': _rel(path, repo_root), 'line': line, 'message': message,
                       'fix': fix, 'repair': repair})

    def add_edit(path: Path, index: int, mode: str, new_lines: List[str]) -> None:
        edits.setdefault(path, []).append((index, mode, new_lines))

    # The validator's own matcher says which rows link which heading.
    links, anchor_violations = vp._match_category_feature_links(
        cat.name, cat.index_path, cat.entries, cat.documents)
    entries_by_line = {e.line: e for e in cat.entries}
    for item in anchor_violations:
        entry = entries_by_line.get(item.get('line'))
        title = entry.title if entry else 'a row'
        leaf = Path(item.get('leaf', ''))
        fault(leaf, item.get('line', 1),
              f"row {title!r} links to #{item.get('slug')}, no heading with that slug stands in {leaf.name}",
              sync_fix, 'sync')

    # Every feature heading needs exactly one row that names it.
    planned: Dict[str, List[Tuple[str, str]]] = {}
    for doc in cat.documents:
        ordered = list(doc.features)
        position = {id(f): i for i, f in enumerate(ordered)}
        for feature in ordered:
            key = (vp._path_key(doc.path), feature.slug or '')
            rows = links.get(key, [])
            if len(rows) > 1:
                fault(cat.index_path, rows[1].line,
                      f"feature {feature.title!r} has {len(rows)} rows in the index; keep one",
                      None, 'writer')
                continue
            if rows:
                entry = rows[0]
                if entry.title != feature.title:
                    expected = _expected_cell0(feature.title, doc.path.name, feature.slug or '')
                    fault(cat.index_path, entry.line,
                          f"row {entry.title!r} names the heading {feature.title!r} in {doc.path.name} "
                          f"differently", sync_fix, 'edit')
                    old_line = lines[entry.line - 1]
                    new_line = re.sub(r'^(\s*\|)[^|]*\|',
                                      lambda m: m.group(1) + ' ' + expected + ' |', old_line, count=1)
                    add_edit(cat.index_path, entry.line - 1, 'replace', [new_line])
                continue
            # No row links this heading. Find the category its nearest
            # neighbours claim, so one far-away row cannot vote.
            if doc.path.resolve() in hold_docs:
                fault(cat.index_path, 1,
                      f"feature {feature.title!r} in {doc.path.name} has no row and its heading rename is "
                      f"unsettled; a writer places the row", None, 'writer')
                continue
            want = position[id(feature)]

            def rows_of(other: object) -> List[object]:
                if other is None:
                    return []
                return links.get((vp._path_key(doc.path), other.slug or ''), [])

            pred = succ = None
            for other in ordered:
                if other is feature or not rows_of(other):
                    continue
                if position[id(other)] < want and (pred is None or position[id(other)] > position[id(pred)]):
                    pred = other
                elif position[id(other)] > want and (succ is None or position[id(other)] < position[id(succ)]):
                    succ = other
            claims = {row.category for row in rows_of(pred) + rows_of(succ) if row.category}
            head_row = None
            if head_entries:
                head_row = next((e for e in head_entries
                                 if _feature_link(e, cat) == (doc.path.resolve(), feature.slug or '')), None)
            if len(claims) > 1 and head_row is None:
                fault(cat.index_path, 1,
                      f"feature {feature.title!r} in {doc.path.name} has no row and its neighbours sit in "
                      f"different categories; sync did not guess", None, 'report')
                continue
            category = next(iter(claims)) if claims else (head_row.category if head_row else '')
            if not category:
                fault(cat.index_path, 1,
                      f"feature {feature.title!r} in {doc.path.name} has no row and no category claims it",
                      None, 'writer')
                continue
            fault(cat.index_path, _category_line(cat, category),
                  f"feature {feature.title!r} in {doc.path.name} has no row in the index",
                  sync_fix, 'edit')
            summary = ''
            if head_row is not None and head_text is not None:
                old_cells = vp._table_cells(head_text.splitlines()[head_row.line - 1])
                summary = ' '.join(old_cells[1:])
                if head_row.category and head_row.category != category:
                    category = head_row.category
            cell0 = _expected_cell0(feature.title, doc.path.name, feature.slug or '')
            at = _row_insert_at(cat, doc, feature, category)
            add_edit(cat.index_path, at, 'insert', [_row_line(cell0, summary)])
            planned.setdefault(category, []).append((doc.path.name, feature.slug or ''))

    # A row that links no existing file needs a writer.
    for entry in cat.entries:
        if entry.link_refs and any((cat.index_path.parent / part).is_file()
                                   for part, _fragment in entry.link_refs):
            continue
        fault(cat.index_path, entry.line,
              f"the row {entry.title!r} links to no existing file", None, 'writer')

    # The overview table: one row per category with its count and its files.
    overview = {}
    for section, line, cells in vp._index_tables(cat.index_path):
        if section.casefold() != 'overview' or len(cells) != 3:
            continue
        match = ANCHOR_RE.search(cells[0])
        if match:
            overview[match.group(1)] = (line, cells)
    overview_lines = [line for line, _cells in overview.values()]
    for raw, clean, slug, line in _category_headings(cat):
        own = [e for e in cat.entries if e.category == clean]
        extra = planned.get(clean, [])
        files: List[str] = []
        for entry in own:
            for file_part, fragment in entry.link_refs:
                if fragment and '/' not in file_part and file_part not in files:
                    files.append(file_part)
        for name, _slug2 in extra:
            if name not in files:
                files.append(name)
        count = str(len(own) + len(extra))
        details = ', '.join(f'[{name}]({name})' for name in files) or '-'
        current = overview.get(slug)
        if current is None:
            fault(cat.index_path, line, f"the overview table has no row for category {clean!r}",
                  sync_fix, 'edit')
            at = max(overview_lines) if overview_lines else len(lines)
            add_edit(cat.index_path, at, 'insert', [f'| [{raw}](#{slug}) | {count} | {details} |'])
            continue
        seen = {part for part, _fragment in vp._extract_md_link_refs(current[1][2])}
        if current[1][1] != count or seen != set(files):
            fault(cat.index_path, current[0],
                  f"the overview row for {clean!r} says {current[1][1]!r} features in "
                  f"{sorted(seen) or 'no file'}, the tables hold {count} in {files or 'no file'}",
                  sync_fix, 'edit')
            add_edit(cat.index_path, current[0] - 1, 'replace',
                     [f'| [{raw}](#{slug}) | {count} | {details} |'])

    # The feature list on top of each detail file.
    for doc in cat.documents:
        text = cat.doc_texts[doc.path]
        before = text.partition('\n## ')[0]
        targets = set(vp.MD_LINK_RE.findall(before))
        missing = [f'#{feature.slug}' for feature in doc.features
                   if f'#{feature.slug}' not in targets]
        if INDEX_NAME not in targets:
            missing.insert(0, INDEX_NAME)
        if not missing:
            continue
        doc_lines = text.splitlines()
        list_index = next((i for i, line in enumerate(doc_lines) if '[All features](' in line), None)
        at_line = (list_index + 1) if list_index is not None else 1
        if doc.path.resolve() in hold_docs:
            fault(doc.path, at_line,
                  f"the feature list on top misses {', '.join(missing[:3])} and the heading rename is "
                  f"unsettled; a writer closes the list", None, 'writer')
            continue
        fault(doc.path, at_line, f"the feature list on top misses {', '.join(missing[:3])}",
              sync_fix, 'edit')
        if list_index is None:
            h1 = next((i for i, line in enumerate(doc_lines) if line.startswith('# ')), 0)
            entries = ' · '.join([f'[All features]({INDEX_NAME})'] +
                                 [f'[{f.title}](#{f.slug})' for f in doc.features])
            add_edit(doc.path, h1 + 1, 'insert', [''] + [entries])
        else:
            add_edit(doc.path, list_index, 'replace',
                     [_merge_list_line(doc_lines[list_index], doc, missing)])
    return faults, edits

def _merge_list_line(line: str, doc: object, missing: List[str]) -> str:
    """Add the missing entries to the feature list line without moving any entry."""
    parts = [part.strip() for part in line.split(' · ')]
    head = [part for part in parts if part.startswith('[All features](')]
    items = [part for part in parts if not part.startswith('[All features](')]
    have: Dict[str, int] = {}
    for index, part in enumerate(items):
        match = ANCHOR_RE.search(part)
        if match:
            have[match.group(1)] = index
    order = [f.slug for f in doc.features]
    inserts: Dict[int, List[str]] = {}
    for target in missing:
        if not target.startswith('#'):
            continue
        slug = target[1:]
        if slug in have:
            continue
        feature = next((f for f in doc.features if f.slug == slug), None)
        title = feature.title if feature else slug
        pos = order.index(slug) if slug in order else len(order)
        at = None
        for q in range(pos - 1, -1, -1):
            if order[q] in have:
                at = have[order[q]] + 1
                break
        if at is None:
            for q in range(pos + 1, len(order)):
                if order[q] in have:
                    at = have[order[q]]
                    break
        if at is None:
            at = len(items)
        inserts.setdefault(at, []).append(f'[{title}](#{slug})')
        have[slug] = at
    out: List[str] = []
    for index, part in enumerate(items):
        out.extend(inserts.get(index, []))
        out.append(part)
    out.extend(inserts.get(len(items), []))
    if INDEX_NAME in missing and not head:
        head = [f'[All features]({INDEX_NAME})']
    return ' · '.join(head + out)

def apply_edits(text: str, ops: List[tuple]) -> str:
    """Apply line edits bottom up so the line indexes stay valid."""
    lines = text.splitlines()
    by_index: Dict[int, List[tuple]] = {}
    for index, mode, new_lines in ops:
        by_index.setdefault(index, []).append((mode, new_lines))
    for index in sorted(by_index, reverse=True):
        for mode, new_lines in by_index[index]:
            if mode == 'replace':
                lines[index:index + 1] = new_lines
            else:
                lines[index:index] = new_lines
    return '\n'.join(lines) + ('\n' if text.endswith('\n') else '')

# ── renamed headings and the links that follow them ─────────────────

def _h2_list(text: str) -> List[Tuple[str, str, int]]:
    """(clean title, slug, line index) for the H2 headings of one text."""
    return [(vp._clean_heading_title(title), slug, index)
            for level, title, _line, index, _base, slug in vp._iter_headings_with_slugs(text)
            if level == 2]

def _section_spans(text: str, start: int) -> Tuple[str, ...]:
    """The backtick spans of one H2 section, as a signature that survives a rename."""
    lines = text.splitlines()
    end = len(lines)
    for level, _title, _line, index, _base, _slug in vp._iter_headings_with_slugs(text):
        if index > start and level <= 2:
            end = index
            break
    return tuple(sorted(span for span in cc.BACKTICK_SPAN_RE.findall('\n'.join(lines[start:end])) if span))

def detect_renames(cat: SimpleNamespace, repo_root: Path) -> Tuple[Dict[Path, Dict[str, Tuple[str, str, str]]], List[dict]]:
    """Find renamed headings by comparing the working file with its HEAD version.

    A heading counts as renamed when the HEAD version holds the old name at the
    same position or with the same Source rows. When two candidates fit, the
    rename is reported and no link is guessed.
    """
    renames: Dict[Path, Dict[str, Tuple[str, str, str]]] = {}
    faults: List[dict] = []
    for doc in cat.documents:
        rel = _rel(doc.path, repo_root)
        old_text = cc.git_show_file(repo_root, 'HEAD', rel)
        new_text = cat.doc_texts[doc.path]
        if old_text is None or old_text == new_text:
            continue
        old_h2 = _h2_list(old_text)
        new_h2 = _h2_list(new_text)
        old_slugs = {slug for _title, slug, _index in old_h2}
        new_slugs = {slug for _title, slug, _index in new_h2}
        for pos, (old_title, old_slug, old_index) in enumerate(old_h2):
            if old_slug in new_slugs:
                continue
            candidates: Dict[str, str] = {}
            if pos < len(new_h2):
                new_title, new_slug, _i = new_h2[pos]
                if new_slug not in old_slugs:
                    candidates[new_slug] = new_title
            old_sig = _section_spans(old_text, old_index)
            for new_title, new_slug, new_index in new_h2:
                if new_slug in old_slugs or new_slug in candidates:
                    continue
                if _section_spans(new_text, new_index) == old_sig:
                    candidates[new_slug] = new_title
            if len(candidates) == 1:
                new_slug, new_title = next(iter(candidates.items()))
                renames.setdefault(doc.path, {})[old_slug] = (new_slug, old_title, new_title)
            elif len(candidates) > 1:
                names = ', '.join(sorted(candidates))
                faults.append({'file': rel, 'line': old_index + 1,
                               'message': f"the rename of {old_title!r} is ambiguous between {names}; "
                                          f"no link was guessed",
                               'fix': 'update the links by hand', 'repair': 'report'})
    return renames, faults

def follow_renames(repo_root: Path, cat: SimpleNamespace,
                   renames: Dict[Path, Dict[str, Tuple[str, str, str]]]) -> Dict[Path, str]:
    """Rewrite the links that still point at an old heading slug, across tracked Markdown."""
    if not renames:
        return {}
    code, out = _git(repo_root, '-c', 'core.quotePath=false', 'ls-files', '-z')
    if code != 0:
        return {}
    writings: Dict[Path, str] = {}
    for rel in out.split('\0'):
        if not rel or not rel.endswith('.md') or SKIP_LINK_REWRITE.search(rel):
            continue
        path = repo_root / rel
        if not path.is_file():
            continue
        text = _read(path)
        lines = text.splitlines()
        fences = cc.fence_regions(lines)

        def rewrite(match: 're.Match[str]') -> str:
            label, target = match.group(1), match.group(2)
            if target.startswith(('http://', 'https://')):
                return match.group(0)
            file_part, _sep, fragment = target.partition('#')
            if not fragment:
                return match.group(0)
            resolved = (path.parent / file_part).resolve() if file_part else path.resolve()
            mapping = renames.get(resolved)
            if not mapping or fragment not in mapping:
                return match.group(0)
            new_slug, old_title, new_title = mapping[fragment]
            new_label = new_title if label == old_title else label
            new_target = (file_part + '#' if file_part else '#') + new_slug
            return f'[{new_label}]({new_target})'

        changed_lines = [line if index in fences else LINK_RE.sub(rewrite, line)
                         for index, line in enumerate(lines)]
        changed = '\n'.join(changed_lines) + ('\n' if text.endswith('\n') else '')
        if changed != text:
            writings[path] = changed
    return writings

# ── back links from scenarios to their feature ──────────────────────

MENTION_LINK_RE = re.compile(r'\]\(([^)#\s]+)(?:#([^)|\s]+))?\)')
WALK_SKIP = {'specs', 'scratch', 'z_benchmark', 'node_modules', '.git'}
STAGED_SCAN_SECONDS = 0.5

def _resolve_mention(token: str, file: Path, package_dir: Path, repo_root: Path) -> Optional[str]:
    """The repository-relative path a mention points at, or None.

    A .skilled/ path reads from the root, a path that starts with a package
    folder reads from the package and the root, any other path reads from the
    file, the package and the root.
    """
    token = token.strip().rstrip('.,;:')
    if not token or re.match(r'[a-z]+:', token):
        return None
    root = repo_root.resolve()
    if token.startswith('.skilled/'):
        bases = [root]
    elif token.startswith(('manual-testing-playbook/', 'references/', 'assets/')):
        bases = [package_dir, root]
    else:
        bases = [file.parent, package_dir, root]
    for base in bases:
        goal = (base / token).resolve()
        try:
            rel = goal.relative_to(root)
        except ValueError:
            continue
        if (root / rel).is_file():
            return rel.as_posix()
    return None

def _mentions_of(line: str) -> List[Tuple[str, str]]:
    """The (path, anchor) mentions of a catalog file one line carries."""
    targets = MENTION_LINK_RE.findall(line)
    for span in SPAN_RE.findall(line):
        if 'feature-catalog' not in span:
            continue
        path, _sep, fragment = span.partition('#')
        targets.append((path, fragment))
    return [(path, anchor) for path, anchor in targets if 'feature-catalog' in path]

def _scenario_files_under(skills_root: Path) -> List[Tuple[Path, Path]]:
    """Every scenario file under the skills root with its package directory.

    A file directly in the playbook folder is its index, and z_benchmark holds
    run reports, so neither is a scenario. A hub and its modes name each other,
    so the scenarios of every package are read, not only the package checked.
    """
    found: List[Tuple[Path, Path]] = []
    if not skills_root.is_dir():
        return found
    for current, dirnames, filenames in os.walk(skills_root):
        dirnames[:] = [d for d in dirnames if d not in WALK_SKIP]
        base = Path(current)
        parts = base.relative_to(skills_root).parts
        if 'manual-testing-playbook' not in parts:
            continue
        at = parts.index('manual-testing-playbook')
        if len(parts) == at + 1:
            continue
        package_dir = skills_root.joinpath(*parts[:at])
        found.extend((base / name, package_dir) for name in filenames if name.endswith('.md'))
    return sorted(found)

_MENTION_INDEX: Dict[Tuple[str, str], Dict[str, List[Tuple[str, str, int]]]] = {}

def mention_index(repo_root: Path, skills_root: Path) -> Dict[str, List[Tuple[str, str, int]]]:
    """Map each mentioned file to the scenario mentions that name it, read once per run.

    The value holds (scenario path, anchor, line) per mention, all
    repository-relative. The cache keeps one run from reading a playbook twice.
    """
    key = (str(repo_root.resolve()), str(skills_root.resolve()))
    if key not in _MENTION_INDEX:
        found: Dict[str, List[Tuple[str, str, int]]] = {}
        root = repo_root.resolve()
        for scenario, package_dir in _scenario_files_under(skills_root):
            data = scenario.read_bytes()
            if b'feature-catalog' not in data:
                continue
            text = data.decode('utf-8', errors='replace')
            scen_rel = _rel(scenario, root)
            for number, line in enumerate(text.splitlines(), 1):
                for token, anchor in _mentions_of(line):
                    target = _resolve_mention(token, scenario, package_dir, root)
                    if target is not None:
                        found.setdefault(target, []).append((scen_rel, anchor, number))
        _MENTION_INDEX[key] = found
    return _MENTION_INDEX[key]

def _cell_path(file_cell: str) -> Optional[str]:
    """The path a Source row names, from a link target or a backtick span."""
    link = LINK_RE.search(file_cell)
    raw = link.group(2) if link else file_cell.strip().strip('`')
    raw = vp.LINE_RANGE_SUFFIX_RE.sub('', raw.partition('#')[0]).strip()
    if not raw or raw in vp.DASH_VALUES or '{' in raw:
        return None
    return raw

def _row_names_file(file_cell: str, target: Path, cat: SimpleNamespace, feature_file: Path) -> bool:
    raw = _cell_path(file_cell)
    if not raw:
        return False
    for base in (feature_file.parent, cat.repo_root, cat.package_dir, cat.catalog_dir):
        if (base / raw).resolve() == target.resolve():
            return True
    return False

def _source_table_end(text: str, feature: object) -> int:
    """The line index right after the last row of the feature's Source table."""
    lines = text.splitlines()
    start = feature.line - 1
    end = len(lines)
    for level, _t, _l, index, _b, _s in vp._iter_headings_with_slugs(text):
        if index > start and level <= 2:
            end = index
            break
    source_at = next((i for i in range(start, end) if re.match(r'^###\s+Source\s*$', lines[i])), None)
    if source_at is None:
        return start + 1
    last = source_at
    for i in range(source_at + 1, end):
        if lines[i].lstrip().startswith('|'):
            last = i
        elif lines[i].strip() and last > source_at:
            break
    return last + 1

def diff_backlinks(cat: SimpleNamespace, repo_root: Path) -> Tuple[List[dict], Dict[Path, List[tuple]]]:
    """A scenario that names a feature needs a Playbook row in that feature's Source table.

    Every mention counts: a Markdown link or a backtick path,
    resolved the way resolve_mention resolves, from the scenarios of every package
    under the skills root. The fault and the row land in the catalog the mention
    names, and a row for another package's scenario carries its full repository
    path. A mention without an anchor names no feature: a detail file with one
    feature lends it that feature, anything else is a writer fault and sync never
    guesses.
    """
    faults: List[dict] = []
    edits: Dict[Path, List[tuple]] = {}
    sync_fix = f'catalog.py sync {cat.name} --write'
    mentions = mention_index(repo_root, cat.skills_root)
    targets: Dict[str, Optional[object]] = {}
    for doc in cat.documents:
        targets[_rel(doc.path, repo_root)] = doc
    if cat.index_path is not None:
        targets.setdefault(_rel(cat.index_path, repo_root), None)
    seen = set()
    warned = set()
    for file_rel, doc in targets.items():
        for scen_rel, anchor, number in mentions.get(file_rel, []):
            feature = None
            if doc is not None:
                if anchor:
                    feature = next((f for f in doc.features if f.slug == anchor), None)
                    if feature is None:
                        continue
                elif len(doc.features) == 1:
                    feature = doc.features[0]
            if feature is None:
                if doc is None and anchor:
                    continue
                key = (scen_rel, file_rel)
                if key in warned:
                    continue
                warned.add(key)
                faults.append({'file': scen_rel, 'line': number,
                               'message': f'this scenario names {file_rel} without a feature',
                               'fix': f'link the feature it proves, {file_rel}#<feature>',
                               'repair': 'writer'})
                continue
            key = (scen_rel, vp._path_key(doc.path), feature.slug or '')
            if key in seen:
                continue
            seen.add(key)
            scenario = repo_root / scen_rel
            named = any(kind.strip().casefold() == 'playbook'
                        and _row_names_file(file_cell, scenario, cat, feature.file)
                        for file_cell, kind, _role in vp._source_rows(feature))
            if named:
                continue
            faults.append({'file': scen_rel, 'line': number,
                           'message': f"this scenario names feature {feature.title!r} but the Source table "
                                      f"of {doc.path.name} has no Playbook row for this file",
                           'fix': sync_fix, 'repair': 'edit'})
            row = f'| `{scen_rel}` | Playbook | {BACKLINK_ROLE} |'
            edits.setdefault(doc.path, []).append(
                (_source_table_end(cat.doc_texts[doc.path], feature), 'insert', [row]))
    return faults, edits

# ── the validator's writer-owned checks ─────────────────────────────

def validator_faults(cat: SimpleNamespace, repo_root: Path, skills_root: Path, rules: Dict,
                     repo_wide: bool, names: Sequence[str],
                     all_packages: Sequence[Dict[str, str]]) -> List[dict]:
    """Run the package validator's checks, minus the parts the computed diff owns.

    The computed diff owns the index rows, the overview table and the feature
    list, so the validator's row matching, category table and navigation checks
    are not run again here. Everything else runs as the validator runs it.
    """
    found: List[dict] = []
    name = cat.name
    found += vp.check_mixed_layout(name, cat.catalog_dir)
    found += vp.check_detail_names(name, cat.catalog_dir)
    found += vp.check_root_catalog_bijection(skills_root, [cat.pkg])
    if cat.index_path is not None:
        if not cat.consolidated:
            found += vp.check_phantom_rows(name, cat.index_path)
        found += vp.check_prose_paths(name, cat.catalog_dir, repo_root, cat.index_path)
        found += vp.check_root_leaf_parity(name, cat.catalog_dir, cat.index_path)
        if cat.documents:
            found += vp.check_category_file_structure(name, cat.documents)
        if cat.consolidated:
            for item in vp.check_index_layout(name, cat.index_path):
                if item['type'] != 'category_table':
                    found.append(item)
            for item in vp.check_detail_layout(name, cat.catalog_dir, cat.index_path,
                                               cat.documents, repo_root):
                if item['type'] == 'detail_navigation':
                    continue
                found.append(item)
    found += vp.check_source_file_paths(name, cat.catalog_dir, repo_root)
    found += vp.check_taxonomy(name, cat.catalog_dir, rules)
    found += vp.check_packet_history(name, cat.catalog_dir)
    found += vp.check_shipped_labels(name, cat.catalog_dir)
    if repo_wide:
        found += vp.check_discovery_coverage(skills_root, list(all_packages))
        found += vp.check_loose_catalogs(skills_root, set())
        found += vp.check_workflow_mode_parity(skills_root)
    else:
        found += vp.check_loose_catalogs(skills_root, set(names))
    return vp._apply_severity(found)

def _validator_line(item: dict, repo_root: Path) -> str:
    leaf = item.get('leaf') or item.get('path') or ''
    leaf_rel = _rel(Path(leaf), repo_root) if leaf else ''
    fix = f'edit {leaf_rel}' if leaf_rel else 'edit the named file'
    return f"{item.get('message', item.get('type', 'fault'))} | fix: {fix}"

# ── check ───────────────────────────────────────────────────────────

def _fault_key(line: str) -> str:
    """The comparison key of a fault line: file and message, without the line number.

    An edit above a faulty line shifts its number and would read as a new fault, so
    the comparison drops the number and the report keeps it.
    """
    return re.sub(r'^([^:]+):\d+:', r'\1:', line, count=1)

def _added_fault_lines(base_lines: Sequence[str], staged_lines: Sequence[str]) -> List[str]:
    """The staged fault lines whose key the HEAD run does not carry as often."""
    available: Dict[str, int] = {}
    for line in base_lines:
        key = _fault_key(line)
        available[key] = available.get(key, 0) + 1
    seen: Dict[str, int] = {}
    added = []
    for line in staged_lines:
        key = _fault_key(line)
        seen[key] = seen.get(key, 0) + 1
        if seen[key] > available.get(key, 0):
            added.append(line)
    return added

def _farm_tree(repo_root: Path, mirror: Path, package_dirs: Sequence[str]) -> None:
    """Link every path outside the package directories into the mirror.

    Directories on the way to a package directory stay real so the written package
    content is not shadowed. Everything else becomes one symlink into the working
    tree, so a change outside the packages reads the same in both mirrors and
    cancels in the comparison.
    """
    package_set = set(package_dirs)
    ancestors = set()
    for rel_dir in package_dirs:
        parts = rel_dir.split('/')
        for index in range(1, len(parts)):
            ancestors.add('/'.join(parts[:index]))

    def walk(real_dir: Path, mirror_dir: Path, prefix: str) -> None:
        for name in sorted(os.listdir(real_dir)):
            rel = prefix + name
            if rel == '.git' or rel in package_set:
                continue
            real_path = real_dir / name
            mirror_path = mirror_dir / name
            if rel in ancestors:
                mirror_path.mkdir(parents=True, exist_ok=True)
                if real_path.is_dir() and not real_path.is_symlink():
                    walk(real_path, mirror_path, rel + '/')
            elif not os.path.lexists(mirror_path):
                os.symlink(real_path, mirror_path)

    walk(repo_root, mirror, '')

def _fill_mirror(repo_root: Path, mirror: Path, package_dirs: Sequence[str], source: str) -> None:
    """Write the package directories from HEAD or from the index into mirror."""
    mirror.mkdir(parents=True, exist_ok=True)
    if source == 'HEAD':
        existing = [d for d in package_dirs if _git(repo_root, 'cat-file', '-e', f'HEAD:{d}')[0] == 0]
        if existing:
            archive = mirror.parent / f'{mirror.name}.tar'
            done = subprocess.run(['git', '-C', str(repo_root), 'archive', '--output', str(archive),
                                   'HEAD', '--', *existing], capture_output=True, text=True)
            if done.returncode != 0:
                raise RuntimeError(f'git archive failed: {done.stderr.strip()}')
            extracted = subprocess.run(['tar', '-x', '-C', str(mirror), '-f', str(archive)],
                                       capture_output=True, text=True)
            if extracted.returncode != 0:
                raise RuntimeError(f'tar could not extract the HEAD archive: {extracted.stderr.strip()}')
    else:
        for rel_dir in package_dirs:
            code, out = _git(repo_root, 'ls-files', '-z', '--', rel_dir)
            if code != 0:
                raise RuntimeError('git ls-files failed')
            rels = [rel for rel in out.split('\0') if rel]
            if not rels:
                continue
            done = subprocess.run(['git', '-C', str(repo_root), 'checkout-index', '-z', '--stdin',
                                   '--prefix', str(mirror) + os.sep],
                                  input='\0'.join(rels) + '\0', capture_output=True, text=True)
            if done.returncode != 0:
                raise RuntimeError(f'git checkout-index failed: {done.stderr.strip()}')
    _farm_tree(repo_root, mirror, package_dirs)

def _run_mirror_check(mirror: Path, skills_rel: str, names: Sequence[str]) -> Optional[List[str]]:
    """Run this tool's own check over one mirror and return its fault lines.

    The run gets an environment without the GIT_* variables a commit hook exports,
    so the git reads inside the check fail the way they fail outside a checkout and
    the checker's own fallbacks decide. None means the run could not be judged.
    """
    if not names:
        return []
    env = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
    done = subprocess.run([sys.executable, str(Path(__file__).resolve()), 'check', *names,
                           '--repo-root', str(mirror), '--skills-root', str(mirror / skills_rel)],
                          capture_output=True, text=True, cwd=mirror, env=env)
    if done.returncode not in (0, 1) or 'Traceback' in done.stderr:
        return None
    return [line for line in done.stdout.splitlines()
            if line.strip() and not line.startswith('check:')]

def _cross_package_selection(repo_root: Path, staged: Sequence[str], all_packages: Sequence[Dict[str, str]],
                             already: set) -> Tuple[List[str], set, Optional[str]]:
    """The packages a staged scenario of another package names, when the scan is cheap.

    Returns (extra package names, extra package dirs, note). A staged scenario must
    stand version-correct in the staged-content mirrors, so its own package dir is
    returned too. When the scan runs past half a second the selection is left to CI
    and the note says so.
    """
    start = time.monotonic()
    owners = sorted(((_rel(Path(pkg['catalog_dir']), repo_root), pkg['name']) for pkg in all_packages),
                    key=lambda item: -len(item[0]))
    names: List[str] = []
    dirs: set = set()
    for rel in staged:
        if time.monotonic() - start > STAGED_SCAN_SECONDS:
            return [], set(), ('check: the cross-package scan ran past half a second, so only the '
                               'packages with a staged file were judged; CI checks the rest')
        parts = Path(rel).parts
        if not rel.endswith('.md') or not (repo_root / rel).is_file():
            continue
        if 'manual-testing-playbook' not in parts or 'z_benchmark' in parts:
            continue
        at = parts.index('manual-testing-playbook')
        if len(parts) == at + 2:
            continue
        package_dir = repo_root.joinpath(*parts[:at])
        dirs.add(Path(*parts[:at]).as_posix())
        text = _read(repo_root / rel)
        if 'feature-catalog' not in text:
            continue
        named = set()
        for line in text.splitlines():
            for token, _anchor in _mentions_of(line):
                target = _resolve_mention(token, repo_root / rel, package_dir, repo_root)
                if target is None:
                    continue
                for catalog_rel, name in owners:
                    if target == catalog_rel or target.startswith(catalog_rel + '/'):
                        named.add(name)
                        break
        for name in sorted(named):
            if name not in already and name not in names:
                names.append(name)
    return names, dirs, None

def cmd_check_staged_new(repo_root: Path, skills_root: Path) -> int:
    """Judge the staged content against HEAD and print only the faults it adds.

    The packages are the ones --staged selects. Each package directory is written
    twice into a temporary folder, once from the index and once from HEAD, with
    every other path linked to the working tree, and the same check runs over both
    folders. Exit 1 only when the staged content adds a fault.
    """
    code, out = _git(repo_root, 'diff', '--cached', '--name-only', '-z')
    if code != 0:
        print('check: git could not list the staged files, so the staged content was not '
              'judged; CI checks the packages instead', file=sys.stderr)
        return 0
    staged = [rel for rel in out.split('\0') if rel]
    all_packages = vp.expected_root_packages(skills_root)
    selected = [pkg for pkg in all_packages
                if any(_inside(repo_root / rel, _package_dir(pkg)) for rel in staged)]
    extra_names, extra_dirs, note = _cross_package_selection(
        repo_root, staged, all_packages, {pkg['name'] for pkg in selected})
    if note:
        print(note)
    if extra_names:
        chosen = {pkg['name'] for pkg in selected} | set(extra_names)
        selected = [pkg for pkg in all_packages if pkg['name'] in chosen]
    if not selected:
        print('check: no staged catalog files (0 packages)')
        return 0
    package_dirs = sorted({_rel(_package_dir(pkg), repo_root) for pkg in selected} | extra_dirs)
    skills_rel = _rel(skills_root, repo_root)
    with tempfile.TemporaryDirectory(prefix='catalog-staged-') as work:
        mirrors = {'HEAD': Path(work) / 'head', 'index': Path(work) / 'index'}
        try:
            _fill_mirror(repo_root, mirrors['index'], package_dirs, 'index')
        except (OSError, RuntimeError) as error:
            print(f'check: the staged-content mirror could not be built ({error}); '
                  'CI checks the packages instead', file=sys.stderr)
            return 0
        runs: Dict[str, Optional[List[str]]] = {'HEAD': []}
        for label in ('index', 'HEAD'):
            mirror = mirrors[label]
            if label == 'HEAD':
                # Staged content without a fault adds none, so HEAD is only read when there is one.
                if not runs['index']:
                    break
                try:
                    _fill_mirror(repo_root, mirror, package_dirs, 'HEAD')
                except (OSError, RuntimeError) as error:
                    print(f'check: the staged-content mirror could not be built ({error}); '
                          'CI checks the packages instead', file=sys.stderr)
                    return 0
            names = [pkg['name'] for pkg in selected
                     if (mirror / _rel(Path(pkg['catalog_dir']), repo_root)).is_dir()]
            runs[label] = _run_mirror_check(mirror, skills_rel, names)
            if runs[label] is None:
                print(f'check: the catalog checker could not run over the {label} content, so the '
                      'staged content was not judged; CI checks the packages instead', file=sys.stderr)
                return 0
    added = _added_fault_lines(runs['HEAD'], runs['index'])
    for line in added:
        print(line)
    if added:
        return 1
    print(f'check: no new faults in {len(selected)} package(s)')
    return 0

def cmd_check(args: argparse.Namespace) -> int:
    repo_root, skills_root = resolve_roots(args)
    if getattr(args, 'new', False) and not args.staged:
        print('check: --new needs --staged', file=sys.stderr)
        return 2
    if args.staged and getattr(args, 'new', False):
        return cmd_check_staged_new(repo_root, skills_root)
    all_packages = vp.expected_root_packages(skills_root)
    if args.staged:
        _code, out = _git(repo_root, 'diff', '--cached', '--name-only', '-z')
        staged = [rel for rel in out.split('\0') if rel]
        names = [pkg['name'] for pkg in all_packages
                 if any(_inside(repo_root / rel, _package_dir(pkg)) for rel in staged)]
        extra_names, _extra_dirs, note = _cross_package_selection(
            repo_root, staged, all_packages, set(names))
        if note:
            print(note)
        names += extra_names
    elif args.all or not args.skills:
        names = [pkg['name'] for pkg in all_packages]
    else:
        names = list(args.skills)
    repo_wide = bool(args.all or not args.skills)
    rules = vp.load_template_rules(vp._SHARED_SCRIPTS)
    lines: List[str] = []
    fail = 0
    notes = 0
    seen = 0
    for name in names:
        cat = load_catalog(repo_root, skills_root, name)
        if cat is None:
            return 2
        seen += 1
        faults, _edits = diff_parts(cat, repo_root, restore=False)
        back_faults, _bedits = diff_backlinks(cat, repo_root)
        faults += back_faults
        for item in faults:
            fail += 1
            lines.append(f"{item['file']}:{item['line']}: {item['message']} | fix: {item['fix']}")
        for item in validator_faults(cat, repo_root, skills_root, rules, repo_wide, names, all_packages):
            if item.get('severity') == 'note':
                notes += 1
                continue
            fail += 1
            lines.append(_validator_line(item, repo_root))
    if args.json:
        print(json.dumps({'clean': fail == 0, 'packages': seen, 'faults': lines}, indent=2))
    elif lines:
        for line in lines:
            print(line)
    else:
        aside = f', {notes} note(s) the package validator lists' if notes else ''
        print(f'check: no faults in {seen} package(s){aside}')
    return 1 if fail else 0

# ── sync ────────────────────────────────────────────────────────────

def _write_files(writings: Dict[Path, str], repo_root: Path) -> List[str]:
    written = []
    for path, text in sorted(writings.items(), key=lambda item: str(item[0])):
        if _read(path) != text:
            path.write_text(text, encoding='utf-8')
            written.append(_rel(path, repo_root))
    return written

def cmd_sync(args: argparse.Namespace) -> int:
    repo_root, skills_root = resolve_roots(args)
    cat = load_catalog(repo_root, skills_root, args.skill)
    if cat is None:
        return 2
    if not cat.consolidated:
        print(f'error: {args.skill} is not in the reading layout; run convert first', file=sys.stderr)
        return 2
    if not args.write:
        faults, _edits = diff_parts(cat, repo_root, restore=False)
        back_faults, _bedits = diff_backlinks(cat, repo_root)
        faults += back_faults
        for item in faults:
            print(f"{item['file']}:{item['line']}: {item['message']} | fix: {item['fix']}")
        if faults:
            return 1
        print(f'{args.skill}: nothing to do')
        return 0
    blocked = False
    renames, rename_faults = detect_renames(cat, repo_root)
    hold_docs = frozenset()
    for item in rename_faults:
        print(f"{item['file']}:{item['line']}: {item['message']} | fix: {item['fix']}")
        blocked = True
    if rename_faults:
        hold_docs = frozenset((repo_root / item['file']).resolve() for item in rename_faults)
    writings = follow_renames(repo_root, cat, renames)
    written = _write_files(writings, repo_root)
    # Re-read after the link rewrite so the row and list diffs see the new slugs.
    cat = load_catalog(repo_root, skills_root, args.skill)
    if cat is None:
        return 2
    faults, edits = diff_parts(cat, repo_root, restore=True, hold_docs=hold_docs)
    back_faults, back_edits = diff_backlinks(cat, repo_root)
    for path, ops in back_edits.items():
        edits.setdefault(path, []).extend(ops)
    writings = {path: apply_edits(_read(path), ops) for path, ops in edits.items()}
    written += _write_files(writings, repo_root)
    for item in faults + back_faults:
        if item['repair'] in ('writer', 'sync'):
            print(f"{item['file']}:{item['line']}: {item['message']} | fix: {item['fix']}")
        elif item['repair'] == 'report':
            print(f"{item['file']}:{item['line']}: {item['message']} | fix: {item['fix']}")
            blocked = True
    for rel in written:
        print(f'wrote {rel}')
    if not written and not blocked:
        print(f'{args.skill}: nothing to do')
    return 1 if blocked else 0

# ── add ─────────────────────────────────────────────────────────────

def _kebab(subject: str) -> str:
    value = re.sub(r'[^\w\s-]', '', subject.strip().lower())
    return re.sub(r'[\s_]+', '-', value).strip('-')

def _section_end(lines: List[str], doc: object, category: str, cat: SimpleNamespace) -> int:
    """The line index where a new section of this category goes in the detail file."""
    own_slugs = set()
    for entry in cat.entries:
        if entry.category != category:
            continue
        link = _feature_link(entry, cat)
        if link and link[0] == doc.path.resolve():
            own_slugs.add(link[1])
    last = next((f for f in reversed(doc.features) if f.slug in own_slugs), None)
    if last is None:
        return len(lines)
    start = last.line - 1
    for level, _t, _l, index, _b, _s in vp._iter_headings_with_slugs('\n'.join(lines)):
        if index > start and level <= 2:
            return index
    return len(lines)

def cmd_add(args: argparse.Namespace) -> int:
    repo_root, skills_root = resolve_roots(args)
    cat = load_catalog(repo_root, skills_root, args.skill)
    if cat is None:
        return 2
    if not cat.consolidated or not cat.index_path:
        print(f'error: {args.skill} is not in the reading layout; run convert first', file=sys.stderr)
        return 2
    category = next((h for h in _category_headings(cat) if h[1].casefold() == args.category.casefold()), None)
    if category is None:
        print(f"error: no category named {args.category!r} in {args.skill}", file=sys.stderr)
        return 1
    if args.file:
        subject = args.file[:-3] if args.file.endswith('.md') else args.file
        doc_path = cat.catalog_dir / f'features--{_kebab(subject)}.md'
    else:
        linked: List[Path] = []
        for entry in cat.entries:
            if entry.category != category[1]:
                continue
            link = _feature_link(entry, cat)
            if link and link[0] not in linked:
                linked.append(link[0])
        if not linked:
            print(f"error: category {args.category!r} names no detail file; pass --file <subject>",
                  file=sys.stderr)
            return 1
        doc_path = linked[-1]
    slug = vp._slug_base(args.feature)
    doc = next((d for d in cat.documents if d.path.resolve() == doc_path.resolve()), None)
    if doc is None:
        print(f'error: no detail file at {doc_path}; pass --file with an existing subject', file=sys.stderr)
        return 1
    if any(f.slug == slug for f in doc.features):
        print(f"error: {args.feature!r} already stands in {doc_path.name}", file=sys.stderr)
        return 1
    # The skeleton: the opening and the summary stay empty for the writer.
    lines = _read(doc_path).splitlines()
    insert_at = _section_end(lines, doc, category[1], cat)
    skeleton = ['', '---', '', f'## {args.feature}', '', '### Source', '']
    rows = [f'| `{src}` | {cl.source_type(src, "", False)} | - |' for src in (args.source or [])]
    if rows:
        skeleton += ['| File | Type | Role |', '|---|---|---|'] + rows + ['']
    if not any(cl.source_type(src, '', False) in vp.TEST_TYPES for src in (args.source or [])):
        skeleton += ['No test.']
    doc_path.write_text('\n'.join(lines[:insert_at] + skeleton + lines[insert_at:]) + '\n', encoding='utf-8')
    # The index row, with an empty summary until a writer fills it.
    cat = load_catalog(repo_root, skills_root, args.skill)
    if cat is None:
        return 2
    doc = next(d for d in cat.documents if d.path.resolve() == doc_path.resolve())
    feature = next((f for f in doc.features if f.slug == slug), None)
    if feature is None:
        print(f'error: the skeleton for {args.feature!r} did not parse', file=sys.stderr)
        return 1
    cell0 = _expected_cell0(args.feature, doc_path.name, slug)
    index_lines = cat.index_text.splitlines()
    index_lines.insert(_row_insert_at(cat, doc, feature, category[1]), _row_line(cell0, ''))
    cat.index_path.write_text('\n'.join(index_lines) + '\n', encoding='utf-8')
    print(f'added {args.feature!r} to {category[1]!r} in {_rel(doc_path, repo_root)}')
    # Then sync writes the counts, the feature list and the back links.
    sync_args = argparse.Namespace(skill=args.skill, write=True, repo_root=args.repo_root,
                                   skills_root=args.skills_root)
    return cmd_sync(sync_args)

# ── drift ───────────────────────────────────────────────────────────

def cmd_drift(args: argparse.Namespace) -> int:
    repo_root, skills_root = resolve_roots(args)
    names = [pkg['name'] for pkg in vp.expected_root_packages(skills_root)] if args.all else [args.skill]
    lines: List[str] = []
    log_cache: Dict[str, str] = {}

    def last_commit(rel: str) -> str:
        if rel not in log_cache:
            _code, out = _git(repo_root, 'log', '-1', '--format=%H', '--', rel)
            log_cache[rel] = out.strip()
        return log_cache[rel]

    for name in names:
        cat = load_catalog(repo_root, skills_root, name)
        if cat is None:
            return 2
        for feature in vp.iter_features(cat.catalog_dir):
            section_commit = last_commit(_rel(feature.file, repo_root))
            for file_cell, _kind, _role in vp._source_rows(feature):
                raw = _cell_path(file_cell)
                if not raw:
                    continue
                resolved = None
                for base in (repo_root, cat.package_dir, cat.catalog_dir, feature.file.parent):
                    candidate = (base / raw).resolve()
                    if _inside(candidate, repo_root):
                        resolved = candidate
                        break
                if resolved is None:
                    continue
                rel = _rel(resolved, repo_root)
                source_commit = last_commit(rel)
                _code, status = _git(repo_root, 'status', '--porcelain', '--', rel)
                dirty = bool(status.strip())
                moved = bool(source_commit and section_commit and source_commit != section_commit
                             and _is_ancestor(repo_root, section_commit, source_commit))
                if dirty or moved:
                    lines.append(f"{name}: {feature.title!r}: source {rel} changed after the section "
                                 f"in {feature.file.name}")
    for line in lines:
        print(line)
    if not lines:
        print('drift: nothing moved')
    return 1 if (args.strict and lines) else 0

# ── facts ───────────────────────────────────────────────────────────

def _facts_of(text: str) -> set:
    """The commands, paths, numbers, links and rule sentences one text carries."""
    found = set()
    for span in SPAN_RE.findall(text):
        if span.strip():
            found.add(('span', span.strip()))
    for _label, target in cc.extract_md_links(text):
        found.add(('link', target.strip()))
    plain = _strip_links(text)
    for token in PATH_TOKEN_RE.findall(plain):
        found.add(('path', token.rstrip('.,;:')))
    for number in NUMBER_RE.findall(plain):
        found.add(('number', number))
    for sentence in re.split(r'(?<=[.!?])\s+|\n', plain):
        if CONSTRAINT.search(sentence) and len(sentence.strip()) > 15:
            found.add(('rule', _norm(sentence)))
    return found

def _missing_facts(old_text: str, hay: str, hay_raw: str) -> List[Tuple[str, str]]:
    """The facts of the old text that no current file carries any more.

    Link targets are searched in the raw text, because the prose hay has the
    targets stripped out of its links. Everything else is searched in the prose.
    """
    lost = []
    hay_links = _norm(hay_raw)
    for kind, value in sorted(_facts_of(old_text)):
        if kind == 'number':
            if not re.search(r'(?<![\w.])' + re.escape(value) + r'(?![\w.])', hay_raw):
                lost.append((kind, value))
        elif kind == 'link':
            if _norm(value) not in hay_links:
                lost.append((kind, value))
        elif _norm(value) not in hay:
            lost.append((kind, value))
    return lost

def _link_goal(rel: str, target: str) -> str:
    """The place a relative link points at, so two spellings of one link compare equal."""
    path, _hash, anchor = target.partition('#')
    return os.path.normpath(os.path.join(os.path.dirname(rel), path)) + '#' + anchor

def cmd_facts(args: argparse.Namespace) -> int:
    repo_root, skills_root = resolve_roots(args)
    package_dir = find_package_dir(skills_root, args.skill)
    if package_dir is None:
        print(f'error: no package named {args.skill!r} under {skills_root}', file=sys.stderr)
        return 2
    code, out = _git(repo_root, '-c', 'core.quotePath=false', 'ls-files', '-z', '--cached', '--others',
                     '--exclude-standard', '--', _rel(package_dir, repo_root))
    if code != 0:
        print('error: facts needs a git repository', file=sys.stderr)
        return 2
    rels = [rel for rel in out.split('\0')
            if rel.endswith('.md') and 'z_benchmark' not in rel and '/changelog/' not in rel]
    current = {rel: (_read(repo_root / rel) if (repo_root / rel).is_file() else '') for rel in rels}
    hay_raw = '\n'.join(current.values())
    hay = _norm(_strip_links(hay_raw))
    goals = {_link_goal(rel, match.group(2).strip())
             for rel, text in current.items() for match in LINK_RE.finditer(text)}
    accepted_raw, accepted_norm = '', ''
    if args.accepted:
        lefts = []
        for line in _read(Path(args.accepted)).splitlines():
            if ' -- ' in line:
                left, reason = line.split(' -- ', 1)
                if reason.strip():
                    lefts.append(left)
        accepted_raw = '\n'.join(lefts)
        accepted_norm = _norm(_strip_links(accepted_raw))
    lost_total = 0
    for rel in rels:
        old = cc.git_show_file(repo_root, args.against, rel)
        if old is None or old == current[rel]:
            continue
        for kind, value in _missing_facts(old, hay, hay_raw):
            if kind == 'link' and _link_goal(rel, value) in goals:
                continue
            if kind == 'number':
                accepted = bool(re.search(r'(?<![\w.])' + re.escape(value) + r'(?![\w.])', accepted_raw))
            else:
                accepted = _norm(value) in accepted_norm or value in accepted_raw
            if accepted:
                continue
            lost_total += 1
            shown = value if len(value) <= 110 else value[:110] + '...'
            print(f'{rel}: lost {kind} {shown}')
    if lost_total:
        return 1
    print(f'facts: no loss against {args.against}' + ('' if not args.accepted else ', all accepted'))
    return 0

# ── convert ─────────────────────────────────────────────────────────

def cmd_convert(args: argparse.Namespace) -> int:
    repo_root, skills_root = resolve_roots(args)
    cat = load_catalog(repo_root, skills_root, args.skill)
    if cat is None:
        return 2
    new_index = cat.package_dir / 'references' / 'feature-catalog' / INDEX_NAME
    old_dir = cat.package_dir / 'feature-catalog'
    if new_index.is_file():
        if READING_LAYOUT_RE.search(_read(new_index)):
            print(f'{args.skill}: already converted')
            return 0
        return cl.main([str(cat.package_dir), '--repo-root', str(repo_root), '--write'])
    if old_dir.is_dir():
        code = cc.main([str(cat.package_dir), '--write'])
        if code != 0:
            return code
        return cl.main([str(cat.package_dir), '--repo-root', str(repo_root), '--write'])
    print(f'error: {args.skill} has no catalog to convert', file=sys.stderr)
    return 1

# ── the command line ────────────────────────────────────────────────

def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description='Check, sync, add, drift, facts and convert for a feature catalog.')
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument('--repo-root', default=None, help='Defaults to the git root of the working folder.')
    common.add_argument('--skills-root', '--path', dest='skills_root', default=None,
                        help='Defaults to .skilled/skills under the repo root. --path is a second name.')
    sub = parser.add_subparsers(dest='command', required=True)

    check = sub.add_parser('check', parents=[common], help='Validate packages and the computed parts.')
    check.add_argument('skills', nargs='*')
    check.add_argument('--staged', action='store_true', help='Only packages with a staged file.')
    check.add_argument('--new', action='store_true',
                       help='With --staged: judge the staged content against HEAD and report only added faults.')
    check.add_argument('--all', action='store_true', help='Every package under the skills root.')
    check.add_argument('--json', action='store_true')
    check.set_defaults(func=cmd_check)

    sync = sub.add_parser('sync', parents=[common], help='Write the parts that can be computed.')
    sync.add_argument('skill')
    sync.add_argument('--write', action='store_true', help='Write. Without it the run only reports.')
    sync.set_defaults(func=cmd_sync)

    add = sub.add_parser('add', parents=[common], help='Write a skeleton for a new feature, then sync.')
    add.add_argument('skill')
    add.add_argument('--category', required=True)
    add.add_argument('--feature', required=True)
    add.add_argument('--file', default=None)
    add.add_argument('--source', action='append', default=[])
    add.set_defaults(func=cmd_add)

    drift = sub.add_parser('drift', parents=[common], help='Report what moved after its section.')
    drift.add_argument('skill', nargs='?', default=None)
    drift.add_argument('--all', action='store_true')
    drift.add_argument('--strict', action='store_true', help='Exit 1 when the list is not empty.')
    drift.set_defaults(func=cmd_drift)

    facts = sub.add_parser('facts', parents=[common], help='List the facts a rewrite lost.')
    facts.add_argument('skill')
    facts.add_argument('--against', required=True)
    facts.add_argument('--accepted', default=None)
    facts.set_defaults(func=cmd_facts)

    convert = sub.add_parser('convert', parents=[common], help='Run the existing converters.')
    convert.add_argument('skill')
    convert.set_defaults(func=cmd_convert)

    args = parser.parse_args(argv)
    if args.command == 'drift' and not args.all and not args.skill:
        parser.error('drift needs a skill or --all')
    return args.func(args)

if __name__ == '__main__':
    sys.exit(main())
