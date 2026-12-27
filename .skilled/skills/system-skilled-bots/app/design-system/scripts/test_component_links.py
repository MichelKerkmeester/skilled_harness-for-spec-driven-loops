#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# MODULE: Component Links Tests
# ───────────────────────────────────────────────────────────────
# SPDX-License-Identifier: Apache-2.0
# Adapted from the Skilled Transcriber project.
"""Tests for component-links.py on an invented tree."""
from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().with_name("component-links.py")
SPEC = importlib.util.spec_from_file_location("component_links", SCRIPT)
links = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(links)

DS = links.DS
APP = links.APP


# ───────────────────────────────────────────────────────────────
# 1. INVENTED TREE
# ───────────────────────────────────────────────────────────────


def write(path: Path, text: str) -> Path:
    """Write one invented file and return its path."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


class ComponentLinksTests(unittest.TestCase):
    def setUp(self) -> None:
        holder = tempfile.TemporaryDirectory()
        self.addCleanup(holder.cleanup)
        self.root = Path(holder.name).resolve()
        app = self.root / APP
        ds = self.root / DS
        for name in ("src/components/main_look.rs", "src/components/helper.rs",
                     "src/components/borrower.rs", "src/style/look.rs", "src/style/sheet.rs",
                     "src/screens/main_page.rs", "src/screens/other_page.rs", "src/layout/shared.rs"):
            write(app / name, name + "\n")
        parts = [
            {"name": "Main look", "layer": "organisms", "folder": "main-look",
             "file": "src/components/main_look.rs", "gallery": "shared.png", "states": []},
            {"name": "Borrower", "layer": "atoms", "folder": "borrower",
             "file": "src/components/borrower.rs", "gallery": "shared.png", "states": []},
            {"name": "Helper", "layer": "atoms", "folder": "helper",
             "file": "src/components/helper.rs", "gallery": "helper.png", "states": ["one state"]},
        ]
        tokens = [
            {"name": "Look words", "layer": "tokens", "folder": "look", "file": "src/style/look.rs"},
            {"name": "Style sheet", "layer": "tokens", "folder": "sheet", "file": "src/style/sheet.rs"},
        ]
        write(ds / "components.json", json.dumps({"components": parts, "tokens": tokens}))
        pages = [
            {"folder": "main-page", "name": "Main page",
             "code": ["src/screens/main_page.rs", "src/layout/shared.rs"],
             "screenshots": [{"file": "main.png", "entry": "main", "cols": 80, "rows": 24},
                             {"file": "both.png", "entry": "both", "cols": 80, "rows": 24}]},
            {"folder": "other-page", "name": "Other page",
             "code": ["src/screens/other_page.rs", "src/layout/shared.rs"],
             "screenshots": [{"file": "both.png", "entry": "both", "cols": 80, "rows": 24}]},
        ]
        write(ds / "pages" / "pages.json", json.dumps({"pages": pages}))
        write(ds / "components" / "README.md", "# Components\n")
        write(ds / "pages" / "README.md", "# Pages\n")
        for layer in ("atoms", "molecules", "organisms", "tokens"):
            write(ds / "components" / layer / "README.md", f"# {layer}\n")
        for part in parts:
            folder = ds / "components" / part["layer"] / part["folder"]
            write(folder / "README.md", f"# {part['name']}\n")
        write(ds / "components" / "organisms" / "main-look" / "shared.png", "picture")
        write(ds / "components" / "atoms" / "helper" / "helper.png", "helper picture")
        write(ds / "components" / "atoms" / "helper" / "states" / "one-state.png", "state picture")
        for token in tokens:
            write(ds / "components" / "tokens" / token["folder"] / "README.md", f"# {token['name']}\n")
        for page in pages:
            write(ds / "pages" / page["folder"] / "README.md", f"# {page['name']}\n")
        write(ds / "pages" / "main-page" / "screenshots" / "main.png", "main picture")
        write(ds / "pages" / "main-page" / "screenshots" / "both.png", "both picture")
        links.apply_links(self.root)

    def test_clean_tree_has_links_and_generated_readmes(self) -> None:
        self.assertEqual(links.link_problems(self.root), [])
        self.assertEqual(links.apply_links(self.root), 0)
        folder = self.root / DS / "components" / "atoms" / "borrower"
        self.assertTrue((folder / "borrower.rs").is_symlink())
        drawn = self.root / DS / "components" / "organisms" / "main-look" / "shared.png"
        self.assertFalse((folder / "shared.png").is_symlink())
        self.assertEqual((folder / "shared.png").read_bytes(), drawn.read_bytes())
        state_picture = self.root / DS / "components/atoms/helper/states/one-state.png"
        self.assertTrue(state_picture.is_file())
        self.assertFalse(state_picture.is_symlink())
        library = self.root / links.LIBRARY / "shared.png"
        self.assertTrue(library.is_symlink())
        self.assertEqual(library.resolve(), drawn.resolve())
        export = self.root / links.TOKENS_EXPORT / "sheet.rs"
        self.assertTrue(export.is_symlink())
        self.assertEqual(export.read_text(), "src/style/sheet.rs\n")
        page = self.root / DS / "pages" / "other-page"
        self.assertTrue((page / "code" / "shared.rs").is_symlink())
        self.assertFalse((page / "screenshots" / "both.png").is_symlink())
        self.assertEqual((page / "screenshots" / "both.png").read_text(), "both picture")
        self.assertIn("shared.rs", (page / "code" / "README.md").read_text())
        self.assertIn("![both](both.png)", (self.root / DS / "pages" / "main-page" / "screenshots" / "README.md").read_text())
        self.assertIn("main-page/screenshots/both.png", (page / "screenshots" / "README.md").read_text().replace("\\", "/"))

    def test_missing_state_picture_is_named(self) -> None:
        picture = self.root / DS / "components/atoms/helper/states/one-state.png"
        picture.unlink()
        problems = "\n".join(links.link_problems(self.root))
        self.assertIn("missing picture", problems)
        self.assertIn("states/one-state.png", problems)

    def test_an_old_copy_is_named_and_refreshed(self) -> None:
        drawn = self.root / DS / "components" / "organisms" / "main-look" / "shared.png"
        copy = self.root / DS / "components" / "atoms" / "borrower" / "shared.png"
        write(drawn, "new picture")
        self.assertIn("missing or stale copy", "\n".join(links.link_problems(self.root)))
        links.apply_links(self.root)
        self.assertEqual(copy.read_text(), "new picture")
        self.assertEqual(links.link_problems(self.root), [])

    def test_faults_are_named(self) -> None:
        root = self.root
        code_link = root / DS / "components" / "atoms" / "helper" / "helper.rs"
        code_link.unlink()
        code_link.symlink_to("nowhere.rs")
        write(root / DS / "components" / "atoms" / "helper" / "extra.png", "extra")
        write(root / DS / "components" / "atoms" / "stray" / "README.md", "# Stray\n")
        (root / DS / "components" / "atoms" / "bare").mkdir()
        guide = write(root / DS / "components" / "atoms" / "helper" / "guide.md", "[code](helper.rs)\n")
        problems = "\n".join(links.link_problems(root))
        self.assertIn("missing or stale link", problems)
        self.assertIn("picture no manifest names", problems)
        self.assertIn("folder belongs to no part or token file", problems)
        self.assertIn("missing README", problems)
        self.assertIn("reaches a file through a link", problems)
        links.apply_links(root)
        self.assertEqual(guide.read_text(), "[code](helper.rs)\n")

    def test_shared_code_basenames_keep_each_file(self) -> None:
        write(self.root / APP / "src/keys/chat.rs", "keys chat\n")
        write(self.root / APP / "src/state/chat.rs", "state chat\n")
        ds = self.root / DS
        data = json.loads((ds / "pages/pages.json").read_text())
        data["pages"].append({"folder": "chat-page", "name": "Chat page",
                              "code": ["src/keys/chat.rs", "src/state/chat.rs"],
                              "screenshots": [{"file": "chat.png", "entry": "chat", "cols": 80, "rows": 24}]})
        write(ds / "pages/pages.json", json.dumps(data))
        write(ds / "pages/chat-page/README.md", "# Chat page\n")
        write(ds / "pages/chat-page/screenshots/chat.png", "chat picture")
        links.apply_links(self.root)
        folder = self.root / DS / "pages/chat-page/code"
        self.assertEqual((folder / "keys-chat.rs").read_text(), "keys chat\n")
        self.assertEqual((folder / "state-chat.rs").read_text(), "state chat\n")
        readme = (folder / "README.md").read_text()
        self.assertIn("keys-chat.rs", readme)
        self.assertIn("state-chat.rs", readme)

    def test_page_without_picture_is_named(self) -> None:
        ds = self.root / DS
        data = json.loads((ds / "pages" / "pages.json").read_text())
        data["pages"][1]["screenshots"] = []
        write(ds / "pages" / "pages.json", json.dumps(data))
        self.assertIn("no picture for", "\n".join(links.link_problems(self.root)))

    def test_older_pictures_use_git_dates(self) -> None:
        def git(*words: str, day: str = "2026-01-01") -> None:
            stamp = f"{day}T12:00:00"
            env = {**os.environ, "GIT_AUTHOR_DATE": stamp, "GIT_COMMITTER_DATE": stamp}
            subprocess.run(["git", "-C", str(self.root), "-c", "user.name=t",
                            "-c", "user.email=t@example.com", *words],
                           check=True, capture_output=True, env=env)
        git("init", "-q")
        git("add", "-A")
        git("commit", "-q", "--no-verify", "-m", "one")
        self.assertEqual(links.older_pictures(self.root), [])
        write(self.root / APP / "src/components/helper.rs", "changed\n")
        git("commit", "-q", "--no-verify", "-am", "two", day="2026-01-05")
        found = links.older_pictures(self.root)
        self.assertEqual(len(found), 1)
        self.assertIn("helper.png drawn 2026-01-01", found[0])
        self.assertIn("code changed 2026-01-05", found[0])


if __name__ == "__main__":
    unittest.main()
