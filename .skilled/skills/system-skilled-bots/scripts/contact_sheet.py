#!/usr/bin/env python3
"""Draw the one tracked picture of the bots terminal screen from a capture run.

Usage: contact_sheet.py [--out <file.png>] <capture folder> [<capture folder> ...]

Each folder is searched, subfolders included, for the captures named in DESKTOP and
MOBILE. The sheet replaces the committed one and the single captures stay where they are.
Needs Pillow. Exits 1 when a capture is missing and 2 on a usage or setup error.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("contact_sheet: Pillow is not installed for this python3", file=sys.stderr)
    raise SystemExit(2)

DEFAULT_OUT = Path(__file__).resolve().parents[1] / "assets/screenshots/contact-sheet.png"

DESKTOP = [
    ("134-readme-bot-page", "Bot page: schedule, timeline and composer"),
    ("135-readme-pinned-question", "Pinned question with its review line"),
    ("132-mockup-3-bots-panel", "Bots panel with a preview of the failed bot"),
    ("133-mockup-4-run-detail", "Run detail sheet"),
    ("52-palette", "Command palette"),
    ("114-health-page", "Health page"),
    ("123-settings-sheet", "Settings sheet"),
    ("16-first-run", "First run, no bot yet"),
]
MOBILE = [
    ("01-phone-activity", "Phone: bot page"),
    ("04-phone-chat", "Phone: chat"),
    ("05-phone-approval", "Phone: question"),
    ("07-phone-empty", "Phone: first run"),
]

WIDTH = 2000
GAP = 32
CAPTION = 44
BACKGROUND = (24, 24, 27)
TEXT = (236, 236, 240)
# Terminal frames hold few colours, so a small palette keeps the text sharp at a small size.
COLOURS = 48


def find_capture(folders: list[Path], name: str) -> Path | None:
    """Return the first capture of that name, in the order the folders were given."""
    for folder in folders:
        matches = sorted(folder.rglob(f"{name}.png"))
        if matches:
            return matches[0]
    return None


def row_cells(count: int) -> int:
    """Return the picture width that fills one row of the sheet."""
    return (WIDTH - GAP * (count + 1)) // count


def build_sheet(rows: list[list[tuple[Path, str]]]) -> Image.Image:
    """Place every row of captures under its captions on one dark sheet."""
    font = ImageFont.load_default(size=26)
    placed = []
    top = GAP
    for row in rows:
        width = row_cells(len(row))
        height = 0
        for column, (path, caption) in enumerate(row):
            with Image.open(path) as source:
                picture = source.convert("RGB")
            picture = picture.resize((width, round(picture.height * width / picture.width)), Image.LANCZOS)
            placed.append((picture, caption, GAP + column * (width + GAP), top))
            height = max(height, picture.height)
        top += CAPTION + height + GAP
    sheet = Image.new("RGB", (WIDTH, top), BACKGROUND)
    draw = ImageDraw.Draw(sheet)
    for picture, caption, left, upper in placed:
        draw.text((left, upper), caption, font=font, fill=TEXT)
        sheet.paste(picture, (left, upper + CAPTION))
    return sheet.quantize(colors=COLOURS, dither=Image.Dither.NONE)


def main() -> int:
    parser = argparse.ArgumentParser(description="Draw the contact sheet of the bots terminal screen.")
    parser.add_argument("folders", nargs="+", type=Path, help="folders that hold the captures")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="the sheet to write")
    args = parser.parse_args()

    found = {name: find_capture(args.folders, name) for name, _ in DESKTOP + MOBILE}
    missing = [name for name, path in found.items() if path is None]
    if missing:
        print(f"contact_sheet: no capture named {', '.join(missing)}", file=sys.stderr)
        return 1

    pairs = [DESKTOP[index:index + 2] for index in range(0, len(DESKTOP), 2)]
    rows = [[(found[name], caption) for name, caption in row] for row in [*pairs, MOBILE]]
    sheet = build_sheet(rows)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out, optimize=True)
    print(f"{args.out} {sheet.width}x{sheet.height} {args.out.stat().st_size} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
