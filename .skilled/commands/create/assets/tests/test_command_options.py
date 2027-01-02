#!/usr/bin/env python3
# ───────────────────────────────────────────────────────────────
# TEST: CREATE COMMAND OPTIONS AND LOAD BUDGETS
# ───────────────────────────────────────────────────────────────

"""Verify the create commands name the same options as --help of the
tools they call, that their argument hints stand the same in README.txt and
command-metadata.json, and that the files their texts tell a model to load stay
under budget.

The options comparison mirrors the loop proof: the options named in a command's
texts (router, workflow YAML, presentation) must equal the options the entry
point's --help names, over the tool and every subcommand, in both directions.
A difference fails naming the command file that carries it.

The load budget mirrors the loop proof's meter: every file named on a line
with a load, read, open, consult or review verb in the command texts counts,
resolved the same way. A catalog update loads below 30 KB. A playbook or
benchmark run loads below 60 KB.

Usage: python3 .skilled/commands/create/assets/tests/test_command_options.py
"""

import json
import re
import subprocess
import unittest
from pathlib import Path

ASSET_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ASSET_ROOT.parents[3]
COMMANDS = REPO_ROOT / ".skilled" / "commands" / "create"

CATALOG_TOOL = ".skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py"
PLAYBOOK_TOOL = ".skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs"
CATALOG_SUBCOMMANDS = ["check", "sync", "add", "drift", "facts", "convert"]
PLAYBOOK_SUBCOMMANDS = ["check", "sync", "add", "drift", "facts", "run", "record", "benchmark"]

CATALOG_COMMAND = ["feature-catalog.md", "assets/create-feature-catalog.yaml",
                   "assets/create-feature-catalog-presentation.txt"]
PLAYBOOK_COMMAND = ["manual-testing-playbook.md", "assets/create-manual-testing-playbook.yaml",
                    "assets/create-manual-testing-playbook-presentation.txt"]
BENCH_COMMAND = ["manual-testing-playbook.md", "assets/create-manual-testing-playbook-benchmark.yaml",
                 "assets/create-manual-testing-playbook-benchmark-presentation.txt"]

BUDGET_CATALOG = 30 * 1024
BUDGET_PLAYBOOK = 60 * 1024

OPTION = re.compile(r"(?<![\w-])(--[a-z][a-z-]+)")
VERB = re.compile(r"\b(load|read|open|consult|review)s?\b", re.I)
LOAD_TOKEN = re.compile(r"`?([\w./{}-]+\.(?:md|py|cjs|mjs|yaml|yml|txt|json|sh|ts))`?")
DIR_TOKEN = re.compile(r"`?((?:\.[\w.-]+|[\w.-]+)(?:/[\w.-]+)+/)`?")


def help_flags(tool_rel, runner, subcommands):
    """Every option the tool's --help names, over the tool and each subcommand."""
    flags = set()
    for args in (["--help"], *[[name, "--help"] for name in subcommands]):
        result = subprocess.run([runner, str(REPO_ROOT / tool_rel), *args],
                                capture_output=True, text=True, timeout=60)
        flags.update(OPTION.findall(result.stdout + result.stderr))
    return flags - {"--help"}


def named_per_file(rels):
    """The options each command file names, so a failure names its file."""
    named = {}
    for rel in rels:
        text = (COMMANDS / rel).read_text(encoding="utf-8", errors="replace")
        named[rel] = set(OPTION.findall(text)) - {"--help"}
    return named


def frontmatter_hint(rel):
    """The argument hint a command states once, in its own frontmatter."""
    text = (COMMANDS / rel).read_text(encoding="utf-8", errors="replace")
    match = re.search(r'^argument-hint:\s*"(.*)"\s*$', text, re.M)
    return match.group(1) if match else ""


def readme_hint(name):
    """The invocation a README.txt row claims, without its command prefix."""
    for line in (COMMANDS / "README.txt").read_text(encoding="utf-8", errors="replace").splitlines():
        if line.startswith(f"| **{name}** |"):
            cell = line.split(" | ")[1].strip().strip("`")
            prefix = f"/create:{name} "
            return cell[len(prefix):].replace("\\|", "|") if cell.startswith(prefix) else cell
    return ""


def metadata_hint(name):
    """The argument hint command-metadata.json copies out of the frontmatter."""
    meta = REPO_ROOT / ".skilled" / "skills" / "sk-doc" / "command-metadata.json"
    entries = json.loads(meta.read_text(encoding="utf-8"))
    for entry in entries:
        if entry.get("command") == f"/create:{name}":
            return entry.get("argumentHint", "")
    return ""


def command_load(rels):
    """Bytes of the files the tellers tell a model to load, as the proof measures."""
    texts = {rel: (COMMANDS / rel).read_text(encoding="utf-8", errors="replace") for rel in rels}
    roots = [REPO_ROOT, COMMANDS / "assets"] + [(COMMANDS / rel).parent for rel in texts]
    search = [COMMANDS / "assets"]
    for text in texts.values():
        for match in DIR_TOKEN.findall(text):
            directory = REPO_ROOT / match
            if directory.is_dir() and str(directory).startswith(str(REPO_ROOT / ".skilled")):
                roots.append(directory)
                search.append(directory)
    seen = {}

    def resolve(token):
        for root in roots:
            candidate = root / token
            if candidate.is_file():
                return candidate
        if "/" in token:
            best = None
            skilled = REPO_ROOT / ".skilled"
            if skilled.is_dir():
                for candidate in skilled.glob(f"**/{token}"):
                    if candidate.is_file() and (best is None or len(str(candidate)) < len(str(best))):
                        best = candidate
            return best
        best = None
        for root in search:
            if not root.is_dir():
                continue
            for candidate in root.rglob(token):
                if candidate.is_file() and (best is None or len(str(candidate)) < len(str(best))):
                    best = candidate
        return best

    for text in texts.values():
        for line in text.splitlines():
            if "{" in line or not VERB.search(line):
                continue
            for token in LOAD_TOKEN.findall(line):
                if "{" in token:
                    continue
                target = resolve(token)
                if target is not None:
                    seen[str(target)] = target.stat().st_size
    return sum(seen.values()), seen


class CommandOptionsTest(unittest.TestCase):
    """The command texts name the same options as --help, in both directions."""

    def check_group(self, label, rels, tool_rel, runner, subcommands):
        flags = help_flags(tool_rel, runner, subcommands)
        named = named_per_file(rels)
        whole = set().union(*named.values()) if named else set()
        for rel, options in named.items():
            extra = options - flags
            self.assertEqual(extra, set(), f"{label}: {rel} names options --help does not: {sorted(extra)}")
        missing = flags - whole
        self.assertEqual(missing, set(), f"{label}: --help names options the command texts never name: {sorted(missing)}")

    def test_catalog_options_match_help(self):
        self.check_group("catalog", CATALOG_COMMAND, CATALOG_TOOL, "python3", CATALOG_SUBCOMMANDS)

    def test_playbook_options_match_help(self):
        self.check_group("playbook", PLAYBOOK_COMMAND + BENCH_COMMAND, PLAYBOOK_TOOL, "node", PLAYBOOK_SUBCOMMANDS)


class CommandHintTest(unittest.TestCase):
    """The commands state one hint, and both copies carry it verbatim."""

    def test_hints_match_readme_and_metadata(self):
        for name in ("feature-catalog", "manual-testing-playbook"):
            with self.subTest(command=name):
                hint = frontmatter_hint(f"{name}.md")
                self.assertTrue(hint, f"{name}: the command states no argument-hint")
                self.assertEqual(readme_hint(name), hint,
                                 f"{name}: the README.txt row differs from the command hint")
                self.assertEqual(metadata_hint(name), hint,
                                 f"{name}: command-metadata.json differs from the command hint")


class CommandBudgetTest(unittest.TestCase):
    """The files a run loads stay under budget, measured from the texts."""

    def check_budget(self, label, rels, budget):
        total, files = command_load(rels)
        print(f"{label}: loads {total} bytes in {len(files)} files, budget {budget}")
        self.assertLess(total, budget,
                        f"{label}: the command loads {total} bytes in {len(files)} files, the budget is {budget}")

    def test_catalog_update_loads_below_30_kb(self):
        self.check_budget("catalog-command", CATALOG_COMMAND, BUDGET_CATALOG)

    def test_playbook_scenario_loads_below_60_kb(self):
        self.check_budget("playbook-command", PLAYBOOK_COMMAND, BUDGET_PLAYBOOK)

    def test_benchmark_loads_below_60_kb(self):
        self.check_budget("benchmark-command", BENCH_COMMAND, BUDGET_PLAYBOOK)


if __name__ == "__main__":
    unittest.main()
