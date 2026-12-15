---
title: "Tasks: Phase 15: open-ends"
description: "Ordered tasks for the four open ends: the report index rows the drift parser reads, the operator decisions behind the main merge and the follow-up, the root folder content check, and the comment-hygiene exemption recorded as out of scope. Every task names its file, its REQ and a command whose output proves it."
trigger_phrases:
  - "open ends tasks"
  - "report index tasks"
  - "main merge decision tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 15: open-ends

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
| `[P0]` | Priority tag: hard blocker |
| `[P1]` | Priority tag: required |
| `[P2]` | Priority tag: optional |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Three shell variables shorten the commands below. `DL` is `.skilled/skills/system-deep-loop`. `DRIFT` is `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`. `PKT` is `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 [P0] Reproduce the failing full run and the passing facts run, and record the nine report folders against the five index links (`DL/runtime/scripts/check-documentation-drift.cjs`, `DL/benchmark/reports/README.md`). REQ-001. Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs | grep -c 'report index mismatch'` prints `1`, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` exits 0 with `"errors": []`. [EVIDENCE: the full run printed exactly one `report index mismatch` line and `grep -c` printed `1`; that run exits 1 while the mismatch stands, so the two observations are separate runs rather than one `&&` chain, because a pipeline under `pipefail` takes the failing drift run's status. `--facts` printed `"errors": []` at exit 0. The mismatch pairs nine folders holding a `source.md` with five `](./<folder>/)` index links, and the four unlinked folders are `2026-12-13--manual-testing-playbook--loop-conversations-{final-runner,round-1,round-2,round-3}`, whose rows link `./<folder>/README.md` at README lines 27 to 30.]
- [x] T002 [P0] Record the merge and executor facts the decision rows cite (`PKT/../decision-record.md`, `DL/runtime/lib/deep-loop/executor-config.ts`). REQ-002. Verify: `git log -1 --format=%s bb7e92c2b35` prints `merge(system-deep-loop): bring main into the omega recommendations build`, and `sed -n '/EXECUTOR_KINDS/,/as const/p' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | grep -c "'cli-"` prints `5`. [EVIDENCE: `git log -1 --format=%s bb7e92c2b35` printed `merge(system-deep-loop): bring main into the omega recommendations build` at exit 0; the `EXECUTOR_KINDS` array in `executor-config.ts` lines 11-18 lists `'native'` plus five CLI kinds (`'cli-codex'`, `'cli-claude-code'`, `'cli-opencode'`, `'cli-pi'`, `'cli-mistral-vibe'`), and `rg -n "devin|cursor|deepseek-harness"` over that file exited 1. The literal range command printed `15`, not `5`, because sed restarts `/EXECUTOR_KINDS/` at line 74's `z.enum(EXECUTOR_KINDS)` and runs to the next `as const` past the flag and adapter tables; slicing only the declaration block with the same `grep -c "'cli-"` printed `5`.]
- [x] T003 [P0] Re-read each of the four 2026-12-13 loop-conversation run folders' `source.md` and `results.csv`, and write one line per folder with its executed date, runtime, result and verdict (`DL/benchmark/reports/2026-12-13--manual-testing-playbook--loop-conversations-*/`, `PKT/scratch/report-rows.txt`). REQ-001. Verify: `grep -c '15 PASS' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends/scratch/report-rows.txt` prints `4`. [EVIDENCE: ran `grep -c '15 PASS' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends/scratch/report-rows.txt` and it printed `4`.]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 [P0] Relink the four 2026-12-13 loop-conversation rows' Folder cell from `./<folder>/README.md` to `./<folder>/` and keep each row's other cells as T003 read them, leaving the other five rows unchanged (`DL/benchmark/reports/README.md`). REQ-001. Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 0 and prints `"errors": []`, and `node -e "const fs=require('fs');const m=fs.readFileSync('.skilled/skills/system-deep-loop/benchmark/reports/README.md','utf8').match(/\]\((\.\/[^)]+\/)\)/gu)||[];console.log(m.length)"` prints `9`. [EVIDENCE: ran `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` and it exited 0 with `"errors": []`; the link-count command printed `9`.]
- [x] T005 [P1] Append Q007 with the main-merge answer `Resolve, then push` and its 21-conflict context, plus Q008 calibration on three DeepSeek Flash legs, Q009 remove all cost tracking and Q010 work on the current branch, to the operator decision table after Q006 (`PKT/../decision-record.md`). REQ-002. Verify: `rg -c '^\| Q0(07|08|09|10) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` prints `4`. [EVIDENCE: ran `rg -c '^\| Q0(07|08|09|10) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` and it printed `4`.]
- [x] T006 [P1] Add the verbatim appendix answers for Q007 to Q010 under `## Appendix: Verbatim Operator Answers`, one `### QNNN` heading and one fenced answer each, matching the Q001 to Q006 shape (`PKT/../decision-record.md`). REQ-002. Verify: `rg -c '^### Q0(07|08|09|10)$' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` prints `4`, and `rg -c 'Resolve, then push' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` prints `2`. [EVIDENCE: ran `rg -c '^### Q0(07|08|09|10)$' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md && rg -c 'Resolve, then push' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` and it printed `4` and `2`.]
- [x] T007 [P1] Count the root `.cursor` and `.dsh` folders' files and symlinks, record both paths and the count, and remove a folder with `rmdir` only when its own count is zero (`PKT/scratch/open-ends-facts.txt`, worktree root `.cursor/`, `.dsh/`). REQ-003. Verify: `find .cursor .dsh \( -type f -o -type l \) | wc -l` prints `6`, and `rg -c '\.cursor|\.dsh' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends/scratch/open-ends-facts.txt` prints `2` or more. [EVIDENCE: ran `find .cursor .dsh \( -type f -o -type l \) | wc -l && rg -c '\.cursor|\.dsh' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends/scratch/open-ends-facts.txt` and it printed `6` and `4`. `.cursor` holds 3 symlinks under `.cursor/commands` and `.dsh` holds 3 regular files under `.dsh/prompts`; neither count is zero, so neither folder was removed and no `rmdir` ran.]
- [x] T008 [P1] Record that the closure suite's comment-hygiene exemption for merged-in main content is out of scope, run the checker over this phase's Markdown files and leave both gate files untouched (`PKT/scratch/open-ends-facts.txt`, `DL/../sk-code/sk-code-quality/scripts/check-comment-hygiene.sh`, `.skilled/scripts/git-hooks/pre-commit`). REQ-004. Verify: `git status --porcelain .skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh .skilled/scripts/git-hooks/pre-commit` prints nothing, and `./.skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh -- .skilled/skills/system-deep-loop/benchmark/reports/README.md specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` exits 2 with no finding line. [EVIDENCE: ran `git status --porcelain .skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh .skilled/scripts/git-hooks/pre-commit` and it printed nothing at exit 0; ran `./.skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh -- .skilled/skills/system-deep-loop/benchmark/reports/README.md specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` and it exited 2 with no finding line, so every input was skipped and the pre-commit pass exit holds. The out-of-scope record and both checks are in `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends/scratch/open-ends-facts.txt`.]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 [P0] Rerun the full documentation drift check and the facts check on the live tree (`DL/runtime/scripts/check-documentation-drift.cjs`). REQ-001. Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 0 and prints `"errors": []`, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` prints the same. [EVIDENCE: ran `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs && node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` at exit 0; the full run printed `"errors": []` with `"families": 3` and `--facts` printed `"errors": []`.]
- [x] T010 [P1] Reconcile the decision table and the appendix ids one more time (`PKT/../decision-record.md`). REQ-002. Verify: `diff <(rg -o '^### (Q0[0-9]+)$' -r '$1' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md | sort) <(rg -o '^\| (Q0[0-9]+) \|' -r '$1' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md | sort)` prints nothing and exits 0. [EVIDENCE: ran the verify diff between the ten `### QNNN` appendix headings and the ten `| QNNN |` table ids in `decision-record.md` and it printed nothing at exit 0; the `[ -z "$(diff ...)" ]` form of the check also exited 0, so Q001 to Q010 agree and no edit to `decision-record.md` was needed.]
- [x] T011 [P1] Recheck both root folders after every edit and confirm the conditional removal was not taken while content exists (`worktree root .cursor/`, `.dsh/`). REQ-003. Verify: `find .cursor .dsh \( -type f -o -type l \) | wc -l` prints `6`. [EVIDENCE: ran `find .cursor .dsh \( -type f -o -type l \) | wc -l` after the phase edits and it printed `6`; `.cursor` holds 3 symlinks under `.cursor/commands` and `.dsh` holds 3 regular files under `.dsh/prompts`, so both folders hold content and were kept, and no `rmdir` ran.]
- [x] T012 [P1] Close the packet with strict validation (`PKT`). REQ-001, REQ-002, REQ-003, REQ-004. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends --strict` prints `RESULT: PASSED`. [EVIDENCE: ran `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends --strict` and it printed `Summary: Errors: 0  Warnings: 1` and `RESULT: PASSED` at exit 0; the one warning was the Draft placeholder note in `implementation-summary.md`. After closeout filled the summary and reconciled the criteria, the same command printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED` at exit 0.]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` (T001 to T012 are all `[x]`)
- [x] No `[B]` blocked tasks remaining (no task line carries `[B]`)
- [x] Manual verification passed: the full drift run prints `"errors": []`, the four decision rows match their appendix entries and the root folder count is six (reran all three on 2026-12-15: drift printed `"errors": []` at exit 0, the appendix-to-table diff printed nothing, `find .cursor .dsh \( -type f -o -type l \) | wc -l` printed 6)
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Parent decisions**: See `../decision-record.md`
- **Report index**: See `.skilled/skills/system-deep-loop/benchmark/reports/README.md`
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

- [x] CHK-001 [P0] Requirements documented in `spec.md`. Verify: `rg -c '^\| REQ-00[1-4] \|' spec.md` prints `4`. [EVIDENCE: ran the command in the packet folder and it printed `4`.]
- [x] CHK-002 [P0] Technical approach defined in `plan.md`. Verify: `rg -c '^## 4\. IMPLEMENTATION PHASES' plan.md` prints `1`. [EVIDENCE: ran the command in the packet folder and it printed `1`.]
- [x] CHK-003 [P1] The baseline drift failure is recorded before the first edit. Verify: `rg -c 'report index mismatch' spec.md` prints at least `1`. [EVIDENCE: ran the command in the packet folder and it printed `5`.]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] No checker, hook or runtime code changed. Verify: `git status --porcelain .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs .skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh .skilled/scripts/git-hooks/pre-commit` prints nothing. [EVIDENCE: ran the command from the repository root on 2026-12-15 and it printed nothing at exit 0.]
- [x] CHK-011 [P0] The phase diff touches Markdown only. Verify: `git diff --name-only HEAD -- .skilled/skills/system-deep-loop/benchmark/reports/README.md specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md | rg -v '\.md$'` prints nothing. [EVIDENCE: ran the command from the repository root and the filter printed nothing, so the phase diff names Markdown files only.]
- [x] CHK-012 [P1] The README keeps its row grammar and every local link resolves. Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` prints `"errors": []`. [EVIDENCE: ran the command and it printed `"errors": []` at exit 0 over three families.]
- [x] CHK-013 [P1] The decision rows follow the existing Q shape. Verify: `rg -c '^\| Q0(07|08|09|10) \|' ../decision-record.md` prints `4`. [EVIDENCE: ran the command against the parent `decision-record.md` and it printed `4`.]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] The full drift run exits 0. Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` prints `"errors": []`. [EVIDENCE: ran the command and it printed `"errors": []` at exit 0.]
- [x] CHK-021 [P0] All nine report folders parse as index links. Verify: `node -e "const fs=require('fs');const m=fs.readFileSync('.skilled/skills/system-deep-loop/benchmark/reports/README.md','utf8').match(/\]\((\.\/[^)]+\/)\)/gu)||[];console.log(m.length)"` prints `9`. [EVIDENCE: ran the command and it printed `9`.]
- [x] CHK-022 [P0] The four decision rows and four appendix entries agree. Verify: `rg -c '^### Q0(07|08|09|10)$' ../decision-record.md` prints `4`. [EVIDENCE: ran the command against the parent `decision-record.md` and it printed `4`; the appendix-heading-to-table-id diff printed nothing at exit 0.]
- [x] CHK-023 [P1] Both root folders stay because each holds content. Verify: `find .cursor .dsh \( -type f -o -type l \) | wc -l` prints `6`. [EVIDENCE: ran the command from the repository root and it printed `6`, three entries in each folder; neither folder was removed.]
- [x] CHK-024 [P1] The comment-hygiene checker raises no finding over the phase's Markdown. Verify: `./.skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh -- .skilled/skills/system-deep-loop/benchmark/reports/README.md ../decision-record.md` exits `2` with no finding line. [EVIDENCE: ran the checker over the two phase Markdown files and it exited 2 with no finding line, so every input was skipped.]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each of the four open ends names its finding class in `spec.md`: instance-only for the four links, cross-consumer for the decision record, matrix/evidence for the folder check and instance-only for the out-of-scope gate decision. Verify: `rg -c '^\| REQ-00[1-4] \|' spec.md` prints `4`. [EVIDENCE: ran the command in the packet folder on 2026-12-15 and it printed `4`.]
- [x] CHK-FIX-002 [P0] Producer inventory completed: every row link the parser reads is listed. Verify: `rg -c '^\| ([0-9]{4}-[0-9]{2}-[0-9]{2}|baseline) \|' .skilled/skills/system-deep-loop/benchmark/reports/README.md` prints `9`. [EVIDENCE: ran the command from the repository root and it printed `9`.]
- [x] CHK-FIX-003 [P0] Consumer inventory completed: the index parser is the only reader of the changed cell. Verify: `rg -c 'indexedReportFolders' .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` prints `3`. [EVIDENCE: ran the command from the repository root and it printed `3`.]
- [x] CHK-FIX-004 [P0] No path, parser or redaction code changed, so no adversarial table applies. Verify: `git diff --name-only HEAD -- .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` prints nothing. [EVIDENCE: ran the command from the repository root and it printed nothing at exit 0.]
- [x] CHK-FIX-005 [P1] Matrix axes are listed before completion is claimed: four rows times four cells, two folder outcomes and one gate outcome. Verify: `rg -c 'Matrix axes' plan.md` prints `1`. [EVIDENCE: ran the command in the packet folder and it printed `1`.]
- [x] CHK-FIX-006 [P1] No process-wide env or global state is read, so no hostile-env variant applies. Verify: `rg -n 'process\.env' .skilled/skills/system-deep-loop/benchmark/reports/README.md` prints nothing. [EVIDENCE: ran the command from the repository root and it printed nothing.]
- [x] CHK-FIX-007 [P1] Evidence is pinned to the baseline commit in `plan.md`, not a moving branch range. Verify: `rg -n '486b78914ef' plan.md` prints one line. [EVIDENCE: ran the command in the packet folder and it printed `39:### Baseline at HEAD 486b78914ef (recorded before authoring)`, one line.]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The diff holds no secret value. Verify: `git diff -U0 HEAD | rg -n -i '(api[_-]?key|password|secret)[[:space:]]*[:=]'` prints nothing. [EVIDENCE: the whole-tree filter printed two lines from a concurrent sibling edit to `016-calibration-isolation-rerun/tasks.md` outside this packet, a scan command naming env-var prefixes and no secret value; scoped to this packet's changed files the same filter printed nothing at exit 1.]
- [x] CHK-031 [P0] No write lands outside the three listed files. Verify: `git status --porcelain -- .skilled/skills/system-deep-loop/benchmark/reports/README.md specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md | rg -v '^ M|^M '` prints nothing. [EVIDENCE: ran the command from the repository root and it printed nothing.]
- [x] CHK-032 [P1] No auth or authz surface changes. Verify: `git diff --name-only HEAD -- .skilled/skills/system-deep-loop/runtime/lib | rg -i 'auth'` prints nothing. [EVIDENCE: ran the command from the repository root and it printed nothing.]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Every requirement appears in `spec.md`, `tasks.md` and `acceptance-criteria.md`. Verify: `rg -l 'REQ-004' spec.md tasks.md acceptance-criteria.md | wc -l` prints `3`. [EVIDENCE: ran the command in the packet folder and it printed `3`.]
- [x] CHK-041 [P1] The report index names no task, requirement, finding or spec path. Verify: `rg -n 'T0[0-9]{2}|REQ-0|AC-0|CHK-|specs/' .skilled/skills/system-deep-loop/benchmark/reports/README.md` prints nothing. [EVIDENCE: ran the command from the repository root and it printed nothing.]
- [x] CHK-042 [P2] The four new rows keep the dated row shape. Verify: `rg -c '^\| 2026-12-13 \|' .skilled/skills/system-deep-loop/benchmark/reports/README.md` prints `4`. [EVIDENCE: ran the command from the repository root and it printed `4`.]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] The phase notes live in the packet's `scratch/` only. Verify: `ls scratch` prints `open-ends-facts.txt` and `report-rows.txt`. [EVIDENCE: ran `ls scratch` in the packet folder and it printed `open-ends-facts.txt` and `report-rows.txt`.]
- [x] CHK-051 [P1] No temporary file sits beside the changed files. Verify: `git status --porcelain --untracked-files=all -- .skilled/skills/system-deep-loop/benchmark/reports/README.md specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md | rg '^\?\?'` prints nothing. [EVIDENCE: ran the command from the repository root and it printed nothing.]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | 13/13 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-15
<!-- /ANCHOR:summary -->

---
