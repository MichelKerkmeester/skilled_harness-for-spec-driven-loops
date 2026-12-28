#!/usr/bin/env python3
"""Draw the pictures of the bots terminal app from the frames its tests wrote.

Usage: component_pictures.py <target tmp folder> [--out <folder>]

The folder is the target tmp folder the gallery and golden tests write under. It holds
`gallery/pictures` with one `.ans` file per part and every state in it, and `golden/pictures`
with one `.ans` file per page picture and its one frame in it. Each file that draws something
becomes a PNG with the stamp of the text it was drawn from in the `gallery` text key, which
the tests compare, so a picture older than the code is found.

A part file also becomes one picture for each state. A state picture is drawn from the frame
of that state alone. It carries the stamp of that one frame. It goes to the `states` folder
of the part. Its file name is the slug of the state name. The slug is the name in lowercase
with each run of other signs turned into one hyphen. No hyphen stands at either end.

Two states of one part may not give one slug. The script then exits 1 and names both states.
In design system mode a picture in a `states` folder that no state owns is removed.

By default each part picture goes to its folder under the design-system folder named by
`components.json`, and each page picture goes to its page folder in `pages.json`. With `--out`
every picture goes to that one flat folder instead, as the gallery pictures did before.

Needs Pillow and no browser. Exits 1 when a sign has no font or two states give one slug.
It exits 2 on a usage or setup error.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont, PngImagePlugin
except ImportError:
    print("component_pictures: Pillow is not installed for this python3", file=sys.stderr)
    raise SystemExit(2)

SKILL = Path(__file__).resolve().parents[2]
APP = SKILL / "app"
DS = APP / "design-system"

# The page behind the frames. The app leaves it to the terminal, so a picture has to choose one:
# a step darker than the darkest fill of the sheet, as in the theme the sheet follows.
GROUND = (24, 22, 21)
TEXT = (240, 240, 240)
CAPTION = (143, 143, 143)
SIZE = 26
# A picture with a fixed size in pixels shows a whole large window, so its signs are smaller.
SCREEN_SIZE = 20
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
Rows = list[list[tuple[int, str, tuple[Rgb, Rgb, str, bool]]]]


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
        """Take one escape sequence. The tests write every style whole, so nothing carries over."""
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


def raw_states(text: str) -> tuple[str, list[tuple[str, list[str]]]]:
    """The first line of a file and every state with its raw rows.

    A row of a frame always opens on an escape sequence.
    """
    lines = text.splitlines()
    raw: list[tuple[str, list[str]]] = []
    for line in lines[1:]:
        if line.startswith("\x1b["):
            raw[-1][1].append(line)
        else:
            raw.append((line.strip(), []))
    return (lines[0] if lines else ""), raw


def states_of(text: str) -> list[tuple[str, Rows]]:
    """Every state of a file with its rows."""
    _component, raw = raw_states(text)
    return [(name, [cells_of(row) for row in rows]) for name, rows in raw]


def state_frames(text: str) -> list[tuple[str, str]]:
    """Every state with the text of its frame alone.

    A frame alone opens with the first line of the file. The state name follows indented
    by two spaces. The raw rows of the state follow the name.
    """
    component, raw = raw_states(text)
    frames = []
    for name, rows in raw:
        lines = [component, f"  {name}", *rows]
        frames.append((name, "\n".join(lines) + "\n"))
    return frames


def slug_of(state: str) -> str:
    """The slug of a state name, for the file name of its picture."""
    return re.sub(r"[^a-z0-9]+", "-", state.lower()).strip("-")


def slug_clash(states: list[str]) -> tuple[str, str] | None:
    """The first two states with one slug, or one state with an empty slug."""
    seen: dict[str, str] = {}
    for state in states:
        slug = slug_of(state)
        if not slug or slug in seen:
            return (seen.get(slug, state), state)
        seen[slug] = state
    return None


def stamp(data: bytes) -> str:
    """The 64-bit FNV-1a sum of the text, which the tests work out in the same way."""
    value = 0xCBF29CE484222325
    for byte in data:
        value = ((value ^ byte) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return f"{value:016x}"


# ───────────────────────────────────────────────────────────────────
# 2. DRAWING
# ───────────────────────────────────────────────────────────────────

class Faces:
    """The fonts of this machine, asked sign by sign."""

    def __init__(self, size: int = SIZE) -> None:
        self.files = []
        for path, styles in FACES:
            if Path(path).exists():
                fonts = {style: ImageFont.truetype(path, size, index=index) for style, index in styles.items()}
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


def without_empty_end(rows: Rows) -> Rows:
    """The rows up to the last one that shows a sign or a fill, so no state ends on a bare page."""
    shown = [any(sign != " " or look[1] != GROUND for _, sign, look in cells) for cells in rows]
    return rows[:len(rows) - shown[::-1].index(True)] if any(shown) else rows[:1]


def widest(rows_list: list[Rows]) -> int:
    """The widest row in columns across every state, with room for a wide sign at its end."""
    return max(
        (cells[-1][0] + 2 for rows in rows_list for cells in rows if cells),
        default=1,
    )


def draw_rows(draw: ImageDraw.ImageDraw, rows: Rows, faces: Faces, top: int, side: int = PAD) -> int:
    """Draw one frame's rows from `top` and return the row under the last one."""
    for cells in rows:
        # Every ground first, so a sign that reaches past its cell is not painted over.
        for column, sign, (_, bg, _, _) in cells:
            left = side + column * faces.cell
            right = left + width_of(sign[0]) * faces.cell
            draw.rectangle((left, top, right - 1, top + faces.line - 1), fill=bg)
        for column, sign, (fg, _, style, underlined) in cells:
            left = side + column * faces.cell
            if sign != " ":
                # One joined sign where there is one: a loose mark would land beside its letter.
                sign = unicodedata.normalize("NFC", sign)
                baseline = (left, top + faces.ascent)
                draw.text(baseline, sign, font=faces.pick(sign, style), fill=fg, anchor="ls")
            if underlined:
                draw.line((left, top + faces.line - 3, left + faces.cell - 1, top + faces.line - 3), fill=fg)
        top += faces.line
    return top


def draw_states(states: list[tuple[str, Rows]], faces: Faces) -> Image.Image:
    """Named frames on one page. Each frame already ends where its last shown row ends."""
    columns = max(widest([rows for _, rows in states]), *(len(name) for name, _ in states))
    height = PAD + sum((len(rows) + 1) * faces.line + PAD + 10 for _, rows in states)
    page = Image.new("RGB", (columns * faces.cell + 2 * PAD, height), GROUND)
    draw = ImageDraw.Draw(page)
    top = PAD
    for name, rows in states:
        draw.text((PAD, top), name, font=faces.pick("a", ""), fill=CAPTION)
        top += faces.line + 10
        top = draw_rows(draw, rows, faces, top)
        top += PAD
    return page


def draw_part(text: str, faces: Faces) -> Image.Image:
    """Every state of one part under its name, on one page."""
    states = [
        (name, without_empty_end(rows))
        for name, rows in states_of(text)
    ]
    return draw_states(states, faces)


def draw_state(name: str, rows: Rows, faces: Faces) -> Image.Image:
    """One state under its name, drawn as that state stands on the page of its part."""
    return draw_states([(name, without_empty_end(rows))], faces)


def draw_page(text: str, faces: Faces) -> Image.Image:
    """One whole screen without its state caption, with its empty rows at the end kept.

    A page is a whole terminal, so the rows under its last word are part of the screen and
    stay, where a part ends where its last cell shows.
    """
    states = states_of(text)
    rows = states[0][1] if states else []
    columns = widest([rows])
    height = 2 * PAD + len(rows) * faces.line
    page = Image.new("RGB", (columns * faces.cell + 2 * PAD, height), GROUND)
    draw = ImageDraw.Draw(page)
    draw_rows(draw, rows, faces, PAD)
    return page


def draw_screen(text: str, faces: Faces, pixels: tuple[int, int]) -> Image.Image:
    """One whole screen on a page of exactly this size, with what is left over shared by both sides."""
    states = states_of(text)
    rows = states[0][1] if states else []
    columns = max((cells[-1][0] + width_of(cells[-1][1][0]) for cells in rows if cells), default=1)
    side, top = (pixels[0] - columns * faces.cell) // 2, (pixels[1] - len(rows) * faces.line) // 2
    if side < 0 or top < 0:
        print(f"component_pictures: {columns} columns and {len(rows)} rows do not fit in {pixels[0]} by {pixels[1]} pixels", file=sys.stderr)
        raise SystemExit(2)
    page = Image.new("RGB", pixels, GROUND)
    draw_rows(ImageDraw.Draw(page), rows, faces, top, side)
    return page


# ───────────────────────────────────────────────────────────────────
# 3. PLACES
# ───────────────────────────────────────────────────────────────────

def load_json(path: Path) -> dict:
    """One JSON file as a dict, or exit 2 naming the file that did not read."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        print(f"component_pictures: {path} did not read: {error}", file=sys.stderr)
        raise SystemExit(2)
    if not isinstance(data, dict):
        print(f"component_pictures: {path} holds no JSON object", file=sys.stderr)
        raise SystemExit(2)
    return data


def part_places() -> dict[str, tuple[Path, list[str]]]:
    """Each gallery frame stem to its picture path and its manifest states."""
    data = load_json(DS / "components.json")
    places: dict[str, tuple[Path, list[str]]] = {}
    for entry in data.get("components", []):
        try:
            module = Path(entry["file"]).stem
            states = entry["states"]
            if not isinstance(states, list) or not all(isinstance(state, str) for state in states):
                raise TypeError("states is no list of strings")
            places[module.replace("_", "-")] = (
                DS / "components" / entry["layer"] / entry["folder"] / entry["gallery"],
                list(states),
            )
        except (KeyError, TypeError):
            print(f"component_pictures: a components.json entry lacks a file, a layer, a folder, a gallery or a states list: {entry!r}", file=sys.stderr)
            raise SystemExit(2)
    return places


def page_places() -> dict[str, tuple[Path, tuple[int, int] | None]]:
    """Each golden frame stem to the picture path and the fixed size `pages.json` names for it."""
    data = load_json(DS / "pages/pages.json")
    places: dict[str, tuple[Path, tuple[int, int] | None]] = {}
    for page in data.get("pages", []):
        try:
            folder = page["folder"]
            for shot in page["screenshots"]:
                pixels = shot.get("pixels")
                size = None if pixels is None else (int(pixels[0]), int(pixels[1]))
                places[Path(shot["file"]).stem] = (DS / "pages" / folder / "screenshots" / shot["file"], size)
        except (KeyError, TypeError, IndexError, ValueError):
            print(f"component_pictures: a pages.json entry lacks a folder or a screenshot file: {page!r}", file=sys.stderr)
            raise SystemExit(2)
    return places


def source_folders(given: Path) -> tuple[list[Path], list[Path]]:
    """The gallery and golden picture folders under the folder given.

    The folder is the target tmp folder, holding a `gallery` and a `golden` folder side by
    side. One of the picture folders itself is also read, so an older call with that folder
    still draws what it named.
    """
    gallery = given / "gallery" / "pictures"
    golden = given / "golden" / "pictures"
    if gallery.is_dir() or golden.is_dir():
        return [gallery] if gallery.is_dir() else [], [golden] if golden.is_dir() else []
    if given.name == "pictures" and given.parent.name == "gallery" and given.is_dir():
        return [given], []
    if given.name == "pictures" and given.parent.name == "golden" and given.is_dir():
        return [], [given]
    if given.is_dir() and any(given.glob("*.ans")):
        return [given], []
    return [], []


def flat_name(stem: str, taken: set[str]) -> str:
    """One flat picture name, numbered past the first where two frames share a stem."""
    name = f"{stem}.png"
    number = 2
    while name in taken:
        name = f"{stem}-{number}.png"
        number += 1
    taken.add(name)
    return name


def main() -> int:
    parser = argparse.ArgumentParser(description="Draw the pictures of the bots terminal app.")
    parser.add_argument("frames", type=Path, help="the target tmp folder the tests wrote")
    parser.add_argument("--out", type=Path, default=None, help="one flat folder for every picture, instead of the design-system folders")
    args = parser.parse_args()

    gallery_folders, golden_folders = source_folders(args.frames)
    if not gallery_folders and not golden_folders:
        print(f"component_pictures: no gallery or golden pictures under {args.frames}, run the gallery and golden tests first", file=sys.stderr)
        return 2

    jobs: list[tuple[Path, str, Path]] = []
    taken: set[str] = set()
    sizes: dict[Path, tuple[int, int]] = {}
    manifest_states: dict[str, list[str]] = {}
    if args.out is None:
        parts = part_places()
        pages = page_places()
        for folder in gallery_folders:
            for path in sorted(folder.glob("*.ans")):
                if path.stem not in parts:
                    print(f"component_pictures: no part in components.json draws {path.name}", file=sys.stderr)
                    return 2
                target, states = parts[path.stem]
                manifest_states[path.stem] = states
                jobs.append((path, "part", target))
        for folder in golden_folders:
            for path in sorted(folder.glob("*.ans")):
                if path.stem not in pages:
                    print(f"component_pictures: no page in pages.json draws {path.name}", file=sys.stderr)
                    return 2
                target, pixels = pages[path.stem]
                if pixels is not None:
                    sizes[target] = pixels
                jobs.append((path, "page", target))
    else:
        for kind, folders in (("part", gallery_folders), ("page", golden_folders)):
            for folder in folders:
                for path in sorted(folder.glob("*.ans")):
                    jobs.append((path, kind, args.out / flat_name(path.stem, taken)))

    for path, kind, _target in jobs:
        if kind != "part":
            continue
        frame_names = [name for name, _rows in states_of(path.read_text(encoding="utf-8"))]
        named_lists = [frame_names]
        if args.out is None:
            named_lists.insert(0, manifest_states[path.stem])
        for names in named_lists:
            clash = slug_clash(names)
            if clash is not None:
                first, second = clash
                print(f"component_pictures: {path.stem} states {first!r} and {second!r} give one slug {slug_of(first)!r}", file=sys.stderr)
                return 1
        if args.out is None and manifest_states[path.stem] != frame_names:
            print(f"component_pictures: {path.stem} names the states {manifest_states[path.stem]!r} in components.json and draws {frame_names!r} in {path.name}", file=sys.stderr)
            return 2

    faces = Faces()
    small = Faces(SCREEN_SIZE)
    pictures = []
    owned_state_pictures: dict[Path, set[str]] = {}
    for path, kind, target in jobs:
        data = path.read_bytes()
        text = data.decode("utf-8")
        part_states = states_of(text)
        if kind == "part" and args.out is None:
            owned_state_pictures.setdefault(target.parent / "states", set())
        if not part_states:
            continue
        if kind == "page":
            picture = draw_screen(text, small, sizes[target]) if target in sizes else draw_page(text, faces)
            pictures.append((target, picture, stamp(data)))
            continue
        pictures.append((target, draw_part(text, faces), stamp(data)))
        frames = dict(state_frames(text))
        for name, rows in part_states:
            slug = slug_of(name)
            if args.out is None:
                state_target = target.parent / "states" / f"{slug}.png"
                owned_state_pictures[state_target.parent].add(state_target.name)
            else:
                state_target = args.out / flat_name(f"{path.stem}-{slug}", taken)
            pictures.append((state_target, draw_state(name, rows, faces), stamp(frames[name].encode("utf-8"))))
    missing = faces.missing | small.missing
    if missing:
        print(f"component_pictures: no font here holds {' '.join(sorted(missing))}", file=sys.stderr)
        return 1

    for target, picture, sum_of_text in pictures:
        target.parent.mkdir(parents=True, exist_ok=True)
        info = PngImagePlugin.PngInfo()
        info.add_text(STAMP_KEY, sum_of_text)
        picture.save(target, optimize=True, pnginfo=info)
    for folder, names in owned_state_pictures.items():
        if folder.is_dir():
            for existing in folder.glob("*.png"):
                if existing.name not in names and existing.is_file():
                    existing.unlink()
    where = args.out if args.out is not None else DS
    print(f"{len(pictures)} pictures in {where}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
