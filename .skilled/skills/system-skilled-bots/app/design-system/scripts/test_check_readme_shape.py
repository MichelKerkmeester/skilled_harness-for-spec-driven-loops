#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# MODULE: README Shape Check Tests
# ───────────────────────────────────────────────────────────────
# SPDX-License-Identifier: Apache-2.0
# Adapted from the Skilled Transcriber project.
"""Tests for check-readme-shape.py on invented documents."""
from __future__ import annotations

import importlib.util
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().with_name("check-readme-shape.py")
SPEC = importlib.util.spec_from_file_location("check_readme_shape", SCRIPT)
shape = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(shape)

PART = """# Widget

One widget for tests.

![Widget gallery](./widget.png)

| Fact | Value |
|---|---|
| Layer | Atom |

## When to use it

- Use it on a row.

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Sign | One sign | No |

## States

| State | What changes |
|---|---|
| `done` | A check sign |

<!-- component-pages:state-pictures:start -->
### Each state

**done**

![done](states/done.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

- It draws one sign.

### Looks by terminal

- Mono keeps the sign.

## Keyboard and mouse

### Keyboard

- None.

### Mouse

- None.

## Properties

<!-- component-pages:properties:start -->
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
<!-- component-pages:where-used:end -->
"""

PAGE = """# Main page

The main page for tests.

![Main page](./screenshots/main.png)

| Fact | Value |
|---|---|
| Opens from | A key |

## What you can do

- Read the rows.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Top | The rows | Parts |

## Terminal width

| Width | What changes |
|---|---|
| Under 60 columns | Words wrap |

## States

| State | What shows | Picture |
|---|---|---|
| Empty | One line | [View](./screenshots/main.png) |

## Change this page

- Words: a guide
"""


# ───────────────────────────────────────────────────────────────
# 1. SHAPE TESTS
# ───────────────────────────────────────────────────────────────


class ShapeTests(unittest.TestCase):
    def faults(self, text: str, form: str = "part", has_states: bool | None = None) -> str:
        """Join the fault words of one invented document."""
        return "\n".join(fault for _line, fault in shape.shape_faults(text, form, has_states))

    def test_clean_part_and_page(self) -> None:
        self.assertEqual(self.faults(PART), "")
        self.assertEqual(self.faults(PAGE, "page"), "")

    def test_required_sections_and_names(self) -> None:
        self.assertIn("Behaviour is missing", self.faults(PART.replace("## Behaviour", "## Looks")))
        self.assertIn("Keyboard and mouse is missing",
                      self.faults(PART.replace("## Keyboard and mouse", "## Keyboard and VoiceOver")))
        self.assertIn("Looks is not in the template", self.faults(PART.replace("## Behaviour", "## Looks")))

    def test_order_picture_and_limits(self) -> None:
        swapped = PART.replace("## Anatomy", "## X").replace("## States", "## Anatomy").replace("## X", "## States")
        self.assertIn("another order", self.faults(swapped))
        self.assertIn("no picture", self.faults(PART.replace("![Widget", "[Widget")))
        long_sentence = "This sentence goes on " + "and on " * 12 + "until nobody reads it."
        self.assertIn("sentence has", self.faults(PART.replace("## Anatomy\n", f"## Anatomy\n\n{long_sentence}\n")))
        self.assertIn("semicolon or em dash", self.faults(PART.replace("## Anatomy\n", "## Anatomy\n\nIt opens; it closes.\n")))
        self.assertIn("more than 8 bullets", self.faults(PART.replace("## Anatomy\n", "## Anatomy\n\n" + "- One fact.\n" * 9)))

    def test_generated_blocks_are_not_measured(self) -> None:
        long_row = "| " + "word " * 60 + "|"
        marker = "<!-- component-pages:tokens:start -->"
        self.assertEqual(self.faults(PART.replace(marker, f"{marker}\n{long_row}")), "")
        self.assertEqual(self.faults(PART.replace("**done**", "**done** " + "word " * 60)), "")

    def test_state_pictures_block_is_required_for_a_part_with_states(self) -> None:
        kept: list[str] = []
        skipping = False
        for line in PART.splitlines():
            if line == "<!-- component-pages:state-pictures:start -->":
                skipping = True
            if not skipping:
                kept.append(line)
            if line == "<!-- component-pages:state-pictures:end -->":
                skipping = False
        without_block = "\n".join(kept) + "\n"
        self.assertIn("state-pictures block is missing", self.faults(without_block))
        self.assertNotIn("state-pictures block is missing", self.faults(PART))
        no_state_rows = without_block.replace("| `done` | A check sign |", "- None.")
        self.assertNotIn("state-pictures block is missing", self.faults(no_state_rows))
        self.assertIn("state-pictures block is missing", self.faults(no_state_rows, "part", True))
        self.assertNotIn("state-pictures block is missing", self.faults(no_state_rows, "part", False))

    def test_dead_link_is_named(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            page = Path(folder) / "page.md"
            (Path(folder) / "there.md").write_text("x", encoding="utf-8")
            page.write_text("[a](there.md#part) [b](https://x.test) `[c](d.md)`\n[e](gone.md)\n", encoding="utf-8")
            self.assertEqual(shape.dead_links(page), [(2, "link to gone.md leads nowhere")])


if __name__ == "__main__":
    unittest.main()
