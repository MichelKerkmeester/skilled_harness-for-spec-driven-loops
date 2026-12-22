---
title: "Tasks: Close every open end of system-skilled-bots"
description: "Ordered tasks that close the bots skill open ends, each with the command that proves it."
trigger_phrases:
  - "open ends closeout tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Close every open end of system-skilled-bots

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
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

`B` is `.skilled/skills/system-skilled-bots`. `K` is `specs/system-skilled-bots/005-bots-refinement-research`.

- [x] T001 Record the bots and deep-loop suites on the unedited tree (`K/031-open-ends-closeout/goal.md`). Verify: the log table holds both totals.
- [x] T002 Reproduce each red CI check locally (`.github/workflows/`). Verify: each command prints the failure named in the CI log.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Hold the deep menus to their own option C wording (`.skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs`). Verify: `node --test` on the file prints `fail 0`.
- [x] T004 Add the four status keywords (`B/ROUTER.md`). Verify: the vocabulary drift check prints no missing term for the bots hub.
- [x] T005 Repin the holdout corpus (`specs/system-deep-loop/loop-architecture/003-deprecate-improvement-modes/013-drift-guard-repairs/baseline/routing-baseline.json`). Verify: the pin check and `score-routing-corpus.py` exit 0.
- [x] T006 Regenerate the README manifest (`.skilled/skills/sk-doc/scripts/tests/test_readme_manifest.py`). Verify: the test exits 0.
- [x] T007 Repair the ten skills that fail strict packaging (`.skilled/skills/`). Verify: `package_skill.py --check --strict` passes for every skill.
- [x] T008 Use one channel setup command name (`B/INSTALL-GUIDE.md`). Verify: a search for the old form finds only history, the lines that say the old name keeps working and the search phrases of the eleven channel sheets.
- [x] T009 Print the plain reason in the attention list and the sidebar (`B/runtime/bots-tui/src/state/attention.rs`). Verify: `cargo test --locked` passes with the new assertions.
- [x] T010 Test a bot with no conversation (`B/runtime/bots-tui/`). Verify: the new test passes.
- [x] T011 Decide each remaining mockup gap (`K/031-open-ends-closeout/implementation-summary.md`). Verify: each gap has one row with its reason.
- [x] T012 Run the Seatbelt probe (`K/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md`). Verify: the ADR-001 probe table has a row per CLI.
- [x] T013 Run one Claude cloud task (`K/022-cloud-hosting-build/001-vendor-sandbox-spike/`). Verify: the packet holds the printed result.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Run both whole suites from the final state (`B/runtime`). Verify: `npx vitest run --no-coverage` prints 0 failed, or each failure is named and also fails on the unedited tree. Evidence: bots 3,558 passed, 10 skipped, 0 failed. Deep-loop 4,678 passed, 10 skipped, 0 failed.
- [x] T015 Close the waiting phases (`K/`). Verify: `validate.sh --strict` prints `RESULT: PASSED` for each. Evidence: all 24 edited phases under 019, 020, 021, 022, 024 and 026 print it with 0 errors and 0 warnings after their metadata was regenerated.
- [x] T016 Close the parents (`specs/system-skilled-bots/`). Verify: no parent reads Draft while its children all read Complete. Evidence: all seven parents read Complete, and their recursive strict runs print `RESULT: PASSED` for every child with no `FAILED`.
- [x] T017 Close the improvement loop packet (`specs/system-skilled-bots/004-continuous-improvement/`). Verify: `validate.sh --strict` prints `RESULT: PASSED`. Evidence: the packet and its 27 nested folders print it on 2026-12-22, and its status reads Complete.
- [ ] T018 Rerun every formerly red CI command (`.github/workflows/`). Verify: each exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The live checks have their output in the packets that asked for them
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

- [ ] CHK-001 [P0] Requirements documented in spec.md
- [ ] CHK-002 [P0] Technical approach defined in plan.md
- [ ] CHK-003 [P1] Dependencies identified and available
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `cargo fmt --check` and `cargo clippy --locked -- -D warnings` exit 0
- [ ] CHK-011 [P0] The bots `npm run typecheck` exits 0
- [ ] CHK-012 [P1] An unknown reason code still prints as it is
- [ ] CHK-013 [P1] Code follows project patterns
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] Both whole suites ran from the final state
- [ ] CHK-022 [P1] A bot with no conversation has a test
- [ ] CHK-023 [P1] A failed live check records its printed error
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets
- [ ] CHK-031 [P0] No new external input is read
- [ ] CHK-032 [P1] No login or grant changed
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized
- [ ] CHK-041 [P1] Code comments adequate
- [x] CHK-042 [P2] The bots changelog names the user-visible changes
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only
- [ ] CHK-051 [P1] scratch/ cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 12 | 0/12 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-21
<!-- /ANCHOR:summary -->

