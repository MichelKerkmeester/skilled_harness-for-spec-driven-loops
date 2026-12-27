#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# MODULE: Component Pages Tests
# ───────────────────────────────────────────────────────────────
# SPDX-License-Identifier: Apache-2.0
# Adapted from the Skilled Transcriber project.
"""Tests for component-pages.py on an invented tree."""
from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().with_name("component-pages.py")
SPEC = importlib.util.spec_from_file_location("component_pages", SCRIPT)
pages = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(pages)

APP = pages.APP
DS = pages.DS

WIDGET_RS = '''use crate::style::look::Look;

/// Draws the widget on one line.
///
/// More words stand here.
pub fn draw_widget(look: &Look, title: &str) -> Line<'static> {
    let row = look.role(|roles| roles.row);
    let done = look.role(|roles| roles.mark_done);
    let glyph = look.glyph(|glyphs| glyphs.done);
    let last = look.glyph(|glyphs| glyphs.last);
    let label = look.spacing().palette_name;
    let words = "roles.ghost_string";
    // roles.ghost_comment and glyphs.ghost_comment
    Line::from(words)
}

/// Counts the quiet widgets.
pub(crate) fn quiet_widget(count: usize) {
    let _row = count;
}

fn hidden_widget() {}

#[cfg(test)]
mod tests {
    /// A fake function in test code.
    pub fn fake_widget(look: &Look) -> Line<'static> {
        look.role(|roles| roles.row)
    }
}
'''

LOOK_RS = '''pub struct Roles {
    /// The main row words.
    pub row: Role,
    /// The mark of a finished run.
    pub mark_done: Role,
}

pub struct Glyphs {
    /// The sign of a finished run.
    pub done: Glyph,
}

pub struct Spacing {
    /// The columns a palette name takes.
    pub palette_name: usize,
}
'''


def write(path: Path, text: str) -> Path:
    """Write one invented file and return its path."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def marked(*kinds: str) -> str:
    """Build a page body with empty generated blocks."""
    lines = []
    for kind in kinds:
        lines += [f"## {kind}", "", pages.marker(kind, "start"), "WRONG", pages.marker(kind, "end"), ""]
    return "\n".join(lines)


# ───────────────────────────────────────────────────────────────
# 1. INVENTED TREE
# ───────────────────────────────────────────────────────────────


class ComponentPagesTests(unittest.TestCase):
    def setUp(self) -> None:
        holder = tempfile.TemporaryDirectory()
        self.addCleanup(holder.cleanup)
        self.root = Path(holder.name).resolve()
        app = self.root / APP
        ds = self.root / DS
        write(app / "src/components/widget.rs", WIDGET_RS)
        write(app / "src/components/other.rs",
              "use crate::components::widget::draw_widget;\n"
              "/// Draws the other part.\n"
              "pub fn draw_other(look: &Look) -> Line<'static> { draw_widget(look) }\n")
        write(app / "src/screens/main_page.rs",
              "use crate::components::widget::quiet_widget;\n"
              "pub fn show_widget() { quiet_widget(1); }\n")
        write(app / "src/text/helper.rs",
              "use crate::components::widget::draw_widget;\n"
              "pub fn help_widget(look: &Look) { draw_widget(look); }\n")
        write(app / "src/style/look.rs", LOOK_RS)
        parts = [
            {"name": "Widget", "layer": "atoms", "folder": "widget",
             "file": "src/components/widget.rs", "gallery": "widget.png", "states": []},
            {"name": "Other", "layer": "atoms", "folder": "other",
             "file": "src/components/other.rs", "gallery": "other.png", "states": []},
        ]
        tokens = [{"name": "Look words", "layer": "tokens", "folder": "look", "file": "src/style/look.rs"}]
        write(ds / "components.json", json.dumps({"components": parts, "tokens": tokens}))
        write(ds / "pages/pages.json", json.dumps({"pages": [
            {"folder": "main-page", "name": "Main page", "code": ["src/screens/main_page.rs"],
             "screenshots": [{"file": "main.png", "entry": "main", "cols": 80, "rows": 24}]},
        ]}))
        write(ds / "components/README.md", "# Components\n")
        write(ds / "pages/README.md", marked("folder-list"))
        for layer in ("atoms", "molecules", "organisms", "tokens"):
            write(ds / "components" / layer / "README.md", marked("folder-list"))
        for part in parts:
            folder = ds / "components" / part["layer"] / part["folder"]
            write(folder / "README.md", marked("properties", "tokens", "where-used"))
            write(folder / part["gallery"], "picture")
        write(ds / "components/tokens/look/README.md", "# Look words\n")
        write(ds / "pages/main-page/README.md", "# Main page\n")
        write(ds / "pages/main-page/screenshots/main.png", "picture")
        write(ds / "README.md", marked("manifest-list"))

    def run_main(self, mode: str) -> tuple[int, str]:
        """Run the script main on the invented tree and capture its output."""
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            status = pages.main(["--root", str(self.root), mode])
        return status, out.getvalue()

    def test_rust_reader_skips_strings_comments_and_tests(self) -> None:
        original = WIDGET_RS
        masked = pages.mask_test_spans(pages.sanitize(original))
        rows = pages.find_functions(original, masked)
        self.assertEqual([row.name for row in rows], ["draw_widget", "quiet_widget"])
        self.assertEqual(rows[0].takes, ["look: &Look", "title: &str"])
        self.assertEqual(rows[0].gives, "Line<'static>")
        self.assertEqual(rows[0].meaning, "Draws the widget on one line.")
        self.assertEqual(rows[1].gives, "-")
        known = {"roles": {"row", "mark_done"}, "glyphs": {"done"}, "spacing": {"palette_name"}}
        self.assertEqual(pages.find_tokens(masked, known), [
            ("roles", "row"), ("roles", "mark_done"), ("glyphs", "done"), ("spacing", "palette_name"),
        ])

    def test_tokens_without_export_use_look_meanings(self) -> None:
        fallback = pages.look_meanings(self.root)
        known = {"roles": {"row", "mark_done"}, "glyphs": {"done"}, "spacing": {"palette_name"}}
        masked = pages.mask_test_spans(pages.sanitize(WIDGET_RS))
        body = pages.render_tokens(pages.find_tokens(masked, known), {}, fallback)
        self.assertIn("| `roles.row` | - | The main row words. |", body)
        self.assertIn("| `spacing.palette_name` | - | The columns a palette name takes. |", body)

    def test_tokens_with_export_use_export_values(self) -> None:
        export = {
            ("roles", "row"): {"meaning": "Export row meaning.", "ink": "text", "weight": "bold"},
            ("glyphs", "done"): {"meaning": "Export done meaning.", "sign": "✓", "ascii": "+", "nerd": None},
            ("spacing", "palette_name"): {"meaning": "Export width meaning.", "value": 9},
        }
        fallback = {("roles", "row"): "Fallback row meaning."}
        body = pages.render_tokens([("roles", "row"), ("glyphs", "done"), ("spacing", "palette_name")], export, fallback)
        self.assertIn("| `roles.row` | `text, bold` | Export row meaning. |", body)
        self.assertIn("`✓ / +`", body)
        self.assertIn("| `spacing.palette_name` | `9` | Export width meaning. |", body)

    def test_apply_then_check_is_clean(self) -> None:
        status, _out = self.run_main("--apply")
        self.assertEqual(status, 0)
        widget = (self.root / DS / "components/atoms/widget/README.md").read_text()
        self.assertIn("| `draw_widget` |", widget)
        self.assertIn("### Pages", widget)
        self.assertIn("[Main page]", widget)
        self.assertIn("### Parts", widget)
        self.assertIn("[Other]", widget)
        self.assertIn("### Other files", widget)
        self.assertIn("`src/text/helper.rs`", widget)
        layer = (self.root / DS / "components/atoms/README.md").read_text()
        self.assertIn("[`widget`](widget/README.md)", layer)
        page_list = (self.root / DS / "pages/README.md").read_text()
        self.assertIn("- [Main page](main-page/README.md)", page_list)
        front = (self.root / DS / "README.md").read_text()
        self.assertIn("[Widget](components/atoms/widget/README.md)", front)
        status, out = self.run_main("--check")
        self.assertEqual(status, 0)
        self.assertEqual(out.count("issues 0"), 2)

    def test_state_pictures_block_and_missing_picture(self) -> None:
        ds = self.root / DS
        data = json.loads((ds / "components.json").read_text())
        data["components"][0]["states"] = ["done", "a work, in progress"]
        write(ds / "components.json", json.dumps(data))
        folder = ds / "components/atoms/widget"
        write(folder / "states/done.png", "picture")
        write(folder / "states/a-work-in-progress.png", "picture")
        write(folder / "README.md",
              "# Widget\n\n## States\n\n| State | What changes |\n|---|---|\n"
              "| `done` | A check sign |\n| `a work, in progress` | More words |\n\n"
              + marked("properties", "tokens", "where-used"))
        self.assertEqual(pages.slug_of("Box Done!"), "box-done")
        self.assertEqual(pages.slug_of("--a  b--"), "a-b")
        status, _out = self.run_main("--apply")
        self.assertEqual(status, 0)
        status, _out = self.run_main("--apply")
        self.assertEqual(status, 0)
        widget = (folder / "README.md").read_text()
        self.assertEqual(widget.count(pages.marker("state-pictures", "start")), 1)
        table_end = widget.index("| `a work, in progress` | More words |")
        block = widget.index(pages.marker("state-pictures", "start"))
        self.assertLess(table_end, block)
        self.assertLess(widget.index(pages.marker("state-pictures", "end")), widget.index("## properties"))
        self.assertIn("### Each state", widget)
        self.assertIn("**done**\n\n![done](states/done.png)", widget)
        self.assertIn("**a work, in progress**\n\n![a work, in progress](states/a-work-in-progress.png)", widget)
        self.assertLess(widget.index("**done**"), widget.index("**a work, in progress**"))
        self.assertEqual(self.run_main("--check")[0], 0)
        (folder / "states/done.png").unlink()
        status, out = self.run_main("--check")
        self.assertEqual(status, 1)
        self.assertIn("missing state picture", out)
        self.assertIn("states/done.png", out)
        self.assertIn("widget", out)
        self.assertIn("state done", out)

    def test_file_of_two_pages_proves_no_page(self) -> None:
        ds = self.root / DS
        listed = {"code": ["src/screens/main_page.rs"], "screenshots": []}
        write(ds / "pages/pages.json", json.dumps({"pages": [
            {"folder": "main-page", "name": "Main page", **listed},
            {"folder": "side-page", "name": "Side page", **listed},
        ]}))
        write(ds / "pages/side-page/README.md",
              "# Side page\n\nBuilt from [Widget](../../components/atoms/widget/README.md).\n")
        self.run_main("--apply")
        widget = (ds / "components/atoms/widget/README.md").read_text()
        self.assertIn("- [Side page](../../../pages/side-page/README.md)\n", widget)
        self.assertNotIn("[Main page]", widget)
        self.assertIn("- Main page screen: `src/screens/main_page.rs`", widget)

    def test_token_export_file_fills_values_on_next_apply(self) -> None:
        self.assertEqual(self.run_main("--apply")[0], 0)
        export = {
            "description": "invented",
            "inks": [], "glyphs": [{"name": "done", "meaning": "Export done meaning.", "sign": "✓", "ascii": "+", "nerd": None}],
            "roles": [{"name": "row", "meaning": "Export row meaning.", "ink": "text", "weight": None}],
            "spacing": [{"name": "palette_name", "meaning": "Export width meaning.", "value": 9}],
            "metrics": [],
        }
        write(self.root / DS / "tokens/tokens.json", json.dumps(export))
        self.assertEqual(self.run_main("--apply")[0], 0)
        widget = (self.root / DS / "components/atoms/widget/README.md").read_text()
        self.assertIn("Export row meaning.", widget)
        self.assertIn("`text`", widget)
        self.assertEqual(self.run_main("--check")[0], 0)

    def test_stale_and_missing_front_are_named(self) -> None:
        self.assertEqual(self.run_main("--apply")[0], 0)
        widget_path = self.root / DS / "components/atoms/widget/README.md"
        widget_path.write_text(widget_path.read_text().replace("Draws the widget on one line.", "Wrong words."))
        status, out = self.run_main("--check")
        self.assertEqual(status, 1)
        self.assertIn("stale", out)
        (self.root / DS / "README.md").unlink()
        status, out = self.run_main("--check")
        self.assertEqual(status, 1)
        self.assertEqual(out.count(f"missing {DS.as_posix()}/README.md"), 1)


if __name__ == "__main__":
    unittest.main()
