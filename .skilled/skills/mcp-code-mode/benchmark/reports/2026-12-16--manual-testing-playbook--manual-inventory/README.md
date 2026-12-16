# 2026-12-16--manual-testing-playbook--manual-inventory

> mcp-code-mode · manual-testing-playbook--manual-inventory · Claude Code, Opus 5.5

---

## 1. OVERVIEW

Verdict: FAIL.

Tally: 1 FAIL.

The recorder wrote this folder from `outside the repository and not kept (cm.csv)`. A field the run did not capture reads "not recorded".

---

## 2. RESULTS

| Scenario | File | Runtime | Verdict | Reason | Evidence |
|---|---|---|---|---|---|
| CM-001 | `core-tools/list-tools-enumeration.md` | not recorded | FAIL | Three configured manuals, figma, obsidian and webflow, registered no tools, so not every configured manual appears in list_tools. | list_tools in the AI Systems Code Mode session returned 662 tools across 13 prefixes. The workspace .utcp_config.json names 16 manuals with none disabled. Every returned name has a dot. Missing prefixes: figma, obsidian, webflow. Cause not confirmed; their credentials are the likely gap. |

---

## 3. CROSS-LINKS

| File | Contents |
|---|---|
| `results.csv` | The same verdicts, one row per scenario and runtime |
| `source.md` | Where the corpus and the raw evidence live |
