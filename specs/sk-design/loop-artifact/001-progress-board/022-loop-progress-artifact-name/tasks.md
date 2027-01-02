---
title: "Tasks: Phase 22: loop-progress-artifact-name"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "loop progress artifact name tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 22: loop-progress-artifact-name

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`. The edits of this phase are uncommitted in the worktree, so a done task carries `[EVIDENCE: ...]` with the command output this writing pass observed instead of a commit sha.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the operator request and the answer (this folder). Verify: `spec.md` of this folder quotes the request of 2027-01-02 and the answer "Yes, rename in docs (Recommended)". [EVIDENCE: spec.md of this folder quotes both on 2027-01-02]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Rename the prose in the mode docs, the hub, the feature catalog and the playbook (`.skilled/skills/sk-design/`). Verify: `grep -rln "loop progress artifact" .skilled/skills/sk-design/sk-design-loop-artifact/references/` prints the reference files, and the hub SKILL.md names the artifact. [EVIDENCE: the grep printed publishing-and-privacy.md, feature-catalog.md, features.md, command-reference.md, progress-board.md, README.md, states-and-records.md and writing-notes.md, and the hub SKILL.md printed lines 3 and 20 on 2027-01-02]
- [x] T003 Print the new question in `board.cjs` and its test (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/`). Verify: `grep -n "Do you want a loop progress artifact" board.cjs` prints line 317, and `board.test.cjs` line 277 asserts the same words. [EVIDENCE: both greps printed those lines on 2027-01-02]
- [x] T004 Update the commands that offer the artifact (`.skilled/commands/`). Verify: `grep -ln "loop progress artifact"` over the deep, create, design and speckit commands prints `deep/loop.md`, `create/goal.md`, `design/board.md`, `speckit/complete.md`, `speckit/implement.md` and `speckit/plan.md`. [EVIDENCE: the greps printed those files on 2027-01-02]
- [x] T005 Update the root README and the docs of system-deep-loop, system-spec-kit and sk-create-goal (`README.md`, `.skilled/skills/system-deep-loop/`, `.skilled/skills/system-spec-kit/`, `.skilled/skills/sk-doc/sk-create-goal/`). Verify: greps print README.md lines 332 and 634, the system-deep-loop SKILL.md and loop-contract.md, the system-spec-kit SKILL.md and the sk-create-goal SKILL.md. [EVIDENCE: all greps ran on 2027-01-02 and printed those files and lines]
- [x] T006 Add the keyword beside the old ones (`.skilled/skills/sk-design/mode-registry.json`). Verify: a json read prints the aliases of `sk-design-loop-artifact` with both "progress board" and "loop progress artifact". [EVIDENCE: the python3 json read printed both keywords in the alias list on 2027-01-02]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Rebuild the compiled route manifests, the routing baseline and the trigger index (`.skilled/bin/lib/compiled-routing/`, `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/` and the trigger index). Verify: the rebuild commands exit 0. [EVIDENCE: the rebuild ran on 2027-01-02 on the final code state and covered the command bridges, the advisor build, the agent and prompt mirrors of five runtimes, the compiled route manifests of sk-doc, sk-design and system-deep-loop, the skill graph, the routing baseline, the parent metadata and the trigger index, and the routing baseline lost no prompt]
- [x] T008 Check that "make a loop progress artifact for this packet" returns `/design:board` (the advisor probe). Verify: the probe prints the command `/design:board` for that phrase. [EVIDENCE: the routing check ran on 2027-01-02 and "make a loop progress artifact for this packet" returns `/design:board`]
- [x] T009 Run the one test stage (the whole repository gate). Verify: the lead runs it once from the final state and every suite prints green. [EVIDENCE: the stage ran on 2027-01-02 on the final code state, 35 light gates exit 0, the advisor suites passed 3423 tests in 190 files, hooks passed 546, doctor passed 7 suites, the sk-doc script tests passed and the board tests passed 148]
- [ ] T010 Land the work on main through sk-git finish (`git log`). Verify: the phase ships after v4.2.3.0 and `git log` on main names the landing commit.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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

- [x] CHK-001 [P0] The request and the scope are documented in `spec.md` [EVIDENCE: spec.md of this folder quotes the request of 2027-01-02 and names the scope]
- [x] CHK-002 [P0] The technical approach is defined in `plan.md` [EVIDENCE: plan.md of this folder names the pattern and the components]
- [x] CHK-003 [P1] The dependency on phase 021 is identified [EVIDENCE: the parent spec.md map marks phase 021 Complete]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The one test stage runs green on the changed script, test and command files [EVIDENCE: 35 light gates exit 0, the advisor suites passed 3423 tests in 190 files, hooks passed 546, doctor passed 7 suites, the sk-doc script tests passed and the board tests passed 148, all on 2027-01-02 on the final code state]
- [x] CHK-011 [P1] The rename keeps every identifier: `/design:board`, `board.cjs`, `board.html`, `--board` and the handover line that starts with `Board:` [EVIDENCE: the json read printed the command `/design:board`, `board.cjs` printed the new question at line 317, and `.skilled/commands/speckit/handoff.md` still carries the `Board:` line at line 131 on 2027-01-02]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] The printed question is `Do you want a loop progress artifact for this work?` [EVIDENCE: grep printed board.cjs line 317 and board.test.cjs line 277 on 2027-01-02]
- [x] CHK-021 [P0] The keyword "loop progress artifact" stands beside the old keywords [EVIDENCE: the json read of mode-registry.json printed both keywords in the aliases on 2027-01-02]
- [x] CHK-022 [P1] The commands, the root README and the three other skills name the artifact [EVIDENCE: the greps of tasks T004 and T005 printed those files on 2027-01-02]
- [x] CHK-023 [P1] The generated routing files are rebuilt and the routing check runs [EVIDENCE: the rebuild ran on 2027-01-02 on the final code state and the routing baseline lost no prompt, and the routing check returns `/design:board` for "make a loop progress artifact for this packet"]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase answers an operator request, not a review finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The change touches no auth, secret or input surface [EVIDENCE: the changed files are documents, one script line, one test line and JSON registries, read in this worktree on 2027-01-02]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same surface [EVIDENCE: all three documents of this folder were written in one pass on 2027-01-02 and name the loop progress artifact with `/design:board` unchanged]
- [x] CHK-041 [P1] The renamed prose follows the wording rules: the view named Board keeps its name, and the old keywords and typed prompts stay [EVIDENCE: the mode-registry.json read printed the old keywords beside the new one, and the greps of this pass found the kept identifiers unchanged on 2027-01-02]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files stay in `scratch/` and out of commits [EVIDENCE: git status lists no scratch path on 2027-01-02]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 7 | 7/7 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-02
<!-- /ANCHOR:summary -->

---

