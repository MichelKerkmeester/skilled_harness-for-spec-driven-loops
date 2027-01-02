#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# COMPONENT: FEATURE-CATALOG READING LAYOUT
# ───────────────────────────────────────────────────────────────

"""Give a flat feature catalog the reading layout: tables in the index, one Source table per feature.

Input is a catalog whose index holds one H3 per feature and whose detail files hold
How It Works, Implementation and Validation And Tests. This script does the mechanical part:

  - the index gets a category table and one feature table per category
  - detail that stood in the index moves to a detail file
  - each detail file gets a link back, a feature list and a line between features
  - the two file tables of a feature become one Source table, every row kept
  - each link to an index heading follows the feature to its detail file

A short summary, a good opening, bullets and the exact test need a reader.
validate_catalog_package.py names each place that still needs one.

Usage:
  catalog_layout.py <package-dir> [--homes <map.json>] [--repo-root PATH] [--write]

The optional map names the detail file of features that stand in the index, and new file names:
  {"homes": {"Feature title": "features--subject.md"}, "rename": {"features.md": "features--subject.md"}}
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent))
from consolidate_catalog import (  # type: ignore  # noqa: E402
    clean_heading_title,
    extract_md_links,
    fence_regions,
    iter_headings,
    iter_headings_with_slugs,
    slug_base,
)

INDEX = 'feature-catalog.md'
FRONTMATTER_RE = re.compile(r'\A---\n.*?\n---\n', re.DOTALL)
FILE_TABLE_RE = re.compile(r'^\|\s*(?:File|Path|Source)\s*\|', re.IGNORECASE)
RULE_ROW_RE = re.compile(r'^\|[\s|:\-]+\|$')
NO_TEST_RE = re.compile(r'no (?:automated |dedicated )?tests?\b|none yet', re.IGNORECASE)
DROPPED_SENTENCE = 'No category file holds this entry.'
# Words that keep their capitals when a heading in capitals goes to normal case.
ACRONYMS = frozenset((
    'A11Y AI API CDP CI CLI CSS DOM HTML HTTP ID JS JSON JSONL MCP OAUTH OS PDF PR QA REPL REST SDK SQL SSH SVG '
    'TTY TUI UI URL UX YAML'
).split())
NAMES = {'CLICKUP': 'ClickUp', 'PYTHON': 'Python', 'BDG': 'bdg', 'CUPT': 'cupt', 'DEVTOOLS': 'DevTools',
         'FIGMA': 'Figma', 'NOTION': 'Notion', 'OAUTH': 'OAuth', 'MOBBIN': 'Mobbin', 'REFERO': 'Refero',
         'OPENCODE': 'OpenCode', 'MISTRAL': 'Mistral', 'VIBE': 'Vibe'}


# ───────────────────────────────────────────────────────────────
# 1. TEXT HELPERS
# ───────────────────────────────────────────────────────────────


def normal_case(title: str) -> str:
    """Turn a heading in capitals into normal case. A heading that is not in capitals stays."""
    title = re.sub(r'^\d+[.)]\s+', '', title).strip()
    if title != title.upper():
        return title
    title = title.replace('DESIGN.MD', 'DESIGN.md')
    words = []
    for word in re.split(r'(DESIGN\.md|[^\w]+)', title):
        words.append(word if word == 'DESIGN.md' else NAMES.get(word) or (word if word in ACRONYMS or re.search(r'\d', word) else word.lower()))
    text = ''.join(words)
    return text if text.split(' ')[0] in NAMES.values() else text[:1].upper() + text[1:]


def trim(lines: Sequence[str]) -> List[str]:
    """Drop blank lines and rules at both ends."""
    out = list(lines)
    while out and out[0].strip() in ('', '---'):
        out.pop(0)
    while out and out[-1].strip() in ('', '---'):
        out.pop()
    return out


def plain(text: str) -> str:
    """Normalize text for comparison: strip markdown links and punctuation, casefold, collapse whitespace."""
    return ' '.join(re.sub(r'[^\w\s]+', ' ', re.sub(r'\]\([^)]*\)', ' ', text)).casefold().split())


def paragraphs(lines: Sequence[str]) -> List[List[str]]:
    """Split lines on blank lines outside code fences."""
    regions = fence_regions(lines)
    out: List[List[str]] = [[]]
    for index, line in enumerate(lines):
        if not line.strip() and index not in regions:
            out.append([])
        else:
            out[-1].append(line)
    return [part for part in out if part]


def sections(text: str, level: int) -> Tuple[List[str], List[Tuple[str, List[str]]]]:
    """Split text on headings of one level, and return the lines before the first and each section."""
    lines = text.splitlines()
    starts = [(line, title) for lvl, title, line in iter_headings(text) if lvl == level]
    if not starts:
        return lines, []
    ends = [line for line, _ in starts[1:]] + [len(lines)]
    return lines[:starts[0][0]], [(title, lines[start + 1:end]) for (start, title), end in zip(starts, ends)]


def shift_headings(lines: Sequence[str], top: int) -> List[str]:
    """Move the headings of a block so that its highest one gets the given level."""
    levels = [lvl for lvl, _title, _line in iter_headings('\n'.join(lines))]
    if not levels:
        return list(lines)
    shift = top - min(levels)
    regions = fence_regions(lines)
    return [
        '#' * max(1, min(6, len(line) - len(line.lstrip('#')) + shift)) + line.lstrip('#')
        if index not in regions and re.match(r'^#{1,6}\s', line) else line
        for index, line in enumerate(lines)
    ]


# ───────────────────────────────────────────────────────────────
# 2. ONE FEATURE
# ───────────────────────────────────────────────────────────────


def source_type(file_cell: str, old_type: str, is_test_table: bool) -> str:
    """Name the kind of one source file by its path and the word the old table used."""
    path = re.sub(r'[`\s].*$', '', file_cell.strip().lstrip('[`')).split('#')[0].rstrip('/').lower()
    target = (extract_md_links(file_cell) or [('', path)])[0][1].split('#')[0].lower()
    if old_type == 'Manual playbook' or 'manual-testing-playbook' in target:
        return 'Playbook'
    if old_type in ('Fixture', 'Benchmark'):
        return old_type
    if target.endswith('.md'):
        return 'Document'
    if is_test_table and old_type not in ('Reference', 'Schema', 'Validator'):
        return 'Test'
    return 'Config' if re.search(r'\.(?:json|jsonc|ya?ml|toml|plist)(?::\d.*)?$', target) else 'Code'


def split_file_tables(lines: Sequence[str], is_test_table: bool) -> Tuple[List[Tuple[str, str, str]], List[str]]:
    """Take the file rows out of a block, and return them with the lines that remain."""
    rows: List[Tuple[str, str, str]] = []
    rest: List[str] = []
    in_table = False
    for line in lines:
        stripped = line.strip()
        if FILE_TABLE_RE.match(stripped):
            in_table = True
            continue
        if in_table and stripped.startswith('|'):
            if RULE_ROW_RE.match(stripped):
                continue
            cells = [cell.strip() for cell in re.split(r'(?<!\\)\|', stripped.strip('|'))]
            if not cells[0].strip('`—–-. '):
                rest.extend([cells[-1], ''] if cells[-1].strip('—–- ') else [])
                continue
            old_type = cells[1] if len(cells) > 2 else ''
            if NO_TEST_RE.search(cells[0]):
                rest.extend([' '.join([cells[0]] + cells[1:]), ''])
                continue
            role = ' '.join(cells[2:]) if len(cells) > 2 else ' '.join(cells[1:])
            rows.append((cells[0], source_type(cells[0], old_type, is_test_table), role or '-'))
            continue
        in_table = False
        rest.append(line)
    return rows, trim(rest)


def feature_section(title: str, body: Sequence[str], level: int, summary: str) -> List[str]:
    """Rewrite one feature, whose own heading had the given level, as an H2 section."""
    opening, parts = sections('\n'.join(body), level + 1)
    opening = trim(opening)
    kept = [part for part in paragraphs(opening) if plain(' '.join(part)) != plain(summary)]
    opening = '\n\n'.join('\n'.join(part) for part in (kept or paragraphs(opening))).splitlines()
    how: List[str] = []
    limits: List[str] = []
    related: List[str] = []
    rows: List[Tuple[str, str, str]] = []
    no_test = ''
    for raw, lines in parts:
        name = clean_heading_title(raw).casefold()
        lines = trim(lines)
        if name == 'how it works':
            how = shift_headings(lines, level + 2 if level == 2 else 4) + [''] + how if how else shift_headings(lines, 4)
            continue
        if name == 'limits':
            limits = lines
            continue
        if name == 'related':
            # Headings that ran into the list are text about the feature, not links.
            related = lines
            continue
        found, rest = split_file_tables(lines, 'test' in name or 'validation' in name)
        rows.extend(found)
        if name in ('validation and tests', 'tests') and not found and NO_TEST_RE.search(' '.join(rest)):
            no_test = ' '.join(line.strip() for line in rest if line.strip())
            rest = []
        if name in ('implementation', 'validation and tests', 'source files', 'source metadata') and not trim(rest):
            continue
        label = raw if name not in ('implementation', 'validation and tests') else f'{normal_case(raw)} notes'
        how.extend(['', f'#### {normal_case(label)}', '', *shift_headings(rest, 5)])
    out = [f'## {title}', '', *opening]
    if how:
        out += ['', '### How it works', '', *trim(how)]
    if limits:
        out += ['', '### Limits', '', *limits]
    out += ['', '### Source', '']
    if rows:
        out += ['| File | Type | Role |', '|---|---|---|', *(f'| {a} | {b} | {c} |' for a, b, c in rows)]
    if not any(kind in ('Test', 'Playbook') for _file, kind, _role in rows):
        extra = re.sub(r'^\W*no tests?(?:[^\w\s]\W*|$)', '', no_test, flags=re.IGNORECASE)
        out += ([''] if rows else []) + [f'No test. {extra}'.strip()]
    if related:
        out += ['', '### Related', '', *related]
    return out


# ───────────────────────────────────────────────────────────────
# 3. ONE CATALOG
# ───────────────────────────────────────────────────────────────


class Row:
    """One feature of the index: its name, its summary and the file that holds its detail."""

    def __init__(self, title: str, summary: str, link: str, body: Optional[List[str]] = None) -> None:
        self.title, self.summary, self.link, self.body = title, summary, link, body


def read_entry(title: str, body: Sequence[str], moves: bool) -> Row:
    """Read one H3 entry of the old index. An entry with parts of its own carries its detail,
    and so does one that the map moves."""
    headings = iter_headings('\n'.join(body))
    parts = paragraphs(trim(body))
    text = [' '.join(line.strip() for line in part) for part in parts]
    if moves or any(level == 4 and clean_heading_title(name) in ('How It Works', 'Implementation') for level, name, _line in headings):
        return Row(title, text[0], '', [line for line in trim(body) if line.strip() != DROPPED_SENTENCE])
    links = [target for part in text for _label, target in extract_md_links(part)]
    detail = next((t for t in links if t.startswith('features') and '#' in t and '/' not in t), '')
    summary = ' '.join(part for part in text
                       if part != DROPPED_SENTENCE and not (detail and re.fullmatch(r'See \[[^\]]*\]\([^)]*\)\.?', part)))
    paths = links + re.findall(r'`(\.\./[\w./-]+\.md)`', summary)
    return Row(title, summary, detail or next((t for t in paths if t.split('#')[0].endswith('.md')), ''))


def relayout(files: Dict[str, str], homes: Dict[str, str], rename: Dict[str, str]) -> Tuple[Dict[str, str], Dict[str, str]]:
    """Return the new files, and where each heading slug of the old index stands now."""
    files = {rename.get(name, name): text for name, text in files.items()}
    for old, new in rename.items():
        files = {name: re.sub(rf'(?<![\w-]){re.escape(old)}', new, text) for name, text in files.items()}
    index = files[INDEX]
    head = FRONTMATTER_RE.match(index)
    assert head, 'the index has no frontmatter'
    before, h2 = sections(index[head.end():], 2)
    details = sorted(name for name in files if name != INDEX)
    h1 = next(line for line in before if line.startswith('# '))
    notes = trim(before[before.index(h1) + 1:])
    categories: List[Tuple[str, List[str], List[Row]]] = []
    moved: Dict[str, str] = {}
    unfolded: Dict[str, List[Row]] = {}

    for raw, body in h2:
        title = normal_case(raw)
        intro, entries = sections('\n'.join(body), 3)
        if title.casefold() == 'overview':
            notes = trim(body) + ([''] + notes if notes else [])
            continue
        if not entries:
            # A table that only counts the features of each category repeats the new index table.
            if 'count' in title.casefold():
                body = [line for part in paragraphs(body) if part[0].startswith('>') for line in [*part, '']]
            if trim(body):
                notes += ['', f'### {title}', '', *trim(body)]
            continue
        rows = [read_entry(name, lines, name in homes) for name, lines in entries]
        # The first paragraph introduces the category. More text goes to the notes, apart from
        # a second list of the same features and a line that only points at them.
        parts = [part for part in paragraphs(trim(intro))
                 if not re.match(r'\|\s*Feature\s*\|\s*File\s*\||See \[', part[0])]
        lead = parts[:1] if parts and not parts[0][0].startswith('|') else []
        if parts[len(lead):]:
            notes += ['', f'### {title}', '', *'\n\n'.join('\n'.join(part) for part in parts[len(lead):]).splitlines()]
        categories.append((title, lead[0] if lead else [], rows))

    for title, _intro, rows in categories:
        for row in rows:
            if row.body is None:
                continue
            home = homes.get(row.title) or (details[0] if len(details) == 1 else '' if details else 'features.md')
            assert home, f'name a detail file for {row.title!r} in --homes'
            unfolded.setdefault(home, []).append(row)
            row.link = f'{home}#{slug_base(clean_heading_title(row.title))}'

    for level, title, _line, slug in iter_headings_with_slugs(index[head.end():]):
        row = next((r for _t, _i, rows in categories for r in rows if level == 3 and r.title == title and r.link), None)
        if level == 3 and row:
            moved[slug] = row.link
        elif level == 2:
            moved[slug] = f'{INDEX}#{slug_base(normal_case(title))}'

    summaries = {row.link: row.summary for _t, _i, rows in categories for row in rows}
    for row in (row for rows in unfolded.values() for row in rows):
        row.body = follow_links('\n'.join(row.body or []), INDEX, moved).splitlines()
    told = plain(index)
    out: Dict[str, str] = {}
    for name in sorted({*details, *unfolded}):
        out[name] = detail_file(name, files.get(name), unfolded.get(name, []), summaries, h1, head.group(0), told)

    lines = [h1, '', '## Overview', '']
    parts = paragraphs(notes)
    lead = [part for part in parts if not re.match(r'[#|>\-*`]', part[0])][:1]
    lines += [*(lead[0] if lead else []), '', '| Category | Features | Details |', '|---|---|---|']
    for title, _intro, rows in categories:
        names = list(dict.fromkeys(row.link.split('#')[0] for row in rows if re.match(r'features[\w-]*\.md#', row.link)))
        cells = ', '.join(f'[{name}]({name})' for name in names) or '-'
        lines.append(f'| [{title}](#{slug_base(title)}) | {len(rows)} | {cells} |')
    for title, intro, rows in categories:
        lines += ['', '---', '', f'## {title}', '', *intro, *([''] if intro else []), '| Feature | What it does |', '|---|---|']
        for row in rows:
            name = f'[{row.title}]({row.link})' if row.link else row.title
            lines.append(f'| {name} | ' + re.sub(r'(?<!\\)\|', r'\\|', row.summary) + ' |')
    rest = [part for part in parts if part not in lead]
    if rest:
        lines += ['', '---', '', '## Notes', '', *'\n\n'.join('\n'.join(part) for part in rest).splitlines()]
    out[INDEX] = head.group(0) + '\n' + squeeze(lines)
    return {name: follow_links(text, name, moved) for name, text in out.items()}, moved


def detail_file(name: str, text: Optional[str], extra: Sequence[Row], summaries: Dict[str, str], h1: str, head: str, told: str) -> str:
    """Write one detail file: front matter, link back, feature list and each feature."""
    system = re.sub(r':\s*Feature Catalog\s*$', '', h1[2:])
    if text is None:
        match = re.search(r'^version: .*$', head, re.MULTILINE)
        title = f'{system}: Features'
        phrases = ''.join(f'  - {json.dumps(row.title.lower())}\n' for row in extra)
        front = (f'---\ntitle: {json.dumps(title)}\ndescription: {json.dumps(f"What each feature of {system} does and which files hold it.")}\n'
                 f'trigger_phrases:\n{phrases}importance_tier: "normal"\ncontextType: "general"\n{match.group(0) if match else "version: 1.0.0.0"}\n---\n')
        before, features = [f'# {title}'], []
    else:
        match = FRONTMATTER_RE.match(text)
        assert match, f'{name} has no frontmatter'
        front = match.group(0)
        before, features = sections(text[match.end():], 2)
    top = next(line for line in before if line.startswith('# '))
    prefix, _sep, subject = top[2:].rpartition(': ')
    # A title that joins several categories changes case part by part.
    subject = re.sub(r'(?<=[,&] )([A-Z])(?=[a-z])', lambda m: m.group(1).lower(), normal_case(subject))
    # An intro that repeats the category headings and texts of the index goes.
    intro = '\n\n'.join('\n'.join(part) for part in paragraphs(trim(before[before.index(top) + 1:]))
                        if plain(' '.join(part)) not in told).splitlines()
    titles = [title for title, _body in features] + [row.title for row in extra]
    slugs = [slug_base(clean_heading_title(title)) for title in titles]
    lines = [f'# {prefix}: {subject}' if prefix else f'# {subject}', '',
             ' · '.join([f'[All features]({INDEX})'] + [f'[{t}](#{s})' for t, s in zip(titles, slugs)])]
    if intro:
        lines += ['', *intro]
    for title, body in features:
        lines += ['', '---', '', *feature_section(title, body, 2, summaries.get(f'{name}#{slug_base(clean_heading_title(title))}', ''))]
    for row in extra:
        lines += ['', '---', '', *feature_section(row.title, row.body or [], 3, row.summary)]
    return front + '\n' + squeeze(lines)


def squeeze(lines: Sequence[str]) -> str:
    """Join lines with at most one blank line in a row outside code fences."""
    regions = fence_regions(lines)
    out: List[str] = []
    for index, line in enumerate(lines):
        if index not in regions and not line.strip() and (not out or not out[-1].strip()):
            continue
        out.append(line if index in regions else line.rstrip())
    return '\n'.join(out).rstrip() + '\n'


def follow_links(text: str, name: str, moved: Dict[str, str]) -> str:
    """Point links to an old index heading at the new place of that heading."""
    def new_target(match: 're.Match[str]') -> str:
        target = match.group(1)
        file_part, _sep, slug = target.partition('#')
        if (file_part or name) != INDEX or slug not in moved:
            return f'](#{slug})' if file_part == name else match.group(0)
        new = moved[slug]
        return f'](#{new.split("#")[1]})' if new.split('#')[0] == name and '#' in new else f']({new})'
    return re.sub(r'\]\(([^)\s]*#[^)\s]+)\)', new_target, text)


# ───────────────────────────────────────────────────────────────
# 4. THE REST OF THE REPOSITORY AND THE COMMAND
# ───────────────────────────────────────────────────────────────


def outside_edits(repo_root: Path, catalog: Path, moved: Dict[str, str], rename: Dict[str, str]) -> Dict[Path, str]:
    """Rewrite every link or path in code marks of another Markdown file that leads to an old index heading or a renamed file."""
    listed = subprocess.run(['git', 'grep', '-lz', 'feature-catalog', '--', '*.md'], cwd=repo_root, capture_output=True, text=True)
    package = catalog.parent.parent if catalog.parent.name == 'references' else catalog.parent
    edits: Dict[Path, str] = {}
    for relative in filter(None, listed.stdout.split('\0')):
        path = repo_root / relative
        if re.search(r'(^|/)(?:changelog|specs)/|/reports/', relative) or path.parent == catalog or not path.is_file():
            continue
        text = path.read_text(encoding='utf-8', errors='replace')

        def new_link(match: 're.Match[str]') -> str:
            file_part, _sep, slug = match.group(2).partition('#')
            # A path in code marks may start at the package or the repository.
            targets = [(base / file_part).resolve() for base in (path.parent, package, repo_root)]
            target = next((t for t in targets if t.parent == catalog.resolve()), None)
            if target is None:
                return match.group(0)
            new = moved.get(slug, '') if target.name == INDEX else ''
            if not new and target.name in rename:
                new = rename[target.name] + (f'#{slug}' if slug else '')
            return f'{match.group(1)}{file_part[:-len(target.name)]}{new}{match.group(3)}' if new else match.group(0)

        changed = re.sub(r'(\]\(|`)([^)\s:`]+\.md(?:#[^)\s`]+)?)([)`])', new_link, text)
        if changed != text:
            edits[path] = changed
    return edits


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description='Give a flat feature catalog the reading layout.')
    parser.add_argument('package', type=Path)
    parser.add_argument('--homes', type=Path, help='JSON map with "homes" and "rename"')
    parser.add_argument('--repo-root', type=Path, help='Defaults to the git root of the package.')
    parser.add_argument('--write', action='store_true', help='Write the files. Without it the script only reports.')
    args = parser.parse_args(argv)
    package = args.package.resolve()
    catalog = next((p for p in (package / 'references' / 'feature-catalog', package / 'feature-catalog') if (p / INDEX).is_file()), None)
    if catalog is None or any(p.is_dir() for p in catalog.iterdir()):
        print(f'ERROR: {package} has no flat feature catalog', file=sys.stderr)
        return 2
    files = {p.name: p.read_text(encoding='utf-8') for p in catalog.glob('*.md')}
    if re.search(r'^\|\s*Feature\s*\|\s*What it does\s*\|', files[INDEX], re.MULTILINE):
        print(f'{package.name}: already in the reading layout')
        return 0
    root = args.repo_root or Path(subprocess.run(['git', 'rev-parse', '--show-toplevel'], cwd=package, capture_output=True, text=True, check=True).stdout.strip())
    wanted = json.loads(args.homes.read_text(encoding='utf-8')) if args.homes else {}
    rename = wanted.get('rename', {})
    try:
        new, moved = relayout(files, wanted.get('homes', {}), rename)
    except AssertionError as error:
        print(f'ERROR: {package.name}: {error}', file=sys.stderr)
        return 1
    edits = outside_edits(root.resolve(), catalog, moved, rename)
    print(f'{package.name}: {len(new)} catalog files, {len(edits)} other files with links')
    if args.write:
        for name in set(files) - set(new):
            (catalog / name).unlink()
        for name, text in new.items():
            (catalog / name).write_text(text, encoding='utf-8')
        for path, text in edits.items():
            path.write_text(text, encoding='utf-8')
    return 0


if __name__ == '__main__':
    sys.exit(main())
