---
title: "Tasks: Phase 4: handover-and-doc-drift-fixes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "handover and doc drift fixes tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: handover-and-doc-drift-fixes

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

`H` is `.skilled/hooks/session-handover`. `PB` is `.skilled/skills/system-skilled-bots/manual-testing-playbook`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
- [x] T001 Record the suite baseline and the stale tab-name inventory (`H/tests/relaunch-core.test.cjs`, `PB/`). Verify: the suite prints `tests 189` and `fail 0`, and the inventory counts 20 files. Evidence (2026-12-19): the suite printed `tests 189` and `fail 0` before the change, and the inventory matched the root file and 19 pages under `conversations/` and `bot-identity/`, the same 20 files `git diff --name-only` now lists under `PB/`. [VERIFIED_AT:f27cd83bf06:62d592da9700]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
- [x] T002 Add `SEED_TAG`, build `CLAIM_SEED_PREFIX` from it, check it in `resolveOperatorInstruction`, and read it in `nudge.cjs` (`H/lib/relaunch-core.cjs`, `H/lib/nudge.cjs`). Verify: a new case beside the claim-command case passes and fails with the check reverted to `CLAIM_SEED_PREFIX`. Evidence (2026-12-19): `SEED_TAG` is at `H/lib/relaunch-core.cjs:52`, `CLAIM_SEED_PREFIX` is built from it at `:53`, the check is at `:1710` and the export at `:3038`. `H/lib/nudge.cjs:19` reads `core.SEED_TAG`. The two cases start at `H/tests/relaunch-core.test.cjs:3682`. The suite printed `tests 191`, `pass 191`, and with `:1710` reverted to `CLAIM_SEED_PREFIX` it printed `pass 189`, `fail 2`. [VERIFIED_AT:f27cd83bf06:624a703521c2]
- [x] T003 Replace the stale tab names in the playbook root, `conversations/` and `bot-identity/` (`PB/`). Verify: the REQ-002 inventory prints nothing. Evidence (2026-12-19): the inventory printed nothing with `rg` exit 1, and BOT-171's title, description, prompt and expected signals in the root now match its page. [VERIFIED_AT:f27cd83bf06:6d8c51f33ddc]
- [x] T004 Reconcile the F-09 lines of the 019/008 review (`specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/review/review.md`). Verify: `rg -n "F-09 is not fixed" <review>` prints nothing. Evidence (2026-12-19): the phrase is gone, and lines 280 and 292 now say F-09 was open at the first pass and is fixed, matching its `fixed` line at 161. [VERIFIED_AT:f27cd83bf06:2af39b0a4f7c]
- [x] T005 Correct the 061 row count, line numbers, reasons and NFR (`specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/`). Verify: each cited line matches a `grep -n` of the code. Evidence (2026-12-19): 061/001 NFR-P01 and 061/002 AC-001, AC-002 and REQ-001 were reread against the code they cite, and both packets printed `RESULT: PASSED` under `validate.sh --strict`. [VERIFIED_AT:f27cd83bf06:22dbf6da81d7]
- [x] T006 Correct the 029 limitation and T019 row, the cli-pi model names, the 024/011 scope and the 021/018 REQ-008 and scope row. Verify: each cited claim matches a read of its code. Evidence (2026-12-19): `cli-reference.md:243` names all five GPT-6 rows, and the 029, 024/011 and 021/018 packets each printed `RESULT: PASSED` under `validate.sh --strict` after their derived metadata was repaired. [VERIFIED_AT:f27cd83bf06:a5b1c881cffa]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
- [x] T007 Rerun the session-handover suites and `validate_document.py` on each edited playbook file (`H/tests/`, `PB/`). Verify: no failure and exit 0 on each file. Evidence (2026-12-19): `node --test H/tests/*.test.cjs` printed `tests 1082`, `pass 1082`, `fail 0`, and `validate_document.py` exited 0 on each of the 20 playbook files. [VERIFIED_AT:f27cd83bf06:5f10849451e7]
- [x] T008 Run the step 11 review on the changed files. Verify: the review returns no P0 and no open P1. Evidence (2026-12-19): two narrow DeepSeek passes returned one P1 and two P2, no P0. Both P2 were fixed: the nudge test now uses a real context nudge, and the 061 AC-002 sentence counts three calls. The P1, that an operator could type the bare tag, was declined because the claim seed it replaced is the same kind of public literal, as `implementation-summary.md` Key Decisions records. [VERIFIED_AT:f27cd83bf06:082e73a6fd33]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
- [x] All tasks marked `[x]` [VERIFIED_AT:f27cd83bf06:48f199ca2b41]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:f27cd83bf06:dfdf9422c311]
- [x] Manual verification passed: the tag check fails its test when reverted [VERIFIED_AT:f27cd83bf06:b67a4032117d]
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
- [x] CHK-001 [P0] Requirements documented in spec.md: REQ-001 to REQ-004 with one acceptance row each. [VERIFIED_AT:f27cd83bf06:c66d1989cae1]
- [x] CHK-002 [P0] Technical approach defined in plan.md: the shared tag, the wording map and the doc corrections. [VERIFIED_AT:f27cd83bf06:f2a9a6f6503b]
- [x] CHK-003 [P1] Dependencies identified and available: `rg`, `node --test` and `validate_document.py` all ran. [VERIFIED_AT:f27cd83bf06:37e529968566]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality
- [x] CHK-010 [P0] `node --check` exits 0 on both changed library files, rerun 2026-12-19. [VERIFIED_AT:f27cd83bf06:4775f4c421d3]
- [x] CHK-011 [P0] The session-handover suites print no failure: `tests 1082`, `pass 1082`, `fail 0`. [VERIFIED_AT:f27cd83bf06:533bc5eb35ba]
- [x] CHK-012 [P1] The claim seed prefix keeps its exact value, so `notePathFromSeed` parses as before: the template at `relaunch-core.cjs:53` expands to the old literal `[session-handover] claim and continue handoff `, and the claim-command case still passes. [VERIFIED_AT:f27cd83bf06:dd8404d5059b]
- [x] CHK-013 [P1] One tag constant serves both modules, with no second literal: `rg "'\[session-handover\]'" H/lib` finds only `relaunch-core.cjs:52`. [VERIFIED_AT:f27cd83bf06:6a05856a0ed3]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist
- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is Met. [VERIFIED_AT:f27cd83bf06:b918cadcaa03]
- [x] CHK-021 [P0] The new case fails with the fix reverted: `pass 189`, `fail 2`. [VERIFIED_AT:f27cd83bf06:dc228c3134fa]
- [x] CHK-022 [P1] Edge cases: a claim-seed first turn still resolves to the note's instruction, as the claim-command case shows. [VERIFIED_AT:f27cd83bf06:12213ab17940]
- [x] CHK-023 [P1] Error scenario: a nudge first turn with no claimed note stores nothing, the second new case. [VERIFIED_AT:f27cd83bf06:be5c4d2b4351]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS
- [x] CHK-FIX-001 [P0] Finding classes: the seed check is `class-of-bug` (every hook-typed first turn), the playbook names are `class-of-bug` (every stale tab name), and the doc corrections are `instance-only`. [VERIFIED_AT:f27cd83bf06:4c8cbd26a384]
- [x] CHK-FIX-002 [P0] Same-class inventory: every text the hook types starts with the tag, so one check covers each nudge form, and the tab-name `rg` inventory prints nothing over the root, `conversations/` and `bot-identity/`. [VERIFIED_AT:f27cd83bf06:44f3137a2fc8]
- [x] CHK-FIX-003 [P0] Consumer inventory: `SEED_TAG` is read by `resolveOperatorInstruction` and by `nudge.cjs`, and `CLAIM_SEED_PREFIX` keeps its readers `notePathFromSeed` and the claim seed writer. [VERIFIED_AT:f27cd83bf06:c1a935755010]
- [x] CHK-FIX-004 [P0] Adversarial cases named: a nudge first turn with a claimed note, the same with none, and an operator typing the bare tag, which the review raised and Key Decisions answers. [VERIFIED_AT:f27cd83bf06:bf711a3d9e48]
- [x] CHK-FIX-005 [P1] Matrix: first turn kind (claim seed, nudge, operator text) by claimed note (present, absent). [VERIFIED_AT:f27cd83bf06:58b0e0ed2e68]
- [x] CHK-FIX-006 [P1] Process-wide state checked: N/A, the check reads the captured first turn and the claimed note only. [VERIFIED_AT:f27cd83bf06:48d02d1a01f0]
- [x] CHK-FIX-007 [P1] Evidence pinned by the `VERIFIED_AT` stamp on each task. [VERIFIED_AT:f27cd83bf06:5f3bc0ddb5c0]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security
- [x] CHK-030 [P0] No secret appears in the diff: a grep of the added lines for key, secret, token and password found none. [VERIFIED_AT:f27cd83bf06:b4e505df002a]
- [x] CHK-031 [P0] The stored instruction stays within its budget: the cap code is unchanged and the instruction still comes from the claimed note. [VERIFIED_AT:f27cd83bf06:c630ff793e74]
- [x] CHK-032 [P1] No changed file touches authentication. [VERIFIED_AT:f27cd83bf06:a44f3a4f2763]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation
- [x] CHK-040 [P1] `spec.md`, `plan.md` and this file name the same files: `plan.md` names the playbook and the six docs by description. [VERIFIED_AT:f27cd83bf06:26456ea2e6a6]
- [x] CHK-041 [P1] No comment names a spec path or finding id: a grep of the added lines found none. [VERIFIED_AT:f27cd83bf06:a0649413b602]
- [x] CHK-042 [P2] The playbook wording matches the swept pages: each root line copies its `terminal-screen/` sentence. [VERIFIED_AT:f27cd83bf06:4b9e469bd086]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization
- [x] CHK-050 [P1] Revert copies live in the session scratchpad. [VERIFIED_AT:f27cd83bf06:8af31602542c]
- [x] CHK-051 [P1] The packet `scratch/` folder holds only `.gitkeep`. [VERIFIED_AT:f27cd83bf06:d6fa7e696028]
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
