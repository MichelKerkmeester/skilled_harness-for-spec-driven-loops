#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# MODULE: README Shape Check
# ───────────────────────────────────────────────────────────────
# SPDX-License-Identifier: Apache-2.0
# Adapted from the Skilled Transcriber project.
"""Check that design system documents stay short enough to scan.

The form and its limits stand in the readme template of the bots design
system. The check reads hand written text only. Generated blocks and code
are left out because their length follows from the code. A part with
states must hold the state-pictures block.

Usage:
    python3 check-readme-shape.py [--root DIR] [PATH ...]

Without a path it reads every part page and token page and layer README
and app page and guide and folder README. It reads only the links of the
front page README. It prints one line per fault and exits with 1 when it
finds any fault.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

APP = Path(".skilled/skills/system-skilled-bots/app")
DS = APP / "design-system"
COMPONENTS_DIR = DS / "components"
PAGES_DIR = DS / "pages"
SENTENCE_WORDS = 22
PARAGRAPH = (2, 40)
BULLET = (2, 35)
CELL_WORDS = 25
LIST_ITEMS = 8

PART = ["When to use it", "Anatomy", "Variants", "Sizes", "States", "Behaviour",
        "Keyboard and mouse", "Properties", "Tokens", "Where it is used",
        "Notes for engineers"]
PART_OPTIONAL = {"Variants", "Sizes", "Notes for engineers"}
PAGE = ["What you can do", "Layout", "Terminal width", "States", "Rules",
        "Keyboard and mouse", "Change this page", "More about this page"]
PAGE_OPTIONAL = {"Terminal width", "Rules", "Keyboard and mouse", "More about this page"}
TOKEN = ["When to use it", "What it holds", "Rules", "Change it safely"]
TOKEN_OPTIONAL = {"Rules", "Change it safely"}


# ───────────────────────────────────────────────────────────────
# 1. DOCUMENTS
# ───────────────────────────────────────────────────────────────


def home(path: Path) -> Path:
    """Return the path a document stands at following its link by name."""
    current = Path(os.path.normpath(os.path.abspath(path)))
    for _ in range(40):
        if not current.is_symlink():
            return current
        target = Path(os.readlink(current))
        if not target.is_absolute():
            target = current.parent / target
        current = Path(os.path.normpath(target))
    return current


def documents(root: Path) -> dict[Path, str]:
    """Map every document to its form and read each real file once."""
    found: dict[Path, str] = {}
    manifest_path = root / DS / "components.json"
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        for part in manifest.get("components", []):
            folder = COMPONENTS_DIR / part["layer"] / part["folder"] / "README.md"
            found[home(root / folder)] = "part"
        for token in manifest.get("tokens", []):
            folder = COMPONENTS_DIR / token["layer"] / token["folder"] / "README.md"
            found[home(root / folder)] = "token"
    components = root / COMPONENTS_DIR
    if components.is_dir():
        for path in components.rglob("*.md"):
            if path.is_symlink():
                continue
            placed = home(path)
            if placed in found:
                continue
            relative = path.relative_to(components)
            found[placed] = "token" if len(relative.parts) == 3 else "text"
    pages = root / PAGES_DIR
    if pages.is_dir():
        for path in pages.rglob("*.md"):
            is_page = path.name == "README.md" and path.parent.parent == pages
            found[home(path)] = "page" if is_page else "text"
    guides = root / DS / "guides"
    if guides.is_dir():
        for path in guides.rglob("*.md"):
            found[home(path)] = "text"
    scripts = root / DS / "scripts"
    if scripts.is_dir():
        for path in scripts.rglob("README.md"):
            found[home(path)] = "text"
    return found


def parts_with_states(root: Path) -> set[Path]:
    """Return the home path of each part page whose manifest states are not empty."""
    found: set[Path] = set()
    manifest_path = root / DS / "components.json"
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        for part in manifest.get("components", []):
            if part.get("states"):
                folder = COMPONENTS_DIR / part["layer"] / part["folder"] / "README.md"
                found.add(home(root / folder))
    return found


# ───────────────────────────────────────────────────────────────
# 2. SHAPE
# ───────────────────────────────────────────────────────────────


def plain(text: str) -> str:
    """Drop what a reader does not read as words."""
    text = re.sub(r"!?\[((?:[^\[\]]|\[[^\]]*\])*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"`[^`]*`", "code", text)
    return text.replace("**", "").strip()


def sentences(text: str) -> list[str]:
    """Split plain text after full stops and question marks."""
    return [part for part in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"“(])", plain(text)) if part]


def shape_faults(text: str, form: str, has_states: bool | None = None) -> list[tuple[int, str]]:
    """Return each fault with its line number.

    A part with states must hold the state-pictures block. The flag tells
    that fact when it stands. Without the flag the States table tells it.
    """
    faults: list[tuple[int, str]] = []
    headings: list[str] = []
    paragraph: list[str] = []
    paragraph_line = items = 0
    title = picture = False
    code = generated = front = False
    current = ""
    has_state_row = has_block_start = has_block_end = False

    def measure(line: int, body: str, kind: str, limit: tuple[int, int]) -> None:
        parts = sentences(body)
        words = sum(len(part.split()) for part in parts)
        if len(parts) > limit[0] or words > limit[1]:
            faults.append((line, f"{kind} has {len(parts)} sentences and {words} words, the most is {limit[0]} and {limit[1]}"))
        for part in parts:
            if len(part.split()) > SENTENCE_WORDS:
                faults.append((line, f"sentence has {len(part.split())} words, the most is {SENTENCE_WORDS}"))

    def close_paragraph() -> None:
        if paragraph:
            body = " ".join(paragraph)
            if body.startswith("**"):
                faults.append((paragraph_line, "paragraph starts with a bold label, write a heading"))
            measure(paragraph_line, body, "paragraph", PARAGRAPH)
            paragraph.clear()

    for number, line in enumerate(text.split("\n") + [""], 1):
        stripped = line.strip()
        if number == 1 and stripped == "---":
            front = True
            continue
        if front:
            front = stripped != "---"
            continue
        if stripped.startswith("```"):
            close_paragraph()
            code = not code
            continue
        if re.match(r"<!-- component-pages:[\w-]+:(start|end) -->", stripped):
            close_paragraph()
            if stripped == "<!-- component-pages:state-pictures:start -->":
                has_block_start = True
            if stripped == "<!-- component-pages:state-pictures:end -->":
                has_block_end = True
            generated = stripped.endswith(":start -->")
            continue
        if code or generated or stripped.startswith("<!--"):
            continue
        if not stripped or stripped == "---":
            close_paragraph()
            continue
        heading = re.match(r"(#+) (.+)", stripped)
        bullet = re.match(r"(?:[-*]|\d+\.) (.+)", stripped)
        if heading or bullet or stripped.startswith("|") or stripped.startswith("!["):
            close_paragraph()
        if ";" in plain(stripped) or "—" in plain(stripped):
            faults.append((number, "semicolon or em dash, write two sentences"))
        if heading:
            items = 0
            level = len(heading[1])
            title = title or level == 1
            if level == 2:
                current = re.sub(r"^\d+\. ", "", heading[2])
                headings.append(current)
            if level > 3:
                faults.append((number, "heading below level three"))
        elif bullet:
            items += 1
            if items == LIST_ITEMS + 1:
                faults.append((number, f"more than {LIST_ITEMS} bullets under one heading, split them by subheadings"))
            measure(number, bullet[1], "bullet", BULLET)
        elif stripped.startswith("|"):
            if current == "States":
                cells = [cell.strip() for cell in stripped.strip("|").split("|")]
                if cells and cells[0] != "State" and not all(cell and set(cell) == {"-"} for cell in cells):
                    has_state_row = True
            for cell in re.split(r"(?<!\\)\|", stripped.strip("|")):
                if len(plain(cell).split()) > CELL_WORDS:
                    faults.append((number, f"table cell has {len(plain(cell).split())} words, the most is {CELL_WORDS}"))
        elif stripped.startswith("!["):
            picture = picture or not headings
        else:
            if not paragraph:
                paragraph_line = number
            paragraph.append(stripped)
    if not title:
        faults.append((1, "no title"))
    order, optional = {"part": (PART, PART_OPTIONAL), "page": (PAGE, PAGE_OPTIONAL),
                       "token": (TOKEN, TOKEN_OPTIONAL)}.get(form, ([], set()))
    if order:
        faults += [(1, f"section {name} is missing") for name in order if name not in headings and name not in optional]
        faults += [(1, f"section {name} is not in the template") for name in headings if name not in order]
        known = [name for name in headings if name in order]
        if known != sorted(known, key=order.index):
            faults.append((1, "sections stand in another order than the template"))
    if form in ("part", "page") and not picture:
        faults.append((1, "no picture before the first section"))
    required = has_state_row if has_states is None else has_states
    if form == "part" and required and not (has_block_start and has_block_end):
        faults.append((1, "state-pictures block is missing"))
    return sorted(faults)


# ───────────────────────────────────────────────────────────────
# 3. LINKS AND ENTRY POINT
# ───────────────────────────────────────────────────────────────


def dead_links(path: Path) -> list[tuple[int, str]]:
    """Name each relative link whose target does not stand."""
    if not path.is_file():
        return [(1, "missing document")]
    faults, code = [], False
    for number, line in enumerate(path.read_text(encoding="utf-8").split("\n"), 1):
        code ^= line.strip().startswith("```")
        for target in [] if code else re.findall(r"\]\(([^)#\s]+)", re.sub(r"`[^`]*`", "", line)):
            if not re.match(r"[a-z]+:", target) and not (path.parent / target).exists():
                faults.append((number, f"link to {target} leads nowhere"))
    return faults


def main(argv: list[str] | None = None) -> int:
    """Check the given documents or all of them."""
    parser = argparse.ArgumentParser(description="Check the shape of design system documents.")
    parser.add_argument("--root", default=None, help="Repository root")
    parser.add_argument("paths", nargs="*", help="Documents to check")
    args = parser.parse_args(argv)
    root = Path(args.root).resolve() if args.root else Path(__file__).resolve().parents[6]
    known = {home(path): form for path, form in documents(root).items()}
    with_states = parts_with_states(root)
    front = root / DS / "README.md"
    chosen = [home(Path(path)) for path in args.paths] or sorted([*known, front] if front.is_file() else known)
    faults = failed = 0
    for path in chosen:
        if not path.is_file():
            found = [(1, "missing document")]
        else:
            found = dead_links(path)
            if path != front:
                found = sorted(found + shape_faults(path.read_text(encoding="utf-8"), known.get(path, "text"), path in with_states))
        failed += bool(found)
        faults += len(found)
        shown = path.relative_to(root) if path.is_relative_to(root) else path
        for line, fault in found:
            print(f"{shown}:{line}: {fault}")
    print(f"documents {len(chosen)} with faults {failed} issues {faults}")
    return 1 if faults else 0


if __name__ == "__main__":
    sys.exit(main())
