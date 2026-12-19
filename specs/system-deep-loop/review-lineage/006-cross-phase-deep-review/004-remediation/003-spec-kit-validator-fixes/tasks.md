---
title: "Tasks: Phase 3: spec-kit-validator-fixes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "spec kit validator fixes tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: spec-kit-validator-fixes

<!-- SPECKIT_LEVEL: 2 -->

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

`R` is `.skilled/skills/system-spec-kit/runtime`. `T` is `R/tests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
- [x] T001 Record the failing drift guard and the overlap output on the 041/001 `tasks.md` (`T/env-reference-drift.vitest.ts`, `R/cli/spec/parallel-task-overlap.mjs`). Verify: the guard prints `Tests  1 failed | 4 passed (5)` and the overlap command prints `{"groups":[],"unchecked":["T023","T024","T025","T026"]}`. Evidence (2026-12-19): both baselines are recorded in the `spec.md` Measured Behavior block, and the HEAD copy of the overlap script still prints that empty result on the 041/001 `tasks.md`. [VERIFIED_AT:d0045b1698f:428c7b0bbb87]
- [x] T002 Classify each `SPECKIT_*` token the shell rules read as an operator switch or a value `validate.sh` sets for its rules (`R/cli/`). Verify: every one of the 13 undocumented tokens has a class and a read site. Evidence (2026-12-19): 10 are operator switches read by `cli/spec/validate.sh`, `cli/spec/create.sh`, `cli/validation/evidence-state-fingerprint.ts` and `cli/rules/check-phase-map-status-drift.sh`, and 3 are internal: `SPECKIT_FLAG_UNRECOGNIZED` is set by `cli/lib/parse-bool-flag.sh`, while `SPECKIT_CHILD_SCANNER` and `SPECKIT_NORMALIZER_LINT_TARGET` are test hooks. The step 11 review found 2 more operator switches in `cli/rules/check-canonical-save-shared.cjs`. [VERIFIED_AT:d0045b1698f:fb8ba573f32f]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
- [x] T003 Add the `SPECKIT_EVIDENCE_STATE_FINGERPRINT` and `SPECKIT_PHASE_MAP_STATUS_ENFORCE` rows, and a row for any other operator switch T002 finds (`R/ENV-REFERENCE.md`). Verify: `rg -c 'SPECKIT_EVIDENCE_STATE_FINGERPRINT|SPECKIT_PHASE_MAP_STATUS_ENFORCE' R/ENV-REFERENCE.md` prints at least 2. Evidence (2026-12-19): `R/ENV-REFERENCE.md` §3 holds 13 new rows, the 11 switches after `SPECKIT_SKIP_VALIDATION` plus the two canonical-save rows at line 233 onward, and the stated totals now read 215 and 219. [VERIFIED_AT:d0045b1698f:69d724996a3d]
- [x] T004 Read the shell rules in the undocumented-token guard and add the shell-internal list (`T/env-reference-drift.vitest.ts`). Verify: the guard passes, and fails naming `SPECKIT_PHASE_MAP_STATUS_ENFORCE` with its row removed. Evidence (2026-12-19): `collectShellEnvTokens()` at `T/env-reference-drift.vitest.ts:135` scans `.sh`, `.cjs`, `.mjs` and `.js` under `cli/` and skips the `cli/runtime` link to dist (`:147`). `SHELL_INTERNAL` is at `:45`. The guard printed `Tests  5 passed (5)`. With the PHASE_MAP row removed it failed naming `cli/rules/check-phase-map-status-drift.sh`, and with the `SPECKIT_CANONICAL_SAVE_CUTOFF` row removed it failed naming `cli/rules/check-canonical-save-shared.cjs`. [VERIFIED_AT:d0045b1698f:bf9709d2fdc5]
- [x] T005 Fall back to an unquoted list in `readTouchedFiles` (`R/cli/spec/parallel-task-overlap.mjs`). Verify: new `T/parallel-task-overlap.vitest.ts` cases pass and fail with the fallback removed. Evidence (2026-12-19): `readUnquotedList` at `R/cli/spec/parallel-task-overlap.mjs:166`, called at `:146`. The cases at `T/parallel-task-overlap.vitest.ts:177` and `:203` failed with the fallback replaced by `null`, and the case at `:192` failed with quote tracking and the bracket refusal removed. [VERIFIED_AT:d0045b1698f:6a126c5a3116]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
- [x] T006 Rerun both suites and the overlap command on the 041/001 `tasks.md` (`T/`). Verify: no failure, and the command prints a group holding T023 and T024. Evidence (2026-12-19): both suites printed `Test Files  2 passed (2)` and `Tests  25 passed (25)` with exit 0, and the overlap command printed one group for `incremental-index.ts` holding T023 and T024, `severity: high`, `kinds: [identical]`, with nothing unchecked. [VERIFIED_AT:d0045b1698f:57750dceb717]
- [x] T007 Run the step 11 review on the changed files (`R/`). Verify: the review returns no P0 and no open P1. Evidence (2026-12-19): the DeepSeek review returned one P1 and four P2, no P0, and each was checked against the code and fixed. The P1 had two parts: the unquoted split now tracks double quotes, and a body holding `[` is refused, where before the fallback cut `src/[a-z].ts` short. The P2s: the guard now scans `.cjs`, `.mjs` and `.js` under `cli/`, which surfaced and documented the two canonical-save switches. The totals were recounted, though the reviewer's 227 and 231 started from a figure that was already stale: by the doc's own method HEAD counted 202, and the count now reads 215 and 219. The `SPECKIT_VALIDATE_LEGACY` row now says any non-empty value, and the `SPECKIT_PHASE_MAP_STATUS_ENFORCE` row now says only an unrecognised value is named. [VERIFIED_AT:d0045b1698f:806b82d17b88]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
- [x] All tasks marked `[x]` [VERIFIED_AT:d0045b1698f:48f199ca2b41]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:d0045b1698f:dfdf9422c311]
- [x] Manual verification passed: each behavior fix failed its test when reverted [VERIFIED_AT:d0045b1698f:c5bd6989ec8d]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist
<!-- ANCHOR:protocol -->
## Verification Protocol
| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation
- [x] CHK-001 [P0] Requirements documented in spec.md. Evidence: REQ-001 to REQ-003 in `spec.md`, and `validate.sh --strict` printed `RESULT: PASSED` before the first code edit. [VERIFIED_AT:d0045b1698f:bca899d64799]
- [x] CHK-002 [P0] Technical approach defined in plan.md. Evidence: the affected-file table in `plan.md` names each file and its test. [VERIFIED_AT:d0045b1698f:15901bd07097]
- [x] CHK-003 [P1] Dependencies identified and available. Evidence: the fixes need only the runtime vitest suites, which run from `R`. [VERIFIED_AT:d0045b1698f:1c895bb3f801]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality
- [x] CHK-010 [P0] `node --check R/cli/spec/parallel-task-overlap.mjs` exits 0, and both changed suites load and run under vitest. [VERIFIED_AT:d0045b1698f:8fc157d76d78]
- [x] CHK-011 [P0] Both suites print no failure: `Tests  25 passed (25)`. [VERIFIED_AT:d0045b1698f:90c8c7ec6af9]
- [x] CHK-012 [P1] A list the fallback cannot read safely (open brace, open quote, a bracket, an empty item) returns null and lands in `unchecked`, never a guessed claim. [VERIFIED_AT:d0045b1698f:a9f531a7dbeb]
- [x] CHK-013 [P1] The guard reuses `isExcludedPath` and `ENV_READ_RE`, and the exemption list follows the `INTENTIONALLY_INTERNAL` shape with a read site per entry. [VERIFIED_AT:d0045b1698f:0fd0a73d0551]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist
- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is Met. [VERIFIED_AT:d0045b1698f:b918cadcaa03]
- [x] CHK-021 [P0] The overlap command on the 041/001 `tasks.md` printed the T023 and T024 group. [VERIFIED_AT:d0045b1698f:58e9f636a2df]
- [x] CHK-022 [P1] Edge cases tested: a brace glob, a quoted item, a trailing comma (`T/parallel-task-overlap.vitest.ts:177`), a quoted name holding a comma and a bracket glob (`:192`), an open brace (`:163`). [VERIFIED_AT:d0045b1698f:1354956c43ca]
- [x] CHK-023 [P1] Error scenarios validated: each removed row makes the guard fail naming the token and its read site (T004). [VERIFIED_AT:d0045b1698f:1a07b61e5054]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS
- [x] CHK-FIX-001 [P0] Finding classes: the missing env rows are `class-of-bug` (every undocumented switch), the guard blind spot is `matrix/evidence` (file types scanned), and the overlap parser is `instance-only`. [VERIFIED_AT:d0045b1698f:463aea4269b6]
- [x] CHK-FIX-002 [P0] Same-class inventory: the widened guard scans every `.sh`, `.cjs`, `.mjs` and `.js` file under `cli/`, and the probe found 5 JS-read tokens. 3 were already exempt and 2 are now documented. `rg -n 'JSON.parse' R/cli/spec/parallel-task-overlap.mjs` shows the touched-files read is the only parse there. [VERIFIED_AT:d0045b1698f:c15b538e195a]
- [x] CHK-FIX-003 [P0] Consumer inventory: `readTouchedFiles` feeds `parseParallelTasks` and `findOverlapGroups` only, and both are covered by the overlap suite. [VERIFIED_AT:d0045b1698f:5105eccb3be5]
- [x] CHK-FIX-004 [P0] Parser adversarial cases: a delimiter inside braces and inside quotes, a trailing comma, an open brace and a bracket glob, at `T/parallel-task-overlap.vitest.ts:163`, `:177` and `:192`. No path leaves the root, because claims are compared, never opened. [VERIFIED_AT:d0045b1698f:5eb49baaac85]
- [x] CHK-FIX-005 [P1] Matrix: four file types (`.sh`, `.cjs`, `.mjs`, `.js`) by two outcomes (documented or exempt), plus the `.ts` scan that already existed. [VERIFIED_AT:d0045b1698f:658b95330c4b]
- [x] CHK-FIX-006 [P1] N/A: the guard reads source text, not the live environment, and the parser reads no process-wide state. [VERIFIED_AT:d0045b1698f:784f0faed491]
- [x] CHK-FIX-007 [P1] Evidence is pinned by the `VERIFIED_AT` stamp on each task. [VERIFIED_AT:d0045b1698f:d765063d060e]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security
- [x] CHK-030 [P0] No secret appears in the diff: it adds doc rows, a test collector and a list parser. [VERIFIED_AT:d0045b1698f:26f352d84a0d]
- [x] CHK-031 [P0] The unquoted parser refuses any body it cannot read whole rather than truncating it (CHK-012). [VERIFIED_AT:d0045b1698f:a01198006d45]
- [x] CHK-032 [P1] N/A: no changed file touches authentication or authorisation. [VERIFIED_AT:d0045b1698f:8ac5752f608a]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation
- [x] CHK-040 [P1] `spec.md`, `plan.md` and this file name the same three source files and the same two suites. [VERIFIED_AT:d0045b1698f:3e92adfaf299]
- [x] CHK-041 [P1] `readUnquotedList` documents why it splits on quotes and braces and why it refuses brackets. The guard says why it skips `cli/runtime`. No comment names a spec path or finding id. [VERIFIED_AT:d0045b1698f:964c8bd7572f]
- [x] CHK-042 [P2] N/A: `ENV-REFERENCE.md` is the operator doc for these switches, and it is updated. [VERIFIED_AT:d0045b1698f:1342ec1c14bc]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization
- [x] CHK-050 [P1] Revert copies lived in the session scratchpad, outside the repository. [VERIFIED_AT:d0045b1698f:61cd165342b4]
- [x] CHK-051 [P1] The packet `scratch/` folder holds no file this work made. [VERIFIED_AT:d0045b1698f:6bbfed96792e]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary
| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-19
<!-- /ANCHOR:summary -->

---



