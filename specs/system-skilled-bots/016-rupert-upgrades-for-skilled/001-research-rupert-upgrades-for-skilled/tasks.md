---
title: "Tasks: Research of Rupert"
description: "The steps of the research, all done."
trigger_phrases:
  - "research rupert upgrades for skilled tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Research of Rupert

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

- [x] T001 Write the topic and the split of subjects (`research/fanout-research-topic.txt`). Verify: `test -s research/fanout-research-topic.txt` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Run eight rounds with Muse Ember (`research/lineages/muse/`). Verify: `ls research/lineages/muse/iterations | wc -l` prints 8.
- [x] T003 Run seven rounds with DeepSeek Flash (`research/lineages/flash/`). Verify: `ls research/lineages/flash/iterations | wc -l` prints 7.
- [x] T004 Merge the findings and write the synthesis (`research/research.md`). Verify: `rg -c "^\| 10 \|" research/research.md` prints 1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Open both sides of the ranked ideas and correct them (`research/research.md`). Verify: `rg -n "^## 16. Corrections" research/research.md` prints one line.
- [x] T006 Close the run and draft the follow-up phases (`../spec.md`). Verify: `rg -n "synthesis_complete" research/deep-research-state.jsonl` prints one line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Strict validation passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



