---
title: "Tasks: Phase 3: wave 3 review of uncovered phases"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "review wave 3 uncovered phases tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: wave 3 review of uncovered phases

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. `R` is `review/` in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Write the seeded questions (`review/frontier-seed.json`). Verify: `frontier-admit.cjs seed` prints 3 admitted nodes and no pruned row.
- [x] T002 Write the scope, focus, target and fan-out config inputs (`review/fanout-*.txt`, `review/fanout-config.json`). Verify: `wc -l review/fanout-review-scope.txt` prints 919.
- [x] T003 Write the root config (`review/deep-review-config.json`). Verify: `node -e` reads `antiConvergence.depthMode` as `expansive`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Spawn the lineages (`review/lineages/`). Verify: `ls review/lineages` lists w3-1 w3-2 w3-3.
- [x] T005 Read every iteration as it lands and confirm or drop each finding (`../review-synthesis.md`). Verify: every P1 and P2 row there cites a file:line.
- [x] T006 Pick the nodes from a coverage count over all earlier iterations (`review/frontier-seed.json`). Verify: `rg -l` over the wave 1 and wave 2 iteration files prints 0 files for 021/018, 019/008 and 024/007, 011 and 012.
- [x] T007 Merge the lineages (`review/deep-review-findings-registry.json`). Verify: `fanout-merge.cjs --loop-type review` prints `"status":"ok"`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Re-read each kept finding at its cited line (`../review-synthesis.md`). Verify: the Dropped table names every worker claim that did not hold.
- [x] T009 Confirm the account route (`~/.local/share/vibe-pools/`). Verify: `ls -l` shows only `vibe-a/oidc_tokens.json` refreshed during the run.
- [x] T010 Write the wave report (`review/review-report.md`). Verify: `ls review/review-report.md` prints the path.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `review/review-report.md` and the merged registry exist
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Synthesis**: See `../review-synthesis.md`
<!-- /ANCHOR:cross-refs -->
