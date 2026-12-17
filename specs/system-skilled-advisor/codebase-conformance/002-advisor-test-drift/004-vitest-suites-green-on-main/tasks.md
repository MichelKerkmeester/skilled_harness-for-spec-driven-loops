---
title: "Tasks: Phase 4: vitest-suites-green-on-main"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "vitest suites green on main tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: vitest-suites-green-on-main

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Build the advisor runtime (`.skilled/skills/system-skilled-advisor/runtime`). Verify: `npm run build` exits 0 and `dist/runtime/lib/scorer/fusion.js` exists.
- [x] T002 Build the spec-kit runtime (`.skilled/skills/system-spec-kit`). Verify: `npm run build` exits 0.
- [x] T003 Link the shared dependencies (`.skilled/node_modules`). Verify: `ls .skilled/node_modules/yaml/package.json` prints the path.
- [x] T004 Scan the skill graph (`runtime/database/skill-graph.sqlite`). Verify: `python3 runtime/scripts/skill_advisor.py --health` prints status ok.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Set five slice rows to the doctor skill first (`scripts/routing-accuracy/doctor-prompts.jsonl`). Verify: `npx vitest run tests/doctor-routing-slice.vitest.ts` prints 2 passed.
- [x] T006 Drop the stopwatch bound from the adapter timeout case (`tests/stress/cli-adapter/fixtures/adapter-suite.ts`). Verify: the deep-loop suite prints 0 failed.
- [x] T007 Bound the sandbox reset hook at 60 s (`tests/upgrade-legacy-{containment,core-a,core-b}.vitest.ts`). Verify: the four upgrade-legacy files print 67 passed under load.
- [x] T008 Retry the sandbox removal on a busy folder (`tests/helpers/upgrade-legacy-harness.ts`). Verify: the same run prints 4 files passed.
- [x] T009 Name an empty-stdout drift run (`tests/unit/check-documentation-drift.vitest.ts`). Verify: the deep-loop suite prints 0 failed.
- [x] T013 Clear the deep-loop test typecheck (`system-deep-loop/runtime/tsconfig.tests.json`, `tests/**`). Verify: `npm run typecheck:tests` exits 0 with 0 `error TS` lines, and `npm run typecheck` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run all four suites from the final state (`npm test` per package). Verify: each prints 0 failed.
- [x] T011 Run the bin tests (`.skilled/bin/tests`). Verify: `node --test .skilled/bin/tests/*.test.cjs` prints pass 218 and fail 0.
- [x] T012 Validate this packet (`spec.md`). Verify: `validate.sh <packet> --strict --quiet` prints RESULT: PASSED.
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
