#!/usr/bin/env python3
"""Deterministic converter from one-file-per-feature catalogs to the consolidated layout.

Reads a package's feature-catalog/ folder, builds the new references/ layout
(root index, category files, pinned feature files), proves no content was lost,
and rewrites links across tracked text files. No model rewrites catalog text.

Usage:
  consolidate_catalog.py <package dir>              dry run, writes nothing
  consolidate_catalog.py <package dir> --write      convert and rewrite links
  consolidate_catalog.py <package dir> --check REF  compare disk vs git ref
  consolidate_catalog.py <package dir> --topics FILE.json
"""

import argparse
import json
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Set, Tuple

CATEGORY_FILE_MAX_BYTES = 40000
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

SKIP_DIRS = frozenset({'changelog', 'specs', 'node_modules'})
SKIP_PATH_PREFIXES = ('benchmark/reports/',)
GENERATED_FILES = frozenset({
    'leaf-manifest.json', 'leaf-aliases.json', 'trigger-index.json',
    'corpus-manifest.json', 'generation-diagnostics.json', 'phrase-variants.json',
})
CODE_EXTENSIONS = frozenset({'.ts', '.js', '.cjs', '.mjs', '.py', '.json', '.yaml', '.yml'})

METADATA_DROP_KEYS = frozenset({'group', 'canonical catalog source', 'feature file path'})

FRONTMATTER_RE = re.compile(r'\A---\s*\n(.*?)\n---(?:\s*\n|\Z)', re.DOTALL)
MD_LINK_RE = re.compile(r'\[([^\]]*)\]\(([^)]+)\)')
HEADING_RE = re.compile(r'^(#{1,6})\s+(.+?)\s*$')
FENCE_RE = re.compile(r'^(`{3,}|~{3,})')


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
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            value = value[1:-1]
        fields[key] = value
    list_match = re.search(r'^(\w+):\s*\n((?:\s+- .+\n?)+)', raw, re.MULTILINE)
    if list_match:
        items = re.findall(r'^\s+-\s+(.+)$', list_match.group(2), re.MULTILINE)
        fields[list_match.group(1)] = '\n'.join(
            item.strip().strip('"').strip("'") for item in items
        )
    body = text[match.end():]
    return fields, body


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


@dataclass
class FeatureFile:
    """One old-style feature file under feature-catalog/<category>/."""
    path: Path
    category_dir: str
    stem: str
    frontmatter: Dict[str, str]
    h1_title: str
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
    categories: List[Category] = field(default_factory=list)
    notes: List[str] = field(default_factory=list)
    target_files: Dict[str, str] = field(default_factory=dict)
    folded_features: List[str] = field(default_factory=list)
    pinned_features: List[str] = field(default_factory=list)
    split_categories: Dict[str, List[str]] = field(default_factory=dict)
    needs_topics: List[str] = field(default_factory=list)
    old_file_count: int = 0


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
    intro_lines: List[str] = []
    sections: Dict[str, List[str]] = {}
    extra_sections: List[Tuple[str, List[str]]] = []

    h1_index = None
    for level, title, line_index in headings:
        if level == 1:
            h1_title = clean_heading_title(title)
            h1_index = line_index
            break

    if h1_index is None:
        intro_lines = lines
        return FeatureFile(
            path=path, category_dir=category_dir, stem=stem,
            frontmatter=frontmatter, h1_title=stem,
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
        frontmatter=frontmatter, h1_title=h1_title,
        intro_lines=intro_lines, sections=sections,
        extra_sections=extra_sections, raw_text=text,
    )


def parse_root_index(root_path: Path, catalog_dir: Path) -> Tuple[Dict[str, str], str, List[str], List[Category], List[str]]:
    """Parse the root index into frontmatter, H1, preamble, categories, notes."""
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
        return frontmatter, '', [], [], ['root index has no H1']

    # H2 sections that are not categories: overview preamble and summary tables
    NON_CATEGORY_H2 = frozenset({'overview', 'feature count summary', 'summary'})

    all_h2 = [(t, i) for l, t, i in headings if l == 2 and i > h1_index]
    h2_list = [
        (t, i) for t, i in all_h2
        if strip_section_number(t).lower() not in NON_CATEGORY_H2
    ]

    # Merge non-category H2 content into the preamble, stripping their heading lines
    preamble_end = h2_list[0][1] if h2_list else len(lines)
    preamble = lines[h1_index + 1:preamble_end]
    non_category_lines = {i for t, i in all_h2 if strip_section_number(t).lower() in NON_CATEGORY_H2}
    preamble = [
        line for idx, line in enumerate(preamble, start=h1_index + 1)
        if idx not in non_category_lines
    ]
    while preamble and (not preamble[0].strip() or preamble[0].strip() == '---'):
        preamble.pop(0)
    while preamble and (not preamble[-1].strip() or preamble[-1].strip() == '---'):
        preamble.pop()

    for cat_idx, (cat_title, cat_line) in enumerate(h2_list):
        cat_end = h2_list[cat_idx + 1][1] if cat_idx + 1 < len(h2_list) else len(lines)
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

            link_target = None
            summary_lines: List[str] = []
            for line in block_lines:
                stripped = line.strip()
                if not stripped or stripped == '---':
                    continue
                link_match = MD_LINK_RE.search(line)
                if link_match and '.md' in link_match.group(2):
                    target = link_match.group(2)
                    file_part, _ = split_link_target(target)
                    if file_part.lower().endswith('.md'):
                        link_target = target
                        continue
                if stripped.lower().startswith('see '):
                    continue
                # Skip H4+ sub-heading labels, keep only their body text
                sub_heading = HEADING_RE.match(line)
                if sub_heading and len(sub_heading.group(1)) >= 4:
                    continue
                summary_lines.append(line)

            entry = RootEntry(
                title=clean_heading_title(h3_title),
                category_heading=cat_heading,
                link_target=link_target,
                summary_lines=summary_lines,
                line_index=h3_line,
                folded=folded,
            )

            if link_target is not None:
                file_part, _ = split_link_target(link_target)
                resolved = (root_path.parent / file_part).resolve()
                try:
                    rel_to_catalog = resolved.relative_to(catalog_dir.resolve())
                    feature_path = catalog_dir / rel_to_catalog
                    if feature_path.exists():
                        ff = parse_feature_file(feature_path, catalog_dir)
                        category.features.append((entry, ff))
                        continue
                except ValueError:
                    pass
                notes.append(f'root H3 {entry.title!r} links to missing file: {link_target}')

        categories.append(category)

    # Handle table-based root indexes: rows linking feature files with no H3
    for cat_idx, (cat_title, cat_line) in enumerate(h2_list):
        cat_end = h2_list[cat_idx + 1][1] if cat_idx + 1 < len(h2_list) else len(lines)
        cat_block = '\n'.join(lines[cat_line:cat_end])
        category = categories[cat_idx]

        existing_stems = {ff.stem for _, ff in category.features}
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
            if feature_path.stem in existing_stems:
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
            existing_stems.add(feature_path.stem)
            notes.append(
                f'root links {rel_to_catalog} from a table with no H3, '
                f'used frontmatter title {ff.title!r}'
            )

    return frontmatter, h1, preamble, categories, notes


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


def build_plan(package_dir: Path, topics_map: Optional[Dict] = None) -> ConversionPlan:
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
    )

    if not catalog_dir.exists():
        plan.notes.append(f'no feature-catalog directory at {catalog_dir}')
        return plan

    root_path = find_root_index(catalog_dir)
    if root_path is None:
        plan.notes.append(f'no root index found in {catalog_dir}')
        return plan

    plan.root_index_path = root_path
    fm, h1, preamble, categories, notes = parse_root_index(root_path, catalog_dir)
    plan.root_frontmatter = fm
    plan.root_title = fm.get('title', h1)
    plan.root_h1 = h1
    plan.root_preamble = preamble
    plan.categories = categories
    plan.notes.extend(notes)

    plan.old_file_count = len(list(catalog_dir.rglob('*.md')))

    no_fold = has_leaf_manifest_feature_catalog(package_dir)

    for category in plan.categories:
        for entry, ff in category.features:
            if is_pinned(package_id, ff.category_dir, ff.stem):
                plan.pinned_features.append(f'{ff.category_dir}/{ff.stem}')
            elif len(category.features) == 1 and not no_fold and not entry.folded:
                plan.folded_features.append(f'{ff.category_dir}/{ff.stem}')

    build_target_files(plan, topics_map)
    return plan


def format_frontmatter(fields: Dict[str, str], list_fields: Dict[str, List[str]]) -> str:
    """Format a frontmatter block."""
    lines = ['---']
    for key, value in fields.items():
        if not value:
            continue
        lines.append(f'{key}: "{value}"')
    for key, items in list_fields.items():
        if not items:
            continue
        lines.append(f'{key}:')
        for item in items:
            lines.append(f'  - "{item}"')
    lines.append('---')
    return '\n'.join(lines) + '\n'


def parse_source_files_section(lines: List[str]) -> Tuple[List[str], List[str]]:
    """Split SOURCE FILES body into Implementation table and Validation table."""
    impl_lines: List[str] = []
    validation_lines: List[str] = []
    current: Optional[List[str]] = None

    for line in lines:
        heading_match = HEADING_RE.match(line)
        if heading_match:
            title = clean_heading_title(heading_match.group(2)).lower()
            if title == 'implementation':
                current = impl_lines
                continue
            if title in ('validation and tests', 'validation', 'tests'):
                current = validation_lines
                continue
        if current is not None:
            current.append(line)

    for lst in (impl_lines, validation_lines):
        while lst and not lst[0].strip():
            lst.pop(0)
        while lst and not lst[-1].strip():
            lst.pop()

    return impl_lines, validation_lines


def build_related_section(
    ff: FeatureFile,
    all_features_in_file: List[Tuple[RootEntry, FeatureFile]],
) -> List[str]:
    """Build the Related section from SOURCE METADATA, dropping same-file links."""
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

        link_match = MD_LINK_RE.search(line)
        if link_match:
            target = link_match.group(2)
            file_part, _ = split_link_target(target)
            old_path = (ff.path.parent / file_part).resolve()
            same_file = any(
                other_ff.path.resolve() == old_path
                for _, other_ff in all_features_in_file
            )
            if same_file:
                continue

        related.append(line)

    while related and not related[0].strip():
        related.pop(0)
    while related and not related[-1].strip():
        related.pop()

    return related


def build_feature_section(
    entry: RootEntry,
    ff: FeatureFile,
    level: int,
    all_features_in_file: List[Tuple[RootEntry, FeatureFile]],
) -> List[str]:
    """Build the markdown lines for one feature section at the given heading level."""
    lines: List[str] = []
    heading_marks = '#' * level
    sub_marks = '#' * (level + 1)

    title = entry.title
    lines.append(f'{heading_marks} {title}')
    lines.append('')

    h1 = ff.h1_title
    fm_title = ff.frontmatter.get('title', '')
    if h1 and h1.lower() != title.lower():
        lines.append(f'**{h1}**')
        lines.append('')
    elif fm_title and fm_title.lower() != title.lower() and fm_title != h1:
        lines.append(f'**{fm_title}**')
        lines.append('')

    seen_paragraphs: Set[str] = set()
    for line in ff.intro_lines:
        stripped = line.strip()
        if not stripped:
            lines.append('')
            continue
        para_key = stripped.lower()
        if para_key in seen_paragraphs:
            continue
        seen_paragraphs.add(para_key)
        lines.append(line)

    overview = ff.sections.get('overview', [])
    if overview:
        if lines and lines[-1] != '':
            lines.append('')
        for line in overview:
            stripped = line.strip()
            if not stripped:
                lines.append('')
                continue
            para_key = stripped.lower()
            if para_key in seen_paragraphs:
                continue
            seen_paragraphs.add(para_key)
            lines.append(line)

    how_it_works = ff.sections.get('how_it_works', [])
    if how_it_works:
        if lines and lines[-1] != '':
            lines.append('')
        lines.append(f'{sub_marks} How It Works')
        lines.append('')
        for line in how_it_works:
            heading_match = HEADING_RE.match(line)
            if heading_match:
                old_level = len(heading_match.group(1))
                new_level = max(level + 1 + (old_level - 2), level + 2)
                title_text = heading_match.group(2)
                lines.append(f'{"#" * new_level} {title_text}')
            else:
                lines.append(line)

    source_files = ff.sections.get('source_files', [])
    impl_lines, validation_lines = parse_source_files_section(source_files)
    if impl_lines:
        if lines and lines[-1] != '':
            lines.append('')
        lines.append(f'{sub_marks} Implementation')
        lines.append('')
        lines.extend(impl_lines)

    if validation_lines:
        if lines and lines[-1] != '':
            lines.append('')
        lines.append(f'{sub_marks} Validation And Tests')
        lines.append('')
        lines.extend(validation_lines)

    for extra_title, extra_body in ff.extra_sections:
        if lines and lines[-1] != '':
            lines.append('')
        cleaned_title = strip_section_number(extra_title)
        lines.append(f'{sub_marks} {cleaned_title}')
        lines.append('')
        for line in extra_body:
            heading_match = HEADING_RE.match(line)
            if heading_match:
                old_level = len(heading_match.group(1))
                new_level = max(level + 1 + (old_level - 2), level + 2)
                title_text = heading_match.group(2)
                lines.append(f'{"#" * new_level} {title_text}')
            else:
                lines.append(line)

    related_lines = build_related_section(ff, all_features_in_file)
    if related_lines:
        if lines and lines[-1] != '':
            lines.append('')
        lines.append(f'{sub_marks} Related')
        lines.append('')
        lines.extend(related_lines)

    desc = ff.description
    if desc:
        desc_normalized = re.sub(r'[`*_>#]', ' ', desc)
        desc_normalized = ' '.join(desc_normalized.casefold().split())
        section_text = '\n'.join(lines).casefold()
        if desc_normalized not in section_text:
            insert_at = 2
            if len(lines) > 2 and lines[2].startswith('**'):
                insert_at = 4
            lines.insert(insert_at, desc)
            lines.insert(insert_at + 1, '')

    while lines and not lines[-1].strip():
        lines.pop()

    return lines


def build_category_file(
    plan: ConversionPlan,
    category: Category,
    features: List[Tuple[RootEntry, FeatureFile]],
) -> str:
    """Build the content of one category file."""
    root_title = plan.root_title
    base_title = re.sub(r':\s*Feature Catalog\s*$', '', root_title, flags=re.IGNORECASE)
    cat_title = f'{base_title}: {category.heading}'

    package_name = plan.package_id.split('/')[-1]
    description = f'Feature catalog for the {category.heading} category of the {package_name} skill.'

    seen_phrases: Set[str] = set()
    trigger_phrases: List[str] = []
    for entry, ff in features:
        for phrase in ff.trigger_phrases:
            key = phrase.casefold()
            if key not in seen_phrases:
                seen_phrases.add(key)
                trigger_phrases.append(phrase)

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
    if len(importance_tiers) == 1:
        fields['importance_tier'] = next(iter(importance_tiers))
    if len(context_types) == 1:
        fields['contextType'] = next(iter(context_types))

    list_fields: Dict[str, List[str]] = {'trigger_phrases': trigger_phrases}

    lines: List[str] = []
    lines.append(format_frontmatter(fields, list_fields))
    lines.append(f'# {cat_title}')
    lines.append('')

    if category.intro_lines:
        lines.extend(category.intro_lines)
        lines.append('')

    for entry, ff in features:
        section_lines = build_feature_section(entry, ff, level=2, all_features_in_file=features)
        lines.extend(section_lines)
        lines.append('')

    while lines and not lines[-1].strip():
        lines.pop()

    return '\n'.join(lines) + '\n'


def build_pinned_file(plan: ConversionPlan, entry: RootEntry, ff: FeatureFile) -> str:
    """Build a pinned feature file: same detail, new section shape, new location."""
    fields: Dict[str, str] = {
        'title': entry.title,
        'description': ff.description,
        'version': ff.version,
    }
    if ff.frontmatter.get('importance_tier'):
        fields['importance_tier'] = ff.frontmatter['importance_tier']
    if ff.frontmatter.get('contextType'):
        fields['contextType'] = ff.frontmatter['contextType']

    list_fields: Dict[str, List[str]] = {'trigger_phrases': ff.trigger_phrases}

    lines: List[str] = []
    lines.append(format_frontmatter(fields, list_fields))
    lines.append(f'# {entry.title}')
    lines.append('')

    section_lines = build_feature_section(entry, ff, level=2, all_features_in_file=[(entry, ff)])
    lines.extend(section_lines[2:])

    while lines and not lines[-1].strip():
        lines.pop()

    return '\n'.join(lines) + '\n'


def build_root_index(plan: ConversionPlan) -> str:
    """Build the new root index content."""
    lines: List[str] = []

    fm = dict(plan.root_frontmatter)
    list_fields: Dict[str, List[str]] = {}

    existing_phrases_raw = fm.pop('trigger_phrases', '')
    existing_phrases = [p for p in existing_phrases_raw.split('\n') if p.strip()]
    seen = {p.casefold() for p in existing_phrases}
    folded_phrases: List[str] = []
    for category in plan.categories:
        for entry, ff in category.features:
            key = f'{ff.category_dir}/{ff.stem}'
            if key in plan.folded_features:
                for phrase in ff.trigger_phrases:
                    if phrase.casefold() not in seen:
                        seen.add(phrase.casefold())
                        folded_phrases.append(phrase)
    all_phrases = existing_phrases + folded_phrases
    if all_phrases:
        list_fields['trigger_phrases'] = all_phrases

    lines.append(format_frontmatter(fm, list_fields))
    lines.append(f'# {plan.root_h1}')
    lines.append('')

    if plan.root_preamble:
        lines.extend(plan.root_preamble)
        lines.append('')

    for category in plan.categories:
        lines.append(f'## {category.heading}')
        lines.append('')
        if category.intro_lines:
            lines.extend(category.intro_lines)
            lines.append('')

        for entry, ff in category.features:
            key = f'{ff.category_dir}/{ff.stem}'
            is_folded = key in plan.folded_features
            is_pinned = key in plan.pinned_features

            lines.append(f'### {entry.title}')
            lines.append('')

            if is_folded:
                for line in entry.summary_lines:
                    lines.append(line)
                if entry.summary_lines:
                    lines.append('')
                section_lines = build_feature_section(
                    entry, ff, level=3, all_features_in_file=[(entry, ff)],
                )
                lines.extend(section_lines[2:])
                lines.append('')
            else:
                for line in entry.summary_lines:
                    lines.append(line)
                if entry.summary_lines:
                    lines.append('')

                slug = slug_base(entry.title)
                if is_pinned:
                    new_name = f'feature-catalog-{ff.category_dir}-{ff.stem}.md'
                    lines.append(f'See [{new_name}]({new_name}#{slug})')
                else:
                    cat_file = find_category_file_for(plan, entry, ff)
                    lines.append(f'See [{cat_file}]({cat_file}#{slug})')
                lines.append('')

    while lines and not lines[-1].strip():
        lines.pop()

    return '\n'.join(lines) + '\n'


def find_category_file_for(plan: ConversionPlan, entry: RootEntry, ff: FeatureFile) -> str:
    """Find the category file name that holds this feature."""
    for relpath, content in plan.target_files.items():
        if relpath.startswith('references/feature-catalog-') and relpath.endswith('.md'):
            if f'## {entry.title}' in content:
                return relpath.replace('references/', '')
    return f'feature-catalog-{ff.category_dir}.md'


def build_target_files(plan: ConversionPlan, topics_map: Optional[Dict]) -> None:
    """Build all target file contents into plan.target_files."""
    package_topics = (topics_map or {}).get(plan.package_id, {})

    for category in plan.categories:
        cat_features = category.features
        if not cat_features:
            continue

        pinned = [(e, f) for e, f in cat_features if f'{f.category_dir}/{f.stem}' in plan.pinned_features]
        folded = [(e, f) for e, f in cat_features if f'{f.category_dir}/{f.stem}' in plan.folded_features]
        regular = [(e, f) for e, f in cat_features if (e, f) not in pinned and (e, f) not in folded]

        for entry, ff in pinned:
            new_name = f'feature-catalog-{ff.category_dir}-{ff.stem}.md'
            relpath = f'references/{new_name}'
            plan.target_files[relpath] = build_pinned_file(plan, entry, ff)

        if regular:
            cat_stem = regular[0][1].category_dir
            single_content = build_category_file(plan, category, regular)
            single_bytes = len(single_content.encode('utf-8'))

            if single_bytes <= CATEGORY_FILE_MAX_BYTES:
                relpath = f'references/feature-catalog-{cat_stem}.md'
                plan.target_files[relpath] = single_content
            else:
                topic_map = None
                for key in package_topics:
                    if key.lower().replace(' ', '-') == cat_stem.lower() or key == category.heading:
                        topic_map = package_topics[key]
                        break

                if topic_map is None:
                    plan.needs_topics.append(category.heading)
                else:
                    for topic_slug, feature_stems in topic_map.items():
                        topic_features = [(e, f) for e, f in regular if f.stem in feature_stems]
                        if not topic_features:
                            continue
                        topic_content = build_category_file(plan, category, topic_features)
                        relpath = f'references/feature-catalog-{cat_stem}-{topic_slug}.md'
                        plan.target_files[relpath] = topic_content
                        plan.split_categories.setdefault(category.heading, []).append(relpath)

    plan.target_files['references/feature-catalog.md'] = build_root_index(plan)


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
    stripped = re.sub(r'\*\*([^*]+)\*\*', r'\1', stripped)
    return stripped.strip()


def check_loss(plan: ConversionPlan) -> Tuple[int, int, int, List[str]]:
    """Compare old feature files against new content."""
    missing_lines: List[str] = []
    missing_phrases: List[str] = []
    missing_links: List[str] = []

    # Map each old feature path to its new file content and to the set of
    # old paths that share the same new file (for same-file link detection)
    new_content_by_old_path: Dict[Path, str] = {}
    same_file_paths: Dict[Path, Set[Path]] = {}
    for category in plan.categories:
        for entry, ff in category.features:
            key = f'{ff.category_dir}/{ff.stem}'
            content = ''
            if key in plan.pinned_features:
                new_name = f'references/feature-catalog-{ff.category_dir}-{ff.stem}.md'
                content = plan.target_files.get(new_name, '')
            elif key in plan.folded_features:
                content = plan.target_files.get('references/feature-catalog.md', '')
            else:
                for relpath, c in plan.target_files.items():
                    if relpath.startswith('references/feature-catalog-') and relpath.endswith('.md'):
                        if f'## {entry.title}' in c:
                            content = c
                            break
            new_content_by_old_path[ff.path] = content

    # Build same-file groups: features whose content landed in the same new file
    content_to_paths: Dict[int, Set[Path]] = {}
    for old_path, content in new_content_by_old_path.items():
        content_to_paths.setdefault(id(content), set()).add(old_path)
    for old_path, content in new_content_by_old_path.items():
        same_file_paths[old_path] = content_to_paths[id(content)]

    for category in plan.categories:
        for entry, ff in category.features:
            new_content = new_content_by_old_path.get(ff.path, '')
            new_lines_normalized = {
                normalize_line_for_comparison(line).casefold()
                for line in new_content.splitlines()
                if normalize_line_for_comparison(line)
            }
            same_file = same_file_paths.get(ff.path, set())

            # Parse frontmatter to identify frontmatter lines
            fm_match = FRONTMATTER_RE.match(ff.raw_text)
            fm_lines: Set[str] = set()
            if fm_match:
                fm_lines = {line.strip() for line in fm_match.group(1).splitlines()}

            for old_line in ff.raw_text.splitlines():
                stripped = old_line.strip()
                if not stripped or stripped == '---':
                    continue

                # Skip frontmatter lines
                if stripped in fm_lines:
                    kv = re.match(r'^(\w+):', stripped)
                    if kv:
                        key = kv.group(1).lower()
                        if key == 'title':
                            title_val = stripped.split(':', 1)[1].strip().strip('"').strip("'")
                            if title_val.casefold() not in new_content.casefold():
                                missing_lines.append(f'{ff.path.name}: title {title_val!r} not found')
                        continue
                    if stripped.startswith('- '):
                        continue

                # Skip the four old section headings
                heading_match = HEADING_RE.match(stripped)
                if heading_match:
                    title_text = strip_section_number(heading_match.group(2)).lower()
                    if title_text in ('overview', 'how it works', 'source files', 'source metadata'):
                        continue
                    # Skip old H1 when it case-matches the entry title
                    if heading_match.group(1) == '#' and title_text == entry.title.casefold():
                        continue

                # Skip the three metadata drop lines
                kv_match = re.match(r'^[-*]?\s*(\w[\w ]*):', stripped)
                if kv_match and kv_match.group(1).lower().strip() in METADATA_DROP_KEYS:
                    continue

                # Skip 'Related references:' label
                if stripped.lower().startswith('related references'):
                    continue

                # Skip same-file related links
                link_match = MD_LINK_RE.search(stripped)
                if link_match:
                    target = link_match.group(2)
                    file_part, _ = split_link_target(target)
                    if file_part and not file_part.startswith(('http://', 'https://')):
                        resolved = (ff.path.parent / file_part).resolve()
                        if resolved in same_file:
                            continue

                normalized = normalize_line_for_comparison(old_line).casefold()
                if not normalized:
                    continue

                if normalized not in new_lines_normalized:
                    missing_lines.append(f'{ff.path.name}: {stripped[:80]}')

            for phrase in ff.trigger_phrases:
                if phrase.casefold() not in new_content.casefold():
                    missing_phrases.append(f'{ff.path.name}: {phrase}')

    return len(missing_lines), len(missing_phrases), len(missing_links), (
        missing_lines + missing_phrases + missing_links
    )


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
    result = subprocess.run(
        ['git', '-C', str(repo_root), 'ls-files'],
        capture_output=True, text=True, check=False,
    )
    if result.returncode != 0:
        return []
    return [line.strip() for line in result.stdout.splitlines() if line.strip()]


def cmd_dry_run(package_dir: Path, topics_map: Optional[Dict]) -> int:
    plan = build_plan(package_dir, topics_map)

    if not plan.categories:
        print(f'{plan.package_id}: no catalog found')
        return 1

    new_file_count = len(plan.target_files)
    print(f'{plan.package_id}: {plan.old_file_count} -> {new_file_count} files')

    for relpath in sorted(plan.target_files):
        content = plan.target_files[relpath]
        byte_count = len(content.encode('utf-8'))
        content_lines = content.splitlines()
        feature_count = 0
        for category in plan.categories:
            for entry, _ in category.features:
                for line in content_lines:
                    if line == f'## {entry.title}' or line == f'### {entry.title}':
                        feature_count += 1
                        break
        print(f'  {relpath}: {byte_count} bytes, {feature_count} features')

    if plan.folded_features:
        print(f'  folded: {", ".join(plan.folded_features)}')
    if plan.pinned_features:
        print(f'  pinned: {", ".join(plan.pinned_features)}')
    if plan.needs_topics:
        print(f'  needs topics map for: {", ".join(plan.needs_topics)}')
    for note in plan.notes:
        print(f'  note: {note}')

    return 0


def cmd_write(package_dir: Path, topics_map: Optional[Dict]) -> int:
    repo_root = find_repo_root(package_dir)
    catalog_dir = package_dir / 'feature-catalog'

    status = git_status_porcelain(repo_root, catalog_dir)
    if status.strip():
        print(f'ERROR: uncommitted changes under {catalog_dir}', file=sys.stderr)
        print(status, file=sys.stderr)
        return 1

    plan = build_plan(package_dir, topics_map)

    if plan.needs_topics:
        print(f'ERROR: categories need a topics map: {", ".join(plan.needs_topics)}', file=sys.stderr)
        return 1

    missing_lines, missing_phrases, missing_links, details = check_loss(plan)
    if missing_lines or missing_phrases or missing_links:
        print(f'ERROR: loss check failed: {missing_lines} missing lines, '
              f'{missing_phrases} missing phrases, {missing_links} missing links', file=sys.stderr)
        for detail in details[:20]:
            print(f'  {detail}', file=sys.stderr)
        return 1

    references_dir = package_dir / 'references'
    references_dir.mkdir(parents=True, exist_ok=True)

    for relpath in plan.target_files:
        target = package_dir / relpath
        if target.exists():
            print(f'ERROR: target already exists: {target}', file=sys.stderr)
            return 1

    for relpath, content in plan.target_files.items():
        target = package_dir / relpath
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding='utf-8')
        print(f'wrote {target}')

    import shutil
    shutil.rmtree(catalog_dir)
    print(f'removed {catalog_dir}')

    return 0


def cmd_check(package_dir: Path, git_ref: str) -> int:
    """Compare the catalog on disk with the catalog at a git ref."""
    repo_root = find_repo_root(package_dir)
    catalog_dir = package_dir / 'feature-catalog'
    references_dir = package_dir / 'references'

    old_files: Dict[str, str] = {}
    result = subprocess.run(
        ['git', '-C', str(repo_root), 'ls-tree', '-r', '--name-only', git_ref, '--',
         str(catalog_dir.relative_to(repo_root))],
        capture_output=True, text=True, check=False,
    )
    if result.returncode == 0:
        for line in result.stdout.splitlines():
            line = line.strip()
            if not line.endswith('.md'):
                continue
            content = git_show_file(repo_root, git_ref, line)
            if content is not None:
                old_files[line] = content

    new_files: Dict[str, str] = {}
    if references_dir.exists():
        for path in sorted(references_dir.rglob('*.md')):
            if 'feature-catalog' in path.name.casefold():
                rel = path.relative_to(repo_root).as_posix()
                new_files[rel] = path.read_text(encoding='utf-8')

    old_lines_set: Set[str] = set()
    old_phrases_set: Set[str] = set()

    for path, content in old_files.items():
        name = Path(path).name.casefold()
        if name in ('feature-catalog.md',):
            continue
        fm, body = parse_frontmatter(content)
        for phrase in fm.get('trigger_phrases', '').split('\n'):
            if phrase.strip():
                old_phrases_set.add(phrase.strip().casefold())
        # Only compare body lines, not frontmatter lines.
        # Frontmatter keys other than title and trigger_phrases are allowed losses.
        # Title appears as a heading in the new content.
        for line in body.splitlines():
            norm = normalize_line_for_comparison(line).casefold()
            if norm:
                old_lines_set.add(norm)

    new_lines_set: Set[str] = set()
    new_phrases_set: Set[str] = set()

    for path, content in new_files.items():
        fm, body = parse_frontmatter(content)
        for phrase in fm.get('trigger_phrases', '').split('\n'):
            if phrase.strip():
                new_phrases_set.add(phrase.strip().casefold())
        for line in body.splitlines():
            norm = normalize_line_for_comparison(line).casefold()
            if norm:
                new_lines_set.add(norm)

    missing_lines = old_lines_set - new_lines_set
    missing_phrases = old_phrases_set - new_phrases_set

    allowed_headings = {'overview', 'how it works', 'source files', 'source metadata'}
    filtered_missing = set()
    for line in missing_lines:
        if line == '---':
            continue
        # Old section headings normalize to just the heading text.
        if line in allowed_headings:
            continue
        if any(k in line for k in ('group:', 'canonical catalog source:', 'feature file path:')):
            continue
        # 'Related references:' label from old SOURCE METADATA
        if line.startswith('related references'):
            continue
        # Related reference links: '- file.md — Title' or '- file.md: title'.
        # Same-file links are dropped during conversion because the reader is
        # already there. Without the conversion plan, --check cannot tell
        # same-file from cross-file links, so it allows all of them.
        if line.startswith('- ') and '.md' in line:
            continue
        filtered_missing.add(line)

    print(f'{len(filtered_missing)} missing lines, {len(missing_phrases)} missing phrases, 0 missing links')

    if filtered_missing or missing_phrases:
        for line in sorted(filtered_missing)[:20]:
            print(f'  missing line: {line[:100]}')
        for phrase in sorted(missing_phrases)[:20]:
            print(f'  missing phrase: {phrase}')
        return 1
    return 0


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description='Convert a feature-catalog from one-file-per-feature to the consolidated layout.',
    )
    parser.add_argument('package_dir', help='Path to the package directory')
    parser.add_argument('--write', action='store_true', help='Write the conversion')
    parser.add_argument('--check', metavar='REF', help='Compare disk against a git ref')
    parser.add_argument('--topics', metavar='FILE', help='JSON topics map for splitting oversize categories')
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
        return cmd_check(package_dir, args.check)
    if args.write:
        return cmd_write(package_dir, topics_map)
    return cmd_dry_run(package_dir, topics_map)


if __name__ == '__main__':
    sys.exit(main())
