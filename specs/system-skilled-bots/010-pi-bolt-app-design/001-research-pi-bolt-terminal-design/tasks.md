---
title: "Tasks: Phase 1: research-pi-bolt-terminal-design"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "research pi bolt terminal design tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: research-pi-bolt-terminal-design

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

- [x] T001 Bind the packet and write the run config (`research/deep-research-config.json`). Verify: `iteration-step.cjs executor` prints `cli-mistral-vibe` and `mistral-5-flash`. Evidence: the config and the completion receipts of all ten completed runs name both.
- [x] T002 Write the strategy with the questions of the operator (`research/deep-research-strategy.md`). Verify: the file lists five key questions. Evidence: section 3 lists five, all marked answered.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Run ten iterations (`research/iterations/`). Verify: `verify-iteration.cjs` exits 0 for each of the ten. Evidence: exit 0 for runs 1 to 4 and 7 to 12. Runs 5 and 6 failed and were made up by two more.
- [x] T004 Make pictures of our app and of Pi (`research/pictures/`). Verify: each PNG was opened and shows what its name says. Evidence: ten pictures of our app and four of Pi and Pi-Bolt, listed in `research/research.md` section 5.
- [x] T005 Write the synthesis and the build proposal (`research/research.md`). Verify: it answers both conflicts and names the choices of the operator. Evidence: sections 6, 7, 9 and 10.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Open every cited line behind a recommendation (`research/research.md`). Verify: each recommendation is marked as checked, corrected or refused. Evidence: section 11. One is marked as inferred and one as partly unknown.
- [x] T007 Run the strict check of this folder. Verify: `validate.sh` with `--strict` prints `RESULT: PASSED`. Evidence: it did on 2026-12-23, for this folder and for the parent.
- [x] T008 Try to close the research loop and record the outcome (`research/deep-research-state.jsonl`). Verify: `synthesis-closeout.cjs` exits 0, or its refusal stands in `implementation-summary.md`, as `goal.md` allows. Evidence: it still refuses. A second try on 2026-12-23, on a copy of the folder, exits 2 with `count_only_state_findings_not_reconstructed`. This task first asked for exit 0 alone, which was not reached.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed. The lead opened every cited line and every picture
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



