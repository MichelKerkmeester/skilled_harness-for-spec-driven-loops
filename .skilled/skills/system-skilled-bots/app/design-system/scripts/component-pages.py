#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# MODULE: Component Pages
# ───────────────────────────────────────────────────────────────
# SPDX-License-Identifier: Apache-2.0
# Adapted from the Skilled Transcriber project.
"""Write and check the generated fact blocks on component pages.

The script reads both manifests and every Rust source. It writes six
block kinds between marker comments. Hand prose stands outside the
markers. A file without both markers of a block is named and left alone.
The state-pictures block is the exception. It is written after the States
table when its markers are absent. Check mode also names a state picture
that is missing.

    properties     <!-- component-pages:properties:start -->
    tokens         <!-- component-pages:tokens:start -->
    where-used     <!-- component-pages:where-used:start -->
    state-pictures <!-- component-pages:state-pictures:start -->
    folder-list    <!-- component-pages:folder-list:start -->
    manifest-list  <!-- component-pages:manifest-list:start -->

Usage:
    python3 component-pages.py [--root DIR] [--check]
    python3 component-pages.py [--root DIR] --apply

The default mode is --check and writes nothing. The --apply mode runs
the link script first and rewrites blocks in files that hold markers.
Both modes then run the link check.

Public functions of the part file fill the properties table. Token reads
fill the tokens table from the token export when it stands and from look
doc comments when it does not. Callers come from imports and qualified
paths outside test modules. A missing front page is one issue line.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import sys
from typing import NamedTuple
from pathlib import Path

APP = Path(".skilled/skills/system-skilled-bots/app")
DS = APP / "design-system"
COMPONENTS_DIR = DS / "components"
PAGES_DIR = DS / "pages"
SRC_DIR = APP / "src"
MANIFEST = DS / "components.json"
PAGE_MANIFEST = PAGES_DIR / "pages.json"
TOKENS_JSON = DS / "tokens" / "tokens.json"
LOOK_RS = SRC_DIR / "style" / "look.rs"
BLOCK_KINDS = ("properties", "tokens", "where-used", "state-pictures", "folder-list", "manifest-list")
LAYERS = ("atoms", "molecules", "organisms", "tokens")
FOLD_ROWS = 12
TOKEN_CATEGORIES = ("roles", "glyphs", "spacing")

def marker(kind: str, side: str) -> str:
    """Return one marker comment for a block kind."""
    return f"<!-- component-pages:{kind}:{side} -->"


def slug_of(state: str) -> str:
    """Return the slug of a state name, for the file name of its picture."""
    return re.sub(r"[^a-z0-9]+", "-", state.lower()).strip("-")

# ───────────────────────────────────────────────────────────────
# 1. RUST TEXT
# ───────────────────────────────────────────────────────────────
def blank_range(chars: list[str], start: int, end: int) -> None:
    """Blank one span and keep its line breaks."""
    for index in range(start, min(end, len(chars))):
        if chars[index] != "\n":
            chars[index] = " "

def scan_literal(text: str, start: int, before_ok: bool) -> int | None:
    """Return the end of the literal at start or None when no literal starts there."""
    if not before_ok:
        return None
    raw = re.match(r"(?:br|r)(#+)\"", text[start:])
    if raw:
        close = text.find('"' + raw.group(1), start + raw.end())
        return len(text) if close < 0 else close + 1 + len(raw.group(1))
    quote = start if text[start] == '"' else start + 1 if text[start:start + 2] in ('b"', "b'") else -1
    if quote < 0:
        return None
    if text[quote] == '"':
        index = quote + 1
        while index < len(text):
            if text[index] == "\\":
                index += 2
            elif text[index] == '"':
                return index + 1
            else:
                index += 1
        return len(text)
    index = quote + 1
    if index >= len(text) or text[index] == "\n":
        return None
    if text[index] == "\\":
        index += 1
        if index < len(text) and text[index] == "u":
            close = text.find("}", index)
            if close < 0:
                return None
            index = close + 1
        else:
            index += 1
    else:
        index += 1
    return index + 1 if index < len(text) and text[index] == "'" else None

def sanitize(text: str) -> str:
    """Blank comments and literals and keep every offset and line break."""
    chars = list(text)
    index = 0
    while index < len(text):
        if text.startswith("//", index):
            end = text.find("\n", index)
            end = len(text) if end < 0 else end
            blank_range(chars, index, end)
            index = end
            continue
        if text.startswith("/*", index):
            depth = 1
            end = index + 2
            while end < len(text) and depth:
                if text.startswith("/*", end):
                    depth += 1
                    end += 2
                elif text.startswith("*/", end):
                    depth -= 1
                    end += 2
                else:
                    end += 1
            blank_range(chars, index, end)
            index = end
            continue
        before_ok = index == 0 or not (text[index - 1].isalnum() or text[index - 1] == "_")
        end = scan_literal(text, index, before_ok)
        if end is not None:
            blank_range(chars, index, end)
            index = end
            continue
        index += 1
    return "".join(chars)

def find_matching(text: str, open_index: int) -> int:
    """Return the index that closes the bracket at open_index or -1."""
    opening = text[open_index]
    closing = {"(": ")", "[": "]", "{": "}"}[opening]
    depth = 0
    for index in range(open_index, len(text)):
        if text[index] == opening:
            depth += 1
        elif text[index] == closing:
            depth -= 1
            if depth == 0:
                return index
    return -1

def mask_test_spans(clean: str) -> str:
    """Blank every test module body so test code takes no part in any search."""
    chars = list(clean)
    pattern = re.compile(r"#\[\s*cfg\s*\(\s*test\s*\)\s*\]")
    for match in pattern.finditer(clean):
        head = re.match(r"\s*(?:pub(?:\s*\([^)]*\))?\s+)?mod\s+\w+\s*\{", clean[match.end():])
        if not head:
            continue
        brace = match.end() + head.end() - 1
        close = find_matching(clean, brace)
        if close >= 0:
            blank_range(chars, match.start(), close + 1)
    return "".join(chars)

def collapse(text: str) -> str:
    """Collapse whitespace runs to single spaces."""
    return re.sub(r"\s+", " ", text).strip()

def first_paragraph(lines: list[str]) -> str:
    """Join doc lines up to the first empty doc line."""
    text = "\n".join(lines)
    return collapse(re.split(r"\n\s*\n", text)[0])

def doc_meaning_before(original: str, offset: int) -> str:
    """Read the doc comment that stands directly over one offset."""
    lines = original.splitlines()
    line_no = original.count("\n", 0, offset)
    index = line_no - 1
    while index >= 0 and lines[index].strip().startswith("#["):
        index -= 1
    collected: list[str] = []
    while index >= 0:
        stripped = lines[index].strip()
        if stripped.startswith("///") and not stripped.startswith("////"):
            collected.append(stripped[3:].strip())
            index -= 1
            continue
        break
    collected.reverse()
    return first_paragraph(collected)

def split_top_level(text: str) -> list[str]:
    """Split text on commas outside every bracket pair and angle pair."""
    parts: list[str] = []
    depth = 0
    angles = 0
    start = 0
    index = 0
    while index < len(text):
        char = text[index]
        if char in "([{":
            depth += 1
        elif char in ")]}":
            depth -= 1
        elif char == "<":
            before = text[:index].rstrip()
            if before and (before[-1].isalnum() or before[-1] in "_>]"):
                angles += 1
        elif char == ">" and angles and not (index and text[index - 1] == "-"):
            angles -= 1
        elif char == "," and depth == 0 and angles == 0:
            parts.append(text[start:index])
            start = index + 1
        index += 1
    parts.append(text[start:])
    return [part.strip() for part in parts if part.strip()]

def strip_param_attributes(param: str) -> str:
    """Drop leading attributes from one parameter."""
    text = param.strip()
    while text.startswith("#["):
        close = find_matching(text, 1)
        if close < 0:
            break
        text = text[close + 1:].strip()
    return collapse(text)

def return_type(clean: str, close: int) -> str:
    """Read the return type after a parameter list or a dash for none."""
    snippet = clean[close + 1:close + 901]
    stops = [at for at in (snippet.find("{"), snippet.find(";")) if at >= 0]
    if stops:
        snippet = snippet[:min(stops)]
    snippet = snippet.strip()
    if not snippet.startswith("->"):
        return "-"
    body = snippet[2:].strip()
    where = re.search(r"\bwhere\b", body)
    return collapse(body[:where.start()] if where else body) or "-"

class FunctionRow(NamedTuple):
    name: str
    takes: list[str]
    gives: str
    meaning: str

def find_functions(original: str, masked: str) -> list[FunctionRow]:
    """Find public functions in one file with parameters and doc comment."""
    rows: list[FunctionRow] = []
    pattern = re.compile(
        r"\bpub(?:\s*\(\s*crate\s*\))?\s+(?:const\s+)?(?:async\s+)?fn\s+"
        r"([A-Za-z_]\w*)\s*(?:<[^;{}]*>)?\s*\("
    )
    for match in pattern.finditer(masked):
        opening = match.end() - 1
        close = find_matching(masked, opening)
        if close < 0:
            continue
        params = [strip_param_attributes(p) for p in split_top_level(masked[opening + 1:close])]
        rows.append(FunctionRow(
            name=match.group(1),
            takes=params,
            gives=return_type(masked, close),
            meaning=doc_meaning_before(original, match.start()),
        ))
    return rows

def struct_field_meanings(original: str, masked: str, struct_name: str) -> dict[str, str]:
    """Read doc meanings of the fields of one struct in the look file."""
    match = re.search(rf"\bpub\s+struct\s+{re.escape(struct_name)}\b[^{{]*\{{", masked)
    brace = match.end() - 1 if match else -1
    close = find_matching(masked, brace) if brace >= 0 else -1
    if close < 0:
        return {}
    body = original[brace + 1:close]
    found: dict[str, str] = {}
    doc: list[str] = []
    for line in body.splitlines():
        stripped = line.strip()
        if stripped.startswith("///") and not stripped.startswith("////"):
            doc.append(stripped[3:].strip())
            continue
        field = re.match(r"pub\s+([A-Za-z_]\w*)\s*:", stripped)
        if field and (meaning := first_paragraph(doc)):
            found[field.group(1)] = meaning
        doc = []
    return found

def look_meanings(root: Path) -> dict[tuple[str, str], str]:
    """Read fallback meanings for roles and glyphs and spacing from the look file."""
    path = root / LOOK_RS
    if not path.is_file():
        return {}
    original = path.read_text(encoding="utf-8", errors="replace")
    masked = mask_test_spans(sanitize(original))
    pairs = (("roles", "Roles"), ("glyphs", "Glyphs"), ("spacing", "Spacing"))
    return {(cat, name): meaning for cat, struct in pairs
            for name, meaning in struct_field_meanings(original, masked, struct).items()}

def find_tokens(masked: str, known: dict[str, set[str]]) -> list[tuple[str, str]]:
    """Find roles and glyphs and spacing reads in first use order."""
    found: list[tuple[int, str, str]] = []
    seen: set[tuple[str, str]] = set()
    patterns = {
        "roles": re.compile(r"\broles\.([A-Za-z_]\w*)"),
        "glyphs": re.compile(r"\bglyphs\.([A-Za-z_]\w*)"),
        "spacing": re.compile(r"\bspacing\s*\(\s*\)\.([A-Za-z_]\w*)|\bspacing\.([A-Za-z_]\w*)"),
    }
    for category, pattern in patterns.items():
        for match in pattern.finditer(masked):
            leaf = match.group(1) or match.group(2)
            if known.get(category) and leaf not in known[category]:
                continue
            key = (category, leaf)
            if key in seen:
                continue
            seen.add(key)
            found.append((match.start(), category, leaf))
    found.sort()
    return [(category, leaf) for _at, category, leaf in found]

# ───────────────────────────────────────────────────────────────
# 2. TOKEN EXPORT
# ───────────────────────────────────────────────────────────────
def load_token_export(root: Path) -> dict[tuple[str, str], dict]:
    """Read the token export when it stands and return an empty map when it does not."""
    path = root / TOKENS_JSON
    data = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    found: dict[tuple[str, str], dict] = {}
    for category in ("roles", "glyphs", "spacing", "inks", "metrics"):
        for entry in data.get(category, []):
            if isinstance(entry, dict) and entry.get("name"):
                found[(category, str(entry["name"]))] = entry
    return found


def token_value(category: str, entry: dict | None) -> str:
    """Format the value cell of one token from its export entry."""
    if entry is None:
        return "-"
    if category == "roles":
        parts = [entry[key] for key in ("ink", "weight") if entry.get(key)]
        return ", ".join(str(part) for part in parts) if parts else "-"
    if category == "glyphs":
        parts = list(dict.fromkeys(str(entry[k]) for k in ("sign", "ascii", "nerd") if entry.get(k)))
        return " / ".join(parts) if parts else "-"
    value = entry.get("value")
    return "-" if value is None else str(value)

# ───────────────────────────────────────────────────────────────
# 3. BLOCK RENDERING
# ───────────────────────────────────────────────────────────────
def escape_cell(text: str) -> str:
    """Escape table cell text and collapse whitespace."""
    return collapse(text).replace("|", "\\|")

def code_cell(text: str) -> str:
    """Wrap cell text in backticks and escape pipes."""
    return "`" + escape_cell(text).replace("`", "'") + "`"

def folded(lines: list[str], rows: int, what: str) -> str:
    """Fold a long table so hand written sections stay near each other."""
    table = "\n".join(lines)
    if rows <= FOLD_ROWS:
        return table
    return f"<details>\n<summary><b>All {rows} {what}</b></summary>\n\n{table}\n\n</details>"

def render_properties(rows: list[FunctionRow]) -> str:
    """Render the properties table of public functions."""
    if not rows:
        return "No public functions were found in the part file."
    lines = ["| Function | Takes | Gives | Meaning |", "|---|---|---|---|"]
    for row in rows:
        takes = code_cell(", ".join(row.takes)) if row.takes else "-"
        gives = code_cell(row.gives) if row.gives != "-" else "-"
        meaning = escape_cell(row.meaning) if row.meaning else "-"
        lines.append(f"| {code_cell(row.name)} | {takes} | {gives} | {meaning} |")
    return folded(lines, len(rows), "properties")

def render_tokens(
    tokens: list[tuple[str, str]],
    export: dict[tuple[str, str], dict],
    fallback: dict[tuple[str, str], str],
) -> str:
    """Render the tokens table from the export or from look meanings."""
    if not tokens:
        return "No roles or glyphs or spacing values were found in the part file."
    lines = ["| Name | Value | Meaning |", "|---|---|---|"]
    for category, leaf in tokens:
        entry = export.get((category, leaf))
        value_text = token_value(category, entry)
        value = code_cell(value_text) if value_text != "-" else "-"
        meaning_text = ""
        if entry is not None:
            meaning_text = str(entry.get("meaning") or "")
        if not meaning_text:
            meaning_text = fallback.get((category, leaf), "")
        meaning = escape_cell(meaning_text) if meaning_text else "-"
        lines.append(f"| {code_cell(category + '.' + leaf)} | {value} | {meaning} |")
    return folded(lines, len(tokens), "tokens")

def imported_names(masked: str, module: str) -> tuple[set[str], bool]:
    """Read imported names of one module and say whether a glob import stands."""
    names: set[str] = set()
    glob = False
    pattern = re.compile(r"\buse\s+[^;]*?\b" + re.escape(module) + r"\s*::\s*(?:\{([^}]*)\}|([A-Za-z_]\w*|\*))")
    for match in pattern.finditer(masked):
        if match.group(2) == "*":
            glob = True
        elif match.group(2):
            names.add(match.group(2))
        if match.group(1):
            for item in match.group(1).split(","):
                item = item.strip()
                if not item:
                    continue
                item = re.split(r"\s+as\s+", item)[0].strip()
                segment = item.split("::")[-1].strip()
                if segment == "*":
                    glob = True
                elif re.fullmatch(r"[A-Za-z_]\w*", segment):
                    names.add(segment)
    return names, glob

def plain_detail(rel: str) -> str:
    """Name a caller file that holds no part in plain words."""
    path = Path(rel)
    if path.stem == "mod":
        return f"Shared {path.parent.name} file"
    human = path.stem.replace("_", " ")
    human = human[:1].upper() + human[1:]
    if path.parent.name == "screens":
        return f"{human} screen"
    return f"{human} file"

def caller_entries(
    part: dict,
    functions: list[FunctionRow],
    sources: list[tuple[str, str]],
    parts_by_file: dict[str, list[dict]],
    page_by_own_code: dict[str, dict],
    naming_pages: list[dict],
    part_folder: Path,
) -> str:
    """Build where-used lines grouped as pages, parts and other files."""
    own_rel = part["file"]
    module = Path(own_rel).stem
    function_names = {row.name for row in functions}
    page_files: dict[str, set[str]] = {page["folder"]: set() for page in naming_pages}
    page_names = {page["folder"]: page.get("name", page["folder"])
                  for page in [*page_by_own_code.values(), *naming_pages]}
    part_entries: list[str] = []
    other_entries: list[str] = []
    for rel, masked in sources:
        if rel == own_rel:
            continue
        imported, glob = imported_names(masked, module)
        qualified = re.search(r"\b" + re.escape(module) + r"\s*::", masked) is not None
        if not (qualified or glob or imported & function_names):
            continue
        page = page_by_own_code.get(rel)
        hosts = parts_by_file.get(rel, [])
        if page:
            page_files.setdefault(page["folder"], set()).add(rel)
        elif hosts:
            names = []
            for host in sorted(hosts, key=lambda item: item["name"]):
                folder = COMPONENTS_DIR / host["layer"] / host["folder"]
                shown = os.path.relpath(folder / "README.md", part_folder)
                names.append(f"[{host['name']}]({shown})")
            part_entries.append("- " + ", ".join(names))
        else:
            other_entries.append(f"- {plain_detail(rel)}: `{rel}`")
    page_entries: list[str] = []
    for folder_name, files in page_files.items():
        shown = os.path.relpath(PAGES_DIR / folder_name / "README.md", part_folder)
        detail = ": " + ", ".join(f"`{name}`" for name in sorted(files)) if files else ""
        page_entries.append(f"- [{page_names[folder_name]}]({shown}){detail}")
    lines: list[str] = []
    for heading, entries in (("Pages", page_entries), ("Parts", part_entries), ("Other files", other_entries)):
        if entries:
            if lines:
                lines.append("")
            lines += [f"### {heading}", "", *sorted(set(entries))]
    if not lines:
        lines.append("- No caller outside its own file.")
    return "\n".join(lines)

def render_folder_list(layer: str, parts: list[dict], tokens: list[dict]) -> str:
    """Render one folder list for a layer folder."""
    lines: list[str] = []
    for part in parts:
        if part["layer"] == layer:
            lines.append(
                f"- [`{part['folder']}`]({part['folder']}/README.md): {part['name']} in `{Path(part['file']).name}`."
            )
    for token in tokens:
        if token["layer"] == layer:
            lines.append(
                f"- [`{token['folder']}`]({token['folder']}/README.md): {token['name']} in `{Path(token['file']).name}`."
            )
    return "\n".join(lines) if lines else "No parts stand in this folder."

def render_page_list(pages: list[dict]) -> str:
    """Render the folder list of the app pages in the order of their manifest."""
    lines = [f"- [{page.get('name', page['folder'])}]({page['folder']}/README.md)" for page in pages]
    return "\n".join(lines) if lines else "No pages stand in this folder."

def render_manifest_list(parts: list[dict], tokens: list[dict]) -> str:
    """Render the manifest list for the front page of the design system."""
    groups: list[str] = []
    for layer in LAYERS:
        members = [p for p in parts if p["layer"] == layer] + [t for t in tokens if t["layer"] == layer]
        if not members:
            continue
        lines = [f"### {layer}", ""]
        for member in members:
            target = COMPONENTS_DIR / layer / member["folder"] / "README.md"
            shown = os.path.relpath(target, DS)
            lines.append(f"- [{member['name']}]({shown})")
        groups.append("\n".join(lines))
    return "\n\n".join(groups)


def render_state_pictures(states: list[str]) -> str:
    """Render each state in bold above its picture, in manifest order."""
    lines = ["### Each state", ""]
    for state in states:
        lines.append(f"**{state}**")
        lines.append("")
        lines.append(f"![{state}](states/{slug_of(state)}.png)")
        lines.append("")
    return "\n".join(lines).rstrip("\n")

# ───────────────────────────────────────────────────────────────
# 4. MARKER SPLICING
# ───────────────────────────────────────────────────────────────
def extract_block(text: str, kind: str) -> str | None:
    """Return the block body between markers or None when a marker is absent."""
    lines = text.splitlines()
    start = end = None
    for index, line in enumerate(lines):
        if line.strip() == marker(kind, "start"):
            start = index
        elif line.strip() == marker(kind, "end") and start is not None:
            end = index
            break
    if start is None or end is None:
        return None
    return "\n".join(lines[start + 1:end])

def insert_after_states_table(text: str, kind: str, body: str) -> str | None:
    """Insert one block after the States table. Return None when no table stands there."""
    lines = text.splitlines()
    heading = None
    for index, line in enumerate(lines):
        if line.strip() == "## States":
            heading = index
            break
    if heading is None:
        return None
    table_start = None
    for index in range(heading + 1, len(lines)):
        if lines[index].strip().startswith("## "):
            break
        if lines[index].lstrip().startswith("|"):
            table_start = index
            break
    if table_start is None:
        return None
    table_end = table_start
    while table_end < len(lines) and lines[table_end].lstrip().startswith("|"):
        table_end += 1
    after = lines[table_end:]
    while after and not after[0].strip():
        after.pop(0)
    inserted = ["", marker(kind, "start"), *body.strip("\n").splitlines(), marker(kind, "end")]
    if after:
        inserted.append("")
    new_lines = lines[:table_end] + inserted + after
    return "\n".join(new_lines) + ("\n" if text.endswith("\n") else "")


def splice_blocks(text: str, blocks: dict[str, str]) -> tuple[str, list[str]]:
    """Replace block bodies. Return the new text and the kinds without both markers."""
    missing: list[str] = []
    result = text
    for kind in BLOCK_KINDS:
        if kind not in blocks:
            continue
        body = blocks[kind].strip("\n")
        if extract_block(result, kind) is None:
            if kind == "state-pictures":
                inserted = insert_after_states_table(result, kind, body)
                if inserted is not None:
                    result = inserted
                    continue
            missing.append(kind)
            continue
        lines = result.splitlines()
        start = end = None
        for index, line in enumerate(lines):
            if line.strip() == marker(kind, "start"):
                start = index
            elif line.strip() == marker(kind, "end") and start is not None:
                end = index
                break
        assert start is not None and end is not None
        new_lines = lines[:start + 1] + body.splitlines() + lines[end:]
        result = "\n".join(new_lines) + ("\n" if result.endswith("\n") else "")
    return result, missing

# ───────────────────────────────────────────────────────────────
# 5. TARGETS AND MODES
# ───────────────────────────────────────────────────────────────
def pages_naming_parts(root: Path, pages: list[dict]) -> dict[str, list[dict]]:
    """Map each part folder to the pages whose own README links to it."""
    naming: dict[str, list[dict]] = {}
    for page in pages:
        path = root / PAGES_DIR / page["folder"] / "README.md"
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8")
        for found in sorted(set(re.findall(r"\]\((?:\.\./)+components/([a-z-]+/[a-z0-9-]+)/README\.md\)", text))):
            naming.setdefault(found, []).append(page)
    return naming

class Target(NamedTuple):
    display: str
    path: Path
    blocks: dict[str, str]
    state_pictures: tuple[tuple[str, Path, str], ...] = ()

def read_sources(root: Path) -> tuple[list[tuple[str, str]], dict[str, tuple[str, str]]]:
    """Read every Rust source once with test modules blanked."""
    base = root / SRC_DIR
    sources: list[tuple[str, str]] = []
    texts: dict[str, tuple[str, str]] = {}
    if base.is_dir():
        for path in sorted(base.rglob("*.rs")):
            rel = path.relative_to(root / APP).as_posix()
            original = path.read_text(encoding="utf-8", errors="replace")
            masked = mask_test_spans(sanitize(original))
            sources.append((rel, masked))
            texts[rel] = (original, masked)
    return sources, texts

def build_targets(root: Path) -> list[Target]:
    """Build every target file and its blocks for the standard layout."""
    manifest = json.loads((root / MANIFEST).read_text(encoding="utf-8"))
    parts = manifest.get("components", [])
    tokens = manifest.get("tokens", [])
    manifest_path = root / PAGE_MANIFEST
    pages = json.loads(manifest_path.read_text(encoding="utf-8")).get("pages", []) if manifest_path.is_file() else []
    fallback = look_meanings(root)
    export = load_token_export(root)
    known = {category: {name for cat, name in [*fallback, *export] if cat == category}
             for category in TOKEN_CATEGORIES}
    sources, texts = read_sources(root)
    parts_by_file: dict[str, list[dict]] = {}
    for part in parts:
        parts_by_file.setdefault(part["file"], []).append(part)
    pages_by_code: dict[str, list[dict]] = {}
    for page in pages:
        for code in page.get("code", []):
            pages_by_code.setdefault(code, []).append(page)
    # A file of several pages draws for all of them, so a call there proves no single page.
    page_by_own_code = {code: owners[0] for code, owners in pages_by_code.items() if len(owners) == 1}
    naming = pages_naming_parts(root, pages)

    targets: list[Target] = []
    for part in parts:
        folder = COMPONENTS_DIR / part["layer"] / part["folder"]
        original, masked = texts.get(part["file"], ("", ""))
        functions = find_functions(original, masked) if masked else []
        found_tokens = find_tokens(masked, known) if masked else []
        blocks = {
            "properties": render_properties(functions),
            "tokens": render_tokens(found_tokens, export, fallback),
            "where-used": caller_entries(part, functions, sources, parts_by_file, page_by_own_code,
                                         naming.get(f"{part['layer']}/{part['folder']}", []), folder),
        }
        states = [str(state) for state in part.get("states") or []]
        state_pictures: list[tuple[str, Path, str]] = []
        if states:
            blocks["state-pictures"] = render_state_pictures(states)
            for state in states:
                picture = folder / "states" / f"{slug_of(state)}.png"
                state_pictures.append((state, root / picture, picture.as_posix()))
        targets.append(Target(f"{folder.as_posix()}/README.md", root / folder / "README.md", blocks, tuple(state_pictures)))
    for layer in LAYERS:
        folder = COMPONENTS_DIR / layer
        blocks = {"folder-list": render_folder_list(layer, parts, tokens)}
        targets.append(Target(f"{folder.as_posix()}/README.md", root / folder / "README.md", blocks))
    page_blocks = {"folder-list": render_page_list(pages)}
    targets.append(Target(f"{PAGES_DIR.as_posix()}/README.md", root / PAGES_DIR / "README.md", page_blocks))
    manifest_blocks = {"manifest-list": render_manifest_list(parts, tokens)}
    targets.append(Target(f"{DS.as_posix()}/README.md", root / DS / "README.md", manifest_blocks))
    return targets

def run_check(targets: list[Target]) -> int:
    """Report stale or missing blocks and return the exit status."""
    issues = 0
    for target in targets:
        if not target.path.is_file():
            print(f"missing {target.display}")
            issues += 1
            continue
        text = target.path.read_text(encoding="utf-8", errors="replace")
        part_display = target.display.removesuffix("/README.md")
        for state, picture_path, picture_display in target.state_pictures:
            if not picture_path.is_file():
                print(f"missing state picture {picture_display} for part {part_display} state {state}")
                issues += 1
        for kind, body in target.blocks.items():
            existing = extract_block(text, kind)
            if existing is None:
                print(f"missing markers {target.display} {kind}")
                issues += 1
            elif existing.strip() != body.strip():
                print(f"stale {target.display} {kind}")
                issues += 1
    print(f"issues {issues}")
    return 1 if issues else 0

def run_apply(targets: list[Target]) -> int:
    """Rewrite blocks in files that hold both markers of each block."""
    issues = 0
    updated = 0
    for target in targets:
        if not target.path.is_file():
            print(f"missing {target.display}")
            issues += 1
            continue
        text = target.path.read_text(encoding="utf-8", errors="replace")
        new_text, missing = splice_blocks(text, target.blocks)
        for kind in missing:
            print(f"missing markers {target.display} {kind}")
            issues += 1
        if missing:
            continue
        if new_text != text:
            target.path.write_text(new_text, encoding="utf-8")
            updated += 1
    print(f"updated {updated} files")
    if issues:
        print(f"issues {issues}")
    return 1 if issues else 0

def load_links():
    """Load the link script that keeps the folders of this script."""
    script = Path(__file__).resolve().with_name("component-links.py")
    spec = importlib.util.spec_from_file_location("component_links", script)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def main(argv: list[str] | None = None) -> int:
    """Run the generator in check or apply mode."""
    parser = argparse.ArgumentParser(description="Write and check component page fact blocks.")
    parser.add_argument("--root", default=None, help="Repository root")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Report stale blocks only")
    mode.add_argument("--apply", action="store_true", help="Rewrite blocks in place")
    args = parser.parse_args(argv)
    root = Path(args.root).resolve() if args.root else Path(__file__).resolve().parents[6]
    if not (root / MANIFEST).is_file():
        print(f"missing {MANIFEST}")
        return 1
    links = load_links()
    if args.apply:
        links.apply_links(root)
    targets = build_targets(root)
    pages = run_apply(targets) if args.apply else run_check(targets)
    mode_name = "--apply" if args.apply else "--check"
    link_result = links.main(["--root", str(root), mode_name])
    return max(pages, link_result)

if __name__ == "__main__":
    sys.exit(main())
