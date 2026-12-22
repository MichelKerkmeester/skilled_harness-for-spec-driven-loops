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

- [x] T014 Run both whole suites from the final state (`B/runtime`). Verify: `npx vitest run --no-coverage` prints 0 failed, or each failure is named and also fails on the unedited tree. Evidence: on 2026-12-22, bots 3,558 passed, 9 skipped, 0 failed and deep-loop 4,694 passed, 10 skipped, 0 failed.
- [x] T015 Close the waiting phases (`K/`). Verify: `validate.sh --strict` prints `RESULT: PASSED` for each. Evidence: all 24 edited phases under 019, 020, 021, 022, 024 and 026 print it with 0 errors and 0 warnings after their metadata was regenerated.
- [x] T016 Close the parents (`specs/system-skilled-bots/`). Verify: no parent reads Draft while its children all read Complete. Evidence: all seven parents read Complete, and their recursive strict runs print `RESULT: PASSED` for every child with no `FAILED`.
- [x] T017 Close the improvement loop packet (`specs/system-skilled-bots/004-continuous-improvement/`). Verify: `validate.sh --strict` prints `RESULT: PASSED`. Evidence: the packet and its 27 nested folders print it on 2026-12-22, and its status reads Complete.
- [x] T018 Rerun every formerly red CI command (`.github/workflows/`). Verify: each exits 0. Evidence: Every group exits 0 on 2026-12-22, the design copy step and the five OpenCode battery unit test files (77 passed) among them.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The live checks have their output in the packets that asked for them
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

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: nine requirements in `spec.md` section 4]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: `plan.md` sections 3 and 4]
- [x] CHK-003 [P1] Dependencies identified and available [EVIDENCE: `plan.md` section 6. The cloud start is refused without a terminal, and that error is recorded]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo fmt --check` and `cargo clippy --locked -- -D warnings` exit 0 [EVIDENCE: both exit 0, clippy with `--all-targets`, on 2026-12-22 after the last Rust edit]
- [x] CHK-011 [P0] The bots `npm run typecheck` exits 0 [EVIDENCE: exit 0 on 2026-12-22]
- [x] CHK-012 [P1] An unknown reason code still prints as it is [EVIDENCE: `preview_reads_a_known_reason_code_in_plain_words` in `attention.rs` holds `denied` to itself]
- [x] CHK-013 [P1] Code follows project patterns [EVIDENCE: every view calls the one `reason_headline` in `health.rs`, and the independent code review names no pattern finding]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: `acceptance-criteria.md` section 2]
- [x] CHK-021 [P0] Both whole suites ran from the final state [EVIDENCE: Both runs of 2026-12-22 were made in three shards on the tree merged with main. Bots, on `c113ae494f4`: 3,558 passed, 9 skipped, 0 failed. After it only documents and workflow files changed, and the four bots test files that read the documents were rerun: 110 passed. Deep-loop, on `1c6480cd67f`: 4,694 passed, 10 skipped, 0 failed. Both suites ran once more on the closing commit `f221b61339c` while another session used the machine. Three tests failed there: a codex deadline case in `delegate.vitest.ts`, the live tree facts case and one account switch case in `quota-failover-run.vitest.ts`. The codex case had a tenth of a second to start, so its deadline was raised like its neighbour's. All three files were then rerun whole and print 0 failed]
- [x] CHK-022 [P1] A bot with no conversation has a test [EVIDENCE: `dl_17_a_bot_with_no_run_opens_the_page` in `tests/panes/dl_17.rs`]
- [x] CHK-023 [P1] A failed live check records its printed error [EVIDENCE: `--cloud requires an interactive terminal` in `022-cloud-hosting-build/decision-record.md`]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets [EVIDENCE: the diff was read in full and adds no credential]
- [x] CHK-031 [P0] No new external input is read [EVIDENCE: the runtime diff changes printed words only]
- [x] CHK-032 [P1] No login or grant changed [EVIDENCE: no auth, grant or approval file is in the diff]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized [EVIDENCE: the Files to Change table names every group that still differs from main]
- [x] CHK-041 [P1] Code comments adequate [EVIDENCE: each changed test and workflow step says why, with no packet label]
- [x] CHK-042 [P2] The bots changelog names the user-visible changes
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only [EVIDENCE: `git status` lists no stray file. Logs stayed in the session scratchpad outside the repository]
- [x] CHK-051 [P1] scratch/ cleaned before completion [EVIDENCE: `scratch/` holds only `.gitkeep`]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-22
<!-- /ANCHOR:summary -->

