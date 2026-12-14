---
title: "Implementation Plan: Phase 15: open-ends"
description: "This phase relinks four benchmark report rows so the documentation drift gate exits 0, appends the four operator decisions behind the main merge and the follow-up to the parent decision record with verbatim answers, records the root folder content check that keeps .cursor and .dsh in place, and records the comment-hygiene exemption as out of scope without touching the shipped gate."
trigger_phrases:
  - "open ends plan"
  - "report index fix plan"
  - "main merge decision record plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 15: open-ends

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS checker and Markdown documents |
| **Framework** | None; the drift check runs as a plain `node` script |
| **Storage** | None; the report index and the decision record are committed Markdown |
| **Testing** | The live-tree drift check, filename greps and strict spec validation |

### Overview
Four Markdown links in `benchmark/reports/README.md` change from `](./<folder>/README.md)` to `](./<folder>/)`, the shape `indexedReportFolders()` reads, with every cell re-read from the run's own `source.md`. The parent `decision-record.md` gains Q007 to Q010 and one verbatim appendix answer each. A `find` count over the two root folders decides whether either is removed, and the comment-hygiene exemption is recorded as out of scope while the gate files stay untouched. No checker, hook or runtime code changes.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Baseline at HEAD 486b78914ef (recorded before authoring)

The full drift run fails on one existing error, and this phase owns it.

```text
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs | grep -c 'report index mismatch'
1
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts
{
  "errors": []
}
exit=0
```

The README holds five of the nine report folder links; the other four rows link each run's inner `README.md`, which the parser does not read.

### Definition of Ready
- [ ] The baseline above reproduces: the full run exits 1 with one `report index mismatch` and `--facts` exits 0 with `"errors": []`.
- [ ] The four run folders each hold `source.md`, `results.csv` and `README.md`, and each `results.csv` reports `15 PASS`.
- [ ] The merge commit `bb7e92c2b35` is in the log with its subject line, and `EXECUTOR_KINDS` holds six kinds with no `devin`, `cursor` or `deepseek-harness`.
- [ ] The root folder count is recorded before any removal: `find .cursor .dsh \( -type f -o -type l \) | wc -l` prints 6.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 0 with `"errors": []`.
- [ ] `rg -c '^\| Q0(07|08|09|10) \|'` on `decision-record.md` prints 4, and four `### QNNN` appendix headings match.
- [ ] The root folder check and the comment-hygiene exclusion are recorded, and neither gate file changed.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single gate fix over committed documents.

### Key Components
- **Report index** (`.skilled/skills/system-deep-loop/benchmark/reports/README.md`): the producer of one row per run folder; its Folder cell is the only field `indexedReportFolders()` reads.
- **Drift checker** (`.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`): the consumer that lists folders with a `source.md` and compares them with the sorted index links; unchanged.
- **Parent decision record** (`decision-record.md`): the operator table and its appendix, the durable home for Q007 to Q010.

### Data Flow
`reportFolders()` walks `benchmark/reports/` two levels deep and keeps every folder holding a `source.md`. `indexedReportFolders()` reads `](./<folder>/)` links from the README and sorts them. `runChecks()` compares the two sorted lists and reports `report index mismatch` when they differ. A row that links its inner `README.md` never enters the index list, so the four loop-conversation folders are the whole gap.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/skills/system-deep-loop/benchmark/reports/README.md` | Producer of the run index rows | update the four loop-conversation Folder links | `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` prints `"errors": []` |
| `check-documentation-drift.cjs` | Consumer of the index through `indexedReportFolders()` | unchanged | `rg -n 'function indexedReportFolders'` prints one line |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` | Carries Q001 to Q006 and their appendix answers | append Q007 to Q010 and four appendix entries | `rg -c '^\| Q0(07\|08\|09\|10) \|'` on that file prints 4 |
| `.cursor/` and `.dsh/` (worktree root) | Local runtime mirrors main left behind | unchanged while either holds content | `find .cursor .dsh \( -type f -o -type l \)` prints six entries |
| `check-comment-hygiene.sh` and `pre-commit` | Ship the comment-hygiene gate | unchanged | `git status --porcelain <both paths>` prints nothing |

Required inventories:
- Same-class producers: `rg -n '\]\(\./' .skilled/skills/system-deep-loop/benchmark/reports/README.md` lists every row link the parser reads.
- Consumers of changed symbols: `rg -n 'indexedReportFolders|REPORT_INDEX|report index mismatch' .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`.
- Matrix axes: four rows times four cells (executed, runtime, result, verdict), each read from the folder's `source.md`; one root folder check with two outcomes; one gate check with unchanged files.
- Algorithm invariant: the sorted folder list equals the sorted index list, and no row links a nested file in place of its folder.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the four run sources, the merge commit and the executor kinds, and records the root folder count. Implementation relinks the four rows, appends Q007 to Q010 with their appendix answers, and records the folder and gate decisions. Verification reruns the drift check, greps the decision table and appendix, and closes with strict validation.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The index parser's folder-link shape, proven by the live check reading all nine folders | `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` |
| Integration | The parent decision table and its appendix, read together | `rg -c '^\| Q0(07\|08\|09\|10) \|'` and `rg -n '^### Q0(07\|08\|09\|10)$'` on `decision-record.md` |
| Manual | The root folder count and the comment-hygiene checker result | `find .cursor .dsh \( -type f -o -type l \)` and the checker run |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js on `PATH` | Internal | Green | The drift check cannot run; the phase stays open |
| The four 2026-12-13 run folders with `source.md` | Internal | Green | A row cannot be re-read from source; the link edit stops |
| The main merge commit `bb7e92c2b35` | Internal | Green | The decision record cannot name the merge it records |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: the drift check reports a new error beside the four relinked rows, or a decision row and its appendix answer disagree.
- **Procedure**: revert the single phase commit. The README returns to its five-link state and the decision record returns to Q006; no generated artifact, checker or hook needs a rebuild.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->
