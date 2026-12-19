---
title: "Tasks: ClickUp browser-first writer markdown table support"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "clickup doc table support tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: ClickUp browser-first writer markdown table support

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

`M` is `.skilled/skills/mcp-tooling/mcp-click-up`. `H` is the offline harness `scratch/harness.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Start the signed-in headless Aside and register the `clickup_official` manual (`headless-profile.sh start --browser aside --json`). Verify: the start prints port 9333, and a `clickup_get_document_pages` call on doc `2kyq4d0p-152115` returns pages.
- [x] T002 Find the table route on a scratch page in doc `2kyq4d0p-152115`: an HTML `<table>` in the paste first, then the fallbacks in `plan.md`. Verify: the editor shows one `.ql-table-embed` with the sent cell text after a reload.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the pipe-table rule to `toBlocks` and `render` through the route T002 found (`M/references/mcp-tools.md`). Verify: `node H scratch/table.md M/references/mcp-tools.md` prints table output for the four table lines, not four `<p>` rows.
- [x] T004 Count tables in `expected` and `verify`, and normalize table rows in `norm` (`M/references/mcp-tools.md`). Verify: `rg -n 'tables' M/references/mcp-tools.md` prints the `expected` and `verify` lines.
- [x] T005 Document the rule and the count (`M/references/mcp-tools.md`). Verify: `rg -n 'pipe table' M/references/mcp-tools.md` prints a converter bullet.
- [x] T006 Bump the mode and write the release note (`M/SKILL.md`, `M/changelog/v1.2.27.0.md`). Verify: `rg -n '^version: 1.2.27.0' M/SKILL.md` prints one line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Syntax-check the program block. Verify: `node --check` on the extracted block exits 0.
- [x] T008 Run the shipped converter, verify read and `norm` on a fresh scratch page with a table, a divider and a spacer heading, with the browser steps through `chrome_devtools_headless` in place of `aside_repl`, then remove the page. Verify: the report shows `verify.tables` 1, `gaps` 0, `mismatch: []`, `importDiff: []`. It did, and the page was deleted.
- [x] T009 Validate the docs (`validate_document.py`, `check_changelog_shape.py`). Verify: 0 issues on the reference and the changelog.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the live scratch page read back clean and was removed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
