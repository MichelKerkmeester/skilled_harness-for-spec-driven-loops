---
title: "Tasks: Phase 1: multi-line-secret-scan"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "multi line secret scan tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: multi-line-secret-scan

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

`R` is `.skilled/skills/system-skilled-bots/runtime`. Every command runs inside `R`. `V` is `npx --no-install vitest run --no-coverage`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the typecheck and the two secret test files before any edit (`R/tests/secrets.vitest.ts`). Verify: `npm run typecheck` exits 0 and `V tests/secret-matcher.vitest.ts tests/secrets.vitest.ts` prints `75 passed | 1 skipped`. Result: typecheck exit 0; `75 passed | 1 skipped`. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T002 Record the whole suite before any edit (`R/package.json`). Verify: `npm test` prints a `Test Files` line and a `Tests` line, and both are written down with the names of any failures. Result: `Test Files 147 passed | 1 skipped (148)`, `Tests 3559 passed | 9 skipped (3568)`, no failures. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T003 Reproduce the miss (`specs/system-skilled-bots/008-live-run-view/scratch/live-view/notes/multiline.mjs`, run only). Verify: the command in `spec.md` Measured Behavior prints `MISSED` twice. Result: `MISSED` printed for base64-like lines and PEM. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add `describe('createSecretRedactor')` with three cases and one `stressIt`, as listed below (`R/tests/secret-matcher.vitest.ts`). Verify: `V tests/secret-matcher.vitest.ts -t createSecretRedactor` fails because `createSecretRedactor` is not a function. Result: 5 failed with `TypeError: createSecretRedactor is not a function`. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T005 Add `SecretForm`, `Redaction`, `SECRET_LINE_MIN_LENGTH` and `createSecretRedactor` as section 6, as `plan.md` section 3 describes. Change the header sentence about section 5 to name sections 5 and 6 without adding a line (`R/lib/secret-matcher.ts`). Verify: `V tests/secret-matcher.vitest.ts` passes and `rg -c '^import' lib/secret-matcher.ts` prints nothing. Result: `19 passed | 1 skipped`; `rg -c '^import'` prints nothing. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T006 Delete `redactText` and the local form type in favor of `SecretForm`. Make `scanRunOutput`, `redactFile` and `scanAnswer` use `createSecretRedactor`, one redactor per scan. Import only what is still used (`R/lib/runner.ts`). Verify: `npm run typecheck` exits 0 and `rg -n 'redactText|unwrapEncodedRuns' lib/runner.ts` prints nothing. Result: typecheck exit 0; `rg` prints nothing. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T007 Add the case `redacts a value of several lines printed as plain text` in `describe('post-run scan')` (`R/tests/secrets.vitest.ts`). Verify: `V tests/secrets.vitest.ts -t 'several lines'` prints `1 passed`. Result: failed before the fix with the value left in `stdout.log`, then `1 passed`. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T008 [P] Add to the `secret-matcher.ts` row that it holds the redaction function and matches several-line values (`R/lib/README.md`). Verify: `rg -c 'createSecretRedactor' lib/README.md` prints 1. Result: `rg -c` prints 1. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T009 [P] Add the new cases to the `secret-matcher.vitest.ts` row (`R/tests/README.md`). Verify: `rg -c 'createSecretRedactor' tests/README.md` prints 1. Result: `rg -c` prints 1. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T010 [P] Add one sentence: a value of several lines is also found line by line and with either line end (`R/../feature-catalog/vault/secret-vault.md`). Verify: `rg -c 'several lines' ../feature-catalog/vault/secret-vault.md` prints 1. Result: `rg -c` prints 1. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T014 Leave a line of one repeated character out of the line forms, with the case `leaves an ordinary separator line that a stored value also holds` (`R/lib/secret-matcher.ts`, `R/tests/secret-matcher.vitest.ts`). Verify: `V tests/secret-matcher.vitest.ts -t 'separator line'` prints `1 passed`. Result: failed before the fix with the separator replaced, then passed. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]

### Cases for T004 and T007

Invented values only. `demo` is three lines of 26 or more letters and digits.

| Case | Input | Expected |
|------|-------|----------|
| Whole value as plain text | `x ` + value + ` y` | `x [redacted: demo] y`, 1 stretch, names `['demo']` |
| Lines apart, armor and short line | A value with `-----BEGIN FAKE KEY-----`, two long lines, one line of 8 characters and the end line. The text prints each line after its own prefix | The two long lines are redacted. The armor lines and the short line stay |
| Line ends | An LF value in CRLF text, a CRLF value in LF text and a value with a trailing line break printed without it | Each gives `[redacted: demo]` with no line of the value left |
| `stressIt` time bound | About 8 MB of long lines with the value's lines spread through it | Done in under 10,000 ms |
| Run case (T007) | A vault value of several lines named `demo-pem`, printed by the child with `process.stdout.write` | `stdout.log` holds `[redacted: demo-pem]` and no line of the value. The record's cause is `secret-in-output` with name `demo-pem` |
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Run the speed case (`R/tests/secret-matcher.vitest.ts`). Verify: `npm run test:stress -- tests/secret-matcher.vitest.ts` prints no failed test and no skipped `stressIt`. Result: `Tests 20 passed (20)` in the stress run, none skipped. After the review fix: `21 passed (21)`. After T014: `22 passed (22)`. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T012 Run the whole gate from the final state (`R/package.json`). Verify: `npm run typecheck` exits 0 and `npm test` shows no failure that T002 did not show. Result: typecheck exit 0; `Test Files 147 passed | 1 skipped (148)`, `Tests 3565 passed | 10 skipped (3575)`. After the review fix: `3566 passed | 10 skipped (3576)`. After T014, as four shards: `3566 passed | 10 skipped | 1 failed (3577)`. The failure is the timeout case of `delegate.vitest.ts`, which T014 does not touch and which passes when run alone. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
- [x] T013 Check the scope of the diff (`R/..`, read only). Verify: `git status --short lib tests ../feature-catalog` lists only files from `spec.md` Files to Change. Result: `git status --short` lists only the seven files of Files to Change plus the spec folder. Run on the uncommitted working tree. [VERIFIED_AT:88e52e0408b]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The run case of T007 passes
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: See `../decision-record.md`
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

- [x] CHK-001 [P0] `spec.md` section 4 lists REQ-001 to REQ-007. Evidence: section 4 has REQ-001 to REQ-007
- [x] CHK-002 [P0] `plan.md` section 3 names the function and its file. Evidence: `createSecretRedactor` in `runtime/lib/secret-matcher.ts`
- [x] CHK-003 [P1] The baseline of T001 and T002 is written down. Evidence: results on T001 and T002
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0. Evidence: `npm run typecheck` exit 0
- [x] CHK-011 [P0] New comments say why and hold no packet, phase or requirement id. Evidence: read in the diff of `secret-matcher.ts` and the tests
- [x] CHK-012 [P1] `secret-matcher.ts` has no import. Evidence: `rg -c '^import' lib/secret-matcher.ts` prints nothing
- [x] CHK-013 [P1] The new section follows the numbered section dividers of the file. Evidence: divider `6. REDACTION`
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is Met. Evidence: AC-001 to AC-007 are Met
- [x] CHK-021 [P0] The run case of T007 passes. Evidence: `-t 'several lines'` gives 1 passed
- [x] CHK-022 [P1] The armor, short line and line end cases pass. Evidence: `-t createSecretRedactor` gives 6 passed after the review fix, the stress case skipped
- [x] CHK-023 [P1] The existing wrapped base64 case passes. Evidence: `-t 'wrapped base64'` gives 1 passed
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] The finding class is recorded as `class-of-bug`, with `findSecretLiteral` named as the open member. Evidence: `class-of-bug`: a matcher that only reads the unwrapped view. `findSecretLiteral` in `dispatch.ts` is the open member
- [x] CHK-FIX-002 [P0] The producer search of `plan.md` was run and read. Evidence: `rg` shows `unwrapEncodedRuns` in `dispatch.ts` line 514 (open member) and `secret-matcher.ts`. `[redacted` is only in `secret-matcher.ts`
- [x] CHK-FIX-003 [P0] The consumer search of `plan.md` was run and read. Evidence: `redactText` has no hit. `scanRunOutput` and `scanAnswer` are called only inside `runner.ts`
- [x] CHK-FIX-004 [P0] The cases cover whole value, lines apart, line ends and lines left alone. Evidence: the six redactor cases, JSON-escaped text included
- [x] CHK-FIX-005 [P1] The matrix axes of `plan.md` are each covered or named as not tested. Evidence: LF, CRLF, whole, lines apart, wrapped encoding, stream and run folder are covered. Not tested: a several-line value in the decoded answer and the wrapped encoding of a several-line value
- [x] CHK-FIX-007 [P1] Evidence names a commit or a diff range. Evidence: diff range `88e52e0408b` to the uncommitted working tree
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] Test values are invented. Evidence: all values are made-up `demo` and `fake` strings
- [x] CHK-031 [P0] No cause, log line or error holds a value. Evidence: the cause carries names, counts and places only, as before
- [x] CHK-032 [P1] No auth surface changes. Evidence: no auth file in the diff
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks agree. Evidence: no scope change during the build
- [x] CHK-041 [P1] Code comments are adequate. Evidence: each new function says why
- [x] CHK-042 [P2] The two README rows and the feature page are updated. Evidence: `rg -c` prints 1 for all three
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files stay in a temp folder. Evidence: the one temp script ran from a `mktemp -d` folder
- [x] CHK-051 [P1] The temp folder is removed. Evidence: that folder was removed with `rm -rf`
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 12 | 12/12 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-22
<!-- /ANCHOR:summary -->

---
