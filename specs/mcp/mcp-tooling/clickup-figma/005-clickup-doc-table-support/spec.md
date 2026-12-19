---
title: "Feature Specification: ClickUp browser-first writer markdown table support"
description: "The browser-first page writer in mcp-click-up has no table rule, so a pipe table in the markdown lands as plain paragraphs with literal pipes. A page with a table had to go through the markdown write and a gap pass instead."
trigger_phrases:
  - "clickup doc table support"
  - "clickup browser first writer markdown table support"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: ClickUp browser-first writer markdown table support

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `main` (no branch created) |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The "Browser-first page write" program in `mcp-click-up/references/mcp-tools.md` converts markdown to editor HTML line by line, and it has no rule for a pipe table. Each table row becomes its own paragraph with the pipes left in, so a page with a table cannot use the browser-first writer. On 2026-12-19 a competitor Overview page had to be written through `clickup_update_document_page` markdown instead, which then needed the divider gap pass.

The same program's `gaps` check also counted an empty spacer heading under a divider as a gap, although the converter writes that heading on purpose.

### Purpose
A markdown body with a pipe table goes through the browser-first writer and reads back as a real ClickUp table, with `gaps` 0, `mismatch` empty and `importDiff` empty.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
The converter from the program block, run offline on a table sample (scratch harness that extracts
everything between `const esc =` and `const html = toHtml(MD);`):

$ printf '## Pricing\n\n| Plan | Price |\n|---|---|\n| Basic | €10 |\n| Pro | **€20** |\n\nAfter the table.\n' > table.md
$ node harness.cjs table.md .skilled/skills/mcp-tooling/mcp-click-up/references/mcp-tools.md
<h2>Pricing</h2><p><br></p><p>| Plan | Price |</p><p>|---|---|</p><p>| Basic | €10 |</p><p>| Pro | <strong>€20</strong> |</p><p><br></p><p>After the table.</p>

Earlier on 2026-12-19, on the Overview page 2kyq4d0p-131095 of doc 2kyq4d0p-152115: a pipe table sent
through clickup_update_document_page markdown rendered in the editor as DIV.ql-table-embed.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Find, live on a scratch page, the route that puts a table into the body editor: an HTML `<table>` in the existing paste first, then a fallback when the editor drops it
- Add a pipe-table rule to the converter (`| a | b |` rows with a `|---|` separator) that writes through that route
- Count tables in `expected` and in the `verify` read, so `mismatch` names a table the saved page lost
- Document the rule in the converter bullet list and the report paragraph
- Keep the spacer-heading fix already in the working tree: `gaps` leaves out empty headings
- Release `mcp-click-up` 1.2.27.0 with its changelog entry, as every change to this reference does

### Out of Scope
- Column alignment (`:---:`) and cell merges - the source pages use plain tables, and nothing today needs them
- Tables inside `[[COLS]]` columns - no page puts one there
- The markdown write path - it already turns a pipe table into a ClickUp table

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/mcp-tooling/mcp-click-up/references/mcp-tools.md` | Modify | Table rule, table count in the check, docs, and the spacer-heading gap fix |
| `.skilled/skills/mcp-tooling/mcp-click-up/SKILL.md` | Modify | Version 1.2.27.0 |
| `.skilled/skills/mcp-tooling/mcp-click-up/changelog/v1.2.27.0.md` | Create | Release note |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/mcp-tooling/mcp-click-up/references/mcp-tools.md
.skilled/skills/mcp-tooling/mcp-click-up/SKILL.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A pipe table in the markdown becomes a ClickUp table on the saved page | The shipped converter, verify read and `norm`, run on a scratch page with a 3-row table, reports `verify.tables` 1, `mismatch: []`, `gaps: 0` and `importDiff: []` |
| REQ-002 | The program block stays valid JavaScript | `node --check` on the extracted block exits 0 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The reference documents the table rule and the table count | `rg -n 'pipe table' references/mcp-tools.md` prints a converter bullet, and the report paragraph names `tables` |
| REQ-004 | Empty spacer headings under a divider do not count as gaps | Line `gaps:` in the verify step carries `!/^H\d$/.test(e.tagName)` |
| REQ-005 | The mode releases cleanly | `SKILL.md` reads `version: 1.2.27.0`, the changelog passes `check_changelog_shape.py`, and `validate_document.py` reports 0 issues on the reference and the changelog |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The offline harness run on the table sample prints table HTML for the four table lines, not four paragraphs
- **SC-002**: One live scratch page with a table reads back clean: `gaps` 0, `mismatch` [], `importDiff` [], and the scratch page is removed afterwards
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Signed-in headless Aside on port 9333 and the `clickup_official` Code Mode manual | No live proof without them | Check both logins before the first write. Without a login, stop and ask |
| Risk | The editor drops a pasted `<table>` | High: the paste route does not work | Test the fallbacks in order: a markdown write of only the table into a marker, then the editor's own table command |
| Risk | The markdown read-back writes a table differently from the source | Med: `importDiff` reports false misses | Normalize table rows the same way on both sides in `norm` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which route puts a table into the body editor? Decision: found by the live test in the first implementation task, recorded in `implementation-summary.md`.
<!-- /ANCHOR:questions -->

---
