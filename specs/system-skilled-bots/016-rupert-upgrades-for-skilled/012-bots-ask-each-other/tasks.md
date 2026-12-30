---
title: "Tasks: Phase 12: bots-ask-each-other"
description: "Task format: T### [P?] Description (file path). Verify: <command> prints <expected output>. Each task names its file and one observable check."
trigger_phrases:
  - "bots ask each other tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "phase-012-spec"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-bots-ask-each-other"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: bots-ask-each-other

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. All paths are repo-relative from the repository root.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Read the existing marker, resume, approval, config and sandbox lines and record their current numbers (`.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts`, `.skilled/skills/system-skilled-bots/backend/lib/runner.ts`, `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts`, `.skilled/skills/system-skilled-bots/backend/lib/approval.ts`, `.skilled/skills/system-skilled-bots/backend/lib/posture.ts`). Verify: `rg -n "DECISION_MARKER|REMEMBER_MARKER|buildResumedPrompt|configDigest|SANDBOX_VALUES" .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts .skilled/skills/system-skilled-bots/backend/lib/runner.ts .skilled/skills/system-skilled-bots/backend/lib/needs-you.ts .skilled/skills/system-skilled-bots/backend/lib/approval.ts .skilled/skills/system-skilled-bots/backend/lib/posture.ts` prints the anchor lines.
- [ ] T002 Confirm the baseline tests for the touched contracts pass before any edit (`.skilled/skills/system-skilled-bots/backend/tests/repo-config.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/repo-config.vitest.ts tests/needs-you.vitest.ts tests/request-record.vitest.ts tests/run-record.vitest.ts tests/request-queue.vitest.ts tests/spend-window.vitest.ts` prints Test Files passed and exits 0.
- [ ] T003 Confirm no peer-ask code exists yet (`.skilled/skills/system-skilled-bots/backend/lib`). Verify: `rg -n "peer-ask|peerAsk|ASK-BOT|peer_ask" .skilled/skills/system-skilled-bots/backend/lib .skilled/bin/bots.cjs` prints nothing and exits 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Add the optional `peerAsk.allow` list of ordered `from` and `to` bot id pairs and its named refusal for a bad pair to the config reader (`.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts`). Verify: `rg -n "peerAsk|peerAsk-allow" .skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` prints the key and refusal lines.
- [ ] T005 Create the peer-ask module with the allowlist check, pair rights for secret, spec folder, network and browser, the sandbox order `read-only`, `workspace-write`, `danger-full-access` and the incomparable refusal, ask item status, the 2,000 character and 30 minute constants and the escaped answer data block (`.skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts`). Verify: `rg -n "export (const|function|interface)" .skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts` prints the exported names.
- [ ] T006 Add item kind `peer-ask`, its validated fields and state, and a `buildResumedPrompt` branch that puts the answer escaped inside a labelled data block with `ANSWER_INSTRUCTION` and never writes an approved action line (`.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts`). Verify: `rg -n "peer-ask|PEER_ASK|ANSWER_INSTRUCTION" .skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` prints the kind, fields and prompt branch lines.
- [ ] T007 Add operator cancel for a waiting `peer-ask` item that queues one resume with `no answer` and refuse an ordinary answer to it (`.skilled/skills/system-skilled-bots/backend/lib/answer.ts`). Verify: `rg -n "peer-ask|cancel" .skilled/skills/system-skilled-bots/backend/lib/answer.ts` prints the cancel refusal and queue lines.
- [ ] T008 Add `ASK_BOT_MARKER` and its parser beside the existing markers, the asker prompt line for a bot with an allowed target and the asked question untrusted block naming the asker, with no marker line in an asked run prompt (`.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts`). Verify: `rg -n "ASK_BOT_MARKER|parseAskBotMarker|peerAsk" .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` prints the marker, parser and prompt lines.
- [ ] T009 Add the optional `peerAsk` join and the `peer-ask` source to the request record shape, builder and validator (`.skilled/skills/system-skilled-bots/backend/lib/request-record.ts`). Verify: `rg -n "peerAsk|PEER_ASK_SOURCE" .skilled/skills/system-skilled-bots/backend/lib/request-record.ts` prints the key, source, builder and validation lines.
- [ ] T010 Add the validated optional `peerAsk` field to the run record (`.skilled/skills/system-skilled-bots/backend/lib/run-record.ts`). Verify: `rg -n "peerAsk" .skilled/skills/system-skilled-bots/backend/lib/run-record.ts` prints the field and validation lines.
- [ ] T011 Carry `peerAsk` into the runner request, keep a peer-ask source out of chains and conversation replies, and sweep waiting asks past 30 minutes to resume their asker with `no answer`, withdraw a waiting asked request when its ask ended (`.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts`). Verify: `rg -n "PEER_ASK_SOURCE|peerAsk|no answer" .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` prints the source, request and deadline lines.
- [ ] T012 Parse the ask marker in the runner and on an allowed valid ask check the list and limits, write one `peer-ask` item, park the asking run, queue one request for the asked bot and stamp the asking record (`.skilled/skills/system-skilled-bots/backend/lib/runner.ts`). Verify: `rg -n "peer-ask-not-allowed|peer-ask-limit|peer-ask-malformed|peer-ask-sandbox-incomparable|peerAsk" .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints the refusal, park and record lines.
- [ ] T013 In the runner of an asked request apply the weaker rights and stricter sandbox, ignore standing grants and bypass, write the bounded answer into the ask item and enqueue the resume of the asking bot, drop an answer whose ask has ended, refuse a marker in a run resumed after an ask, fail with `peer-ask-asked-parked` when the asked bot parks, fail with that run's reason on failure or refusal and refuse a chain marker with `peer-ask-chain` (`.skilled/skills/system-skilled-bots/backend/lib/runner.ts`). Verify: `rg -n "peer-ask-asked-parked|peer-ask-chain|peerAsk" .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints the asked-run, resume and refusal lines.
- [ ] T014 Check both spend windows before the ask, refuse with `peer-ask-spend-window` at a cap and count an asked run cost toward both bots (`.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts`). Verify: `rg -n "peerAsk|spend-window" .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts` prints the check and shared count lines.
- [ ] T015 Add tests for allowlist, config approval, pair rights, sandbox order, limits, the second round after a resume, timeout, a late answer, records, prompt lines, escaped answer block, forged approval and no chain (`.skilled/skills/system-skilled-bots/backend/tests/peer-ask.vitest.ts`). Verify: `rg -n "describe\\(" .skilled/skills/system-skilled-bots/backend/tests/peer-ask.vitest.ts` prints the suite names.
- [ ] T016 Add tests for marker parsing and refusal, park and queue, asked run from the normal queue, resume, inbox cancel, spend check and unchanged child bar and guard (`.skilled/skills/system-skilled-bots/backend/tests/peer-ask-runner.vitest.ts`). Verify: `rg -n "describe\\(" .skilled/skills/system-skilled-bots/backend/tests/peer-ask-runner.vitest.ts` prints the suite names.
- [ ] T017 Add `peer-ask.ts` to the module list and topology and the `peer-ask` item kind to the needs-you row (`.skilled/skills/system-skilled-bots/backend/lib/README.md`). Verify: `rg -n "peer-ask" .skilled/skills/system-skilled-bots/backend/lib/README.md` prints one module row and one topology line.
- [ ] T018 Document the marker line, `peerAsk.allow`, config approval, weaker rights, stricter sandbox, limits and inbox cancel in the guide (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: `rg -n "ASK-BOT|peerAsk\\.allow|peer ask" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints the new sections.
- [ ] T019 Add the feature reference and its catalog row (`.skilled/skills/system-skilled-bots/feature-catalog/conversations/bot-peer-ask.md` and `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md`). Verify: `rg -n "peer ask|ASK-BOT" .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` prints the new row.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T020 Run the new tests on macOS (`.skilled/skills/system-skilled-bots/backend/tests/peer-ask.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts tests/peer-ask-runner.vitest.ts` prints Test Files passed and exits 0 on macOS.
- [ ] T021 Run the new tests on Linux (`.skilled/skills/system-skilled-bots/backend/tests/peer-ask.vitest.ts`). Verify: the same command on a Linux host prints Test Files passed and exits 0.
- [ ] T022 Run the full backend suite on macOS (`.skilled/skills/system-skilled-bots/backend/package.json`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test` prints Test Files passed and exits 0.
- [ ] T023 Run the full backend suite on Linux (`.skilled/skills/system-skilled-bots/backend/package.json`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test` on a Linux host prints Test Files passed and exits 0.
- [ ] T024 Run the typecheck (`.skilled/skills/system-skilled-bots/backend/tsconfig.json`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck` exits 0 with no output.
- [ ] T025 Add the manual scenario with the next free BOT number and its playbook row (`.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/peer-ask-between-bots.md` and `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -n "peer ask" .skilled/skills/system-skilled-bots/manual-testing-playbook` prints the scenario and row.
- [ ] T026 Write the changelog entry in the changelog file of the next version (`.skilled/skills/system-skilled-bots/changelog/`). Verify: `rg -l "peer ask" .skilled/skills/system-skilled-bots/changelog` prints one path.
- [ ] T027 Confirm the build touched only the files in the spec scope (`.skilled/skills/system-skilled-bots/backend/lib`). Verify: `git status --short` lists only paths from the Files to Change table plus this phase's spec docs.
- [ ] T028 Confirm no write door opened and no marker line reaches an asked run (`.skilled/bin/bots.cjs`). Verify: `rg -n "CHILD_REFUSED_VERBS|isBotChild" .skilled/bin/bots.cjs` prints the unchanged child bar and `rg -n "'ask'" .skilled/bin/bots.cjs` exits 1.
- [ ] T029 Confirm the docs name no fixed version or playbook number (`.skilled/skills/system-skilled-bots/changelog/`). Verify: `rg -n "next free BOT number|next version" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other` prints the task wording.
- [ ] T030 Run the packet validator (`.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The new and existing backend suites pass on macOS and Linux, both run records carry `peerAsk` and the child bar and recursion guard are unchanged
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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

- [ ] CHK-001 [P0] Requirements documented in `spec.md`. Verify: `rg -n "REQ-001" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/spec.md` prints one row.
- [ ] CHK-002 [P0] Technical approach defined in `plan.md`. Verify: `rg -n "peer-ask.ts" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/plan.md` prints the module lines.
- [ ] CHK-003 [P1] Dependencies identified and available in `plan.md`. Verify: `rg -n "stub executor|request queue" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/plan.md` prints the dependency rows.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Code passes typecheck. Verify: `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck` exits 0.
- [ ] CHK-011 [P0] No console errors or warnings in the new module. Verify: `rg -n "console\\.(log|warn|error)" .skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts` prints nothing.
- [ ] CHK-012 [P1] Error handling implemented. Verify: `rg -n "peer-ask-not-allowed|peer-ask-limit|peer-ask-malformed|peer-ask-sandbox-incomparable|peer-ask-chain|peer-ask-asked-parked|peer-ask-spend-window" .skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints every reason.
- [ ] CHK-013 [P1] Code follows project patterns. Verify: `rg -n "export function" .skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts` prints exported functions and no default export.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other --strict` prints `RESULT: PASSED` and every acceptance row is Met.
- [ ] CHK-021 [P0] Manual testing complete. Verify: `rg -n "peer-ask-between-bots" .skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` prints the scenario row and the recorded run is PASS.
- [ ] CHK-022 [P1] Edge cases tested. Verify: `rg -n "too-long|limit|timeout|peer-ask-chain|sandbox" .skilled/skills/system-skilled-bots/backend/tests/peer-ask.vitest.ts .skilled/skills/system-skilled-bots/backend/tests/peer-ask-runner.vitest.ts` prints the edge case tests.
- [ ] CHK-023 [P1] Error scenarios validated. Verify: `rg -n "not-allowed|malformed|spend-window|asked-parked" .skilled/skills/system-skilled-bots/backend/tests/peer-ask.vitest.ts .skilled/skills/system-skilled-bots/backend/tests/peer-ask-runner.vitest.ts` prints the refusal tests.
- [ ] CHK-024 [P0] Tests pass on macOS and Linux. Verify: `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts tests/peer-ask-runner.vitest.ts` prints Test Files passed on each host.
- [ ] CHK-025 [P0] The child write bar and recursion guard stay unchanged. Verify: `rg -n "child-write-refused" .skilled/skills/system-skilled-bots/backend/tests/peer-ask-runner.vitest.ts` prints the other-verb refusal tests and `rg -n "'ask'" .skilled/bin/bots.cjs` exits 1.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`. This is not a fix packet and has no finding.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed, or instance-only status proven by grep. Verify: the surface inventory in `plan.md` lists the same-class producers.
- [ ] CHK-FIX-003 [P0] Consumer inventory completed for changed helpers, policies, schema fields, response fields, docs and tests. Verify: the consumer inventory in `plan.md` names every reader.
- [ ] CHK-FIX-004 [P0] Security, path, parser, redaction fixes include adversarial table tests for delimiter, joined-input, outside-root, no-op and fallback cases. Verify: the matrix in `plan.md` lists the adversarial rows and the new tests cover them.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed. Verify: `rg -n "Matrix axes" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/plan.md` prints the line.
- [ ] CHK-FIX-006 [P1] Hostile env and global-state variant executed when tests or code read process-wide state. Verify: `rg -n "SKILLED_BOT_RUN_ID|AI_SESSION_CHILD" .skilled/skills/system-skilled-bots/backend/tests/peer-ask-runner.vitest.ts` prints the env cases.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to a fix SHA or explicit diff range, not a moving branch-relative range. Verify: `git rev-parse HEAD` names the recorded commit for each evidence row.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `rg -n "sk-|ghp_|AKIA" .skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts` prints nothing.
- [ ] CHK-031 [P0] Input validation implemented. Verify: `rg -n "peer-ask-malformed|peer-ask-limit|peer-ask-not-allowed|peer-ask-sandbox-incomparable" .skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints the validation lines.
- [ ] CHK-032 [P1] Auth and authz working correctly. Verify: `rg -n "peer-ask-not-allowed|peer-ask-chain|weaker rights|stricter sandbox" .skilled/skills/system-skilled-bots/backend/tests/peer-ask.vitest.ts .skilled/skills/system-skilled-bots/backend/tests/peer-ask-runner.vitest.ts` prints the authz tests.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks synchronized. Verify: `rg -n "ASK-BOT|peerAsk\\.allow|peer-ask" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/spec.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/plan.md specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/tasks.md` prints the marker and list in all three files.
- [ ] CHK-041 [P1] Code comments adequate. Verify: `rg -n "MODULE:" .skilled/skills/system-skilled-bots/backend/lib/peer-ask.ts` prints one module header.
- [ ] CHK-042 [P2] README updated if applicable. Verify: `rg -n "peer-ask" .skilled/skills/system-skilled-bots/backend/lib/README.md` prints one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch only. Verify: `git status --short` lists only the planned code, test and doc files.
- [ ] CHK-051 [P1] scratch cleaned before completion. Verify: `find specs/system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other/scratch -mindepth 1` prints nothing.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 14 | [ ]/14 |
| P1 Items | 13 | [ ]/13 |
| P2 Items | 1 | [ ]/1 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---
