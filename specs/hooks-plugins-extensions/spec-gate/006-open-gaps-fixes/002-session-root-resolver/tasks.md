---
title: "Tasks: Phase 2: session-root-resolver"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "session root resolver tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: session-root-resolver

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`STOP` is `.skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts`. `TEST` is `.skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the suite baseline (`TEST`). Verify: `npx vitest run tests/hook-session-stop.vitest.ts` prints its pass and fail counts.
- [x] T002 Confirm the queue is root-agnostic (`capture-core.mjs`). Verify: `queueDir` prints the same directory for the worktree and the main checkout.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add and export `resolveStopProjectDir` (`STOP`). Verify: `rg -n "export function resolveStopProjectDir" STOP` prints one line.
- [x] T004 Use it in the Stop entry point (`STOP`). Verify: `rg -n "process.env.CLAUDE_PROJECT_DIR$" STOP` prints nothing in the entry point.
- [x] T005 Rebuild the runtime (`dist/hooks/claude/session-stop.js`). Verify: `rg -n "resolveStopProjectDir" dist/hooks/claude/session-stop.js` prints a line.
- [x] T006 Add the resolver and linked-worktree tests (`TEST`). Verify: the new tests pass.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run the whole Stop suite (`TEST`). Verify: no failure beyond the baseline.
- [x] T008 Review the diff with `@review` and record the verdict in `implementation-summary.md`. Verify: `rg -n "Review" implementation-summary.md` prints the verdict line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The linked-worktree test records one row in the worktree packet
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: `../../005-open-gaps-research/research/research.md` section 4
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

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] Suite baseline recorded
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The runtime build exits 0 [EVIDENCE: dist/hooks/claude/session-stop.js carries resolveStopProjectDir]
- [x] CHK-011 [P0] No new warning in the test output
- [x] CHK-012 [P1] A failed Git call falls back to `input.cwd`
- [x] CHK-013 [P1] No ephemeral ids in code comments
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] Linked-worktree test records into the worktree packet [EVIDENCE: 37/37 vitest run]
- [x] CHK-022 [P1] No-`cwd` and no-env fallbacks tested
- [x] CHK-023 [P1] Existing symlinked-root test still passes
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Finding class: `cross-consumer`. Stop and the gate hooks must agree on one root.
- [x] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n "CLAUDE_PROJECT_DIR" .skilled/skills/system-spec-kit/runtime/hooks/claude .skilled/hooks/decision-capture/claude` reviewed.
- [x] CHK-FIX-003 [P0] Consumer inventory: the Cursor, Devin and Pi Stop proxies call the same adapter.
- [x] CHK-FIX-004 [P0] Resolver table tests cover worktree `cwd`, main `cwd`, missing `cwd`, missing env and a non-Git `cwd`.
- [x] CHK-FIX-005 [P1] Matrix axes listed in `plan.md`.
- [x] CHK-FIX-006 [P1] Tests pass `env` explicitly and do not depend on the host's `CLAUDE_PROJECT_DIR`.
- [x] CHK-FIX-007 [P1] Evidence pinned to this child's commit.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets
- [x] CHK-031 [P0] Writes stay inside the resolved checkout's packet
- [x] CHK-032 [P1] N/A: no auth surface
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] The resolver comment states why `cwd` comes first
- [x] CHK-042 [P2] N/A: no README describes the Stop root
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only
- [x] CHK-051 [P1] scratch/ cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->
