---
title: "Feature Specification: Rewrite the root README so every feature leads with its use cases and user value, in a plain marketing voice that follows the Human Voice Rules"
description: "The root README explains how each feature works but rarely says who it helps or when to reach for it. This packet rewrites it so every feature leads with use cases and user value."
trigger_phrases:
  - "root readme user value rewrite"
  - "rewrite the root readme so every feature leads"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Rewrite the root README so every feature leads with its use cases and user value, in a plain marketing voice that follows the Human Voice Rules

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
The root `README.md` is the first page a visitor reads, and most of its feature sections describe internals: confidence floors, flag interactions, state files and exit codes. A reader learns how a feature works before learning why they would want it. The Deep Loops section in particular presents `/deep:loop` as a sibling of research and review, and never shows that it builds any loop on demand, from a debug loop to a self-improvement graph.

### Purpose
Every feature section in the root README names its use cases and what the reader gains, in a plain marketing voice that passes the Human Voice Rules, with deep technical detail left to the linked READMEs.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->
```text
$ python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py README.md
✅ VALID: README.md
Document type: readme
Total issues: 1
⚠️ Warnings (1):
  - [render_section_order] The first H2 should be "overview"; found "SUMMARY".

$ python3 .skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py README.md
  hard blockers:          1
  mechanical deductions:  -6
  mechanical ceiling:     94/100
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Rewrite every feature section of `README.md` to lead with use cases and user value
- Rewrite the Deep Loops section around `/deep:loop` as an on-demand loop builder, with debug, clean-up, self-improvement and nested-loop examples
- Cut technical specifics that belong in the linked READMEs, keeping every link and heading anchor
- Fact-check the rewrite against the repository with DeepSeek V4.1 Flash through OpenCode Go and fix every confirmed error
- Apply the same user-value voice to the v4.2.2.0 changelog in Skilled and in the Barter `ai-speckit` overlay, with technical detail kept in the entry bullets, and mirror each to its live GitHub release after operator approval

### Out of Scope
- The linked skill, hook and install READMEs - they keep the technical detail the root README now points to
- Feature behavior and counts - the rewrite describes what ships and changes no code
- The Barter changelog's selection and emphasis - it highlights different changes from Skilled on purpose, and only its voice changes

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `README.md` | Modify | Use-case and user-value rewrite of every feature section |
| `.skilled/changelog/skilled/v4.2.2.0.md` | Modify | User-value voice for the summary, the why, the glance table, section intros and one value line per entry |
| `barter/ai-speckit/overlays/framework/changelog/skilled-coder/v4.2.2.0.md` | Modify | The same voice pass for the Barter edition, in the nested Barter repository |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
<!-- FILL: List the repo-relative paths the Verify lines read, one per line, or delete this block. EVIDENCE_STATE_FINGERPRINT warns when one of them changed after the commit a `[x]` task or a `Met` acceptance row records in `[VERIFIED_AT:<sha>]`. GOOD: `scripts/rotate-logs.sh`. WEAK: `scripts/` or `/abs/path/to/file`. -->
```text
README.md
.skilled/changelog/skilled/v4.2.2.0.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Every feature claim in the rewrite matches the repository | The DeepSeek fact-check report lists no unresolved error, and each reported error is fixed or rejected with file evidence |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | The rewrite passes the README validator and the Human Voice Rules | `validate_document.py README.md` prints `VALID` with no new issue, and `hvr_scan.py README.md` reports 0 hard blockers and a ceiling of at least 85 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: `hvr_scan.py README.md` moves from 1 hard blocker and a 94/100 ceiling to 0 hard blockers and at least 85
- **SC-002**: Every local link in `README.md` resolves, checked by `validate_document.py README.md`
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | OpenCode Go quota for the DeepSeek fact check | No independent fact check | `quota-failover-run.cjs` moves the call to another Go account |
| Risk | A marketing tone overstates a feature | Med | Every claim is checked against the repository before the README changes |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

- None
<!-- /ANCHOR:questions -->

---


