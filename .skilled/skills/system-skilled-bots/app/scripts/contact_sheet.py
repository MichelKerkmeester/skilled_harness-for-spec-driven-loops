#!/usr/bin/env python3
"""Draw one sheet of the main screens from the page pictures of the design system.

Usage: contact_sheet.py [--out <file.png>]

WIDE and NARROW name the page pictures, which component_pictures.py draws from test frames.
The sheet replaces the committed one. Needs Pillow. Exits 1 when a page picture is missing
and 2 on a usage or setup error.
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

PAGES = Path(__file__).resolve().parents[1] / "design-system/pages"
DEFAULT_OUT = Path(__file__).resolve().parents[2] / "assets/screenshots/contact-sheet.png"

WIDE = [
    ("conversation/conversation-reply", "Conversation: a reply and the input"),
    ("question/question", "Question a bot waits on"),
    ("bots-list/bots-list", "Bots list in the place of the input"),
    ("run-detail/run-detail", "Run detail"),
    ("command-menu/command-menu", "Command menu"),
    ("first-run/first-run", "First run, no bot yet"),
    ("health/health", "Health"),
    ("settings/settings", "Settings"),
]
NARROW = [
    ("conversation/conversation-narrow", "Narrow: conversation"),
    ("question/question-narrow", "Narrow: question"),
    ("bots-list/bots-list-narrow", "Narrow: bots list"),
    ("run-detail/run-detail-narrow", "Narrow: run detail"),
]

WIDTH = 2000
GAP = 32
CAPTION = 44
BACKGROUND = (24, 24, 27)
TEXT = (236, 236, 240)
# A full palette by octree: a smaller one, or one weighed by area, turns the few blue and amber words grey.
COLOURS = 256


def page_picture(name: str) -> Path:
    """Return the file of a page picture named as page/picture."""
    page, picture = name.split("/")
    return PAGES / page / "screenshots" / f"{picture}.png"


def row_cells(count: int) -> int:
    """Return the picture width that fills one row of the sheet."""
    return (WIDTH - GAP * (count + 1)) // count


def build_sheet(rows: list[list[tuple[Path, str]]]) -> Image.Image:
    """Place every row of pictures under its captions on one dark sheet."""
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
    return sheet.quantize(colors=COLOURS, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)


def main() -> int:
    parser = argparse.ArgumentParser(description="Draw the contact sheet of the bots terminal screen.")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="the sheet to write")
    args = parser.parse_args()

    missing = [name for name, _ in WIDE + NARROW if not page_picture(name).is_file()]
    if missing:
        print(f"contact_sheet: no page picture named {', '.join(missing)}", file=sys.stderr)
        return 1

    pairs = [WIDE[index:index + 2] for index in range(0, len(WIDE), 2)]
    rows = [[(page_picture(name), caption) for name, caption in row] for row in [*pairs, NARROW]]
    sheet = build_sheet(rows)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out, optimize=True)
    print(f"{args.out} {sheet.width}x{sheet.height} {args.out.stat().st_size} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
