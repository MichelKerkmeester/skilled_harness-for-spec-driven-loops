---
title: "Tasks: Phase 16: remove-create-benchmark-command"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "remove create benchmark command tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 16: remove-create-benchmark-command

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`. The edits of this phase landed on main in commit `79950b71756` on 2027-01-02, and a done task carries `[EVIDENCE: ...]` with the command output this writing pass observed in the worktree before that landing.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the operator request and inventory the command surface (`.skilled/commands/`). Verify: `find .skilled/commands -mindepth 2 -name "*.md" -not -path "*fixtures*" | wc -l` prints 52, and `find .skilled/commands/create -name "*.md" | wc -l` prints 11. [EVIDENCE: both commands ran on 2027-01-02 in this worktree and printed 52 and 11] [VERIFIED_AT:79950b71756:716d5d5209bd]
- [x] T002 Read the old command at HEAD to compare its options (`.skilled/commands/create/benchmark.md` at HEAD). Verify: `git show HEAD:.skilled/commands/create/benchmark.md` prints the argument hint with `--family=<family> [--date YYYY-MM-DD] [--path <dir>] [:auto|:confirm]`. [EVIDENCE: git show printed exactly that hint on 2027-01-02] [VERIFIED_AT:79950b71756:c1c1d756983e]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Delete `/create:benchmark` and its four runtime copies (`.skilled/commands/create/benchmark.md`, `.claude/commands/create/benchmark.md`, `.codex/prompts/create-benchmark.md`, `.pi/prompts/create-benchmark.md`, `.vibe/prompts/create-benchmark.md`). Verify: `ls .skilled/commands/create/benchmark.md` prints "No such file or directory", and `git status --short` lists the five deletions. [EVIDENCE: ls printed "No such file or directory" and git status listed all five paths as deleted on 2027-01-02] [VERIFIED_AT:79950b71756:74839107f1c2]
- [x] T004 Keep the benchmark work as the third operation of the playbook command (`.skilled/commands/create/manual-testing-playbook.md`). Verify: the argument hint names `<skill-or-mode> benchmark <spec-packet>` with the same options as the old command. [EVIDENCE: grep printed the hint with `benchmark <spec-packet> [create|update] --family=<family> [--date YYYY-MM-DD] [--path <dir>] [:auto|:confirm]` on 2027-01-02] [VERIFIED_AT:79950b71756:12d77ac45957]
- [x] T005 Rename the two command assets (`.skilled/commands/create/assets/`). Verify: `ls .skilled/commands/create/assets/ | grep -i benchmark` prints `create-manual-testing-playbook-benchmark-presentation.txt` and `create-manual-testing-playbook-benchmark.yaml`. [EVIDENCE: the ls printed exactly those two names on 2027-01-02] [VERIFIED_AT:79950b71756:7eedbcc349a8]
- [x] T006 Point the hub mode at the playbook command (`.skilled/skills/sk-doc/mode-registry.json`). Verify: a json read prints `sk-create-manual-testing-playbook` and `sk-create-manual-testing-playbook-benchmark`, both with the command `/create:manual-testing-playbook`. [EVIDENCE: the python3 json read printed both modes with that command and 14 modes total on 2027-01-02] [VERIFIED_AT:79950b71756:b1966e80fa41]
- [x] T007 Key the small-edit gate on the mode (`.skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts`). Verify: `SMALL_EDIT_GATED_MODES` names modes, and the comment says the gate keys on the mode because two modes can share one command. [EVIDENCE: sed printed the set and the comment at lines 983 to 987 on 2027-01-02] [VERIFIED_AT:79950b71756:0283996a72f7]
- [x] T008 Update the root README, the command READMEs, the agent file `markdown.md` and its mirrors, the command bridges and the prompts (`README.md`, `.skilled/commands/README.txt`, `.skilled/commands/create/README.txt`, `.skilled/agents/markdown.md`). Verify: the command READMEs name the unified command with its benchmark operation, `grep -n benchmark .skilled/agents/markdown.md` names the playbook command, and `grep -rln "/create:benchmark" .skilled README.md` prints only changelogs, fixtures and old reports. [EVIDENCE: all three greps ran on 2027-01-02, the READMEs printed the unified hint, markdown.md printed lines 200 and 289, and the name search printed only changelog, fixture and z_benchmark paths] [VERIFIED_AT:79950b71756:5be1f232f23c]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Rebuild the compiled route manifests, the routing baseline and the trigger index (`.skilled/bin/lib/compiled-routing/`, `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/` and the trigger index). Verify: the rebuild commands exit 0, and no generated file names `/create:benchmark` as a live command. [EVIDENCE: the rebuild ran on 2027-01-02 on the final code state and covered the command bridges, the advisor build, the agent and prompt mirrors of five runtimes, the compiled route manifests of sk-doc, sk-design and system-deep-loop, the skill graph, the routing baseline, the parent metadata and the trigger index, and the routing baseline lost no prompt] [VERIFIED_AT:79950b71756:e76b404abf6e]
- [x] T010 Run the one test stage (the whole repository gate). Verify: the lead runs it once from the final state and every suite prints green. [EVIDENCE: the stage ran on 2027-01-02 on the final code state, 35 light gates exit 0, the advisor suites passed 3423 tests in 190 files, hooks passed 546, doctor passed 7 suites, the sk-doc script tests passed and the board tests passed 148. The tests found two faults and both were repaired: the three-column table in `.skilled/commands/create/manual-testing-playbook.md` and the pinned count in `command-metadata-e2e.vitest.ts`, from 35 to 34] [VERIFIED_AT:79950b71756:322865437004]
- [x] T011 Land the work on main through sk-git finish (`git log`). Verify: the phase ships after v4.2.3.0 and `git log` on main names the landing commit. [EVIDENCE: sk-git finish landed the phase on main in commit `79950b71756` on 2027-01-02, after v4.2.3.0, and `git log main` names that commit] [VERIFIED_AT:79950b71756:f7144c41c8b8]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [VERIFIED_AT:79950b71756:48f199ca2b41]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:79950b71756:dfdf9422c311]
- [x] Manual verification passed. The lead session read every hand-edited diff before the commit, and no person checked it by hand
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

- [x] CHK-001 [P0] The request and the scope are documented in `spec.md` [EVIDENCE: spec.md of this folder quotes the request of 2027-01-02 and names the scope] [VERIFIED_AT:79950b71756:20957395a61d]
- [x] CHK-002 [P0] The technical approach is defined in `plan.md` [EVIDENCE: plan.md of this folder names the pattern and the components] [VERIFIED_AT:79950b71756:356ece8e52fc]
- [x] CHK-003 [P1] The dependency on phase 015 is identified [EVIDENCE: the parent spec.md map marks phase 015 Complete] [VERIFIED_AT:79950b71756:2b965e0ca0dc]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The one test stage runs green on the changed TypeScript, JSON and command files [EVIDENCE: 35 light gates exit 0, the advisor suites passed 3423 tests in 190 files, hooks passed 546, doctor passed 7 suites, the sk-doc script tests passed and the board tests passed 148, all on 2027-01-02 on the final code state] [VERIFIED_AT:79950b71756:2d62b62a2cb0]
- [x] CHK-011 [P1] The changed comment in `command-attach.ts` keeps the durable why and names no spec path or packet number [EVIDENCE: sed printed the comment at lines 983 to 987, which says the gate keys on the mode because two modes can share one command] [VERIFIED_AT:79950b71756:5cf128395f39]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] `/create:benchmark` and its four runtime copies are gone [EVIDENCE: ls printed "No such file or directory" and git status listed the five deletions on 2027-01-02] [VERIFIED_AT:79950b71756:f941fe2b4a55]
- [x] CHK-021 [P0] The benchmark operation keeps the options of the old command [EVIDENCE: git show printed the old hint and grep printed the new hint with the same options on 2027-01-02] [VERIFIED_AT:79950b71756:a72420e27b8c]
- [x] CHK-022 [P1] Two hub modes share the command `/create:manual-testing-playbook` [EVIDENCE: the json read of mode-registry.json printed both modes with that command on 2027-01-02] [VERIFIED_AT:79950b71756:e384b6480160]
- [x] CHK-023 [P1] The compiled route manifests, the routing baseline and the trigger index are rebuilt [EVIDENCE: the rebuild ran on 2027-01-02 on the final code state and covered the command bridges, the advisor build, the agent and prompt mirrors of five runtimes, the compiled route manifests of sk-doc, sk-design and system-deep-loop, the skill graph, the routing baseline, the parent metadata and the trigger index, and the routing baseline lost no prompt] [VERIFIED_AT:79950b71756:7f6acc7dca7e]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase answers an operator request, not a review finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The change touches no auth, secret or input surface [EVIDENCE: the changed files are command documents, JSON registries and one routing gate, read in this worktree on 2027-01-02] [VERIFIED_AT:79950b71756:fa69d0635fc1]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same command surface [EVIDENCE: all three documents of this folder were written in one pass on 2027-01-02 and name `/create:manual-testing-playbook` with its benchmark operation] [VERIFIED_AT:79950b71756:4348aa9e6e87]
- [x] CHK-041 [P1] The command READMEs and the agent file name the owner [EVIDENCE: grep printed the unified hint in both READMEs and lines 200 and 289 of markdown.md on 2027-01-02] [VERIFIED_AT:79950b71756:6d1803c1db8b]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files stay in `scratch/` and out of commits [EVIDENCE: git status lists no scratch path on 2027-01-02] [VERIFIED_AT:79950b71756:f3eaeadc4099]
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

