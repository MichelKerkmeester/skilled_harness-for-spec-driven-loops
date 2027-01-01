#!/usr/bin/env python3
"""Deterministic converter from one-file-per-feature catalogs to the consolidated layout.

Reads a package's feature-catalog/ folder, builds the new references/feature-catalog/ layout
(root index, category files, pinned feature files), proves no content was lost,
and rewrites links across tracked text files. No model rewrites catalog text.

This is the first of two steps. Run catalog_layout.py on the result to get the tables,
the feature lists and the one Source table per feature that validate_catalog_package.py asks for.

Usage:
  consolidate_catalog.py <package dir>              dry run, writes nothing
  consolidate_catalog.py <package dir> --write      convert and rewrite links
  consolidate_catalog.py <package dir> --check REF  compare disk vs git ref
  consolidate_catalog.py <package dir> --topics FILE.json
  consolidate_catalog.py <package dir> --keep-folder  stay in feature-catalog/ instead of references/feature-catalog/
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Set, Tuple

CATEGORY_FILE_MAX_BYTES = 40000
# The only detail file of a catalog, and the start of each name when there are more.
SINGLE_DETAIL_NAME = 'features.md'
SUBJECT_PREFIX = 'features--'

ROOT_INDEX_NAMES = ('feature-catalog.md', 'FEATURE-CATALOG.md')

# These files stay as standalone pinned feature files after conversion because a
# router, manifest config, export rule or validator names them by their old path.
# Moving them would break those references, so they keep their detail unchanged.
PINNED_FEATURES = frozenset({
    'system-skilled-advisor/cli-surface/advisor-recommend',
    'system-skilled-advisor/cli-surface/advisor-status',
    'system-skilled-advisor/cli-surface/advisor-rebuild',
    'system-skilled-advisor/cli-surface/advisor-validate',
    'system-skilled-advisor/cli-surface/skill-advisor-cli',
    'mcp-browser-use/mcp-chrome-devtools/mcp-parallel-instances/lighthouse-and-performance-trace',
    'system-skilled-bots/factory/software-factory',
    'sk-doc/packet-authored-registry-routing/packet-authored-registry-routing',
})

# Record trees and dependency directories are never rewritten: they hold copies,
# run output or third-party code, not the repository's own prose.
SKIP_DIRS = frozenset({'changelog', 'specs', 'node_modules', 'benchmark', 'z_benchmark'})
GENERATED_FILES = frozenset({
    'leaf-manifest.json', 'leaf-aliases.json', 'trigger-index.json',
    'corpus-manifest.json', 'generation-diagnostics.json', 'phrase-variants.json',
})
# Code and data files are never rewritten automatically; a mention there needs a
# human who understands the code, so each one is reported instead.
CODE_EXTENSIONS = frozenset({'.ts', '.js', '.cjs', '.mjs', '.py', '.json', '.yaml', '.yml'})

METADATA_DROP_KEYS = frozenset({'group', 'canonical catalog source', 'feature file path'})

FRONTMATTER_RE = re.compile(r'\A---\s*\n(.*?)\n---(?:\s*\n|\Z)', re.DOTALL)
MD_LINK_RE = re.compile(r'\[([^\]]*)\]\(([^)]+)\)')
HEADING_RE = re.compile(r'^(#{1,6})\s+(.+?)\s*$')
FENCE_RE = re.compile(r'^(`{3,}|~{3,})')
LIST_ITEM_RE = re.compile(r'^\s*(?:[-+*]|\d+[.)])\s+')
TABLE_ROW_RE = re.compile(r'^\s*\|')
# Plain path mentions in prose: a relative path ending in .md, or a directory
# path ending in a slash. Both are resolved before anything is changed. The
# directory pattern refuses a match followed by more path characters, so a
# bare '../' inside a longer path is never rewritten on its own.
MD_TOKEN_RE = re.compile(r'(?<![\w])((?:\.\./|\./)?(?:[A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+\.md)(?![\w])')
DIR_TOKEN_RE = re.compile(r'(?<![\w])((?:\.\./|\./)?(?:[A-Za-z0-9_.-]+/)+)(?![\w./-])')
# Loss comparison neutralizes path tokens, which the conversion may recompute.
BACKTICK_SPAN_RE = re.compile(r'`([^`]*)`')
BARE_MD_TOKEN_RE = re.compile(r'(?<![\w`])(?:\.\./|\./)?(?:[A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+\.md(?![\w])')


def _neutralize_span(match: 're.Match') -> str:
    """Replace a backtick span that holds a path or fragment with a placeholder."""
    inner = match.group(1)
    if '/' in inner or '#' in inner or inner.endswith('.md'):
        return '<PATH>'
    return match.group(0)

# Every document in references/ needs both fields, and most old feature files had neither.
DEFAULT_TIER = 'normal'
DEFAULT_CONTEXT = 'general'
OLD_SECTION_HEADINGS = frozenset({'overview', 'how it works', 'source files', 'source metadata'})
# Source-files subheadings the converter renames or re-levels by design; the
# content under them is compared, the heading words are not.
SOURCE_SUBHEADING_TITLES = frozenset({'implementation', 'validation', 'validation and tests', 'tests'})

YAML_ESCAPES = {'n': '\n', 't': '\t', 'r': '\r', '"': '"', '\\': '\\'}


def slug_base(title: str) -> str:
    """GitHub heading slug base: lowercase, strip punctuation, spaces to hyphens."""
    value = title.strip().lower()
    value = re.sub(r'[^\w\s-]', '', value, flags=re.UNICODE)
    return re.sub(r'\s', '-', value)


def assign_slugs(titles: Sequence[str]) -> List[str]:
    """Assign unique slugs, appending -1, -2 to repeats within one file."""
    occurrences: Dict[str, int] = {}
    result: List[str] = []
    for title in titles:
        base = slug_base(title)
        slug = base
        while slug in occurrences:
            occurrences[base] = occurrences.get(base, 0) + 1
            slug = f'{base}-{occurrences[base]}'
        occurrences[slug] = 0
        result.append(slug)
    return result


def parse_yaml_scalar(raw: str) -> str:
    """Parse one YAML scalar: double-quoted (with escapes), single-quoted, or plain.

    Unknown backslash sequences keep their backslash: an old file may hold a
    Windows path that no parser agreed on, and dropping the backslash would
    change the text.
    """
    value = raw.strip()
    if len(value) >= 2 and value[0] == '"' and value[-1] == '"':
        body = value[1:-1]
        out: List[str] = []
        i = 0
        while i < len(body):
            ch = body[i]
            if ch == '\\' and i + 1 < len(body):
                nxt = body[i + 1]
                if nxt in YAML_ESCAPES:
                    out.append(YAML_ESCAPES[nxt])
                else:
                    out.append(ch)
                    out.append(nxt)
                i += 2
            else:
                out.append(ch)
                i += 1
        return ''.join(out)
    if len(value) >= 2 and value[0] == "'" and value[-1] == "'":
        return value[1:-1].replace("''", "'")
    return value


def format_yaml_scalar(value: str) -> str:
    """Format a string as a double-quoted YAML scalar.

    Quotes and backslashes that belong to the text are escaped, never stripped,
    so a strict YAML parser reads back exactly the string that was meant.
    """
    escaped = (value.replace('\\', '\\\\').replace('"', '\\"')
               .replace('\n', '\\n').replace('\t', '\\t').replace('\r', '\\r'))
    return f'"{escaped}"'


def parse_frontmatter(text: str) -> Tuple[Dict[str, str], str]:
    """Return (fields dict, body text after frontmatter)."""
    match = FRONTMATTER_RE.match(text)
    if match is None:
        return {}, text
    fields: Dict[str, str] = {}
    raw = match.group(1)
    for line in raw.splitlines():
        kv = re.match(r'^(\w+):\s*(.*)$', line)
        if kv is None:
            continue
        key, value = kv.group(1), kv.group(2).strip()
        if value:
            fields[key] = parse_yaml_scalar(value)
    list_match = re.search(r'^(\w+):\s*\n((?:\s+- .+\n?)+)', raw, re.MULTILINE)
    if list_match:
        items = re.findall(r'^\s*-\s+(.+)$', list_match.group(2), re.MULTILINE)
        fields[list_match.group(1)] = '\n'.join(parse_yaml_scalar(item) for item in items)
    body = text[match.end():]
    return fields, body


def format_frontmatter(fields: Dict[str, str], list_fields: Dict[str, List[str]]) -> str:
    """Format a frontmatter block."""
    lines = ['---']
    for key, value in fields.items():
        if not value:
            continue
        # Versions stand unquoted in every other document of the repository.
        lines.append(f'{key}: {value if key == "version" else format_yaml_scalar(value)}')
    for key, items in list_fields.items():
        if not items:
            continue
        lines.append(f'{key}:')
        for item in items:
            lines.append(f'  - {format_yaml_scalar(item)}')
    lines.append('---')
    return '\n'.join(lines) + '\n\n'


def fence_regions(lines: Sequence[str]) -> Set[int]:
    """Indices of lines inside a code fence, fence markers included."""
    regions: Set[int] = set()
    fence_char: Optional[str] = None
    fence_len = 0
    for idx, raw_line in enumerate(lines):
        stripped = raw_line.lstrip()
        fence_match = FENCE_RE.match(stripped)
        if fence_match is not None:
            marker = fence_match.group(1)
            if fence_char is None:
                fence_char = marker[0]
                fence_len = len(marker)
                regions.add(idx)
                continue
            if marker[0] == fence_char and len(marker) >= fence_len and not stripped[len(marker):].strip():
                regions.add(idx)
                fence_char = None
                fence_len = 0
                continue
        if fence_char is not None:
            regions.add(idx)
    return regions


def extract_fenced_blocks(text: str) -> List[List[str]]:
    """Verbatim fenced blocks of a document, opening marker through closing marker.

    An unclosed fence runs to the end of the text. Blocks are compared verbatim
    during the loss check because everything inside a fence must survive byte for
    byte.
    """
    blocks: List[List[str]] = []
    current: Optional[List[str]] = None
    fence_char: Optional[str] = None
    fence_len = 0
    for raw_line in text.splitlines():
        stripped = raw_line.lstrip()
        fence_match = FENCE_RE.match(stripped)
        if fence_match is not None:
            marker = fence_match.group(1)
            if fence_char is None:
                fence_char = marker[0]
                fence_len = len(marker)
                current = [raw_line]
                continue
            if marker[0] == fence_char and len(marker) >= fence_len and not stripped[len(marker):].strip():
                if current is not None:
                    current.append(raw_line)
                    blocks.append(current)
                current = None
                fence_char = None
                fence_len = 0
                continue
        if current is not None:
            current.append(raw_line)
    if current:
        blocks.append(current)
    return blocks


def contains_block(content: str, block: Sequence[str]) -> bool:
    """True when block appears as contiguous lines in content."""
    haystack = content.splitlines()
    size = len(block)
    if size == 0:
        return True
    for i in range(len(haystack) - size + 1):
        if haystack[i:i + size] == list(block):
            return True
    return False


def iter_headings(text: str) -> List[Tuple[int, str, int]]:
    """Return [(level, title, line_index)] for ATX headings outside code fences."""
    headings: List[Tuple[int, str, int]] = []
    fence_char: Optional[str] = None
    fence_len = 0
    for line_index, raw_line in enumerate(text.splitlines()):
        stripped = raw_line.lstrip()
        fence_match = FENCE_RE.match(stripped)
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
        heading_match = HEADING_RE.match(raw_line)
        if heading_match is None:
            continue
        level = len(heading_match.group(1))
        title = re.sub(r'\s+#+\s*$', '', heading_match.group(2)).strip()
        headings.append((level, title, line_index))
    return headings


def iter_headings_with_slugs(text: str) -> List[Tuple[int, str, int, str]]:
    """Return [(level, title, line_index, slug)] with per-file unique slugs.

    The assignment mirrors the package validator exactly: every heading in file
    order takes part, and a repeated base slug gets -1, -2, and so on.
    """
    occurrences: Dict[str, int] = {}
    result: List[Tuple[int, str, int, str]] = []
    for level, title, line_index in iter_headings(text):
        base = slug_base(title)
        slug = base
        while slug in occurrences:
            occurrences[base] = occurrences.get(base, 0) + 1
            slug = f'{base}-{occurrences[base]}'
        occurrences[slug] = 0
        result.append((level, title, line_index, slug))
    return result


def clean_heading_title(title: str) -> str:
    return re.sub(r'[`*]', '', title).strip()


def strip_section_number(title: str) -> str:
    """Remove a leading 'N. ' or 'N) ' number from an old H2 section title."""
    return re.sub(r'^\d+[.)]\s+', '', title).strip()


def extract_md_links(text: str) -> List[Tuple[str, str]]:
    """Return [(link_text, target)] for every markdown link."""
    return [(m.group(1), m.group(2)) for m in MD_LINK_RE.finditer(text)]


def split_link_target(target: str) -> Tuple[str, str]:
    """Split 'path.md#fragment' into ('path.md', 'fragment')."""
    file_part, sep, fragment = target.partition('#')
    return file_part.strip(), fragment.strip() if sep else ''


def rel_posix(target: Path, base: Path) -> str:
    """Relative path from base to target, always with forward slashes."""
    return os.path.relpath(str(target), str(base)).replace(os.sep, '/')


def is_relative_to(path: Path, base: Path) -> bool:
    try:
        path.resolve().relative_to(base.resolve())
        return True
    except ValueError:
        return False


@dataclass
class FeatureFile:
    """One old-style feature file under feature-catalog/<category>/."""
    path: Path
    category_dir: str
    stem: str
    frontmatter: Dict[str, str]
    h1_title: str
    h1_raw: str
    intro_lines: List[str]
    sections: Dict[str, List[str]]
    extra_sections: List[Tuple[str, List[str]]]
    raw_text: str

    @property
    def title(self) -> str:
        return self.frontmatter.get('title', self.h1_title)

    @property
    def description(self) -> str:
        return self.frontmatter.get('description', '')

    @property
    def trigger_phrases(self) -> List[str]:
        raw = self.frontmatter.get('trigger_phrases', '')
        return [p for p in raw.split('\n') if p.strip()]

    @property
    def version(self) -> str:
        return self.frontmatter.get('version', '')


@dataclass
class RootEntry:
    """One feature entry in the root index."""
    title: str
    category_heading: str
    link_target: Optional[str]
    summary_lines: List[str]
    line_index: int
    folded: bool = False


@dataclass
class Category:
    """One category: a root H2 plus its features."""
    heading: str
    heading_raw: str
    features: List[Tuple[RootEntry, FeatureFile]] = field(default_factory=list)
    intro_lines: List[str] = field(default_factory=list)
    # Entries that stand in the index alone, with no feature file behind them.
    index_only: List[Tuple[str, List[str]]] = field(default_factory=list)


@dataclass
class FeatureTarget:
    """Where one feature's detail landed: file and assigned heading slug."""
    relpath: str
    slug: str
    line_index: int


def catalog_home(keep_folder: bool) -> str:
    """The folder of a converted catalog, relative to its package."""
    return 'feature-catalog' if keep_folder else 'references/feature-catalog'


@dataclass
class ConversionPlan:
    """The full plan for converting one package."""
    package_dir: Path
    package_id: str
    root_index_path: Path
    root_frontmatter: Dict[str, str]
    root_title: str
    root_h1: str
    root_preamble: List[str]
    root_extra_sections: List[Tuple[str, List[str]]] = field(default_factory=list)
    categories: List[Category] = field(default_factory=list)
    notes: List[str] = field(default_factory=list)
    target_files: Dict[str, str] = field(default_factory=dict)
    feature_targets: Dict[str, FeatureTarget] = field(default_factory=dict)
    link_map: Dict[Path, Tuple[Path, Optional[str]]] = field(default_factory=dict)
    link_titles: Dict[Path, str] = field(default_factory=dict)
    folded_features: List[str] = field(default_factory=list)
    pinned_features: List[str] = field(default_factory=list)
    split_categories: Dict[str, List[str]] = field(default_factory=dict)
    needs_topics: List[str] = field(default_factory=list)
    file_problems: List[str] = field(default_factory=list)
    rewritten_in_text: int = 0
    old_file_count: int = 0
    keep_folder: bool = False

    @property
    def target_dir(self) -> str:
        """Directory name the converted catalog lands in."""
        return catalog_home(self.keep_folder)


def find_package_id(package_dir: Path, repo_root: Path) -> str:
    """Return the package id: path under .skilled/skills."""
    skills_root = repo_root / '.skilled' / 'skills'
    try:
        return package_dir.resolve().relative_to(skills_root.resolve()).as_posix()
    except ValueError:
        return package_dir.name


def find_root_index(catalog_dir: Path) -> Optional[Path]:
    """Find the root index file, comparing names case-insensitively."""
    if not catalog_dir.exists():
        return None
    names = {n.casefold() for n in ROOT_INDEX_NAMES}
    for entry in sorted(catalog_dir.iterdir()):
        if entry.is_file() and entry.name.casefold() in names:
            return entry
    return None


def find_repo_root(package_dir: Path) -> Path:
    """Walk up from package_dir to find the repo root (the dir containing .skilled)."""
    current = package_dir.resolve()
    for parent in [current, *current.parents]:
        if (parent / '.skilled').is_dir():
            return parent
    return current


def parse_feature_file(path: Path, catalog_dir: Path) -> FeatureFile:
    text = path.read_text(encoding='utf-8')
    frontmatter, body = parse_frontmatter(text)
    rel = path.relative_to(catalog_dir)
    parts = rel.parts
    category_dir = parts[0] if len(parts) > 1 else ''
    stem = path.stem

    lines = body.splitlines()
    headings = iter_headings(body)

    h1_title = ''
    h1_raw = ''
    intro_lines: List[str] = []
    sections: Dict[str, List[str]] = {}
    extra_sections: List[Tuple[str, List[str]]] = []

    h1_index = None
    for level, title, line_index in headings:
        if level == 1:
            h1_raw = title
            h1_title = clean_heading_title(title)
            h1_index = line_index
            break

    if h1_index is None:
        intro_lines = lines
        return FeatureFile(
            path=path, category_dir=category_dir, stem=stem,
            frontmatter=frontmatter, h1_title=stem, h1_raw=stem,
            intro_lines=intro_lines, sections=sections,
            extra_sections=extra_sections, raw_text=text,
        )

    first_h2_index = None
    for level, title, line_index in headings:
        if level == 2 and line_index > h1_index:
            first_h2_index = line_index
            break

    if first_h2_index is not None:
        intro_lines = lines[h1_index + 1:first_h2_index]
    else:
        intro_lines = lines[h1_index + 1:]

    while intro_lines and (not intro_lines[0].strip() or intro_lines[0].strip() == '---'):
        intro_lines.pop(0)
    while intro_lines and (not intro_lines[-1].strip() or intro_lines[-1].strip() == '---'):
        intro_lines.pop()

    h2_headings = [(t, i) for l, t, i in headings if l == 2 and i > h1_index]
    for idx, (title, line_index) in enumerate(h2_headings):
        end = h2_headings[idx + 1][1] if idx + 1 < len(h2_headings) else len(lines)
        body_lines = lines[line_index + 1:end]
        while body_lines and (not body_lines[0].strip() or body_lines[0].strip() == '---'):
            body_lines.pop(0)
        while body_lines and (not body_lines[-1].strip() or body_lines[-1].strip() == '---'):
            body_lines.pop()

        normalized = strip_section_number(title).lower()
        if normalized == 'overview':
            sections['overview'] = body_lines
        elif normalized == 'how it works':
            sections['how_it_works'] = body_lines
        elif normalized == 'source files':
            sections['source_files'] = body_lines
        elif normalized == 'source metadata':
            sections['source_metadata'] = body_lines
        else:
            extra_sections.append((title, body_lines))

    return FeatureFile(
        path=path, category_dir=category_dir, stem=stem,
        frontmatter=frontmatter, h1_title=h1_title, h1_raw=h1_raw,
        intro_lines=intro_lines, sections=sections,
        extra_sections=extra_sections, raw_text=text,
    )


INDEX_LABELS = frozenset({'description', 'current reality'})


def is_index_label(line: str) -> bool:
    match = HEADING_RE.match(line)
    return bool(match and len(match.group(1)) >= 4 and clean_heading_title(match.group(2)).lower() in INDEX_LABELS)


def catalog_link_target(line: str, base: Path, catalog_dir: Path) -> Optional[str]:
    """Return the last link of an index line that leads to a feature file of this catalog."""
    found = None
    for _text, target in extract_md_links(line):
        file_part, _ = split_link_target(target)
        if file_part.lower().endswith('.md') and is_relative_to((base / file_part).resolve(), catalog_dir.resolve()):
            found = target
    return found


def is_pointer_line(stripped: str, target: Optional[str]) -> bool:
    """True for a line that only leads to the feature file. Prose around a link is text to keep."""
    if stripped.lower().startswith('see '):
        return True
    return target is not None and len(MD_LINK_RE.sub('', stripped)) < 40


def parse_root_index(root_path: Path, catalog_dir: Path) -> Tuple[Dict[str, str], str, List[str], List[Category], List[str], List[Tuple[str, List[str]]]]:
    """Parse the root index into frontmatter, H1, preamble, categories, notes, extra sections."""
    text = root_path.read_text(encoding='utf-8')
    frontmatter, body = parse_frontmatter(text)
    lines = body.splitlines()
    headings = iter_headings(body)

    root_title = frontmatter.get('title', '')
    h1 = ''
    h1_index = None
    for level, title, line_index in headings:
        if level == 1:
            h1 = clean_heading_title(title)
            h1_index = line_index
            break

    preamble: List[str] = []
    categories: List[Category] = []
    notes: List[str] = []

    if h1_index is None:
        return frontmatter, '', [], [], ['root index has no H1'], []

    # H2 sections that are not categories: overview preamble and summary tables
    NON_CATEGORY_H2 = frozenset({'overview', 'feature count summary', 'capability count summary', 'summary'})

    all_h2 = [(t, i) for l, t, i in headings if l == 2 and i > h1_index]
    h2_list = [
        (t, i) for t, i in all_h2
        if strip_section_number(t).lower() not in NON_CATEGORY_H2
    ]

    # Merge non-category H2 content into the preamble. The overview keeps its
    # heading, because an index has to open with one.
    preamble_end = h2_list[0][1] if h2_list else len(lines)
    preamble = lines[h1_index + 1:preamble_end]
    non_category_lines = {i for t, i in all_h2 if strip_section_number(t).lower() in NON_CATEGORY_H2}
    overview_lines = {i for t, i in all_h2 if strip_section_number(t).lower() == 'overview'}
    preamble = [
        '## OVERVIEW' if idx in overview_lines else line
        for idx, line in enumerate(preamble, start=h1_index + 1)
        if idx in overview_lines or idx not in non_category_lines
    ]
    while preamble and (not preamble[0].strip() or preamble[0].strip() == '---'):
        preamble.pop(0)
    while preamble and (not preamble[-1].strip() or preamble[-1].strip() == '---'):
        preamble.pop()

    for cat_idx, (cat_title, cat_line) in enumerate(h2_list):
        # A category ends at the next H2 of any kind, not just the next
        # category: a trailing summary section must not be swallowed into the
        # last feature entry, or that entry's link lands below the section.
        later_h2 = [i for _t, i in all_h2 if i > cat_line]
        cat_end = later_h2[0] if later_h2 else len(lines)
        cat_heading_raw = cat_title
        cat_heading = strip_section_number(cat_title)

        cat_block_headings = [
            (l, t, i) for l, t, i in headings
            if l == 3 and cat_line < i < cat_end
        ]

        category = Category(heading=cat_heading, heading_raw=cat_heading_raw)

        if cat_block_headings:
            cat_intro = lines[cat_line + 1:cat_block_headings[0][2]]
        else:
            cat_intro = lines[cat_line + 1:cat_end]
        while cat_intro and (not cat_intro[0].strip() or cat_intro[0].strip() == '---'):
            cat_intro.pop(0)
        while cat_intro and (not cat_intro[-1].strip() or cat_intro[-1].strip() == '---'):
            cat_intro.pop()
        category.intro_lines = cat_intro

        for h3_idx, (level, h3_title, h3_line) in enumerate(cat_block_headings):
            h3_end = cat_block_headings[h3_idx + 1][2] if h3_idx + 1 < len(cat_block_headings) else cat_end
            block_lines = lines[h3_line + 1:h3_end]

            block_headings = [
                (l, t, i) for l, t, i in headings
                if l >= 4 and h3_line < i < h3_end
            ]
            folded = any(
                l == 4 and clean_heading_title(t).lower() == 'implementation'
                for l, t, i in block_headings
            )

            pointer_target = None
            mentioned_target = None
            summary_lines: List[str] = []
            for line in block_lines:
                stripped = line.strip()
                if not stripped or stripped == '---':
                    continue
                target = catalog_link_target(line, root_path.parent, catalog_dir)
                if is_pointer_line(stripped, target):
                    pointer_target = target or pointer_target
                    continue
                mentioned_target = target or mentioned_target
                # Skip H4+ sub-heading labels, keep only their body text
                sub_heading = HEADING_RE.match(line)
                if sub_heading and len(sub_heading.group(1)) >= 4:
                    continue
                summary_lines.append(line)

            link_target = pointer_target or mentioned_target
            if link_target is None:
                body = [l for l in block_lines if not is_index_label(l) and l.strip() != '---']
                if any(l.strip() for l in body):
                    category.index_only.append((clean_heading_title(h3_title), squeeze_blank_lines(body)))
                continue

            entry = RootEntry(
                title=clean_heading_title(h3_title),
                category_heading=cat_heading,
                link_target=link_target,
                summary_lines=summary_lines,
                line_index=h3_line,
                folded=folded,
            )

            file_part, _ = split_link_target(link_target)
            feature_path = catalog_dir / (root_path.parent / file_part).resolve().relative_to(catalog_dir.resolve())
            if feature_path.exists():
                category.features.append((entry, parse_feature_file(feature_path, catalog_dir)))
                continue
            notes.append(f'root H3 {entry.title!r} links to missing file: {link_target}')

        categories.append(category)

    # Handle table-based root indexes: rows linking feature files with no H3.
    # A feature with an entry of its own anywhere is only mentioned here.
    listed = {ff.path for category in categories for _, ff in category.features}
    for cat_idx, (cat_title, cat_line) in enumerate(h2_list):
        # A category ends at the next H2 of any kind, not just the next
        # category: a trailing summary section must not be swallowed into the
        # last feature entry, or that entry's link lands below the section.
        later_h2 = [i for _t, i in all_h2 if i > cat_line]
        cat_end = later_h2[0] if later_h2 else len(lines)
        cat_block = '\n'.join(lines[cat_line:cat_end])
        category = categories[cat_idx]

        for link_text, target in extract_md_links(cat_block):
            file_part, _ = split_link_target(target)
            if not file_part.lower().endswith('.md'):
                continue
            resolved = (root_path.parent / file_part).resolve()
            try:
                rel_to_catalog = resolved.relative_to(catalog_dir.resolve())
            except ValueError:
                continue
            feature_path = catalog_dir / rel_to_catalog
            if not feature_path.exists():
                continue
            if feature_path in listed:
                continue
            ff = parse_feature_file(feature_path, catalog_dir)
            entry = RootEntry(
                title=ff.title,
                category_heading=category.heading,
                link_target=target,
                summary_lines=[ff.description] if ff.description else [],
                line_index=cat_line,
                folded=False,
            )
            category.features.append((entry, ff))
            listed.add(feature_path)
            notes.append(
                f'root links {rel_to_catalog} from a table with no H3, '
                f'used frontmatter title {ff.title!r}'
            )

    # Non-category H2 sections after the preamble region (a trailing summary
    # table, say) are kept as their own sections so no root content is dropped.
    extra_sections: List[Tuple[str, List[str]]] = []
    for title, idx in all_h2:
        if strip_section_number(title).lower() not in NON_CATEGORY_H2 or idx <= preamble_end:
            continue
        later = [i for _t, i in all_h2 if i > idx]
        end = later[0] if later else len(lines)
        body = lines[idx + 1:end]
        while body and (not body[0].strip() or body[0].strip() == '---'):
            body.pop(0)
        while body and (not body[-1].strip() or body[-1].strip() == '---'):
            body.pop()
        extra_sections.append((title, body))

    return frontmatter, h1, preamble, categories, notes, extra_sections


def has_leaf_manifest_feature_catalog(package_dir: Path) -> bool:
    """Check leaf-manifest.config.json for 'feature-catalog' in leafRoots."""
    config_path = package_dir / 'leaf-manifest.config.json'
    if not config_path.exists():
        return False
    try:
        data = json.loads(config_path.read_text(encoding='utf-8'))
        roots = data.get('leafRoots', [])
        return 'feature-catalog' in roots
    except (json.JSONDecodeError, OSError):
        return False


def is_pinned(package_id: str, category_dir: str, stem: str) -> bool:
    key = f'{package_id}/{category_dir}/{stem}'
    return key in PINNED_FEATURES


def find_catalog_file_problems(plan: ConversionPlan, catalog_dir: Path) -> List[str]:
    """Files the conversion would delete without moving: unlinked or not Markdown.

    The old folder is removed wholesale, so anything inside it that no root entry
    links to would be destroyed silently. Those files stop the write instead.
    """
    problems: List[str] = []
    linked = {ff.path.resolve() for c in plan.categories for _, ff in c.features}
    linked.add(plan.root_index_path.resolve())
    for path in sorted(catalog_dir.rglob('*')):
        if not path.is_file():
            continue
        rel = path.relative_to(catalog_dir).as_posix()
        if path.suffix.lower() != '.md':
            problems.append(f'not Markdown, would be deleted: {rel}')
        elif path.resolve() not in linked:
            problems.append(f'no root entry links to it, would be deleted: {rel}')
    return problems


def build_plan(package_dir: Path, topics_map: Optional[Dict] = None, keep_folder: bool = False) -> ConversionPlan:
    """Build the full conversion plan without writing anything."""
    package_dir = package_dir.resolve()
    repo_root = find_repo_root(package_dir)
    package_id = find_package_id(package_dir, repo_root)
    catalog_dir = package_dir / 'feature-catalog'

    plan = ConversionPlan(
        package_dir=package_dir,
        package_id=package_id,
        root_index_path=catalog_dir / 'feature-catalog.md',
        root_frontmatter={},
        root_title='',
        root_h1='',
        root_preamble=[],
        keep_folder=keep_folder,
    )

    if not catalog_dir.exists():
        plan.notes.append(f'no feature-catalog directory at {catalog_dir}')
        return plan

    root_path = find_root_index(catalog_dir)
    if root_path is None:
        plan.notes.append(f'no root index found in {catalog_dir}')
        return plan

    plan.root_index_path = root_path
    fm, h1, preamble, categories, notes, extra_sections = parse_root_index(root_path, catalog_dir)
    plan.root_frontmatter = fm
    plan.root_title = fm.get('title', h1)
    plan.root_h1 = h1
    plan.root_preamble = preamble
    plan.root_extra_sections = extra_sections
    plan.categories = categories
    plan.notes.extend(notes)

    plan.old_file_count = len(list(catalog_dir.rglob('*.md')))
    plan.file_problems = find_catalog_file_problems(plan, catalog_dir)

    no_fold = has_leaf_manifest_feature_catalog(package_dir)

    for category in plan.categories:
        for entry, ff in category.features:
            if is_pinned(package_id, ff.category_dir, ff.stem):
                plan.pinned_features.append(f'{ff.category_dir}/{ff.stem}')
            elif len(category.features) == 1 and not no_fold and not entry.folded:
                plan.folded_features.append(f'{ff.category_dir}/{ff.stem}')

    # An index that would grow past the size limit hands its largest folded
    # feature back to a category file until it fits or nothing is folded.
    sizes = {f'{ff.category_dir}/{ff.stem}': len(ff.raw_text) for c in categories for _, ff in c.features}
    root_relpath = f'{plan.target_dir}/feature-catalog.md'
    while True:
        build_target_files(plan, topics_map)
        if not plan.folded_features or len(plan.target_files[root_relpath].encode('utf-8')) <= CATEGORY_FILE_MAX_BYTES:
            return plan
        plan.folded_features.remove(max(plan.folded_features, key=sizes.__getitem__))


# ───────────────────────────────────────────────────────────────
# Content building
# ───────────────────────────────────────────────────────────────


class ContentBuilder:
    """Accumulates output lines and remembers which old directory each block came from.

    Link targets in the old text are relative to the old file, so every block
    keeps its source directory until the link rewrite pass runs, after all
    heading slugs are known.
    """

    def __init__(self) -> None:
        self.lines: List[str] = []
        self.spans: List[Tuple[int, int, Path]] = []
        self.feature_lines: Dict[str, int] = {}

    def line(self, text: str) -> None:
        self.lines.append(text)

    def block(self, lines: Sequence[str], base: Optional[Path]) -> None:
        start = len(self.lines)
        self.lines.extend(lines)
        if base is not None and lines:
            self.spans.append((start, len(self.lines), base))

    def sep(self) -> None:
        if self.lines and self.lines[-1] != '':
            self.lines.append('')

    def mark(self, key: str) -> None:
        """Record that the next line is the feature heading for key."""
        self.feature_lines[key] = len(self.lines)

    def text(self) -> str:
        lines = list(self.lines)
        while lines and not lines[-1].strip():
            lines.pop()
        return '\n'.join(lines) + '\n'


def prose_paragraphs(lines: Sequence[str]) -> List[Tuple[str, List[str]]]:
    """(normalized text, lines) of plain prose paragraphs.

    Fenced, list and table lines are never part of a prose paragraph, so a
    repeat inside them can never be dropped.
    """
    regions = fence_regions(lines)
    paragraphs: List[Tuple[str, List[str]]] = []
    current: List[str] = []

    def flush() -> None:
        if current:
            text = ' '.join(line.strip() for line in current).casefold()
            paragraphs.append((' '.join(text.split()), list(current)))
            current.clear()

    for idx, raw in enumerate(lines):
        if idx in regions or not raw.strip() or LIST_ITEM_RE.match(raw) or TABLE_ROW_RE.match(raw):
            flush()
            continue
        current.append(raw)
    flush()
    return paragraphs


def intro_repeat_drop(ff: FeatureFile) -> Tuple[List[str], Counter]:
    """Split intro lines into (lines to emit, allowance counter of dropped lines).

    The one drop the converter allows: a whole intro prose paragraph that
    reappears as a prose paragraph in the overview. The overview copy stays.
    Everything else, fenced, listed or tabulated included, is emitted as written.
    """
    overview = ff.sections.get('overview', [])
    overview_texts = {text for text, _ in prose_paragraphs(overview)}
    if not overview_texts:
        return list(ff.intro_lines), Counter()
    regions = fence_regions(ff.intro_lines)
    emit: List[str] = []
    dropped: Counter = Counter()
    current: List[str] = []

    def flush() -> None:
        if not current:
            return
        text = ' '.join(line.strip() for line in current).casefold()
        text = ' '.join(text.split())
        if text and text in overview_texts:
            for line in current:
                norm = normalize_line_for_comparison(line).casefold()
                if norm:
                    dropped[norm] += 1
        else:
            emit.extend(current)
        current.clear()

    for idx, raw in enumerate(ff.intro_lines):
        if idx in regions or not raw.strip() or LIST_ITEM_RE.match(raw) or TABLE_ROW_RE.match(raw):
            flush()
            emit.append(raw)
            continue
        current.append(raw)
    flush()
    return emit, dropped


def relevel_headings(lines: Sequence[str], level: int) -> List[str]:
    """Re-level ATX headings one section deeper, leaving fenced lines untouched."""
    regions = fence_regions(lines)
    out: List[str] = []
    for idx, line in enumerate(lines):
        if idx in regions:
            out.append(line)
            continue
        heading_match = HEADING_RE.match(line)
        if heading_match is None:
            out.append(line)
            continue
        old_level = len(heading_match.group(1))
        new_level = max(level + 1 + (old_level - 2), level + 2)
        out.append(f'{"#" * new_level} {heading_match.group(2)}')
    return out


def parse_source_files_section(lines: List[str]) -> Tuple[List[str], List[str]]:
    """Split SOURCE FILES body into Implementation table and Validation table.

    Lines before the first recognized subheading belong to Implementation by
    default, so a fence block or preamble there is kept instead of dropped.
    """
    impl_lines: List[str] = []
    validation_lines: List[str] = []
    current: List[str] = impl_lines
    regions = fence_regions(lines)

    for idx, line in enumerate(lines):
        if idx in regions:
            current.append(line)
            continue
        heading_match = HEADING_RE.match(line)
        if heading_match:
            title = clean_heading_title(heading_match.group(2)).lower()
            if title == 'implementation':
                current = impl_lines
                continue
            if title in ('validation and tests', 'validation', 'tests'):
                current = validation_lines
                continue
        current.append(line)

    for lst in (impl_lines, validation_lines):
        while lst and not lst[0].strip():
            lst.pop(0)
        while lst and not lst[-1].strip():
            lst.pop()

    return impl_lines, validation_lines


def build_related_section(ff: FeatureFile) -> List[str]:
    """Build the Related section from SOURCE METADATA, dropping metadata keys."""
    metadata = ff.sections.get('source_metadata', [])
    if not metadata:
        return []

    related: List[str] = []
    for line in metadata:
        stripped = line.strip()
        if not stripped:
            continue

        kv_match = re.match(r'^[-*]?\s*(\w[\w ]*):', stripped)
        if kv_match:
            key = kv_match.group(1).lower().strip()
            if key in METADATA_DROP_KEYS:
                continue

        if stripped.lower().startswith('related references'):
            continue

        related.append(line)

    while related and not related[0].strip():
        related.pop(0)
    while related and not related[-1].strip():
        related.pop()

    return related


def normalize_description(desc: str) -> str:
    desc_normalized = re.sub(r'[`*_>#]', ' ', desc)
    return ' '.join(desc_normalized.casefold().split())


def emit_feature_section(
    b: ContentBuilder,
    entry: RootEntry,
    ff: FeatureFile,
    level: int,
    key: str,
    emit_heading: bool = True,
) -> None:
    """Emit one feature section at the given heading level into the builder."""
    base = ff.path.parent
    marks = '#' * level
    sub_marks = '#' * (level + 1)

    if emit_heading:
        b.mark(key)
        b.line(f'{marks} {entry.title}')
        b.line('')

    h1 = ff.h1_title
    fm_title = ff.frontmatter.get('title', '')
    if h1 and h1.lower() != entry.title.lower():
        # Emit the H1 as written, backticks included, so no character of the
        # old title is lost when it differs from the root entry title.
        b.block([f'**{ff.h1_raw or h1}**', ''], base)
    elif fm_title and fm_title.lower() != entry.title.lower() and fm_title != h1:
        b.block([f'**{fm_title}**', ''], base)

    intro_emit, _dropped = intro_repeat_drop(ff)
    overview = ff.sections.get('overview', [])
    how_it_works = ff.sections.get('how_it_works', [])
    source_files = ff.sections.get('source_files', [])
    impl_lines, validation_lines = parse_source_files_section(source_files)
    related_lines = build_related_section(ff)

    # The description is added only when the section text does not already carry it.
    desc = ff.description
    if desc:
        body_text = '\n'.join(
            intro_emit + overview + how_it_works + source_files
            + [line for _title, body in ff.extra_sections for line in body]
            + related_lines
        ).casefold()
        if normalize_description(desc) not in body_text:
            b.block([desc, ''], base)

    if intro_emit:
        b.block(intro_emit, base)
    if overview:
        b.sep()
        b.block(overview, base)
    if how_it_works:
        b.sep()
        b.line(f'{sub_marks} How It Works')
        b.line('')
        b.block(relevel_headings(how_it_works, level), base)
    if impl_lines:
        b.sep()
        b.line(f'{sub_marks} Implementation')
        b.line('')
        b.block(impl_lines, base)
    if validation_lines:
        b.sep()
        b.line(f'{sub_marks} Validation And Tests')
        b.line('')
        b.block(validation_lines, base)
    for extra_title, extra_body in ff.extra_sections:
        b.sep()
        b.line(f'{sub_marks} {strip_section_number(extra_title)}')
        b.line('')
        b.block(relevel_headings(extra_body, level), base)
    if related_lines:
        b.sep()
        b.line(f'{sub_marks} Related')
        b.line('')
        b.block(related_lines, base)


def category_file_title(plan: ConversionPlan, heading: str) -> str:
    base_title = re.sub(r':\s*Feature Catalog\s*$', '', plan.root_title, flags=re.IGNORECASE)
    return f'{base_title}: {heading}'


def build_category_file(
    plan: ConversionPlan,
    category: Category,
    features: List[Tuple[RootEntry, FeatureFile]],
) -> ContentBuilder:
    """Build the content of one category file."""
    b = ContentBuilder()
    cat_title = category_file_title(plan, category.heading)

    package_name = plan.package_id.split('/')[-1]
    description = f'Feature catalog for the {category.heading} category of the {package_name} skill.'

    # Every feature keeps its own phrases, repeats included, so the phrase
    # multiset of the old files matches the new frontmatter exactly.
    trigger_phrases: List[str] = []
    for entry, ff in features:
        trigger_phrases.extend(ff.trigger_phrases)

    versions = [ff.version for _, ff in features if ff.version]
    version = max(versions) if versions else ''

    importance_tiers = {ff.frontmatter.get('importance_tier', '') for _, ff in features}
    importance_tiers.discard('')
    context_types = {ff.frontmatter.get('contextType', '') for _, ff in features}
    context_types.discard('')

    fields: Dict[str, str] = {
        'title': cat_title,
        'description': description,
        'version': version,
    }
    fields['importance_tier'] = importance_tiers.pop() if len(importance_tiers) == 1 else DEFAULT_TIER
    fields['contextType'] = context_types.pop() if len(context_types) == 1 else DEFAULT_CONTEXT

    list_fields: Dict[str, List[str]] = {'trigger_phrases': trigger_phrases}

    for line in format_frontmatter(fields, list_fields).splitlines():
        b.line(line)
    b.line(f'# {cat_title}')
    b.line('')

    root_base = plan.root_index_path.parent
    if category.intro_lines:
        b.block(category.intro_lines, root_base)
        b.line('')

    for entry, ff in features:
        key = f'{ff.category_dir}/{ff.stem}'
        emit_feature_section(b, entry, ff, level=2, key=key)
        b.line('')

    return b


def build_pinned_file(plan: ConversionPlan, entry: RootEntry, ff: FeatureFile) -> ContentBuilder:
    """Build a pinned feature file: a category file that holds exactly one feature.

    The validator reads every file beside the root index as a category document, so the pinned file takes the category shape: an H1, then
    the feature as a single H2 whose text equals the root H3 text, with its
    sections one level deeper.
    """
    b = ContentBuilder()
    cat_title = category_file_title(plan, entry.category_heading)

    fields: Dict[str, str] = {
        'title': cat_title,
        'description': ff.description,
        'version': ff.version,
    }
    fields['importance_tier'] = ff.frontmatter.get('importance_tier') or DEFAULT_TIER
    fields['contextType'] = ff.frontmatter.get('contextType') or DEFAULT_CONTEXT

    list_fields: Dict[str, List[str]] = {'trigger_phrases': ff.trigger_phrases}

    for line in format_frontmatter(fields, list_fields).splitlines():
        b.line(line)
    b.line(f'# {cat_title}')
    b.line('')

    key = f'{ff.category_dir}/{ff.stem}'
    emit_feature_section(b, entry, ff, level=2, key=key)

    return b


def build_root_index(plan: ConversionPlan) -> ContentBuilder:
    """Build the new root index content."""
    b = ContentBuilder()

    fm = dict(plan.root_frontmatter)
    list_fields: Dict[str, List[str]] = {}

    existing_phrases_raw = fm.pop('trigger_phrases', '')
    existing_phrases = [p for p in existing_phrases_raw.split('\n') if p.strip()]
    # Folded features live in this file, so their phrases move into its
    # frontmatter; repeats are kept so no old phrase occurrence is lost.
    folded_phrases: List[str] = []
    for category in plan.categories:
        for entry, ff in category.features:
            key = f'{ff.category_dir}/{ff.stem}'
            if key in plan.folded_features:
                folded_phrases.extend(ff.trigger_phrases)
    if not existing_phrases:
        existing_phrases = [f"{plan.package_id.split('/')[-1]} feature catalog"]
    list_fields['trigger_phrases'] = existing_phrases + folded_phrases
    fm['importance_tier'] = fm.get('importance_tier') or DEFAULT_TIER
    fm['contextType'] = fm.get('contextType') or DEFAULT_CONTEXT

    for line in format_frontmatter(fm, list_fields).splitlines():
        b.line(line)
    b.line(f'# {plan.root_h1}')
    b.line('')

    root_base = plan.root_index_path.parent
    if plan.root_preamble:
        b.block(without_rules(plan.root_preamble), root_base)
        b.line('')

    for category in plan.categories:
        b.line(f'## {category.heading}')
        b.line('')
        if category.intro_lines:
            b.block(category.intro_lines, root_base)
            b.line('')

        for entry, ff in category.features:
            key = f'{ff.category_dir}/{ff.stem}'
            is_folded = key in plan.folded_features

            if is_folded:
                b.mark(key)
            b.line(f'### {entry.title}')
            b.line('')

            if entry.summary_lines:
                b.block(entry.summary_lines, root_base)
                b.line('')

            if is_folded:
                emit_feature_section(b, entry, ff, level=3, key=key, emit_heading=False)
                b.line('')
            else:
                target = plan.feature_targets.get(key)
                if target is not None:
                    name = target.relpath.replace(f'{plan.target_dir}/', '')
                    b.line(f'See [{name}]({name}#{target.slug})')
                else:
                    # An oversize category without a topics map has no record yet;
                    # the write stops on needs_topics before anything is written.
                    name = f'{SUBJECT_PREFIX}{ff.category_dir}.md'
                    b.line(f'See [{name}]({name}#{slug_base(entry.title)})')
                b.line('')

        for title, body in category.index_only:
            b.line(f'### {title}')
            b.line('')
            b.block(body, root_base)
            b.line('')
            # The package validator reads this sentence, a missing link would fail without it.
            b.line('No category file holds this entry.')
            b.line('')

    for title, body in plan.root_extra_sections:
        b.line(f'## {title}')
        b.line('')
        if body:
            b.block(body, root_base)
            b.line('')

    return b


# ───────────────────────────────────────────────────────────────
# Link rewriting
# ───────────────────────────────────────────────────────────────


@dataclass
class RewriteContext:
    """Everything the link rewrite needs to resolve a target before changing it."""
    link_map: Dict[Path, Tuple[Path, Optional[str]]]
    link_titles: Dict[Path, str]
    package_dir: Path
    repo_root: Path
    catalog_dir: Path
    references_dir: Path
    new_base: Path
    current_new_abs: Path
    external: bool

    @property
    def index_abs(self) -> Path:
        return self.references_dir.resolve() / 'feature-catalog.md'

    def holds_one_feature(self, new_abs: Path) -> bool:
        return sum(1 for target, _slug in self.link_map.values() if target == new_abs) == 1

    def mention_bases(self, old_base: Path) -> List[Path]:
        """Directories a plain mention may be read from: the file's own
        directory and its ancestors up to the repo root.

        Restricting the bases to ancestors keeps the same relative path in
        another package pointing at that package's file: a base that is not an
        ancestor of the mentioning file could make an unrelated mention
        resolve into this package's catalog and get rewritten by mistake.
        """
        bases = [old_base]
        for parent in old_base.parents:
            bases.append(parent)
            if parent == self.repo_root:
                break
        return bases


def remap_link_target(target: str, old_base: Path, ctx: RewriteContext) -> Optional[str]:
    """Compute the new target string for one markdown link, or None to leave it.

    Every target is resolved against the old file first: the same relative path
    in another package means another file and stays untouched.
    """
    if target.startswith(('http://', 'https://', 'mailto:', '#', '/')):
        return None
    file_part, fragment = split_link_target(target)
    if not file_part:
        return None
    resolved = (old_base / file_part).resolve()
    if resolved in ctx.link_map:
        new_abs, slug = ctx.link_map[resolved]
        if not ctx.external and new_abs == ctx.current_new_abs:
            return f'#{slug}' if slug else new_abs.name
        base = old_base if ctx.external else ctx.new_base
        new_target = rel_posix(new_abs, base)
        if slug:
            new_target += f'#{slug}'
        return new_target
    if ctx.external:
        # The mentioning file did not move and the target did not move.
        return None
    # The mentioning file moved; the target did not. Recompute the relative
    # path so the link keeps pointing at the same file.
    new_target = rel_posix(resolved, ctx.new_base)
    if fragment:
        new_target += f'#{fragment}'
    return new_target


def new_link_text(text: str, target: str, new_target: str, old_base: Path, ctx: RewriteContext) -> str:
    """Name the new place in a link text that only showed the old file path."""
    bare = text.strip().strip('`')
    resolved = (old_base / split_link_target(target)[0]).resolve()
    if resolved not in ctx.link_map:
        # Only Markdown paths are neutral in the loss comparison, any other label is text.
        shows_path = bare == target and split_link_target(bare)[0].endswith('.md')
        return text.replace(target, new_target) if shows_path else text
    if not MD_TOKEN_RE.fullmatch(split_link_target(bare)[0]):
        return text
    title = ctx.link_titles.get(resolved)
    if title is None:
        return text.replace(bare, new_target)
    return text if '[' in title or ']' in title else title


def owning_package(directory: Path, repo_root: Path) -> Path:
    """Return the nearest directory at or above this one that is a skill or holds a catalog."""
    for candidate in (directory, *directory.parents):
        if candidate == repo_root:
            break
        if any((candidate / name).exists() for name in
               ('SKILL.md', 'feature-catalog', 'references/feature-catalog')):
            return candidate
    return repo_root


def names_own_catalog(token: str, old_base: Path, ctx: RewriteContext) -> bool:
    """False when a path that starts at `feature-catalog/` stands in another package.

    `feature-catalog/` alone fits every ancestor of a file. In a nested package
    or a general guide it means a catalog folder in general, not this one.
    """
    if not token.startswith('feature-catalog/'):
        return True
    return owning_package(old_base.resolve(), ctx.repo_root) == ctx.package_dir.resolve()


def catalog_folder_mentions(text: str, old_base: Path, ctx: RewriteContext) -> List[Tuple[int, int, Path]]:
    """Return (start, end, matched base) for each mention of the old catalog folder itself."""
    found: List[Tuple[int, int, Path]] = []
    for m in DIR_TOKEN_RE.finditer(text):
        # A glob or a placeholder after the folder describes a layout, not this folder.
        if text[m.end(1):m.end(1) + 1] in ('*', '<', '{', '['):
            continue
        if 'feature-catalog' not in m.group(1).split('/'):
            # `./` or `../` in prose is text, although it resolves to the folder from inside it.
            continue
        if not names_own_catalog(m.group(1), old_base, ctx):
            continue
        for base in ctx.mention_bases(old_base):
            if (base / m.group(1)).resolve() == ctx.catalog_dir.resolve():
                found.append((m.start(1), m.end(1), base))
                break
    return found


def resolve_mention(token: str, old_base: Path, ctx: RewriteContext) -> Optional[Tuple[Path, Optional[str], Path]]:
    """Resolve a plain path mention to (new abs, slug, matched base), or None."""
    for base in ctx.mention_bases(old_base):
        candidate = (base / token).resolve()
        if candidate in ctx.link_map:
            new_abs, slug = ctx.link_map[candidate]
            if new_abs == ctx.index_abs and not slug and not names_own_catalog(token, old_base, ctx):
                return None
            return new_abs, slug, base
    return None


def first_mentioned_file(token: str, directory: Path, ctx: RewriteContext) -> Optional[Path]:
    """Return the first existing file a plain mention names when read from this directory."""
    for base in ctx.mention_bases(directory):
        candidate = (base / token).resolve()
        if candidate.is_file():
            return candidate
    return None


def links_outside_code(line: str) -> List['re.Match[str]']:
    """List the links of one line. A pattern like `[a-z]([0-9])` inside a code span is no link."""
    spans = [(m.start(), m.end()) for m in BACKTICK_SPAN_RE.finditer(line)]
    return [m for m in MD_LINK_RE.finditer(line) if not any(start < m.start() < end for start, end in spans)]


def rewrite_line_links(line: str, old_base: Path, ctx: RewriteContext, skip_headings: bool) -> Tuple[str, int]:
    """Rewrite markdown links and plain path mentions in one line."""
    changed = 0
    if skip_headings and HEADING_RE.match(line):
        # Heading text feeds slug assignment, so only a link target may change.
        def retarget(m: 're.Match[str]') -> str:
            nonlocal changed
            new_target = remap_link_target(m.group(2).strip(), old_base, ctx)
            if new_target is None or new_target == m.group(2).strip():
                return m.group(0)
            changed += 1
            return f'[{m.group(1)}]({new_target})'
        return MD_LINK_RE.sub(retarget, line), changed

    for m in reversed(links_outside_code(line)):
        target = m.group(2).strip()
        new_target = remap_link_target(target, old_base, ctx)
        if new_target is None or new_target == target:
            continue
        new_text = new_link_text(m.group(1), target, new_target, old_base, ctx)
        rest = line[m.end():]
        if new_text != m.group(1) and re.sub(r'^\s+[—–-]+\s+', '', rest).strip().casefold() == new_text.casefold():
            # The old line repeated the title after the file name.
            rest = ''
        line = line[:m.start()] + f'[{new_text}]({new_target})' + rest
        changed += 1

    # Plain mentions: mask markdown links so their targets and texts are not
    # processed twice, then resolve each remaining path token.
    masked = line
    for m in links_outside_code(line):
        masked = masked[:m.start()] + ' ' * (m.end() - m.start()) + masked[m.end():]
    mention_edits: List[Tuple[int, int, str]] = []
    for m in MD_TOKEN_RE.finditer(masked):
        hit = resolve_mention(m.group(1), old_base, ctx)
        if hit is None:
            if ctx.external:
                continue
            # The mentioning file moved but the mentioned file did not.
            # Recompute the mention from the new location, or it would
            # point at a different file after the move.
            if '/' not in m.group(1):
                # A bare name may mean any file of that name, as in "each hub's `ROUTER.md`".
                continue
            resolved = first_mentioned_file(m.group(1), old_base, ctx)
            if resolved is None or resolved == first_mentioned_file(m.group(1), ctx.new_base, ctx):
                continue
            mention_edits.append((m.start(1), m.end(1), rel_posix(resolved, ctx.new_base)))
            continue
        new_abs, slug, base = hit
        rep_base = base if ctx.external else ctx.new_base
        new_token = rel_posix(new_abs, rep_base)
        # A router compares whole paths, so a file with one feature needs no heading.
        if slug and not ctx.holds_one_feature(new_abs):
            new_token += f'#{slug}'
        mention_edits.append((m.start(1), m.end(1), new_token))
    for start, end, base in catalog_folder_mentions(masked, old_base, ctx):
        # `references/` also holds other documents, so the index stands for the catalog.
        rep_base = base if ctx.external else ctx.new_base
        mention_edits.append((start, end, rel_posix(ctx.index_abs, rep_base)))
    for start, end, new_token in sorted(mention_edits, reverse=True):
        line = line[:start] + new_token + line[end:]
        changed += 1
    return line, changed


def rewrite_builder_links(b: ContentBuilder, plan: ConversionPlan, current_new_abs: Path) -> List[str]:
    """Rewrite the links of one built file, honoring each block's old base directory."""
    target_base = (plan.package_dir / plan.target_dir).resolve()
    ctx = RewriteContext(
        link_map=plan.link_map,
        link_titles=plan.link_titles,
        package_dir=plan.package_dir,
        repo_root=find_repo_root(plan.package_dir),
        catalog_dir=(plan.package_dir / 'feature-catalog').resolve(),
        references_dir=target_base,
        new_base=target_base,
        current_new_abs=current_new_abs,
        external=False,
    )
    span_base: Dict[int, Path] = {}
    for start, end, base in b.spans:
        for i in range(start, end):
            span_base[i] = base
    regions = fence_regions(b.lines)
    out = list(b.lines)
    changed = 0
    for i, line in enumerate(b.lines):
        if i in regions:
            continue
        base = span_base.get(i)
        if base is None:
            continue
        new_line, n = rewrite_line_links(line, base, ctx, skip_headings=True)
        if n:
            out[i] = new_line
            changed += n
    plan.rewritten_in_text += changed
    return out


def rewrite_file_text(text: str, file_dir: Path, ctx: RewriteContext) -> Tuple[str, int]:
    """Rewrite the links of one unmoved tracked file."""
    lines = text.splitlines()
    regions = fence_regions(lines)
    out = list(lines)
    changed = 0
    for i, line in enumerate(lines):
        if i in regions:
            continue
        new_line, n = rewrite_line_links(line, file_dir, ctx, skip_headings=False)
        if n:
            out[i] = new_line
            changed += n
    if not changed:
        return text, 0
    new_text = '\n'.join(out)
    if text.endswith('\n'):
        new_text += '\n'
    return new_text, changed


def line_names_old_catalog(line: str, file_dir: Path, ctx: RewriteContext) -> bool:
    """True when a code or data file line names a path inside the old catalog."""
    for m in MD_TOKEN_RE.finditer(line):
        if resolve_mention(m.group(1), file_dir, ctx) is not None:
            return True
    return bool(catalog_folder_mentions(line, file_dir, ctx))


def read_text_or_none(path: Path) -> Optional[str]:
    try:
        return path.read_text(encoding='utf-8')
    except (OSError, UnicodeDecodeError):
        return None


def compute_external_edits(plan: ConversionPlan, repo_root: Path) -> Tuple[Dict[Path, str], List[Tuple[str, int]], int]:
    """Compute link edits for tracked files outside the old catalog.

    Returns (edits, hand_edits, link_count). Nothing is written here; the write
    phase runs only after every check has passed.
    """
    edits: Dict[Path, str] = {}
    hand_edits: List[Tuple[str, int]] = []
    link_count = 0
    catalog_dir = (plan.package_dir / 'feature-catalog').resolve()
    target_base = (plan.package_dir / plan.target_dir).resolve()
    ctx = RewriteContext(
        link_map=plan.link_map,
        link_titles=plan.link_titles,
        package_dir=plan.package_dir,
        repo_root=repo_root,
        catalog_dir=catalog_dir,
        references_dir=target_base,
        new_base=target_base,
        current_new_abs=catalog_dir,
        external=True,
    )
    for rel in git_ls_files(repo_root):
        path = repo_root / rel
        if any(part in SKIP_DIRS for part in Path(rel).parts):
            continue
        if path.name in GENERATED_FILES:
            continue
        resolved = path.resolve()
        if is_relative_to(resolved, catalog_dir):
            continue
        suffix = path.suffix.lower()
        if suffix in CODE_EXTENSIONS:
            text = read_text_or_none(path)
            if text is None or 'feature-catalog' not in text:
                continue
            for lineno, line in enumerate(text.splitlines(), 1):
                if line_names_old_catalog(line, path.parent, ctx):
                    hand_edits.append((rel, lineno))
            continue
        if suffix != '.md':
            continue
        text = read_text_or_none(path)
        # Every path into the old folder spells the folder name.
        if text is None or 'feature-catalog' not in text:
            continue
        # Code blocks stay as written, so an old path in one needs a person.
        text_lines = text.splitlines()
        for index in sorted(fence_regions(text_lines)):
            if index < len(text_lines) and line_names_old_catalog(text_lines[index], path.parent, ctx):
                hand_edits.append((rel, index + 1))
        new_text, n = rewrite_file_text(text, path.parent, ctx)
        if n:
            edits[path] = new_text
            link_count += n
    return edits, hand_edits, link_count


# ───────────────────────────────────────────────────────────────
# Target files and the feature record
# ───────────────────────────────────────────────────────────────


def build_link_map(plan: ConversionPlan) -> Dict[Path, Tuple[Path, Optional[str]]]:
    """Map every old catalog file to its new file and heading slug."""
    link_map: Dict[Path, Tuple[Path, Optional[str]]] = {}
    for category in plan.categories:
        for entry, ff in category.features:
            key = f'{ff.category_dir}/{ff.stem}'
            target = plan.feature_targets.get(key)
            if target is None:
                continue
            new_abs = (plan.package_dir / target.relpath).resolve()
            link_map[ff.path.resolve()] = (new_abs, target.slug)
            plan.link_titles[ff.path.resolve()] = entry.title
    root_new = (plan.package_dir / plan.target_dir / 'feature-catalog.md').resolve()
    link_map[plan.root_index_path.resolve()] = (root_new, None)
    return link_map


def record_file_targets(plan: ConversionPlan, relpath: str, b: ContentBuilder) -> None:
    """Record the assigned slug of every feature heading in one built file."""
    content = b.text()
    slug_by_line = {
        line_index: slug
        for _level, _title, line_index, slug in iter_headings_with_slugs(content)
    }
    for key, line_index in b.feature_lines.items():
        plan.feature_targets[key] = FeatureTarget(
            relpath=relpath,
            slug=slug_by_line.get(line_index, ''),
            line_index=line_index,
        )


def squeeze_blank_lines(lines: Sequence[str]) -> List[str]:
    """Keep one blank line where several stand outside a code block, and none at the end."""
    regions = fence_regions(lines)
    out: List[str] = []
    for i, line in enumerate(lines):
        if i not in regions and not line.strip() and out and not out[-1].strip():
            continue
        out.append(line)
    while out and not out[-1].strip():
        out.pop()
    return out


def without_rules(lines: Sequence[str]) -> List[str]:
    """Drop the horizontal rules that separated the numbered sections of the old index."""
    regions = fence_regions(lines)
    return [line for i, line in enumerate(lines)
            if i in regions or line.strip() != '---' or (i > 0 and lines[i - 1].strip())]


def build_target_files(plan: ConversionPlan, topics_map: Optional[Dict]) -> None:
    """Build all target file contents into plan.target_files.

    Order matters: category and pinned files are built first so their heading
    slugs exist before the root index writes its links; the link rewrite runs
    last, once every slug is known.
    """
    plan.target_files, plan.feature_targets = {}, {}
    plan.split_categories, plan.needs_topics = {}, []
    plan.rewritten_in_text = 0
    package_topics = (topics_map or {}).get(plan.package_id, {})
    builders: Dict[str, ContentBuilder] = {}

    for category in plan.categories:
        cat_features = category.features
        if not cat_features:
            continue

        pinned = [(e, f) for e, f in cat_features if f'{f.category_dir}/{f.stem}' in plan.pinned_features]
        folded = [(e, f) for e, f in cat_features if f'{f.category_dir}/{f.stem}' in plan.folded_features]
        regular = [(e, f) for e, f in cat_features if (e, f) not in pinned and (e, f) not in folded]

        for entry, ff in pinned:
            relpath = f'{plan.target_dir}/{SUBJECT_PREFIX}{ff.category_dir}-{ff.stem}.md'
            builders[relpath] = build_pinned_file(plan, entry, ff)

        if regular:
            cat_stem = regular[0][1].category_dir
            single_relpath = f'{plan.target_dir}/{SUBJECT_PREFIX}{cat_stem}.md'
            single = build_category_file(plan, category, regular)
            single_bytes = len(single.text().encode('utf-8'))

            if single_bytes <= CATEGORY_FILE_MAX_BYTES:
                builders[single_relpath] = single
            else:
                topic_map = None
                for key in package_topics:
                    if key.lower().replace(' ', '-') == cat_stem.lower() or key == category.heading:
                        topic_map = package_topics[key]
                        break

                # A feature the map forgets would be deleted with the old folder.
                mapped = {stem for stems in (topic_map or {}).values() for stem in stems}
                if any(f.stem not in mapped for _, f in regular):
                    plan.needs_topics.append(category.heading)
                else:
                    for topic_slug, feature_stems in topic_map.items():
                        topic_features = [(e, f) for e, f in regular if f.stem in feature_stems]
                        if not topic_features:
                            continue
                        relpath = f'{plan.target_dir}/{SUBJECT_PREFIX}{cat_stem}-{topic_slug}.md'
                        builders[relpath] = build_category_file(plan, category, topic_features)
                        plan.split_categories.setdefault(category.heading, []).append(relpath)

    # One detail file needs no subject in its name.
    if len(builders) == 1 and not plan.needs_topics:
        builders = {f'{plan.target_dir}/{SINGLE_DETAIL_NAME}': b for b in builders.values()}

    for relpath, b in builders.items():
        record_file_targets(plan, relpath, b)

    root_relpath = f'{plan.target_dir}/feature-catalog.md'
    root_builder = build_root_index(plan)
    builders[root_relpath] = root_builder
    record_file_targets(plan, root_relpath, root_builder)

    plan.link_map = build_link_map(plan)

    for relpath, b in builders.items():
        current_new_abs = (plan.package_dir / relpath).resolve()
        lines = rewrite_builder_links(b, plan, current_new_abs)
        lines = squeeze_blank_lines(lines)
        plan.target_files[relpath] = '\n'.join(lines) + '\n'


# ───────────────────────────────────────────────────────────────
# Loss check
# ───────────────────────────────────────────────────────────────


def normalize_line_for_comparison(line: str) -> str:
    """Normalize a line for loss comparison: strip heading marks, numbers, link targets."""
    stripped = line.strip()
    if not stripped:
        return ''
    heading_match = HEADING_RE.match(stripped)
    if heading_match:
        stripped = heading_match.group(2)
        stripped = strip_section_number(stripped)
    stripped = re.sub(r'\[([^\]]*)\]\([^)]+\)', r'\1', stripped)
    stripped = re.sub(r'\*\*(.+?)\*\*', r'\1', stripped)
    # Link targets may be recomputed by the conversion, so path tokens are
    # neutralized on both sides; the rest of the line still has to match.
    stripped = BACKTICK_SPAN_RE.sub(_neutralize_span, stripped)
    stripped = BARE_MD_TOKEN_RE.sub('<PATH>', stripped)
    return stripped.strip()


def feature_file_lines(ff: FeatureFile) -> List[Tuple[str, str]]:
    """(normalized, original) lines of an old feature file outside code fences.

    Lines the converter rewrites by design are excluded: frontmatter, the four
    old section headings, the source-files subheadings it renames, metadata
    drop keys and the related-references label. Fenced lines are excluded here
    because they are compared verbatim as blocks.
    """
    fm_match = FRONTMATTER_RE.match(ff.raw_text)
    body = ff.raw_text[fm_match.end():] if fm_match else ff.raw_text
    lines = body.splitlines()
    regions = fence_regions(lines)
    out: List[Tuple[str, str]] = []
    for idx, line in enumerate(lines):
        if idx in regions:
            continue
        stripped = line.strip()
        if not stripped or stripped == '---':
            continue
        heading_match = HEADING_RE.match(stripped)
        if heading_match:
            title = strip_section_number(heading_match.group(2)).strip().lower()
            if title in OLD_SECTION_HEADINGS or title in SOURCE_SUBHEADING_TITLES:
                continue
        kv_match = re.match(r'^[-*]?\s*(\w[\w ]*):', stripped)
        if kv_match and kv_match.group(1).lower().strip() in METADATA_DROP_KEYS:
            continue
        if stripped.lower().startswith('related references'):
            continue
        norm = normalize_line_for_comparison(line)
        if norm:
            out.append((norm.casefold(), line))
    return out


def line_counter(content: str) -> Counter:
    counter: Counter = Counter()
    for line in content.splitlines():
        norm = normalize_line_for_comparison(line)
        if norm:
            counter[norm.casefold()] += 1
    return counter


def link_to_location(content: str, content_abs: Optional[Path], target_abs: Path, slug: Optional[str]) -> bool:
    """True when content holds a markdown link resolving to target_abs.

    A fragment-only link resolves to the file holding the content. When slug is
    given the fragment must match it; when slug is None any fragment is fine.
    """
    if content_abs is None:
        return False
    base = content_abs.parent
    lines = content.splitlines()
    regions = fence_regions(lines)
    for idx, line in enumerate(lines):
        if idx in regions:
            continue
        for m in MD_LINK_RE.finditer(line):
            target = m.group(2).strip()
            if target.startswith(('http://', 'https://', 'mailto:')):
                continue
            file_part, fragment = split_link_target(target)
            resolved = (base / file_part).resolve() if file_part else content_abs
            if resolved != target_abs:
                continue
            if slug is None or fragment == slug:
                return True
    return False


def prove_link_stands(
    original: str,
    ff: FeatureFile,
    candidates: List[Tuple[Optional[Path], str]],
    link_map: Dict[Path, Tuple[Path, Optional[str]]],
    same_file_abs: Optional[Path],
    moved_root: Optional[Tuple[Path, Path]] = None,
) -> bool:
    """True when every catalog link in an old line still stands in the new files.

    candidates holds (new file abs, content) pairs to search. A link whose target
    landed in the same new file as the source may stand as a fragment link or be
    dropped as a repeat; anything else must be found as a real link.
    """
    proofs: List[bool] = []
    for m in MD_LINK_RE.finditer(original):
        target = m.group(2).strip()
        file_part, _fragment = split_link_target(target)
        if not file_part or file_part.startswith(('http://', 'https://', '#', '/')):
            continue
        resolved = (ff.path.parent / file_part).resolve()
        if resolved in link_map:
            new_abs_b, slug_b = link_map[resolved]
            if same_file_abs is not None and new_abs_b == same_file_abs:
                proofs.append(True)
                continue
            proofs.append(any(
                link_to_location(content, abs_b, new_abs_b, slug_b)
                for abs_b, content in candidates
            ))
        else:
            # The target did not move; the link must still resolve to it. A
            # check against a git ref reads the old files from a temporary copy.
            if moved_root is not None:
                resolved = (moved_root[1] / rel_posix(resolved, moved_root[0])).resolve()
            proofs.append(any(
                link_to_location(content, abs_b, resolved, None)
                for abs_b, content in candidates
            ))
    return bool(proofs) and all(proofs)


def missing_index_text(plan: ConversionPlan) -> List[str]:
    """Name the prose of the old index that stands nowhere in the new catalog.

    An index can hold facts no feature file repeats, so it needs a check of its own.
    Link text may change to a title, so links leave the comparison on both sides.
    """
    def bare(line: str) -> str:
        return normalize_line_for_comparison(MD_LINK_RE.sub('', line)).casefold()

    kept = {bare(line) for content in plan.target_files.values() for line in content.splitlines()}
    raw = plan.root_index_path.read_text(encoding='utf-8')
    match = FRONTMATTER_RE.match(raw)
    lines = (raw[match.end():] if match else raw).splitlines()
    regions = fence_regions(lines)
    missing = []
    for idx, line in enumerate(lines):
        stripped = line.strip()
        if idx in regions or not stripped or stripped.startswith(('|', '#', '---')) or 'feature-catalog' in stripped:
            continue
        target = catalog_link_target(line, plan.root_index_path.parent, plan.root_index_path.parent)
        if not is_pointer_line(stripped, target) and bare(line) not in kept:
            missing.append(f'index: {stripped[:80]}')
    return missing


def check_loss(plan: ConversionPlan) -> Tuple[int, int, int, List[str]]:
    """Compare old feature files against the new content, counting repeats."""
    missing_lines: List[str] = []
    missing_phrases: List[str] = []
    missing_links: List[str] = []

    for category in plan.categories:
        for entry, ff in category.features:
            key = f'{ff.category_dir}/{ff.stem}'
            target = plan.feature_targets.get(key)
            if target is None:
                # No record means the feature is not part of this plan (an
                # oversize category waiting for a topics map); the write stops
                # on needs_topics before the loss check runs.
                continue
            new_rel = target.relpath
            new_content = plan.target_files.get(new_rel, '')
            new_abs = (plan.package_dir / new_rel).resolve()
            label = ff.path.name

            # Fenced blocks must survive verbatim, repeats included.
            for block in extract_fenced_blocks(ff.raw_text):
                if not new_content or not contains_block(new_content, block):
                    missing_lines.append(f'{label}: fenced block lost: {block[0].strip()[:60]}')

            # Line multiset: a repeated line must survive as many times as it appeared.
            _emit, allowance = intro_repeat_drop(ff)
            old_lines = feature_file_lines(ff)
            old_counter = Counter(norm for norm, _original in old_lines)
            new_counter = line_counter(new_content)
            originals: Dict[str, List[str]] = {}
            for norm, original in old_lines:
                originals.setdefault(norm, []).append(original)
            candidates = [(new_abs, new_content)]
            for norm, count in old_counter.items():
                deficit = count - new_counter.get(norm, 0) - allowance.get(norm, 0)
                if deficit <= 0:
                    continue
                originals_for_line = originals.get(norm, [])
                if any(MD_LINK_RE.search(o) for o in originals_for_line):
                    if any(
                        prove_link_stands(o, ff, candidates, plan.link_map, new_abs)
                        for o in originals_for_line
                        if MD_LINK_RE.search(o)
                    ):
                        continue
                    missing_links.append(f'{label}: {norm[:80]}')
                else:
                    missing_lines.append(f'{label}: {norm[:80]}')

            fm_title = ff.frontmatter.get('title', '')
            if fm_title and fm_title.casefold() not in new_content.casefold():
                missing_lines.append(f'{label}: title {fm_title!r} not found')

            for phrase in ff.trigger_phrases:
                if phrase.casefold() not in new_content.casefold():
                    missing_phrases.append(f'{label}: {phrase}')

    missing_lines.extend(missing_index_text(plan))

    return len(missing_lines), len(missing_phrases), len(missing_links), (
        missing_lines + missing_phrases + missing_links
    )


# ───────────────────────────────────────────────────────────────
# Git helpers
# ───────────────────────────────────────────────────────────────


def git_status_porcelain(repo_root: Path, path: Path) -> str:
    result = subprocess.run(
        ['git', '-C', str(repo_root), 'status', '--porcelain', '--', str(path)],
        capture_output=True, text=True, check=False,
    )
    return result.stdout


def git_show_file(repo_root: Path, ref: str, path: str) -> Optional[str]:
    result = subprocess.run(
        ['git', '-C', str(repo_root), 'show', f'{ref}:{path}'],
        capture_output=True, text=True, check=False,
    )
    if result.returncode != 0:
        return None
    return result.stdout


def git_ls_files(repo_root: Path) -> List[str]:
    """List tracked files and new files, so a catalog converted a moment ago is rewritten too."""
    result = subprocess.run(
        ['git', '-C', str(repo_root), '-c', 'core.quotePath=false', 'ls-files', '--cached', '--others', '--exclude-standard'],
        capture_output=True, text=True, check=False,
    )
    if result.returncode != 0:
        return []
    return [line.strip() for line in result.stdout.splitlines() if line.strip()]


# ───────────────────────────────────────────────────────────────
# Commands
# ───────────────────────────────────────────────────────────────


def cmd_dry_run(package_dir: Path, topics_map: Optional[Dict], keep_folder: bool = False) -> int:
    plan = build_plan(package_dir, topics_map, keep_folder)

    if not plan.categories:
        print(f'{plan.package_id}: no catalog found')
        return 1

    new_file_count = len(plan.target_files)
    print(f'{plan.package_id}: {plan.old_file_count} -> {new_file_count} files')

    feature_counts: Counter = Counter(t.relpath for t in plan.feature_targets.values())
    for relpath in sorted(plan.target_files):
        content = plan.target_files[relpath]
        byte_count = len(content.encode('utf-8'))
        print(f'  {relpath}: {byte_count} bytes, {feature_counts.get(relpath, 0)} features')

    if plan.folded_features:
        print(f'  folded: {", ".join(plan.folded_features)}')
    if plan.pinned_features:
        print(f'  pinned: {", ".join(plan.pinned_features)}')
    if plan.needs_topics:
        print(f'  needs topics map for: {", ".join(plan.needs_topics)}')
    for problem in plan.file_problems:
        print(f'  warning: {problem}')
    for note in plan.notes:
        print(f'  note: {note}')

    return 0


def cmd_write(package_dir: Path, topics_map: Optional[Dict], allow_uncommitted: bool = False, keep_folder: bool = False) -> int:
    repo_root = find_repo_root(package_dir)
    package_dir = package_dir.resolve()
    catalog_dir = package_dir / 'feature-catalog'

    status = git_status_porcelain(repo_root, catalog_dir)
    if status.strip() and not allow_uncommitted:
        print(f'ERROR: uncommitted changes under {catalog_dir}', file=sys.stderr)
        print(status, file=sys.stderr)
        return 1

    plan = build_plan(package_dir, topics_map, keep_folder)

    if not plan.categories:
        print(f'ERROR: no catalog found under {catalog_dir}', file=sys.stderr)
        return 1

    if plan.needs_topics:
        print(f'ERROR: categories need a topics map: {", ".join(plan.needs_topics)}', file=sys.stderr)
        return 1

    if plan.file_problems:
        print('ERROR: the old catalog folder holds files the conversion would delete:', file=sys.stderr)
        for problem in plan.file_problems:
            print(f'  {problem}', file=sys.stderr)
        return 1

    missing_lines, missing_phrases, missing_links, details = check_loss(plan)
    if missing_lines or missing_phrases or missing_links:
        print(f'ERROR: loss check failed: {missing_lines} missing lines, '
              f'{missing_phrases} missing phrases, {missing_links} missing links', file=sys.stderr)
        for detail in details[:20]:
            print(f'  {detail}', file=sys.stderr)
        return 1

    # Everything is computed before the first write: content, link edits and
    # every validation below. A failure here leaves the tree untouched.
    edits, hand_edits, link_count = compute_external_edits(plan, repo_root)

    dirty = [p for p in edits if git_status_porcelain(repo_root, p).strip()]
    if dirty and not allow_uncommitted:
        print('ERROR: uncommitted changes in files the link rewrite would touch:', file=sys.stderr)
        for p in dirty:
            print(f'  {p}', file=sys.stderr)
        return 1

    for relpath in plan.target_files:
        target = package_dir / relpath
        if target.exists() and not (keep_folder and is_relative_to(target, catalog_dir)):
            print(f'ERROR: target already exists: {target}', file=sys.stderr)
            return 1

    for relpath, content in plan.target_files.items():
        target = package_dir / relpath
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding='utf-8')
        print(f'wrote {target}')

    for path, content in edits.items():
        path.write_text(content, encoding='utf-8')
        print(f'rewrote links in {path}')

    if keep_folder:
        # Remove old category subfolders and any old file the new layout replaces.
        new_names = {Path(relpath).name for relpath in plan.target_files}
        for entry in sorted(catalog_dir.iterdir()):
            if entry.is_dir():
                shutil.rmtree(entry)
                print(f'removed {entry}')
            elif entry.name not in new_names:
                entry.unlink()
                print(f'removed {entry}')
    else:
        shutil.rmtree(catalog_dir)
        print(f'removed {catalog_dir}')

    summary = f'rewrote {link_count} links in {len(edits)} files'
    if plan.rewritten_in_text:
        summary += f' ({plan.rewritten_in_text} more inside the moved catalog text)'
    print(summary)
    for rel, lineno in hand_edits:
        print(f'needs a hand edit: {rel}:{lineno}')

    return 0


def materialize_ref_package(repo_root: Path, package_dir: Path, git_ref: str, temp_root: Path) -> Path:
    """Materialize the package's catalog at git_ref under temp_root; return the temp package dir."""
    package_id = find_package_id(package_dir, repo_root)
    catalog_rel = (package_dir / 'feature-catalog').relative_to(repo_root).as_posix()
    result = subprocess.run(
        ['git', '-C', str(repo_root), '-c', 'core.quotePath=false', 'ls-tree', '-r', '--name-only', git_ref, '--', catalog_rel],
        capture_output=True, text=True, check=False,
    )
    if result.returncode == 0:
        for line in result.stdout.splitlines():
            line = line.strip()
            if not line:
                continue
            content = git_show_file(repo_root, git_ref, line)
            if content is None:
                continue
            dest = temp_root / line
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(content, encoding='utf-8')
    manifest_rel = (package_dir / 'leaf-manifest.config.json').relative_to(repo_root).as_posix()
    manifest = git_show_file(repo_root, git_ref, manifest_rel)
    if manifest is not None:
        dest = temp_root / manifest_rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(manifest, encoding='utf-8')
    return temp_root / '.skilled' / 'skills' / package_id


def find_feature_heading(new_files: Dict[str, str], title: str) -> Optional[Tuple[str, str]]:
    """Find (relpath, slug) for a feature by exact heading line, not substring.

    Used only when the plan rebuilt from the git ref has no record for the
    feature, for example an oversize category converted with a topics map that
    this check run was not given.
    """
    h2_hits: List[Tuple[str, int]] = []
    h3_hits: List[Tuple[str, int]] = []
    for relpath, content in new_files.items():
        for line_index, line in enumerate(content.splitlines()):
            if line == f'## {title}':
                h2_hits.append((relpath, line_index))
            elif line == f'### {title}':
                h3_hits.append((relpath, line_index))
    for hits in (h2_hits, h3_hits):
        if len(hits) == 1:
            relpath, line_index = hits[0]
            for _level, _title, idx, slug in iter_headings_with_slugs(new_files[relpath]):
                if idx == line_index:
                    return relpath, slug
    return None


def cmd_check(package_dir: Path, git_ref: str, topics_map: Optional[Dict] = None, keep_folder: bool = False) -> int:
    """Compare the catalog on disk with the catalog at a git ref."""
    repo_root = find_repo_root(package_dir)
    package_dir = package_dir.resolve()
    target_dir = package_dir / catalog_home(keep_folder)

    with tempfile.TemporaryDirectory(prefix='catalog-check-') as td:
        # Resolve: the temp dir may sit behind a symlink (/var on macOS) while
        # the plan builder resolves every path it touches.
        temp_root = Path(td).resolve()
        temp_pkg = materialize_ref_package(repo_root, package_dir, git_ref, temp_root)
        temp_catalog = temp_pkg / 'feature-catalog'
        if not temp_catalog.is_dir():
            print(f'ERROR: no feature-catalog at {git_ref} under {package_dir}', file=sys.stderr)
            return 1

        plan = build_plan(temp_pkg, topics_map, keep_folder)

        old_files = {
            p.relative_to(temp_catalog).as_posix(): p
            for p in sorted(temp_catalog.rglob('*.md'))
        }
        new_files: Dict[str, str] = {}
        if target_dir.is_dir():
            for p in sorted(target_dir.rglob('*.md')):
                new_files[p.relative_to(package_dir).as_posix()] = p.read_text(encoding='utf-8')

        # Map each old file to the new file and slug that hold its content.
        mapping: Dict[str, Tuple[str, Optional[str]]] = {}
        unmapped: List[Tuple[str, str]] = []
        titles: Dict[str, str] = {}
        for category in plan.categories:
            for entry, ff in category.features:
                logical = ff.path.relative_to(temp_catalog).as_posix()
                titles[logical] = entry.title
                key = f'{ff.category_dir}/{ff.stem}'
                target = plan.feature_targets.get(key)
                if target is not None:
                    mapping[logical] = (target.relpath, target.slug)
                else:
                    unmapped.append((logical, entry.title))
        root_logical = plan.root_index_path.relative_to(temp_catalog).as_posix()
        mapping[root_logical] = (f'{plan.target_dir}/feature-catalog.md', None)
        # The rebuilt plan may fold or split differently than the files on disk.
        for logical, (rel, slug) in list(mapping.items()):
            if slug and not any(s == slug for *_rest, s in iter_headings_with_slugs(new_files.get(rel, ''))):
                del mapping[logical]
                unmapped.append((logical, titles[logical]))
        for logical, title in unmapped:
            hit = find_feature_heading(new_files, title)
            if hit is not None:
                mapping[logical] = hit

        # Old absolute paths (in the materialized tree) to new locations, for
        # proving that a link still stands.
        link_map: Dict[Path, Tuple[Path, Optional[str]]] = {
            (temp_catalog / logical_rel).resolve(): (
                (package_dir / new_rel_b).resolve(), slug_b
            )
            for logical_rel, (new_rel_b, slug_b) in mapping.items()
        }
        moved_root = (temp_pkg.resolve(), package_dir)

        missing_lines: List[str] = []
        missing_links: List[str] = []
        old_phrases: Counter = Counter()

        for logical, path in sorted(old_files.items()):
            if Path(logical).name.casefold() == 'feature-catalog.md':
                continue
            ff = parse_feature_file(path, temp_catalog)
            for phrase in ff.trigger_phrases:
                if phrase.strip():
                    old_phrases[phrase.strip().casefold()] += 1

            new_rel, _slug = mapping.get(logical, (None, None))
            new_content = new_files.get(new_rel, '') if new_rel else ''
            new_abs = (package_dir / new_rel).resolve() if new_rel else None
            if new_content:
                candidates = [(new_abs, new_content)]
            else:
                candidates = [
                    ((package_dir / rel).resolve(), content)
                    for rel, content in new_files.items()
                ]

            for block in extract_fenced_blocks(ff.raw_text):
                if not any(contains_block(content, block) for _abs, content in candidates):
                    missing_lines.append(f'{logical}: fenced block lost: {block[0].strip()[:60]}')

            _emit, allowance = intro_repeat_drop(ff)
            old_lines = feature_file_lines(ff)
            old_counter = Counter(norm for norm, _original in old_lines)
            originals: Dict[str, List[str]] = {}
            for norm, original in old_lines:
                originals.setdefault(norm, []).append(original)
            if new_content:
                new_counter = line_counter(new_content)
            else:
                new_counter = line_counter('\n'.join(new_files.values()))
            for norm, count in old_counter.items():
                deficit = count - new_counter.get(norm, 0) - allowance.get(norm, 0)
                if deficit <= 0:
                    continue
                originals_for_line = originals.get(norm, [])
                if any(MD_LINK_RE.search(o) for o in originals_for_line):
                    if any(
                        prove_link_stands(o, ff, candidates, link_map, new_abs, moved_root)
                        for o in originals_for_line
                        if MD_LINK_RE.search(o)
                    ):
                        continue
                    missing_links.append(f'{logical}: {norm[:80]}')
                else:
                    missing_lines.append(f'{logical}: {norm[:80]}')

        new_phrases: Counter = Counter()
        for content in new_files.values():
            fm, _body = parse_frontmatter(content)
            for phrase in fm.get('trigger_phrases', '').split('\n'):
                if phrase.strip():
                    new_phrases[phrase.strip().casefold()] += 1
        missing_phrases = [
            phrase for phrase, count in old_phrases.items()
            if new_phrases.get(phrase, 0) < count
        ]

    print(f'{len(missing_lines)} missing lines, {len(missing_phrases)} missing phrases, '
          f'{len(missing_links)} missing links')
    if missing_lines or missing_phrases or missing_links:
        for line in missing_lines[:20]:
            print(f'  missing line: {line[:100]}')
        for phrase in missing_phrases[:20]:
            print(f'  missing phrase: {phrase}')
        for link in missing_links[:20]:
            print(f'  missing link: {link[:100]}')
        return 1
    return 0


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description='Convert a feature-catalog from one-file-per-feature to flat detail files. '
                    'Run catalog_layout.py afterwards for the reading layout.',
    )
    parser.add_argument('package_dir', help='Path to the package directory')
    parser.add_argument('--write', action='store_true', help='Write the conversion')
    parser.add_argument('--check', metavar='REF', help='Compare disk against a git ref')
    parser.add_argument('--allow-uncommitted', action='store_true',
                        help='Convert several linked packages before one commit')
    parser.add_argument('--topics', metavar='FILE', help='JSON topics map for splitting oversize categories')
    parser.add_argument('--keep-folder', action='store_true',
                        help='Keep the catalog in feature-catalog/ instead of moving to references/feature-catalog/')
    args = parser.parse_args(argv)

    package_dir = Path(args.package_dir).resolve()
    if not package_dir.is_dir():
        print(f'ERROR: not a directory: {package_dir}', file=sys.stderr)
        return 2

    topics_map = None
    if args.topics:
        topics_path = Path(args.topics)
        topics_map = json.loads(topics_path.read_text(encoding='utf-8'))

    if args.check:
        return cmd_check(package_dir, args.check, topics_map, args.keep_folder)
    if args.write:
        return cmd_write(package_dir, topics_map, args.allow_uncommitted, args.keep_folder)
    return cmd_dry_run(package_dir, topics_map, args.keep_folder)


if __name__ == '__main__':
    sys.exit(main())
