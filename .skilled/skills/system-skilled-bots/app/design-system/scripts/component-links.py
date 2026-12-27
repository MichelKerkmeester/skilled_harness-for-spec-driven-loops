#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# MODULE: Component Links
# ───────────────────────────────────────────────────────────────
# SPDX-License-Identifier: Apache-2.0
# Adapted from the Skilled Transcriber project.
"""Keep the browsable folders that show every part and page with its README and picture.

The design system folder holds one folder per layer and one folder per part
or token file. The pages folder holds one folder per app page with its
README and its Rust files under code/ and its pictures under screenshots/.

A README and a picture stand in these folders as real files because GitHub
shows no picture that is reached through a link. A state picture stands as a
real file in the `states` folder of its part. Rust code stands here as a
link to the source file in the app folder. The picture library holds links
back to the real pictures in the design system folder. A picture that
several folders show is drawn once, and the other folders hold an equal copy
that --apply refreshes.

Usage:
    python3 component-links.py [--root DIR] [--check]
    python3 component-links.py [--root DIR] --apply
    python3 component-links.py [--root DIR] --older

The default mode is --check and it writes nothing. It exits with 1 when a
link is missing or stale or a folder has no README or a page has no picture
or a README reaches a file through a link. The --apply mode makes and
repairs the links it owns and writes the generated READMEs of the code/ and
screenshots/ folders. Hand written documents are named and left alone.
Two different READMEs of one part are never merged.

The --older mode lists parts whose code changed after their picture changed.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

APP = Path(".skilled/skills/system-skilled-bots/app")
DS = APP / "design-system"
COMPONENTS_DIR = DS / "components"
PAGES = DS / "pages"
TOKENS_EXPORT = DS / "tokens"
LIBRARY = Path(".skilled/skills/system-skilled-bots/assets/screenshots/components")
MANIFEST = DS / "components.json"
PAGE_MANIFEST = PAGES / "pages.json"
LAYERS = ("atoms", "molecules", "organisms", "tokens")
MARKDOWN_LINK = re.compile(r"\]\(([^)#\s]+)(#[^)\s]*|)\)")
HTML_IMAGE = re.compile(r'(<img\b[^>]*\bsrc=")([^"]+)(")')


# ───────────────────────────────────────────────────────────────
# 1. WHERE EACH FILE STANDS
# ───────────────────────────────────────────────────────────────


def load_manifest(root: Path) -> dict:
    """Read the manifest of parts and token files."""
    return json.loads((root / MANIFEST).read_text(encoding="utf-8"))


def load_pages(root: Path) -> list[dict]:
    """Read the page manifest. A tree without one has no page folders."""
    path = root / PAGE_MANIFEST
    return json.loads(path.read_text(encoding="utf-8"))["pages"] if path.is_file() else []


def gallery_groups(parts: list[dict]) -> dict[str, list[dict]]:
    """Group parts by gallery picture name in manifest order."""
    groups: dict[str, list[dict]] = {}
    for part in parts:
        groups.setdefault(part["gallery"], []).append(part)
    return groups


def gallery_owner(members: list[dict], gallery: str) -> dict:
    """Pick the part whose folder names the picture or else the first part."""
    stem = Path(gallery).stem
    for part in members:
        if part["folder"] == stem:
            return part
    return members[0]


def part_folder(part: dict) -> Path:
    """Return the design system folder of one part or token file."""
    return COMPONENTS_DIR / part["layer"] / part["folder"]


def slug_of(state: str) -> str:
    """Return the slug of a state name, for the file name of its picture."""
    return re.sub(r"[^a-z0-9]+", "-", state.lower()).strip("-")


def layout(root: Path) -> tuple[dict[Path, Path], set[Path]]:
    """Name every expected link and every expected real picture.

    Paths stand relative to the repository root. The first map leads from a
    link in these folders to the real file it shows. The second set holds
    the pictures that stand as real files in these folders.
    """
    manifest = load_manifest(root)
    parts = manifest.get("components", [])
    tokens = manifest.get("tokens", [])
    links: dict[Path, Path] = {}
    reals: set[Path] = set()

    for part in parts:
        folder = part_folder(part)
        links[folder / Path(part["file"]).name] = APP / part["file"]
        for state in part.get("states") or []:
            reals.add(folder / "states" / f"{slug_of(str(state))}.png")
    for gallery, members in gallery_groups(parts).items():
        owner = gallery_owner(members, gallery)
        real = part_folder(owner) / gallery
        reals.add(real)
        for part in members:
            if part is not owner:
                links[part_folder(part) / gallery] = real
        links[LIBRARY / gallery] = real

    for token in tokens:
        folder = part_folder(token)
        target = APP / token["file"]
        links[folder / Path(token["file"]).name] = target
        links[TOKENS_EXPORT / Path(token["file"]).name] = target

    first_page_for_file: dict[str, Path] = {}
    for page in load_pages(root):
        folder = PAGES / page["folder"]
        for code, link_name in page_code_names(page.get("code", [])):
            links[folder / "code" / link_name] = APP / code
        for shot in page.get("screenshots", []):
            name = shot["file"] if isinstance(shot, dict) else str(shot)
            here = folder / "screenshots" / name
            if name in first_page_for_file:
                links[here] = first_page_for_file[name]
            else:
                first_page_for_file[name] = here
                reals.add(here)
    return links, reals


def page_code_names(codes: list[str]) -> list[tuple[str, str]]:
    """Name the link of each page code file and keep shared basenames apart."""
    counts: dict[str, int] = {}
    for code in codes:
        counts[Path(code).name] = counts.get(Path(code).name, 0) + 1
    named: list[tuple[str, str]] = []
    for code in codes:
        path = Path(code)
        if counts[path.name] == 1:
            named.append((code, path.name))
            continue
        parts = path.parts[1:] if path.parts and path.parts[0] == "src" else path.parts[:-1] + path.parts[-1:]
        named.append((code, "-".join(parts)))
    return named


def screenshot_owner(root: Path, page: dict, name: str) -> Path:
    """Return the real screenshots path that shows one page picture."""
    for other in load_pages(root):
        for shot in other.get("screenshots", []):
            file_name = shot["file"] if isinstance(shot, dict) else str(shot)
            if file_name == name:
                return PAGES / other["folder"] / "screenshots" / name
    return PAGES / page["folder"] / "screenshots" / name


def folder_readmes(root: Path) -> dict[Path, str]:
    """Write the README text of each code and screenshots folder of a page."""
    links, _reals = layout(root)
    texts: dict[Path, str] = {}
    for page in load_pages(root):
        folder = PAGES / page["folder"]
        name = page.get("name", page["folder"].capitalize())
        code_folder = folder / "code"
        entries = sorted(
            (link, target) for link, target in links.items() if link.parent == code_folder
        )
        lines = [
            f"# {name}: code",
            "",
            f"The Rust files of the [{name}](../README.md) page. Each file here is a link to the code of the app.",
            "",
            "<!-- component-pages:folder-files:start -->",
        ]
        for link, source in entries:
            target = os.path.relpath(source, code_folder)
            lines.append(f"- [`{link.name}`]({target})")
        lines.append("<!-- component-pages:folder-files:end -->")
        texts[code_folder / "README.md"] = "\n".join(lines) + "\n"

        shot_folder = folder / "screenshots"
        lines = [
            f"# {name}: pictures",
            "",
            f"Every picture of the [{name}](../README.md) page, drawn from invented data.",
            "",
            "<!-- component-pages:folder-files:start -->",
        ]
        for shot in page.get("screenshots", []):
            file_name = shot["file"] if isinstance(shot, dict) else str(shot)
            words = Path(file_name).stem.replace("-", " ")
            words = words[:1].upper() + words[1:]
            shown = os.path.relpath(screenshot_owner(root, page, file_name), shot_folder)
            lines += [f"## {words}", "", f"![{words.lower()}]({shown})", "", f"`{file_name}`", ""]
        lines.append("<!-- component-pages:folder-files:end -->")
        texts[shot_folder / "README.md"] = "\n".join(lines) + "\n"
    return texts


def is_real(path: Path) -> bool:
    """Say whether a file stands here itself and is no link."""
    return path.is_file() and not path.is_symlink()


def bare_folders(root: Path) -> list[Path]:
    """List folders under components/ and pages/ that have no real README."""
    found: list[Path] = []
    for top in (COMPONENTS_DIR, PAGES):
        base = root / top
        if not base.is_dir():
            continue
        for folder, _folders, _files in os.walk(base):
            if folder.endswith("__pycache__"):
                continue
            path = Path(folder)
            if top == COMPONENTS_DIR:
                placed = path.relative_to(base)
                if len(placed.parts) == 3 and placed.parts[2] == "states":
                    continue
            if not is_real(path / "README.md"):
                found.append(path.relative_to(root))
    return sorted(found)


def standing_files(root: Path) -> set[Path]:
    """List every file and link under the link folders without following links."""
    found: set[Path] = set()
    for top in (COMPONENTS_DIR, PAGES, TOKENS_EXPORT, LIBRARY):
        base = root / top
        if not base.is_dir():
            continue
        for folder, folders, files in os.walk(base):
            linked = [name for name in folders if (Path(folder) / name).is_symlink()]
            names = files + linked
            if top == TOKENS_EXPORT:
                names = [name for name in linked if name in files]
                names += [name for name in files if (Path(folder) / name).is_symlink()]
            for name in names:
                if name != ".DS_Store":
                    found.add((Path(folder) / name).relative_to(root))
    return found


def documents(root: Path) -> list[Path]:
    """List real documents whose links a reader opens on GitHub."""
    found = []
    if is_real(root / DS / "README.md"):
        found.append(root / DS / "README.md")
    for top in (COMPONENTS_DIR, PAGES):
        base = root / top
        if base.is_dir():
            found += sorted(p for p in base.rglob("*.md") if is_real(p))
    return found


# ───────────────────────────────────────────────────────────────
# 2. LINKS INSIDE A DOCUMENT
# ───────────────────────────────────────────────────────────────


def followed(path: Path) -> Path:
    """Follow links by name and return the path they land on."""
    current = Path(os.path.normpath(os.path.abspath(path)))
    for _ in range(40):
        parts = current.parts
        rebuilt = Path(parts[0])
        landed = None
        for index, part in enumerate(parts[1:], 1):
            rebuilt = rebuilt / part
            if rebuilt.is_symlink():
                target = Path(os.readlink(rebuilt))
                if not target.is_absolute():
                    target = rebuilt.parent / target
                rest = Path(*parts[index + 1:])
                landed = Path(os.path.normpath(target / rest)) if rest.parts else Path(os.path.normpath(target))
                break
        if landed is None:
            return current
        current = landed
    return current


def through_link(plain: Path, dest: Path) -> bool:
    """Say whether a path walks through a link below the folder both paths share."""
    shared = 0
    for have, want in zip(plain.parts, dest.parts):
        if have != want:
            break
        shared += 1
    here = Path(*plain.parts[:shared]) if shared else Path(plain.anchor)
    for part in plain.parts[shared:]:
        here = here / part
        if here.is_symlink():
            return True
    return False


def repointed(root: Path, text: str, folder: Path) -> str:
    """Point each link that reaches a file through a link at the real file."""
    dest = followed(root / folder)

    def place(target: str) -> str:
        if re.match(r"[a-z]+:|/", target):
            return target
        plain = Path(os.path.normpath(dest / target))
        if not through_link(plain, dest):
            return target
        slash = "/" if target.endswith("/") else ""
        return os.path.relpath(followed(plain), dest) + slash

    text = MARKDOWN_LINK.sub(lambda m: f"]({place(m[1])}{m[2]})", text)
    return HTML_IMAGE.sub(lambda m: m[1] + place(m[2]) + m[3], text)


# ───────────────────────────────────────────────────────────────
# 3. CHECK
# ───────────────────────────────────────────────────────────────


def points_at(root: Path, link: Path, target: Path) -> bool:
    """Say whether the link leads straight to the target by a relative path."""
    path = root / link
    return path.is_symlink() and os.readlink(path) == os.path.relpath(target, link.parent)


def is_copy(link: Path, target: Path) -> bool:
    """Say whether a folder shows this picture as an equal copy and not as a link."""
    return target.suffix == ".png" and link.parent != LIBRARY


def same_bytes(root: Path, copy: Path, target: Path) -> bool:
    """Say whether the copy stands here itself and equals the drawn picture."""
    return is_real(root / copy) and (root / copy).read_bytes() == (root / target).read_bytes()


def stray_folders(root: Path) -> list[str]:
    """Name folders that belong to no part or token file or page."""
    manifest = load_manifest(root)
    problems: list[str] = []
    expected: dict[str, set[str]] = {layer: set() for layer in LAYERS}
    for part in manifest.get("components", []) + manifest.get("tokens", []):
        expected.setdefault(part["layer"], set()).add(part["folder"])
    base = root / COMPONENTS_DIR
    if base.is_dir():
        for child in sorted(base.iterdir()):
            if child.is_dir() and not child.is_symlink():
                layer = child.name
                if layer not in LAYERS:
                    problems.append(f"folder belongs to no part or token file {child.relative_to(root)}")
                    continue
                for sub in sorted(child.iterdir()):
                    if sub.is_dir() and not sub.is_symlink() and sub.name not in expected.get(layer, set()):
                        problems.append(f"folder belongs to no part or token file {sub.relative_to(root)}")
    page_folders = {page["folder"] for page in load_pages(root)}
    base = root / PAGES
    if base.is_dir():
        for child in sorted(base.iterdir()):
            if child.is_dir() and not child.is_symlink() and child.name not in page_folders:
                problems.append(f"folder belongs to no page {child.relative_to(root)}")
    return problems


def page_problems(root: Path) -> list[str]:
    """Name each page without a picture and each code file that does not stand."""
    problems: list[str] = []
    for page in load_pages(root):
        folder = PAGES / page["folder"]
        if not page.get("screenshots"):
            problems.append(f"no picture for {folder}, name one in {PAGE_MANIFEST}")
        for code, link_name in page_code_names(page.get("code", [])):
            if not (root / APP / code).is_file():
                problems.append(f"missing source {APP / code} for {folder / 'code' / link_name}")
    return problems


def link_problems(root: Path) -> list[str]:
    """Name each bad link and each missing or stray entry."""
    links, reals = layout(root)
    problems: list[str] = []
    for real in sorted(reals):
        if not is_real(root / real):
            problems.append(f"missing picture {real}")
    for link, target in sorted(links.items()):
        if not (root / target).is_file():
            problems.append(f"missing source {target} for {link}")
        elif is_copy(link, target):
            if not same_bytes(root, link, target):
                problems.append(f"missing or stale copy {link}")
        elif is_real(root / link):
            problems.append(f"real file {link}")
        elif not points_at(root, link, target):
            problems.append(f"missing or stale link {link}")

    known = set(links) | set(reals) | {PAGE_MANIFEST}
    for path in sorted(standing_files(root) - known):
        if is_real(root / path) and path.suffix == ".md":
            continue
        if path.suffix == ".png":
            problems.append(f"picture no manifest names {path}")
        else:
            problems.append(f"unexpected {path}")

    page_folders = {PAGES / page["folder"] for page in load_pages(root)}
    for folder in bare_folders(root):
        if folder in page_folders:
            continue
        problems.append(f"missing README {folder / 'README.md'}")
    for page in load_pages(root):
        folder = PAGES / page["folder"]
        if not is_real(root / folder / "README.md"):
            problems.append(f"missing page {folder / 'README.md'}")

    for path, text in sorted(folder_readmes(root).items()):
        if is_real(root / path) and (root / path).read_text(encoding="utf-8") != text:
            problems.append(f"stale {path}, run --apply")

    for path in documents(root):
        folder = path.parent.relative_to(root)
        text = path.read_text(encoding="utf-8")
        if repointed(root, text, folder) != text:
            problems.append(f"{path.relative_to(root)} reaches a file through a link")

    problems += page_problems(root)
    problems += stray_folders(root)
    return problems


def older_pictures(root: Path) -> list[str]:
    """Name each part whose code changed after its picture changed."""
    def last_change(path: Path) -> int:
        try:
            out = subprocess.run(
                ["git", "-C", str(root), "log", "-1", "--format=%ct", "--", path.as_posix()],
                capture_output=True, text=True, check=True,
            ).stdout.strip()
        except (OSError, subprocess.CalledProcessError) as error:
            raise RuntimeError("older pictures need a git repository") from error
        return int(out) if out.isdigit() else 0

    manifest = load_manifest(root)
    parts = manifest.get("components", [])
    found = []
    for gallery, members in gallery_groups(parts).items():
        owner = gallery_owner(members, gallery)
        picture = part_folder(owner) / gallery
        code = APP / owner["file"]
        drawn = last_change(picture)
        changed = last_change(code)
        if drawn and drawn < changed:
            soon = datetime.fromtimestamp(drawn, timezone.utc).strftime("%Y-%m-%d")
            later = datetime.fromtimestamp(changed, timezone.utc).strftime("%Y-%m-%d")
            found.append(f"{picture} drawn {soon}, code changed {later}")
    return sorted(found)


# ───────────────────────────────────────────────────────────────
# 4. REPAIR
# ───────────────────────────────────────────────────────────────


def set_link(root: Path, link: Path, target: Path) -> bool:
    """Make a relative link and say whether something changed. A real file stays."""
    path = root / link
    if points_at(root, link, target) or is_real(path):
        return False
    path.unlink(missing_ok=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.symlink_to(os.path.relpath(target, link.parent))
    return True


def set_copy(root: Path, copy: Path, target: Path) -> bool:
    """Make an equal copy of a picture and say whether something changed."""
    if same_bytes(root, copy, target):
        return False
    path = root / copy
    path.unlink(missing_ok=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes((root / target).read_bytes())
    return True


def file_library_pictures(root: Path, links: dict[Path, Path], reals: set[Path]) -> int:
    """Move a real picture that stands in the library into its design system folder."""
    changed = 0
    for link, target in sorted(links.items()):
        if link.parent != LIBRARY or target not in reals:
            continue
        here = root / target
        there = root / link
        if is_real(here):
            continue
        if is_real(there):
            here.parent.mkdir(parents=True, exist_ok=True)
            if here.is_symlink():
                here.unlink()
            os.replace(there, here)
            changed += 1
    return changed


def apply_links(root: Path) -> int:
    """Make and repair the links and generated folders this script owns."""
    links, reals = layout(root)
    changed = file_library_pictures(root, links, reals)
    for link, target in sorted(links.items()):
        if (root / target).is_file():
            place = set_copy if is_copy(link, target) else set_link
            changed += place(root, link, target)
    known = set(links) | set(reals) | {PAGE_MANIFEST}
    for path in sorted(standing_files(root) - known):
        if (root / path).is_symlink():
            (root / path).unlink()
            changed += 1
    for path, text in sorted(folder_readmes(root).items()):
        here = root / path
        if not is_real(here) or here.read_text(encoding="utf-8") != text:
            here.parent.mkdir(parents=True, exist_ok=True)
            here.write_text(text, encoding="utf-8")
            changed += 1
    return changed


# ───────────────────────────────────────────────────────────────
# 5. ENTRY POINT
# ───────────────────────────────────────────────────────────────


def main(argv: list[str] | None = None) -> int:
    """Run the check or the repair."""
    parser = argparse.ArgumentParser(description="Keep the design system folders.")
    parser.add_argument("--root", default=None, help="Repository root")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Report problems only")
    mode.add_argument("--apply", action="store_true", help="Repair links and generated folders")
    mode.add_argument("--older", action="store_true", help="List pictures older than their code")
    args = parser.parse_args(argv)
    root = Path(args.root).resolve() if args.root else Path(__file__).resolve().parents[6]
    if not (root / MANIFEST).is_file():
        print(f"missing {MANIFEST}")
        return 1
    if args.older:
        try:
            found = older_pictures(root)
        except RuntimeError:
            print("skipped older pictures, this tree is not a git repository")
            return 0
        print(*found, f"older pictures {len(found)}", sep="\n")
        return 0
    if args.apply:
        print(f"changed {apply_links(root)} links")
    problems = link_problems(root)
    for problem in problems:
        print(problem)
    links, reals = layout(root)
    print(f"links {len(links) + len(reals)} issues {len(problems)}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
