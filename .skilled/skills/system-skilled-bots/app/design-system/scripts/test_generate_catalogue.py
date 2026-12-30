#!/usr/bin/env python3
"""Tests for the HTML catalogue the design-system script writes."""

from __future__ import annotations

import importlib.util
import json
import struct
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "generate_catalogue.py"
spec = importlib.util.spec_from_file_location("generate_catalogue", SCRIPT)
catalogue = importlib.util.module_from_spec(spec)
spec.loader.exec_module(catalogue)

REAL_ROOT = Path(__file__).resolve().parents[1]


def write_png(path: Path, width: int, height: int) -> None:
    """One tiny PNG header with the size the tests check."""
    path.parent.mkdir(parents=True, exist_ok=True)
    data = b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", width, height) + b"\x08\x02\x00\x00\x00"
    path.write_bytes(data)


class PageParser(HTMLParser):
    """Headings and picture tags and links of one parsed page."""

    def __init__(self) -> None:
        super().__init__()
        self.headings: list[int] = []
        self.images: list[dict[str, str]] = []
        self.links: list[str] = []
        self.ids: set[str] = set()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = {k: (v or "") for k, v in attrs}
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.headings.append(int(tag[1]))
        if tag == "img":
            self.images.append(values)
        if "href" in values:
            self.links.append(values["href"])
        if values.get("id"):
            self.ids.add(values["id"])


def parse_html(text: str) -> PageParser:
    parser = PageParser()
    parser.feed(text)
    return parser


def write_fixture(root: Path) -> Path:
    """One small design system folder. Its pictures are tiny PNG headers."""
    write_png(root / "components/atoms/alpha/alpha.png", 30, 12)
    write_png(root / "components/organisms/footer-keys/footer-keys.png", 40, 9)
    write_png(root / "pages/main/screenshots/main.png", 50, 20)
    write_png(root / "pages/main/screenshots/other.png", 60, 22)
    for _title, file_name, _question in catalogue.GUIDES:
        guide = root / "guides" / file_name
        guide.parent.mkdir(parents=True, exist_ok=True)
        guide.write_text("# Guide\n", encoding="utf-8")
    components = {"components": [
        {"name": "Alpha", "layer": "atoms", "folder": "alpha", "gallery": "alpha.png", "states": ["one", "two <x>"]},
        {"name": "Key fit", "layer": "atoms", "folder": "key-fit", "gallery": "footer-keys.png", "states": []},
        {"name": "Footer keys", "layer": "organisms", "folder": "footer-keys", "gallery": "footer-keys.png", "states": ["whole"]},
    ]}
    pages = {"pages": [{"folder": "main", "name": "Main page", "code": [], "screenshots": [
        {"file": "main.png", "entry": "main", "cols": 10, "rows": 5},
        {"file": "other.png", "entry": "other", "cols": 10, "rows": 5},
    ]}]}
    tokens = {
        "inks": [
            {"name": "text", "meaning": "Words <b>& more.", "rgb": "#f0f0f0", "c256": 255, "c16": "DEFAULT"},
            {"name": "unknown", "meaning": "No ink.", "rgb": None, "c256": None, "c16": "DEFAULT"},
        ],
        "roles": [{"name": "title", "meaning": "A title.", "ink": "text", "weight": "bold"}],
        "glyphs": [{"name": "divider", "meaning": "A column.", "sign": "|", "ascii": "|", "nerd": None}],
        "spacing": [{"name": "gap", "meaning": "A gap.", "value": 3}],
        "metrics": [{"name": "MIN_COLS", "meaning": "The floor.", "value": 24}],
    }
    (root / "components.json").write_text(json.dumps(components), encoding="utf-8")
    (root / "pages").mkdir(parents=True, exist_ok=True)
    (root / "pages/pages.json").write_text(json.dumps(pages), encoding="utf-8")
    (root / "tokens").mkdir(parents=True, exist_ok=True)
    (root / "tokens/tokens.json").write_text(json.dumps(tokens), encoding="utf-8")
    return root / "components/organisms/footer-keys/footer-keys.png"


class CatalogueTest(unittest.TestCase):
    def setUp(self) -> None:
        self.saved_root = catalogue.ROOT
        self.folder = tempfile.TemporaryDirectory()
        self.root = Path(self.folder.name)
        self.shared_picture = write_fixture(self.root)
        catalogue.ROOT = self.root

    def tearDown(self) -> None:
        catalogue.ROOT = self.saved_root
        self.folder.cleanup()

    def test_write_then_check_passes_and_a_tampered_file_fails(self) -> None:
        output = self.root / "design-system.html"
        self.assertEqual(catalogue.main(["--check"]), 1)
        self.assertFalse(output.exists())
        self.assertEqual(catalogue.main([]), 0)
        self.assertEqual(catalogue.main(["--check"]), 0)
        output.write_text("tampered\n", encoding="utf-8")
        self.assertEqual(catalogue.main(["--check"]), 1)
        self.assertEqual(output.read_text(encoding="utf-8"), "tampered\n")

    def test_values_are_escaped_and_roles_use_ink_and_weight(self) -> None:
        html_text = catalogue.build_html(self.root)
        self.assertIn("Words &lt;b&gt;&amp; more.", html_text)
        self.assertNotIn("Words <b>", html_text)
        self.assertIn("two &lt;x&gt;", html_text)
        self.assertIn("color:#f0f0f0", html_text)
        self.assertIn("font-weight:bold", html_text)
        self.assertIn("default", html_text)

    def test_key_fit_has_a_line_and_no_picture(self) -> None:
        html_text = catalogue.build_html(self.root)
        segment = html_text.split('id="part-key-fit"', 1)[1].split("</article>", 1)[0]
        self.assertIn("Footer keys", segment)
        self.assertIn("draws nothing by itself", segment)
        self.assertNotIn("<img", segment)

    def test_missing_picture_fails_the_write(self) -> None:
        self.root.joinpath("components/atoms/alpha/alpha.png").unlink()
        self.assertEqual(catalogue.main([]), 2)
        self.assertFalse((self.root / "design-system.html").exists())

    def test_images_carry_header_size_alt_and_lazy_and_headings_are_in_order(self) -> None:
        parser = parse_html(catalogue.build_html(self.root))
        self.assertEqual(parser.headings[0], 1)
        for before, after in zip(parser.headings, parser.headings[1:]):
            self.assertLessEqual(after, before + 1)
        by_src = {img["src"]: img for img in parser.images}
        self.assertEqual((by_src["components/atoms/alpha/alpha.png"]["width"], by_src["components/atoms/alpha/alpha.png"]["height"]), ("30", "12"))
        self.assertEqual((by_src["pages/main/screenshots/main.png"]["width"], by_src["pages/main/screenshots/main.png"]["height"]), ("50", "20"))
        for img in parser.images:
            self.assertTrue(img.get("alt"))
            self.assertEqual(img.get("loading"), "lazy")


class RealCatalogueTest(unittest.TestCase):
    def test_every_manifest_entry_stands_and_file_links_lead_to_files(self) -> None:
        html_text = catalogue.build_html(REAL_ROOT)
        self.assertEqual(html_text, (REAL_ROOT / "design-system.html").read_text(encoding="utf-8"))
        components = json.loads((REAL_ROOT / "components.json").read_text(encoding="utf-8"))["components"]
        pages = json.loads((REAL_ROOT / "pages/pages.json").read_text(encoding="utf-8"))["pages"]
        self.assertEqual(len(components), 34)
        self.assertEqual(len(pages), 13)
        for comp in components:
            self.assertIn(comp["name"], html_text)
        for page in pages:
            self.assertIn(page["name"], html_text)
        self.assertNotIn(str(REAL_ROOT), html_text)
        parser = parse_html(html_text)
        for link in parser.links:
            if link.startswith("#"):
                self.assertIn(link[1:], parser.ids)
            elif link.endswith("README.md"):
                continue
            else:
                self.assertTrue((REAL_ROOT / link).exists(), link)
        for img in parser.images:
            src = img["src"]
            self.assertTrue((REAL_ROOT / src).exists(), src)
            width, height = catalogue.png_size(REAL_ROOT / src)
            self.assertEqual((int(img["width"]), int(img["height"])), (width, height))
            self.assertTrue(img.get("alt"))
            self.assertEqual(img.get("loading"), "lazy")


if __name__ == "__main__":
    unittest.main()
