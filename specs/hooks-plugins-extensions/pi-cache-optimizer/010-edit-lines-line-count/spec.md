---
title: "Feature Specification: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark"
description: "Pi's edit_lines refuses about 24 of every 100 calls because the model passes the wrong line count, and edits it does make skip the quality checks. Each read now states the count to pass, the checks run after edit_lines, and the behavior benchmark accepts Pi 1.11.0."
trigger_phrases:
  - "edit lines line count"
  - "give edit lines the exact line count check"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/805-edit-lines-line-count` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The `edit_lines` tool refuses a call when `line_count` differs from the file, and the model has to work that number out by itself. In December, 357 of 426 refusals were line-count errors, about 24 per 100 calls, and each one costs a new read. Two smaller gaps came up in the same review: an `edit_lines` edit never reaches the post-edit quality checks, and the behavior benchmark refuses the installed Pi 1.11.0.

### Purpose
The model copies the line count from the read instead of counting, every successful `edit_lines` edit is checked like an `edit`, and the Pi benchmark leg starts on Pi 1.11.0.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "toolName !== 'edit'" .skilled/hooks/post-edit-quality/pi/post-edit-quality.ts
23:      if (event.toolName !== 'edit' && event.toolName !== 'write') return;
$ rg -n "version: '1" .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs
579:    version: '1.10.0',
$ pi --version
1.11.0
```
The refusal counts come from the review of this Mac's December Pi sessions: 426 `edit_lines` refusals, 357 of them line-count errors. Pi's limit notice, `[K more lines in file. Use offset=X to continue.]`, never states the file total, and the tool's own text tells the model to count the final empty line itself. That the counting instruction causes the errors is an inference, not a measurement.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add one notice to each annotated text read that gives the exact `line_count` to pass, counted from the file itself.
- Replace the two sentences that tell the model to count with one that tells it to copy, and state that `line_count` is required.
- Show `line_count` in the two `edit_lines` example calls, which left it out.
- Run the post-edit quality checks after a successful `edit_lines` call.
- Move the benchmark's exact Pi version from 1.10.0 to 1.11.0.

### Out of Scope
- The refusal rules in `validateEdits` - they catch lines that moved, which a hash cannot see.
- Making `line_count` required in the schema - Pi would then reject the call before the tool can return its corrective error.
- Path spellings only Pi's read tool accepts, such as `~/file` - `edit_lines` cannot open them either, so those reads carry no notice.
- Installing pi-modulator or running its reminder trial - the review decided against both.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.pi/extensions/pi-cache-optimizer/index.ts` | Modify | Line-count notice and tool text |
| `.pi/extensions/pi-cache-optimizer/tests/hash-verified-edits.test.ts` | Modify | Notice cases |
| `.pi/extensions/pi-cache-optimizer/README.md` | Modify | Describe the notice |
| `.pi/extensions/pi-cache-optimizer/CHANGES-FROM-UPSTREAM.md` | Modify | Fork change record |
| `.pi/extensions/README.md` | Modify | Name `edit_lines` in the entry map |
| `.skilled/hooks/post-edit-quality/pi/post-edit-quality.ts` | Modify | Accept `edit_lines` results |
| `.skilled/hooks/post-edit-quality/tests/pi-post-edit-quality.test.cjs` | Create | No test covers the Pi adapter today, so the gap went unseen |
| `.skilled/hooks/post-edit-quality/README.md`, `pi/README.md`, `tests/README.md` | Modify | Name `edit_lines` and the new suite |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` | Modify | Pi version |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | Modify | Pi version and a drift case |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md`, `README.md` | Modify | Pi version |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Each text read that shows lines of the file, whether full, offset, limited or truncated, ends with a notice whose number equals `content.split('\n').length` of the whole file, whatever the file's own text looks like. |
| REQ-002 | A read that shows no lines of the file, such as an image, or whose shown lines changed in the file after the read, carries no line-count notice, and annotating a read twice gives the same text. |
| REQ-003 | `validateEdits` is unchanged, and an `edit_lines` call with a wrong or missing `line_count` is still refused. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The tool text says `line_count` is required and is copied from the notice, and no sentence tells the model to count. |
| REQ-005 | A successful `edit_lines` result carries post-edit quality findings, and a refused one is left as it is. |
| REQ-006 | The Pi benchmark leg accepts 1.11.0 and refuses 1.10.0, with its five pinned flags present in `pi --help`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npm test` in the extension reports 0 failures with the new notice cases, and `tsc --noEmit` exits 0.
- **SC-002**: The hook suite and `behavior-bench-run.test.cjs` both pass.
- **SC-003**: After release, line-count refusals fall from about 24 to under 5 per 100 calls. Only real Pi sessions can show this, so it does not block closing.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Pi reports a cut read in `details.truncation` and honors `limit` as a line count | A new shape would drop the notice on partial reads, never state a wrong count | The run through Pi's own read tool covers full and partial reads |
| Risk | One extra local file read per read | Low | `edit_lines` reads the whole file the same way |
| Risk | The model copies the notice into a file as content | Low | The notice has no line number or hash, like Pi's own notices |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

N/A: this changes tool text and a hook filter, and runs no service. The notice adds one short line to each read.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty file has one empty line, so the notice says 1.
- Maximum input: a read that Pi cuts at 2,000 lines or its byte limit still states the whole file's count, because the hook counts the file.
- Failure path: a first line over the byte limit returns only `[Line N is ...]`, which shows no line of the file, so no line-count notice is added.
- Lookalike text: file text shaped like a read notice is numbered as content and does not change the count, also when the file changed after the read.
- Changed file: when the file no longer holds the lines the read shows, no count is stated, because a newer count beside older hashes would hide a moved line.
- Unnumbered reads: a negative `limit`, and a file that is itself a saved annotated read and changes right after the read, pass through as Pi wrote them.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 9/25 | Three small fixes, about 180 lines |
| Risk | 5/25 | Changes text a model reads and the refusal stays |
| Research | 3/20 | The review already located each cause |
| **Total** | **17/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


