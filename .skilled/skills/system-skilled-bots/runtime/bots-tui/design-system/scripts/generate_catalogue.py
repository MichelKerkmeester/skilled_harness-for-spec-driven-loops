#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# COMPONENT: Generate catalogue
# ───────────────────────────────────────────────────────────────
"""
Write the HTML catalogue of the bots terminal app design system.

Usage: generate_catalogue.py [--check]
The catalogue comes whole from the three manifest files. With `--check` it
writes nothing and exits 1 when the file differs. It needs only the standard
library.
"""
from __future__ import annotations

import argparse
import html
import json
import re
import struct
import sys
from pathlib import Path

# ───────────────────────────────────────────────────────────────
# 1. CONFIGURATION
# ───────────────────────────────────────────────────────────────

ROOT = Path(__file__).resolve().parents[1]
GUIDES = [
    ("Brand", "brand.md", "What name the app shows and where it shows it"),
    ("Constraints", "constraints.md", "What a terminal allows and what breaks first"),
    ("Controls", "controls.md", "Which part fits a need and how keys and the pointer act"),
    ("Icons", "icons.md", "Which sign to pick for a state or a mark"),
    ("Sizes and widths", "sizes-and-widths.md", "Which widths and heights change the drawing"),
    ("Tokens", "tokens.md", "Which value to use for a colour or a size"),
    ("Visual language", "visual-language.md", "What gives a screen its order and its emphasis"),
]
WORDS_CLASS = ' class="words"'
CSS = """
:root{--bg:#221f1e;--raised:#332f2d;--text:#f0f0f0;--dim:#a1a09f;--border:#3f3f46;--accent:#a5d5fe}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.5}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
a{color:var(--accent)} a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.cover{padding:48px 20px;text-align:center;border-bottom:1px solid var(--border)}
.cover h1{font-size:2.2rem;margin:0 0 8px} .cover p{margin:0;color:var(--dim)}
.layout{display:grid;grid-template-columns:220px minmax(0,1fr);gap:32px;max-width:1600px;margin:0 auto;padding:0 20px 48px}
.contents{position:sticky;top:0;align-self:start;padding:24px 0;background:var(--bg)}
.contents ol{margin:0;padding-left:20px} .contents li{margin:6px 0}
main{min-width:0} section{padding:32px 0 0}
h2{font-size:1.6rem;margin:0 0 16px} h2 .num{color:var(--accent)}
h3{font-size:1.2rem;margin:24px 0 12px} h4{font-size:1rem;margin:20px 0 8px} p{margin:8px 0}
.swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(200px,100%),1fr));gap:12px}
.swatch{border:1px solid var(--border)} .swatch .block{height:56px;border-bottom:1px solid var(--border)}
.swatch .info{padding:10px 12px} .swatch .info p{color:var(--dim)}
.table-box{overflow-x:auto} table{border-collapse:collapse;width:100%}
th,td{border:1px solid var(--border);padding:8px 10px;text-align:left;vertical-align:top}
th{background:var(--raised)} .sign{font-size:1.4rem} th.words{min-width:14rem}
img{max-width:100%;height:auto;display:block} img.thumb{width:180px}
.thumbs{display:flex;flex-wrap:wrap;gap:12px;margin-top:12px}
.part,.page{border-top:1px solid var(--border);padding-top:16px;margin-top:16px}
@media (max-width:899px){.layout{grid-template-columns:minmax(0,1fr)}.contents{position:static}}
""".strip()

# ───────────────────────────────────────────────────────────────
# 2. HELPERS
# ───────────────────────────────────────────────────────────────

def esc(value: object) -> str:
    """One value as escaped HTML text or as an escaped attribute."""
    return html.escape(str(value), quote=True)


def prose(value: object) -> str:
    """One sentence as escaped HTML text with its backtick words as code."""
    return re.sub(r"`([^`]+)`", r"<code>\1</code>", esc(value))


def load_json(path: Path) -> object:
    """The JSON value of one file."""
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise ValueError(f"{path.name} did not read as JSON: {error}") from error


def png_size(path: Path) -> tuple[int, int]:
    """The width and height in pixels from the header of one PNG file."""
    data = path.read_bytes()[:24]
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError(f"picture has no PNG header: {path.name}")
    return struct.unpack(">II", data[16:24])


def img_tag(root: Path, relative: str, alt: str, css_class: str = "") -> str:
    """One lazy picture tag with the real size from the PNG header."""
    width, height = png_size(root / relative)
    cls = f' class="{esc(css_class)}"' if css_class else ""
    return f'<img src="{esc(relative)}" width="{width}" height="{height}" alt="{esc(alt)}" loading="lazy"{cls}>'


def table(headers: list[str], rows: list[list[str]]) -> list[str]:
    """One table in its own scrolling box. Cells arrive ready for HTML."""
    # The column of sentences keeps a readable width, so a narrow window scrolls the table instead.
    head = "".join(f'<th scope="col"{WORDS_CLASS if h == "Meaning" else ""}>{esc(h)}</th>' for h in headers)
    body = ["<tr>" + "".join(f"<td>{c}</td>" for c in row) + "</tr>" for row in rows]
    return ['<div class="table-box">', "<table>", f"<thead><tr>{head}</tr></thead>", "<tbody>", *body, "</tbody>", "</table>", "</div>"]


def role_style(role: dict, inks: dict[str, dict]) -> str:
    """The inline style that draws a role sample in its ink and weight."""
    parts: list[str] = []
    rgb = inks.get(str(role.get("ink") or ""), {}).get("rgb")
    if rgb:
        parts.append(f"color:{rgb}")
    weight = str(role.get("weight") or "")
    if "reversed" in weight:
        parts += ["background:#f0f0f0", "color:#221f1e"]
    for word, style in (("bold", "font-weight:bold"), ("italic", "font-style:italic"), ("underline", "text-decoration:underline")):
        if word in weight:
            parts.append(style)
    return ";".join(parts)


# ───────────────────────────────────────────────────────────────
# 3. BUILDERS
# ───────────────────────────────────────────────────────────────

def inks_section(tokens: dict, lines: list[str]) -> None:
    """Section 1: every ink as a swatch with its values."""
    lines += ['<section id="inks">', '<h2><span class="num">1.</span> Inks</h2>', '<div class="swatches">']
    for ink in tokens["inks"]:
        style = f' style="background:{esc(ink["rgb"])}"' if ink.get("rgb") else ""
        lines.append('<div class="swatch">')
        lines.append(f'<div class="block"{style}></div><div class="info">')
        lines.append(f"<p><code>{esc(ink['name'])}</code></p><p>{prose(ink['meaning'])}</p>")
        lines.append(f"<ul><li>Hex: {esc(ink.get('rgb') or 'default')}</li>")
        lines.append(f"<li>256: {esc(ink['c256'] if ink.get('c256') is not None else 'default')}</li>")
        lines.append(f"<li>16: {esc(ink['c16'])}</li></ul></div></div>")
    lines += ["</div>", "</section>"]


def roles_section(tokens: dict, lines: list[str]) -> None:
    """Section 2: every role drawn in its ink and weight."""
    inks = {str(i["name"]): i for i in tokens["inks"]}
    lines += ['<section id="roles">', '<h2><span class="num">2.</span> Roles</h2>']
    rows = []
    for role in tokens["roles"]:
        style = role_style(role, inks)
        attr = f' style="{esc(style)}"' if style else ""
        sample = f"<span{attr}>{esc(role['name'])}</span>"
        rows.append([f"<code>{esc(role['name'])}</code>", sample, prose(role["meaning"]), esc(role.get("ink") or "none"), esc(role.get("weight") or "regular")])
    lines += table(["Name", "Sample", "Meaning", "Ink", "Weight"], rows)
    lines.append("</section>")


def glyphs_section(tokens: dict, lines: list[str]) -> None:
    """Section 3: every glyph with its ASCII stand-in."""
    lines += ['<section id="glyphs">', '<h2><span class="num">3.</span> Glyphs</h2>']
    rows = [[f"<code>{esc(g['name'])}</code>", f'<span class="sign">{esc(g["sign"])}</span>', f"<code>{esc(g['ascii'])}</code>", esc(g["nerd"] or "none"), prose(g["meaning"])] for g in tokens["glyphs"]]
    lines += table(["Name", "Sign", "ASCII stand-in", "Nerd Font", "Meaning"], rows)
    lines.append("</section>")


def sizes_section(tokens: dict, lines: list[str]) -> None:
    """Section 4: spacing values and metric values."""
    lines += ['<section id="sizes">', '<h2><span class="num">4.</span> Spacing and metrics</h2>', "<h3>Spacing</h3>"]
    for title, key in (("Spacing", "spacing"), ("Metrics", "metrics")):
        if key == "metrics":
            lines.append("<h3>Metrics</h3>")
        rows = [[f"<code>{esc(v['name'])}</code>", prose(v["meaning"]), esc(v["value"])] for v in tokens[key]]
        lines += table(["Name", "Meaning", "Value"], rows)
    lines.append("</section>")


def parts_section(root: Path, components: list[dict], lines: list[str]) -> None:
    """Section 5: every part by layer. Key fit shows a line and no picture."""
    by_folder = {str(c["folder"]): c for c in components}
    lines += ['<section id="parts">', '<h2><span class="num">5.</span> Parts</h2>']
    for layer in dict.fromkeys(str(c["layer"]) for c in components):
        lines.append(f"<h3>{esc(layer.capitalize())}</h3>")
        for comp in [c for c in components if str(c["layer"]) == layer]:
            folder, gallery = str(comp["folder"]), str(comp["gallery"])
            readme = f"components/{layer}/{folder}/README.md"
            lines.append(f'<article class="part" id="part-{esc(folder)}"><h4>{esc(comp["name"])}</h4>')
            shown = by_folder.get(Path(gallery).stem)
            shown_link = ""
            if shown is not None:
                shown_path = f"components/{shown['layer']}/{shown['folder']}/README.md"
                shown_link = f'<a href="{esc(shown_path)}">{esc(shown["name"])}</a>'
            if folder == "key-fit":
                lines.append(f"<p>This part draws nothing by itself. {shown_link} shows it.</p>" if shown_link else "<p>This part draws nothing by itself.</p>")
            else:
                lines.append(img_tag(root, f"components/{layer}/{folder}/{gallery}", f"{comp['name']} picture"))
                states = [str(s) for s in comp.get("states") or []]
                if states:
                    lines.append(f"<p>States: {', '.join(esc(s) for s in states)}.</p>")
                elif shown_link:
                    lines.append(f"<p>No drawn states. The picture is from {shown_link}.</p>")
                else:
                    lines.append("<p>No drawn states.</p>")
            lines.append(f'<p><a href="{esc(readme)}">{esc(comp["name"])} README</a></p></article>')
    lines.append("</section>")


def pages_section(root: Path, pages: list[dict], lines: list[str]) -> None:
    """Section 6: every page with its main picture and other pictures small."""
    lines += ['<section id="pages">', '<h2><span class="num">6.</span> Pages</h2>']
    for page in pages:
        folder, shots = str(page["folder"]), page["screenshots"]
        if not shots:
            raise ValueError(f"page has no screenshot: {folder}")
        lines.append(f'<article class="page" id="page-{esc(folder)}"><h3>{esc(page["name"])}</h3>')
        lines.append(img_tag(root, f"pages/{folder}/screenshots/{shots[0]['file']}", f"{page['name']} main picture"))
        lines.append(f'<p><a href="pages/{esc(folder)}/README.md">{esc(page["name"])} README</a></p>')
        if len(shots) > 1:
            lines.append('<div class="thumbs">')
            for shot in shots[1:]:
                name = str(shot["file"])
                path = f"pages/{folder}/screenshots/{name}"
                picture = img_tag(root, path, f"{page['name']} picture {Path(name).stem}", "thumb")
                lines.append(f'<a href="{esc(path)}">{picture}</a>')
            lines.append("</div>")
        lines.append("</article>")
    lines.append("</section>")


def build_html(root: Path) -> str:
    """The whole catalogue text for the design system folder at root."""
    components_data = load_json(root / "components.json")
    pages_data = load_json(root / "pages/pages.json")
    tokens = load_json(root / "tokens/tokens.json")
    if not all(isinstance(d, dict) for d in (components_data, pages_data, tokens)):
        raise ValueError("a manifest file holds no object")
    components, pages = components_data["components"], pages_data["pages"]
    if not isinstance(components, list) or not isinstance(pages, list):
        raise ValueError("a manifest holds no list")
    for key in ("inks", "roles", "glyphs", "spacing", "metrics"):
        if not isinstance(tokens.get(key), list):
            raise ValueError(f"tokens hold no {key} list")
    lines = ["<!DOCTYPE html>", '<html lang="en">', "<head>", '<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">', "<title>Bots terminal app design system</title>", "<style>", CSS, "</style>", "</head>", "<body>"]
    lines += ['<header class="cover" id="top">', "<h1>Bots terminal app</h1>", "<p>Every colour, part and page of the bots terminal app.</p>", "</header>", '<div class="layout">', '<nav class="contents" aria-label="Contents">', "<ol>"]
    lines += ['<li><a href="#inks">Inks</a></li>', '<li><a href="#roles">Roles</a></li>', '<li><a href="#glyphs">Glyphs</a></li>', '<li><a href="#sizes">Spacing and metrics</a></li>', '<li><a href="#parts">Parts</a></li>', '<li><a href="#pages">Pages</a></li>', '<li><a href="#guides">Guides</a></li>', "</ol>", "</nav>", "<main>"]
    inks_section(tokens, lines)
    roles_section(tokens, lines)
    glyphs_section(tokens, lines)
    sizes_section(tokens, lines)
    parts_section(root, components, lines)
    pages_section(root, pages, lines)
    rows = [[f'<a href="guides/{esc(f)}">{esc(t)}</a>', esc(q)] for t, f, q in GUIDES]
    lines += ['<section id="guides">', '<h2><span class="num">7.</span> Guides</h2>']
    lines += table(["Guide", "It answers"], rows)
    lines += ["</section>", "</main>", "</div>", "</body>", "</html>"]
    return "\n".join(lines) + "\n"


# ───────────────────────────────────────────────────────────────
# 4. MAIN
# ───────────────────────────────────────────────────────────────

def main(argv: list[str] | None = None) -> int:
    """Write the catalogue or only check it with `--check`."""
    parser = argparse.ArgumentParser(description="Write the HTML catalogue of the design system.")
    parser.add_argument("--check", action="store_true", help="write nothing and fail when the file differs")
    args = parser.parse_args(argv)
    try:
        wanted = build_html(ROOT)
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"generate_catalogue: {error}", file=sys.stderr)
        return 2
    output = ROOT / "design-system.html"
    if args.check:
        found = output.read_text(encoding="utf-8") if output.exists() else None
        if found != wanted:
            print("design-system.html differs", file=sys.stderr)
            return 1
        print("design-system.html is current")
        return 0
    output.write_text(wanted, encoding="utf-8")
    print("Wrote design-system.html")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
