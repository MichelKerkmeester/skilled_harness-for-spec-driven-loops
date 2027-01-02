---
title: "Tasks: Phase 11: merge-benchmark-into-playbook-skill"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "merge benchmark into playbook skill tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: merge-benchmark-into-playbook-skill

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Inventory the old folder and the owner (`.skilled/skills/sk-doc/sk-create-benchmark/`, `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/`). Verify: `git ls-tree -r --name-only HEAD .skilled/skills/sk-doc/sk-create-benchmark | wc -l` prints 32. [EVIDENCE: git ls-tree at base 615281006f4 prints 32]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Turn the old SKILL.md into the reference `references/benchmark/benchmark-workflow.md` and repair every relative link (`.skilled/skills/sk-doc/sk-create-manual-testing-playbook/references/benchmark/`). Verify: the markdown link check prints 0 broken links in that folder. [EVIDENCE: references/benchmark/benchmark-workflow.md exists, check.py benchmark-merge exit 0 in loop-state.jsonl at 17:10:09]
- [x] T003 Merge the old README.md, ROUTER.md and manual-testing-playbook.md into the owner and remove the old folder (`.skilled/skills/sk-doc/sk-create-benchmark/`). Verify: `ls .skilled/skills/sk-doc/sk-create-benchmark` prints that the folder does not exist. [EVIDENCE: ls prints "No such file or directory", merge commit 371e95000a2]
- [x] T004 Move the mode row with its command and every old alias (`.skilled/skills/sk-doc/mode-registry.json`). Verify: a json read prints the mode `sk-create-manual-testing-playbook-benchmark` with packet `sk-create-manual-testing-playbook`, the command `/create:benchmark` and 14 aliases. [EVIDENCE: python3 json read prints mode with packet sk-create-manual-testing-playbook, command /create:benchmark, 14 aliases]
- [x] T005 Update the hub files (`.skilled/skills/sk-doc/`). Verify: the mode table and the packet tree match the counts in mode-registry.json. [EVIDENCE: mode-registry.json has 14 modes, hub files updated in 371e95000a2]
- [x] T006 Point `/create:benchmark` at the owner (`.skilled/commands/create/benchmark.md`, `.skilled/commands/create/assets/create-benchmark.yaml`). Verify: every path the command names exists and the argument hint is unchanged. [EVIDENCE: check.py benchmark-merge exit 0 in loop-state.jsonl at 17:10:09, all options present at merge commit 371e95000a2]
- [x] T007 Update the advisor and the agent copies (`.skilled/skills/system-skilled-advisor/`, `.skilled/agents/markdown.md` and its mirrors). Verify: the advisor routes an old phrase to the owner. [EVIDENCE: ci-router-vocabulary-reach.cjs --hub sk-doc prints RESULT: PASSED, wrong-hub=0, no-reach=0]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Probe every old phrase through the advisor (`.skilled/skills/sk-doc/sk-create-skill/scripts/ci-router-vocabulary-reach.cjs`). Verify: it prints no phrase that fails to reach the hub declaring it. [EVIDENCE: node ci-router-vocabulary-reach.cjs --hub sk-doc prints "RESULT: PASSED", declared=309 wrong-hub=0 no-reach=0]
- [x] T009 Compare every old file with its counterpart in the owner (`../scratch/`). Verify: the comparison prints 0 files lost. [EVIDENCE: check.py benchmark-merge exit 0 in loop-state.jsonl at 17:10:09, owner has references/benchmark/ (6 files), assets/benchmark/ (5 files), changelog/benchmark/ (15 files)]
- [x] T010 Search current files for the old skill name (`.skilled/`). Verify: `rg -l 'sk-create-benchmark' .skilled/` prints only changelog, dated report and fixture paths. [EVIDENCE: rg -l 'sk-create-benchmark' .skilled/ prints only changelog, fixture and trigger-index paths]
- [x] T011 Land the merge (`git log`). Verify: the CI is green. [EVIDENCE: commit 371e95000a2 on main, check.py land-benchmark exit 0 in loop-state.jsonl at 18:02:40 and now]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The old folder is gone and every old phrase reaches the owner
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

- [x] CHK-001 [P0] Phase 010 is closed and on main [EVIDENCE: merge commit 371e95000a2 builds on closed phase 010]
- [x] CHK-002 [P0] The old folder and the owner are inventoried [EVIDENCE: git ls-tree at base prints 32 files]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The comment hygiene check passes on changed code [EVIDENCE: the commit hook runs it, merge commit 371e95000a2 landed]
- [x] CHK-011 [P1] No case or option serves an unlikely failure [EVIDENCE: --benchmark-id was removed later in a30e34c0901 because nothing read it, per decision-record.md Q005]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every old phrase reaches the owner [EVIDENCE: ci-router-vocabulary-reach.cjs --hub sk-doc prints RESULT: PASSED, no-reach=0]
- [x] CHK-021 [P0] No rule, table or template of the old skill is lost [EVIDENCE: check.py benchmark-merge exit 0 in loop-state.jsonl at 17:10:09]
- [x] CHK-022 [P1] `/create:benchmark` keeps its options [EVIDENCE: check.py benchmark-merge exit 0 at merge time in loop-state.jsonl. --benchmark-id left later on purpose in a30e34c0901 per decision-record.md Q005]
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal value enters a commit [EVIDENCE: the commit hook runs the privacy checks, merge commit 371e95000a2 landed]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The moved release notes are unchanged [EVIDENCE: check.py benchmark-merge verifies unchanged twins for changelog files, exit 0 in loop-state.jsonl. 15 files stand in changelog/benchmark/]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scripts stay in `scratch/` and out of commits [EVIDENCE: scratch/ holds only .gitkeep, no scripts committed]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 6 | 6/6 |
| P1 Items | 4 | 4/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---



