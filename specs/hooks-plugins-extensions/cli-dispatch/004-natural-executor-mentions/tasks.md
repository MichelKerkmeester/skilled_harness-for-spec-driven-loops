---
title: "Tasks: Natural executor mentions in the Pi dispatch gate"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "natural executor mentions tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Natural executor mentions in the Pi dispatch gate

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

`PKT` is this packet folder. `SUITES` is `.skilled/node_modules/.bin/vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts .skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs`, run from the worktree root.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Capture the baseline probe (`scratch/probe.ts`). Verify: `cd PKT/scratch && npx tsx probe.ts` prints `mismatches=9/22`.
- [x] T002 Capture the suite baseline (`dispatch-preflight-lint.test.ts`, `dispatch-audit.test.mjs`). Verify: `SUITES` prints `Tests  384 passed (384)`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add `EXECUTOR_MENTION_ALIASES` and `executorMentionSkill` (`.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs`). Verify: `node -e` importing it prints `cli-claude-code` for `Claude Code` and `null` for `git`.
- [x] T004 Add resolver tests (`.skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs`). Verify: `SUITES` passes with the new `executorMentionSkill` block.
- [x] T005 Add the natural-mention scan, intent-verb and surface-noun rules, multi-word reset and retraction, and the new denial text (`.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts`). Verify: `npx tsx probe.ts` prints `mismatches=0/22`.
- [x] T006 Add the natural-mention authorization matrix (`.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts`). Verify: `SUITES` prints `2 passed` and a test count above 384.
- [x] T007 Update the authorization wording (`.skilled/hooks/cli-dispatch/README.md`, `.skilled/hooks/cli-dispatch/pi/README.md`, the feature catalog entry and both playbook scenarios). Verify: `rg -n "Name the matching executor" .skilled/hooks/cli-dispatch .skilled/skills/system-cli-orchestration` prints nothing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Rerun the probe (`scratch/probe.ts`). Verify: prints `mismatches=0/22` and exits 0.
- [x] T009 Rerun both suites (`dispatch-preflight-lint.test.ts`, `dispatch-audit.test.mjs`). Verify: `SUITES` prints `2 passed` with no failures.
- [x] T010 Check whitespace and scope (`git diff`). Verify: `git diff --check` prints nothing and `git status --short` lists only the files in spec.md section 3 plus this packet.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Probe prints `mismatches=0/22` and both suites pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



