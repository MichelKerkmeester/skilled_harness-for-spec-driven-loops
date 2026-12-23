---
title: "Implementation Plan: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark"
description: "Add one line-count notice in the read hook, widen one hook filter and move one pinned version, each with tests."
trigger_phrases:
  - "edit lines line count plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and CommonJS on Node 26 |
| **Framework** | Pi 1.11.0 extension API |
| **Storage** | None |
| **Testing** | `node --test` |

### Overview
The read hook already adds line numbers and hashes. It now also adds the file's line count, counted from the file. The Pi quality adapter gets one more tool name, and the benchmark gets one new version number.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `npm test`, the hook suite and `behavior-bench-run.test.cjs` report 0 failures
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure helper plus hook

### Key Components
- **`countShownLines(input, details)`**: returns how many file lines the read shows, from Pi's result details and the call's range.
- **`annotateRead(text, fileText, startLine, shownLines)`**: numbers those lines and adds the notice while the file still holds them. A count newer than the hashes could hide a moved line. A read that does not match the file is numbered by `annotateContent` and gets no notice.

The first design took the total from the wording of Pi's read notices. Two reviews showed that file text can imitate those notices, so the operator approved counting from the file on 2026-12-23. A third review found the same weakness in how the end of a read was recognized, so that no longer looks at the text either.

### Data Flow
Pi returns the read text. The hook reads the same file and checks that it still holds the lines the read shows. It annotates the lines and appends the notice. The model copies the number into `edit_lines`, which still checks it against the file.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `isReadNoticeLine` | Guessed Pi's notices from their text | Removed | Annotation tests |
| `annotateContent` | Numbers lines and skipped lookalike notices | Numbers every line | Annotation tests |
| `validateEdits` | Owns the refusal | Unchanged | Existing validation tests |
| `.skilled/hooks/post-edit-quality/pi/post-edit-quality.ts` | Filters on the tool name | Update | New Pi suite |
| Claude, Codex, OpenCode and Vibe quality adapters | Their runtimes have no `edit_lines` | Not a consumer | `rg -n edit_lines .skilled/hooks` |
| `LEG_PREFLIGHT` | Pins the Pi version | Update | Benchmark suite |

Input axes: read kind (full, offset, limit, truncated by lines, truncated by bytes, first line too long, image) and final newline (with, without).

Invariant: a notice is added only when its number equals the file's line count at read time.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baselines. Implementation changes `index.ts`, the Pi quality adapter and `behavior-bench-run.cjs` with their tests and docs. Verification runs the three suites and the review. `tasks.md` owns the order and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Notice arithmetic per read kind and the hook filter | `node --test` |
| Integration | Pi 1.11.0's own read tool through the hook into `edit_lines` | One-off Node script |
| Regression | `behavior-bench-run.test.cjs` from the repository root | `node` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Pi 1.11.0 | External | Green | The benchmark leg cannot be checked against real flags |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: line-count refusals rise, or a read carries a wrong count
- **Procedure**: `git revert` the commit. No stored data changes
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---

