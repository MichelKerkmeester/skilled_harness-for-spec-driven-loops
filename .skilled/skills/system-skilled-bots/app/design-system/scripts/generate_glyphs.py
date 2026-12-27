#!/usr/bin/env python3
"""Write the glyph list of the bots terminal app from its exported tokens.

Usage: generate_glyphs.py [--check]

The glyphs stand in `tokens/tokens.json`, as the token export test wrote them. This script
writes `assets/icons/glyphs.json` from them and the table between the markers of
`assets/icons/README.md`. Each glyph keeps its name and meaning with its sign, its ASCII
stand-in and its Nerd Font sign. With `--check` it writes nothing and exits 1 listing each
file that differs. Needs only the standard library.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOKENS = ROOT / "tokens/tokens.json"
ICONS = ROOT / "assets/icons"
README = ICONS / "README.md"
GLYPHS_JSON = ICONS / "glyphs.json"

START = "<!-- component-pages:glyphs:start -->"
END = "<!-- component-pages:glyphs:end -->"

README_SEED = f"""# Icons

The signs the terminal app draws, one row per glyph.

{START}
{END}
"""


def load_glyphs(tokens_path: Path) -> list[dict]:
    """The glyph entries of the token file, each with the fields the list holds."""
    try:
        data = json.loads(tokens_path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        print(f"generate_glyphs: {tokens_path} did not read: {error}", file=sys.stderr)
        raise SystemExit(2)
    glyphs = data.get("glyphs") if isinstance(data, dict) else None
    if not isinstance(glyphs, list):
        print(f"generate_glyphs: {tokens_path} holds no glyphs list", file=sys.stderr)
        raise SystemExit(2)
    out = []
    for entry in glyphs:
        if not isinstance(entry, dict):
            print(f"generate_glyphs: a glyph entry is no object: {entry!r}", file=sys.stderr)
            raise SystemExit(2)
        try:
            out.append(
                {
                    "name": entry["name"],
                    "meaning": entry["meaning"],
                    "sign": entry["sign"],
                    "ascii": entry["ascii"],
                    "nerd": entry["nerd"],
                }
            )
        except KeyError as error:
            print(f"generate_glyphs: a glyph entry lacks the field {error}", file=sys.stderr)
            raise SystemExit(2)
    return out


def glyphs_json_text(glyphs: list[dict]) -> str:
    """The glyph list as one JSON text, in the order the token file lists them."""
    data = {
        "description": "The glyph signs of the bots terminal app exported from tokens.json.",
        "glyphs": glyphs,
    }
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


def cell(text: str) -> str:
    """One table cell, with a pipe escaped so it stays inside its cell."""
    return text.replace("|", "\\|")


def glyph_row(glyph: dict) -> str:
    """One glyph as a table row: its name, its three signs and its meaning."""
    nerd = f"`{cell(glyph['nerd'])}`" if glyph["nerd"] else ""
    return (
        f"| `{cell(glyph['name'])}` | `{cell(glyph['sign'])}` | `{cell(glyph['ascii'])}` "
        f"| {nerd} | {cell(glyph['meaning'])} |"
    )


def block_text(glyphs: list[dict]) -> str:
    """The generated table between the markers, with no marker line in it."""
    lines = [
        "| Name | Sign | ASCII | Nerd Font | Meaning |",
        "|---|---|---|---|---|",
        *[glyph_row(glyph) for glyph in glyphs],
    ]
    return "\n".join(lines) + "\n"


def with_block(readme_text: str, glyphs: list[dict]) -> str:
    """The README text with the generated table between its markers.

    Text outside the markers stands, so a hand written line there survives a rewrite. A
    README with no markers gets the block at its end.
    """
    block = block_text(glyphs)
    start = readme_text.find(START)
    end = readme_text.find(END)
    if start == -1 or end == -1 or end < start:
        text = readme_text if readme_text.endswith("\n") else readme_text + "\n"
        return f"{text}\n{START}\n{block}{END}\n"
    head = readme_text[:start + len(START)]
    tail = readme_text[end:]
    return f"{head}\n{block}{tail}"


def expected_texts(glyphs: list[dict]) -> tuple[str, str]:
    """The README and glyph list texts a write of these glyphs produces."""
    readme_text = README.read_text(encoding="utf-8") if README.exists() else README_SEED
    return with_block(readme_text, glyphs), glyphs_json_text(glyphs)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Write the glyph list of the bots terminal app.")
    parser.add_argument("--check", action="store_true", help="write nothing and fail when a file differs")
    args = parser.parse_args(argv)

    glyphs = load_glyphs(TOKENS)
    readme_text, json_text = expected_texts(glyphs)

    if args.check:
        problems = []
        for path, wanted in ((README, readme_text), (GLYPHS_JSON, json_text)):
            try:
                found = path.read_text(encoding="utf-8")
            except OSError:
                found = None
            if found != wanted:
                shown = path.relative_to(ROOT) if path.is_relative_to(ROOT) else path
                problems.append(f"{shown} differs")
        if problems:
            for problem in problems:
                print(problem, file=sys.stderr)
            return 1
        print(f"{len(glyphs)} glyphs are current")
        return 0

    ICONS.mkdir(parents=True, exist_ok=True)
    README.write_text(readme_text, encoding="utf-8")
    GLYPHS_JSON.write_text(json_text, encoding="utf-8")
    print(f"Wrote {len(glyphs)} glyphs to {ICONS}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
