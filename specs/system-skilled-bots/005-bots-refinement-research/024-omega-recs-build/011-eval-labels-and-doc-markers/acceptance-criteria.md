---
title: "Acceptance Criteria: Phase 11: eval-labels-and-doc-markers"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "eval labels and doc markers acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers"
    last_updated_at: "2026-12-16T23:42:09Z"
    last_updated_by: "vibe-doc-worker"
    recent_action: "Moved AC-002 and AC-004 to Met once the conductor exported verifiedByErrors"
    next_safe_action: "Run the whole bots suite for the T003 baseline, then close the packet"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-024-011"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions:
      - "Does the deep-loop checker export a verified-by rule over a file list? Yes, verifiedByErrors(paths, root), added by the conductor during the build"
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 11: eval-labels-and-doc-markers

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 011-eval-labels-and-doc-markers
**Level:** 2
**Status:** Met
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Every named test must fail on the base, before this phase's edits, and pass after them. `R` is `.skilled/skills/system-skilled-bots/runtime`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the three guides, When the marker count case reads them, Then it finds 1, 3 and 6 `verified-by` markers before the planned fences | `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts -t "marker count")` prints 0 failed. On the base it fails with counts 0, 0 and 0. Observed `Tests 1 passed, 8 skipped (9)` at exit 0. Before the markers it printed `Tests 1 failed (1)` with `+ 0, + 0, + 0`. | Met | - |
| AC-002 | REQ-002 | Given the merged deep-loop checker, When the rule case hands it the three guides, Then it returns no error | `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts -t "deep-loop rule")` prints 0 failed. On the base it fails because there is no `verifiedByErrors` rule export before the merge. Observed `Tests 1 passed, 8 skipped (9)` at exit 0 once the conductor exported `verifiedByErrors`, and the same rule called directly over the three guides returns `[]`. Before that export the case stopped on `check-documentation-drift.cjs exports no verified-by rule over a file list`. | Met | - |
| AC-003 | REQ-003 | Given the finished diff, When it is compared with the base, Then no runtime, script, CLI or registry file changed and typecheck passes | `git diff --name-only <base>.. -- $R/lib .skilled/skills/system-skilled-bots/scripts .skilled/bin .skilled/skills/system-skilled-bots/mode-registry.json` prints nothing, and `npm --prefix $R run typecheck` exits 0. Observed: no file under those four guarded paths differs from the base, and `npm --prefix $R run typecheck` exited 0 with no diagnostics. | Met | - |
| AC-004 | REQ-004 | Given a temp guide copy whose marker names a missing file, and one whose named file lacks the fence's script basename, When the rule runs, Then each returns an error naming file and line | `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts -t "broken marker")` prints 0 failed. On the base the test file does not exist, so the run fails. Observed `Tests 2 passed, 7 skipped (9)` at exit 0 once the conductor exported `verifiedByErrors`: each case builds its own temp copy, asserts exactly one error, and asserts that error carries `USER-GUIDE.md:1:` beside the marker's target. The same two cases read `2 failed, 7 skipped (9)` on the missing export before it. | Met | - |
| AC-005 | REQ-005 | Given the benchmark README, When the recording case reads it, Then it finds a marked fence running `record-playbook-run.cjs` with `--grader` and `--evidence-class` and both class words | `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts -t "recording fence")` prints 0 failed. On the base it fails, since `benchmark/README.md` names no recorder. Observed `Tests 1 passed, 8 skipped (9)` at exit 0. Before the section existed it printed `expected [] to have a length of 1`. | Met | - |
| AC-006 | REQ-006 | Given a temp reports index and a two-row results fixture, When the recorder runs with `--grader operator --evidence-class fake-executor`, Then `source.md` holds both rows and the new index row has six cells | `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts -t "recorder labels")` prints 0 failed. This case is green on the base because the label flags predate this phase (Known Limitations 3); its guard is forward-looking, failing if a later change stops the recorder writing the two `source.md` rows (`Grader` and `Evidence class`) or the six-cell index row. Observed `Tests 1 passed, 8 skipped (9)` at exit 0: `source.md` held a Grader row for `operator` and an Evidence class row for `fake-executor`, and the new index row held six cells beside the fixture's existing row. | Met | - |
| AC-007 | REQ-007 | Given the playbook and the test README, When the docs case reads them, Then line 12 of the playbook names both flags and the test README lists `doc-truth-markers.vitest.ts` | `(cd $R && npx vitest run tests/doc-truth-markers.vitest.ts -t "docs point")` prints 0 failed. On the base it fails, since neither line exists. Observed `Tests 1 passed, 8 skipped (9)` at exit 0: playbook line 12 matched both flags and the test README lists the new file at `:225`. | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Pending` | Not yet built or not yet verified. Blocks closure. |
| `Unmet` | Checked and not satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Pending` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every row is `Met`. Five rows were met on this build's own work, and the two that were not, AC-002 and AC-004, needed the deep-loop `verified-by` rule exported over a file list. The conductor supplied that as `verifiedByErrors(paths, root = REPO_ROOT)` at `check-documentation-drift.cjs:748`, a behavior-preserving split that moved the rule's per-file body into `verifiedByFileErrors` and left `factsVerifiedByErrors(root)` calling the same helper, with a named path that is missing or a directory reported as `not a file` rather than thrown. With it in place the rule returns `[]` over the three guides and both broken-marker cases fail a bad marker by file and line, so no criterion here depends on a bots copy of the rule. The evidence for each row is the command and its pass count in its own Verification cell.
<!-- /ANCHOR:closure -->
