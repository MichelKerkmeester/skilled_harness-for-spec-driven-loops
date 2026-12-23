---
title: "Tasks: Refuse an OpenCode or Pi deep-loop run that names no model"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "loop model required tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Refuse an OpenCode or Pi deep-loop run that names no model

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

- [x] T001 Find every user of the two default models (`runtime/`). Verify: `git grep -n 'PI_DEFAULT_MODEL\|OPENCODE_DEFAULT_MODEL' -- ':!specs'` prints one changelog line after the change. [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Refuse a config without a model (`lib/deep-loop/executor-config.ts`). Verify: `npx vitest run --no-coverage tests/unit/executor-config.vitest.ts` prints 0 failed. [VERIFIED_AT:5b6f5b0a102]
- [x] T003 Refuse a lineage without a model (`scripts/fanout-run.cjs`). Verify: `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` prints 0 failed. [VERIFIED_AT:5b6f5b0a102]
- [x] T004 Report the refusal as a usage error (`scripts/dispatch-iteration.cjs`). Verify: `npx vitest run --no-coverage tests/unit/dispatch-iteration.vitest.ts` prints 0 failed. [VERIFIED_AT:5b6f5b0a102]
- [x] T005 Name a model in the bots tests and test the refusal of a bot (`system-skilled-bots/runtime/tests/posture.vitest.ts`). Verify: `npx vitest run --no-coverage tests/posture.vitest.ts` prints 0 failed. [VERIFIED_AT:bdb4b42fa03]
- [x] T006 Correct the documents that promised a default (`system-cli-orchestration/`). Verify: `git grep -n 'unpinned' -- .skilled/skills/system-cli-orchestration ':!*/changelog/*'` prints no line. [VERIFIED_AT:5b6f5b0a102]
- [x] T007 Rebuild both compiled contracts (`.skilled/commands/deep/assets/compiled/`). Verify: `npx vitest run --no-coverage tests/unit/check-contract-drift.vitest.ts` prints 0 failed. [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run both type checks and the whole deep-loop suite (`runtime/`). Verify: each prints 0 failed or exits 0. [VERIFIED_AT:5b6f5b0a102]
- [x] T009 Run the whole bots suite and its type check (`system-skilled-bots/runtime/`). Verify: the light, process and timing parts each exit 0. [VERIFIED_AT:bdb4b42fa03]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [VERIFIED_AT:bdb4b42fa03]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:5b6f5b0a102]
- [x] Manual verification passed: the two calls of the Measured Behavior block [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decision**: See `decision-record.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md [VERIFIED_AT:5b6f5b0a102]
- [x] CHK-002 [P0] Technical approach defined in plan.md [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` and `npm run typecheck:tests` exit 0 [VERIFIED_AT:5b6f5b0a102]
- [x] CHK-012 [P1] The refusal names the flag and the field that fix it [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met, see `acceptance-criteria.md` [VERIFIED_AT:bdb4b42fa03]
- [x] CHK-021 [P0] Both kinds refuse a real builder call without a model [VERIFIED_AT:5b6f5b0a102]
- [x] CHK-022 [P1] A bot of either kind without a model is refused in `posture.vitest.ts` [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-002 [P0] The builders of all other kinds were read: Codex and Claude Code keep a default of their one provider, and Vibe already refuses a missing model [VERIFIED_AT:5b6f5b0a102]
- [x] CHK-FIX-003 [P0] Users of the removed constants, the bots runtime, tests and documents were searched [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret is added or read [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same two kinds and the same refusal [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stayed in the session scratchpad [VERIFIED_AT:5b6f5b0a102]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 4 | 4/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->

---



