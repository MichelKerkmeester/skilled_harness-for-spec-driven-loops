---
title: "Tasks: Phase 1: research-merge-unslop-anything-and"
description: "Ordered tasks of the research phase."
trigger_phrases:
  - "research merge unslop anything and tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: research-merge-unslop-anything-and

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

- [x] T001 Declare the sub-track (`specs/sk-design/graph-metadata.json`). Verify: `rg -c 'sk-design/improver' specs/sk-design/graph-metadata.json` prints 1.
- [x] T002 Copy both projects (`external/`). Verify: `git ls-files external` prints nothing.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Run both workers for five iterations each (`research/lineages/`). Verify: `ls research/lineages/*/iterations/iteration-*.md | wc -l` prints 10.
- [x] T004 Merge the two registries (`research/findings-registry.json`). Verify: `rg -c mergedFrom research/findings-registry.json` prints 1.
- [x] T005 Write the synthesis (`research/research.md`). Verify: `rg -c '^## ' research/research.md` prints 16.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Check each cited repository line (`research/research.md`). Verify: `sed -n <line>p <file>` prints the text the claim rests on.
- [x] T007 Add the follow-up phases (`../002-build-improver-mode/`). Verify: `ls ..` lists `002-build-improver-mode` and `003-two-screen-test`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



