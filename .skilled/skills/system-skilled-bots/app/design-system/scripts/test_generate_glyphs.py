#!/usr/bin/env python3
"""Tests for the glyph list the design-system script writes."""

import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "generate_glyphs.py"
spec = importlib.util.spec_from_file_location("generate_glyphs", SCRIPT)
glyphs_script = importlib.util.module_from_spec(spec)
spec.loader.exec_module(glyphs_script)

GLYPHS = [
    {
        "name": "needs_you",
        "meaning": "A run waiting for an answer.",
        "sign": "?",
        "ascii": "!",
        "nerd": None,
    },
    {
        "name": "divider",
        "meaning": "The column between two panes.",
        "sign": "│",
        "ascii": "|",
        "nerd": "\uf105",
    },
]


class GlyphListTest(unittest.TestCase):
    def test_json_text_keeps_each_field(self):
        data = json.loads(glyphs_script.glyphs_json_text(GLYPHS))
        self.assertEqual(data["glyphs"], GLYPHS)
        self.assertIsNone(data["glyphs"][0]["nerd"])

    def test_block_escapes_a_pipe_and_names_each_glyph(self):
        block = glyphs_script.block_text(GLYPHS)
        self.assertIn("| `needs_you` | `?` | `!` |  | A run waiting for an answer. |", block)
        self.assertIn("\\|", block)
        self.assertIn("\uf105", block)

    def test_with_block_keeps_text_outside_the_markers(self):
        readme = "# Icons\n\nHand words.\n" + glyphs_script.START + "\nold\n" + glyphs_script.END + "\nTail.\n"
        out = glyphs_script.with_block(readme, GLYPHS)
        self.assertIn("Hand words.", out)
        self.assertIn("Tail.", out)
        self.assertNotIn("old", out)
        self.assertEqual(out, glyphs_script.with_block(out, GLYPHS))

    def test_check_fails_then_passes_after_a_write(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            tokens = root / "tokens.json"
            tokens.write_text(json.dumps({"glyphs": GLYPHS}), encoding="utf-8")
            icons = root / "icons"
            readme = icons / "README.md"
            glyphs_json = icons / "glyphs.json"
            saved = (
                glyphs_script.TOKENS,
                glyphs_script.ICONS,
                glyphs_script.README,
                glyphs_script.GLYPHS_JSON,
            )
            glyphs_script.TOKENS = tokens
            glyphs_script.ICONS = icons
            glyphs_script.README = readme
            glyphs_script.GLYPHS_JSON = glyphs_json
            try:
                self.assertEqual(glyphs_script.main(["--check"]), 1)
                self.assertEqual(glyphs_script.main([]), 0)
                self.assertTrue(readme.exists())
                self.assertEqual(json.loads(glyphs_json.read_text(encoding="utf-8"))["glyphs"], GLYPHS)
                self.assertEqual(glyphs_script.main(["--check"]), 0)
                glyphs_json.write_text("{}\n", encoding="utf-8")
                self.assertEqual(glyphs_script.main(["--check"]), 1)
            finally:
                (
                    glyphs_script.TOKENS,
                    glyphs_script.ICONS,
                    glyphs_script.README,
                    glyphs_script.GLYPHS_JSON,
                ) = saved


if __name__ == "__main__":
    unittest.main()
