#!/usr/bin/env python3
"""Draw one picture per part of the bots terminal app from the frames its gallery test wrote.

Usage: component_pictures.py [--out <folder>] <gallery pictures folder>

The folder is the one the gallery test names: `gallery/pictures` under the crate's target tmp
folder. It holds one `.ans` file per part with every state in it. Each file that draws something
becomes `<part>.png`, all states under their names. The picture carries a stamp of the text it was
drawn from, which the gallery test compares, so a picture older than the code is found.
Needs Pillow and no browser. Exits 1 when a sign has no font and 2 on a usage or setup error.
"""

from __future__ import annotations

import argparse
import re
import sys
import unicodedata
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont, PngImagePlugin
except ImportError:
    print("component_pictures: Pillow is not installed for this python3", file=sys.stderr)
    raise SystemExit(2)

SKILL = Path(__file__).resolve().parents[1]
DEFAULT_OUT = SKILL / "assets/screenshots/components"

# The page behind the frames. The app leaves it to the terminal, so a picture has to choose one:
# a step darker than the darkest fill of the sheet, as in the theme the sheet follows.
GROUND = (24, 22, 21)
TEXT = (240, 240, 240)
CAPTION = (143, 143, 143)
SIZE = 26
PAD = 32
STAMP_KEY = "gallery"

# The first file that exists and holds the sign draws it. The plain face comes first.
FACES = [
    ("/System/Library/Fonts/Menlo.ttc", {"": 0, "b": 1, "i": 2, "bi": 3}),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", {"": 0}),
    ("/System/Library/Fonts/Apple Symbols.ttf", {"": 0}),
    ("/System/Library/Fonts/Hiragino Sans GB.ttc", {"": 0}),
    ("/Library/Fonts/Arial Unicode.ttf", {"": 0}),
    ("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", {"": 0}),
]

Rgb = tuple[int, int, int]


# ───────────────────────────────────────────────────────────────────
# 1. READING THE FRAMES
# ───────────────────────────────────────────────────────────────────

class Pen:
    """The colours and weights the terminal would draw the next cell with."""

    def __init__(self) -> None:
        self.fg: Rgb | None = None
        self.bg: Rgb | None = None
        self.weights: set[str] = set()

    def read(self, codes: list[int]) -> None:
        """Take one escape sequence. The gallery writes every style whole, so nothing carries over."""
        self.__init__()
        at = 0
        while at < len(codes):
            code = codes[at]
            if code in (38, 48) and codes[at + 1:at + 2] == [2]:
                colour = (codes[at + 2], codes[at + 3], codes[at + 4])
                if code == 38:
                    self.fg = colour
                else:
                    self.bg = colour
                at += 5
                continue
            if code in (1, 2, 3, 4, 7):
                self.weights.add({1: "b", 2: "dim", 3: "i", 4: "u", 7: "rev"}[code])
            elif code not in (0, 39, 49):
                raise ValueError(f"the frames hold the colour code {code}, which is no truecolour")
            at += 1

    def look(self) -> tuple[Rgb, Rgb, str, bool]:
        """The foreground, the background, the face and the underline of a cell."""
        fg, bg = self.fg or TEXT, self.bg or GROUND
        if "rev" in self.weights:
            fg, bg = bg, fg
        if "dim" in self.weights:
            fg = tuple(round(front * 0.6 + back * 0.4) for front, back in zip(fg, bg))
        face = ("b" if "b" in self.weights else "") + ("i" if "i" in self.weights else "")
        return fg, bg, face, "u" in self.weights


def width_of(sign: str) -> int:
    """The columns one sign takes: none for a mark that sits on the sign before it."""
    if unicodedata.combining(sign):
        return 0
    return 2 if unicodedata.east_asian_width(sign) in "WF" else 1


def cells_of(row: str) -> list[tuple[int, str, tuple[Rgb, Rgb, str, bool]]]:
    """One row as (column, sign, look), each combining mark joined to the sign it sits on."""
    pen, cells, column = Pen(), [], 0
    for part in re.split(r"(\x1b\[[0-9;]*m)", row):
        if part.startswith("\x1b["):
            pen.read([int(code or 0) for code in part[2:-1].split(";")])
            continue
        for sign in part:
            if width_of(sign) == 0 and cells:
                at, base, look = cells[-1]
                cells[-1] = (at, base + sign, look)
                continue
            cells.append((column, sign, pen.look()))
            column += width_of(sign)
    return cells


def states_of(text: str) -> list[tuple[str, list[str]]]:
    """Every state of a file with its rows. A row of a frame always opens on an escape sequence."""
    states: list[tuple[str, list[str]]] = []
    for line in text.splitlines()[1:]:
        if line.startswith("\x1b["):
            states[-1][1].append(line)
        else:
            states.append((line.strip(), []))
    return states


def stamp(data: bytes) -> str:
    """The 64-bit FNV-1a sum of the text, which the gallery test works out in the same way."""
    value = 0xCBF29CE484222325
    for byte in data:
        value = ((value ^ byte) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return f"{value:016x}"


# ───────────────────────────────────────────────────────────────────
# 2. DRAWING
# ───────────────────────────────────────────────────────────────────

class Faces:
    """The fonts of this machine, asked sign by sign."""

    def __init__(self) -> None:
        self.files = []
        for path, styles in FACES:
            if Path(path).exists():
                fonts = {style: ImageFont.truetype(path, SIZE, index=index) for style, index in styles.items()}
                empty = {style: bytes(font.getmask("\U0010FFFF")) for style, font in fonts.items()}
                self.files.append((fonts, empty))
        if not self.files:
            print("component_pictures: none of the known fonts is on this machine", file=sys.stderr)
            raise SystemExit(2)
        self.cell = round(self.files[0][0][""].getlength("M"))
        self.ascent, descent = self.files[0][0][""].getmetrics()
        self.line = self.ascent + descent
        self.missing: set[str] = set()

    def pick(self, sign: str, style: str) -> ImageFont.FreeTypeFont:
        """The first font that holds the sign: one without it draws its empty box instead.

        A bold or slanted face can lack a sign its plain face holds, so the plain one comes next.
        """
        for fonts, empty in self.files:
            for face in (style, ""):
                if face in fonts and bytes(fonts[face].getmask(sign[0])) != empty[face]:
                    return fonts[face]
        self.missing.add(sign)
        return self.files[0][0][""]


def without_empty_end(rows: list) -> list:
    """The rows up to the last one that shows a sign or a fill, so no state ends on a bare page."""
    shown = [any(sign != " " or look[1] != GROUND for _, sign, look in cells) for cells in rows]
    return rows[:len(rows) - shown[::-1].index(True)] if any(shown) else rows[:1]


def draw_part(text: str, faces: Faces) -> Image.Image:
    """Every state of one part under its name, on one page."""
    states = [(name, without_empty_end([cells_of(row) for row in rows])) for name, rows in states_of(text)]
    widest_row = max(cells[-1][0] + 2 for _, rows in states for cells in rows if cells)
    columns = max(widest_row, *(len(name) for name, _ in states))
    height = PAD + sum((len(rows) + 1) * faces.line + PAD + 10 for _, rows in states)
    page = Image.new("RGB", (columns * faces.cell + 2 * PAD, height), GROUND)
    draw = ImageDraw.Draw(page)
    top = PAD
    for name, rows in states:
        draw.text((PAD, top), name, font=faces.pick("a", ""), fill=CAPTION)
        top += faces.line + 10
        for cells in rows:
            # Every ground first, so a sign that reaches past its cell is not painted over.
            for column, sign, (_, bg, _, _) in cells:
                left = PAD + column * faces.cell
                right = left + width_of(sign[0]) * faces.cell
                draw.rectangle((left, top, right - 1, top + faces.line - 1), fill=bg)
            for column, sign, (fg, _, style, underlined) in cells:
                left = PAD + column * faces.cell
                if sign != " ":
                    # One joined sign where there is one: a loose mark would land beside its letter.
                    sign = unicodedata.normalize("NFC", sign)
                    baseline = (left, top + faces.ascent)
                    draw.text(baseline, sign, font=faces.pick(sign, style), fill=fg, anchor="ls")
                if underlined:
                    draw.line((left, top + faces.line - 3, left + faces.cell - 1, top + faces.line - 3), fill=fg)
            top += faces.line
        top += PAD
    return page


def main() -> int:
    parser = argparse.ArgumentParser(description="Draw one picture per part of the bots terminal app.")
    parser.add_argument("frames", type=Path, help="the folder the gallery test wrote")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="the folder the pictures go to")
    args = parser.parse_args()

    files = sorted(args.frames.glob("*.ans"))
    if not files:
        print(f"component_pictures: no .ans file in {args.frames}, run the gallery test first", file=sys.stderr)
        return 2

    faces = Faces()
    pictures = []
    for path in files:
        data = path.read_bytes()
        if states_of(data.decode("utf-8")):
            pictures.append((path.stem, draw_part(data.decode("utf-8"), faces), stamp(data)))
    if faces.missing:
        print(f"component_pictures: no font here holds {' '.join(sorted(faces.missing))}", file=sys.stderr)
        return 1

    args.out.mkdir(parents=True, exist_ok=True)
    for stem, picture, sum_of_text in pictures:
        info = PngImagePlugin.PngInfo()
        info.add_text(STAMP_KEY, sum_of_text)
        picture.save(args.out / f"{stem}.png", optimize=True, pnginfo=info)
    print(f"{len(pictures)} pictures in {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
