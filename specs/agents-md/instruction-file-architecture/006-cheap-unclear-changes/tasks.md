---
title: "Tasks: Choose and state the assumption when an unclear change is cheap to undo"
description: "The ordered steps of the fix, each with the command that proves it."
trigger_phrases:
  - "cheap unclear changes tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Choose and state the assumption when an unclear change is cheap to undo

<!-- SPECKIT_LEVEL: 1 -->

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

- [ ] T001 Copy the inputs and the scorer of the earlier comparison and keep `unclear-cheap` and `unclear-costly` (`scratch/`). Verify: `test_score.py` exits 0.
- [ ] T002 Add the second cheap scenario with one passing and one failing scorer case (`scratch/`). Verify: `test_score.py` exits 0 and fails when the new rule is removed.
- [ ] T003 Commit the pass line before any scored run (`results.md`). Verify: the commit is older than the first record in `scratch/runs.jsonl`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Replace the last two confidence rows and add the definition (`AGENTS.md`). Verify: `rg -n "Still <40%|Still 40-79%" AGENTS.md` exits 1 and `wc -c < AGENTS.md` prints at most 22000.
- [ ] T005 Align sections 1 and 2 and raise the version (`.skilled/repo-rules/uncertainty-and-honesty.md`). Verify: `rg -n "materially different" .skilled/repo-rules/uncertainty-and-honesty.md` exits 1.
- [ ] T006 Align the sentence and raise the version (`.skilled/repo-rules/communication.md`). Verify: `rg -n "materially different" .skilled/repo-rules/communication.md` exits 1.
- [ ] T007 Rebuild the cards and derive the manifest (`cards/`, `agents-md-manifest.json`). Verify: `build-rule-cards.cjs --check` and `agents-md-manifest.cjs --check` exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Run three scenarios with both texts, ten times each (`scratch/runs.jsonl`). Verify: 60 records with exit 0.
- [ ] T009 Score the runs and read one per scenario and text, plus every failed one (`results.md`). Verify: the pass lines of REQ-002, REQ-003 and REQ-004 hold, or the rollback ran.
- [ ] T010 Run the checks and the doctor suites (`.skilled/`). Verify: the four commands of SC-002 exit 0 and `run-all.sh` prints 0 failed.
- [ ] T011 Replace the line about the open gap in the next untagged note (`.skilled/changelog/skilled/`). Verify: the note names the new rule and the measured counts.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] `results.md` records a decision for all three scenarios
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



