---
title: "Tasks: Phase 27: safety-layer-fixes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "safety layer fixes tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 27: safety-layer-fixes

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

All Verify commands run from `.skilled/skills/system-skilled-bots/runtime`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline bots suite and typecheck (`runtime/`). Verify: `npm test` prints its pass and fail counts and `npm run typecheck` exits 0. [VERIFIED_AT:46e4e824de3:bdaa318e7a7b]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Report a remote command's start so the runner keeps a spent approval (`lib/sandbox.ts`, `lib/runner.ts`). Verify: `npx vitest run tests/sandbox.vitest.ts -t "start"` passes. [VERIFIED_AT:46e4e824de3:a5177817a9fc]
- [x] T003 Count settled spend in the gateway hold and cap a hold at the room left (`lib/gateway.ts`). Verify: `npx vitest run tests/gateway.vitest.ts -t "settled spend"` passes. [VERIFIED_AT:46e4e824de3:15be43fd3f43]
- [x] T004 Charge a capped call that ends without usage its hold (`lib/gateway.ts`). Verify: `npx vitest run tests/gateway.vitest.ts -t "cut off"` passes. [VERIFIED_AT:46e4e824de3:9936322b2810]
- [x] T005 Take the sandbox decision from the runner's approved config and refuse an unreadable one (`lib/dispatch.ts`, `lib/runner.ts`). Verify: `npx vitest run tests/sandbox.vitest.ts -t "approved config"` passes. [VERIFIED_AT:46e4e824de3:2479596cfb4f]
- [x] T006 Import sandbox commits only as a fast-forward from the starting commit (`lib/sandbox.ts`). Verify: `npx vitest run tests/sandbox.vitest.ts -t "fast-forward"` passes. [VERIFIED_AT:46e4e824de3:66af8ec8fa93]
- [x] T007 End a run whose shared lease is lost and skip its pull request (`lib/runner.ts`). Verify: `npx vitest run tests/shared-lease.vitest.ts -t "lost"` passes. [VERIFIED_AT:46e4e824de3:bcc08e395734]
- [x] T008 Abort a bridged run whose claim is fenced (`lib/bridge.ts`, `lib/runner.ts`). Verify: `npx vitest run tests/bridge.vitest.ts -t "claim"` passes. [VERIFIED_AT:46e4e824de3:3c906ce9c719]
- [x] T009 Refuse a bridged manual run on a drifted checkout (`lib/bridge.ts`). Verify: `npx vitest run tests/bridge.vitest.ts -t "drifted"` passes. [VERIFIED_AT:46e4e824de3:d07de3b323ae]
- [x] T010 Refuse a gateway key as a gateway bot's secret (`lib/definition.ts`). Verify: `npx vitest run tests/definition.vitest.ts -t "gateway key"` passes. [VERIFIED_AT:46e4e824de3:fcc46e0ff97f]
- [x] T011 Refuse a shared run whose first side write cannot reach the service (`lib/runner.ts`). Verify: `npx vitest run tests/shared-lease.vitest.ts -t "first fenced write"` passes. [VERIFIED_AT:46e4e824de3:0b26ae44a23a]
- [x] T012 Add other hosts' in-window spend to the rolling window in shared mode (`lib/spend-window.ts`, `lib/runner.ts`). Verify: `npx vitest run tests/spend-window.vitest.ts -t "other hosts"` passes. [VERIFIED_AT:46e4e824de3:2f0c1bd92679]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Rerun the bots suite and typecheck (`runtime/`). Verify: `npm test` prints `0 failed` and `npm run typecheck` exits 0. [VERIFIED_AT:46e4e824de3:ef1f7d43184c]
- [x] T014 Rerun the deep-loop suite as a guard on the shared executor audit (`.skilled/skills/system-deep-loop`). Verify: its vitest run prints `0 failed`. [VERIFIED_AT:46e4e824de3:b02ac99ccfb8]
- [x] T015 Validate this packet (`specs/system-skilled-bots/005-bots-refinement-research/027-safety-layer-fixes`). Verify: `validate.sh --strict` prints `RESULT: PASSED`. [VERIFIED_AT:46e4e824de3:b84a9c7cf515]
- [x] T016 Close the two false-pass paths the Astra review confirmed (`tests/bridge.vitest.ts`, `tests/shared-lease.vitest.ts`). Verify: both named tests pass, and the write-refusal test fails when its proxy refuses acquire instead.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [VERIFIED_AT:46e4e824de3:48f199ca2b41]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:46e4e824de3:dfdf9422c311]
- [x] Every acceptance row `Met` [VERIFIED_AT:46e4e824de3:09694230cdd6]
<!-- /ANCHOR:completion -->

---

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

- [x] CHK-001 [P0] Requirements documented in spec.md, eleven confirmed findings as REQ rows [VERIFIED_AT:46e4e824de3:f7e50f2b7723]
- [x] CHK-002 [P0] Technical approach defined in plan.md [VERIFIED_AT:46e4e824de3:d316328cc723]
- [x] CHK-003 [P1] Dependencies identified: the gateway and own-run sandbox from the cloud-hosting build [VERIFIED_AT:46e4e824de3:8f9b625b69e4]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0 [VERIFIED_AT:46e4e824de3:6eb457d84e6e]
- [x] CHK-011 [P0] The bots suite prints no failures [VERIFIED_AT:46e4e824de3:bc3c99b1d5ca]
- [x] CHK-012 [P1] Every new check refuses the run when it cannot decide [VERIFIED_AT:46e4e824de3:e328a118549d]
- [x] CHK-013 [P1] Code follows the runtime's existing patterns and its comments carry no ids or spec paths [VERIFIED_AT:46e4e824de3:b803fc47267c]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met, see `acceptance-criteria.md` [VERIFIED_AT:46e4e824de3:2c58353d8eca]
- [x] CHK-021 [P0] Each regression test fails against its old library file and passes with the fix [VERIFIED_AT:46e4e824de3:329846dc5b64]
- [x] CHK-022 [P1] Edge cases tested: a moved host, an unreadable config and an unreadable shared spend list [VERIFIED_AT:46e4e824de3:d68fc7b18d84]
- [x] CHK-023 [P1] Error scenarios validated: lease loss, claim fencing and an unreachable state service [VERIFIED_AT:46e4e824de3:d8d6fad86516]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets in the diff [VERIFIED_AT:46e4e824de3:ac17059962c8]
- [x] CHK-031 [P0] A gateway key named as a gateway bot's secret is refused at parse time [VERIFIED_AT:46e4e824de3:18de228dfdde]
- [x] CHK-032 [P1] Approvals stay spent and drifted checkouts are refused [VERIFIED_AT:46e4e824de3:52a96dde50c5]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan, tasks and acceptance criteria synchronized [VERIFIED_AT:46e4e824de3:d9e7db53d476]
- [x] CHK-041 [P1] Code comments carry the durable reason for each refusal [VERIFIED_AT:46e4e824de3:5e69d1b5e454]
- [x] CHK-042 [P2] README unchanged, since no command or option changed [VERIFIED_AT:46e4e824de3:a0a265fb6365]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Dispatch briefs and logs live in scratch/ only [VERIFIED_AT:46e4e824de3:6aa6ec96dd52]
- [x] CHK-051 [P1] scratch/ is excluded from the commit [VERIFIED_AT:46e4e824de3:8a77fe6bdad4]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-18
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
