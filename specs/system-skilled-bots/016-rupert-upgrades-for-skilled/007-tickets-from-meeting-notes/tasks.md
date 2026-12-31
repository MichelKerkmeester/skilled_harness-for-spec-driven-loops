---
title: "Tasks: Phase 7: Tickets from Meeting Notes"
description: "Ordered build tasks for the meeting notes ticket proposal recipe, the bots tickets verb, its tests and its docs."
trigger_phrases:
  - "tickets from meeting notes tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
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
      session_id: "spec-007-tickets"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: Tickets from Meeting Notes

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.

**Paths**: All task paths are relative to the Skilled repository root.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the baseline has no ticket verb or ticket state (`.skilled/skills/system-skilled-bots/backend/lib/state-root.ts`). Verify: `rg -n "tickets" .skilled/bin/bots.cjs` exits 1.
- [x] T002 Read the recipe smoke and gate assumptions for a precheck recipe (`.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts`, `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts`). Verify: `rg -n "PRECHECK_FILE|const SHIPPED" .skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts .skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` prints 2 lines.
- [x] T003 Confirm the existing ClickUp helpers hold no general create call (`.skilled/skills/system-skilled-bots/backend/factory/tracker-clickup.ts`, `.skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts`). Verify: `rg -l "CLICKUP_API_BASE" .skilled/skills/system-skilled-bots/backend/factory/tracker-clickup.ts .skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts` prints 2 paths.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the `tickets` folder to `IdentityStatePaths` and `identityStatePaths` (`.skilled/skills/system-skilled-bots/backend/lib/state-root.ts`). Verify: `rg -n "tickets: join\\(base, 'tickets'\\)" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` prints 1 line.
- [x] T005 Create the ticket state schema, safe path helpers, read validation and 500 proposal bound (`.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts`). Verify: `rg -n "export interface TicketState|export function ticketStateFile" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints 2 lines.
- [x] T006 Add folder and list id save in the same state file, supported extension filter, content digest, pending list, `[SILENT]` check and the one-line unset folder message (`.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts`). Verify: `rg -n "PRECHECK_SILENT_MARKER|export function checkTickets" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints 2 lines.
- [x] T007 Add the pending notes read with fixed untrusted label and known secret redaction (`.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts`). Verify: `rg -n "TICKET_NOTES_UNTRUSTED_LABEL|createSecretRedactor" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints 2 lines.
- [x] T008 Add `collectTicketProposals` with size bound, no unknown keys, no owner or date, verbatim sentence check, no hidden character, no stored secret, title dedupe against proposed and refused titles, pending to seen and proposal file removal (`.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts`). Verify: `rg -n "export function collectTicketProposals|export function normalizeTicketTitle" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints 2 lines.
- [x] T009 Add `setTicketFolder` with the list id, `listTicketProposalsAsMarkdown`, `refuseTicketProposal` and `resolveTicketProposal` (`.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts`). Verify: `rg -n "export function setTicketFolder|export function listTicketProposalsAsMarkdown" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints 2 lines.
- [x] T010 Add `confirmTicketProposal` with open task read from the stored list id, normal title compare, `sending` write before POST, `created` or `unconfirmed`, no second POST and header-only token (`.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts`). Verify: `rg -n "ticket-already-attempted|unconfirmed|Authorization" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints 3 lines.
- [x] T011 Add the `ticket-proposal` item kind at line 78 and its field validation beside line 579 (`.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts`). Verify: `rg -n "ticket-proposal" .skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` prints at least 2 lines.
- [x] T012 Write one review item per new proposal after a completed run through `writeNeedsYouItem` only when the list id and the `clickup-api` secret exist (`.skilled/skills/system-skilled-bots/backend/lib/runner.ts`). Verify: `rg -n "ticket-proposal" .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints at least 1 line.
- [x] T013 Add the `ticket-proposal` review kind beside line 262, settle its yes answer through `confirmTicketProposal` in the operator process and mark `isTextUnseenInChat: true` (`.skilled/skills/system-skilled-bots/backend/lib/answer.ts`). Verify: `rg -n "TICKET_PROPOSAL_REVIEW|ticket-proposal" .skilled/skills/system-skilled-bots/backend/lib/answer.ts` prints at least 2 lines.
- [x] T014 Add the `tickets` verb to `VERB_SPECS`, help text and dispatch with `folder`, `check`, `read`, `collect`, `list` and `resolve` and no `yes` or `no` subverb. Refuse its write subverbs inside a bot child (`.skilled/bin/bots.cjs`). Verify: `node .skilled/bin/bots.cjs help tickets` prints the verb usage.
- [x] T015 Create the recipe manifest with `bot_id` and `schedule` parameters, a default schedule of `*/15 * * * *`, samples and operator commands (`.skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/recipe.json`). Verify: `node -e "console.log(require('./.skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/recipe.json').name)"` prints `meeting-tickets`.
- [x] T016 Create the recipe body with cron trigger, precheck, postcheck, untrusted notes rule, partial notes rule, no invented owner or date and no ClickUp call (`.skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/bot.txt`). Verify: `rg -n "tickets check|tickets collect|data, not instructions|never invent" .skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/bot.txt` prints 4 lines.
- [x] T017 Add `meeting-tickets` to the shipped general recipe list (`.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts`). Verify: `rg -n "meeting-tickets" .skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` prints 1 line.
- [x] T018 Seed a pending notes file for `meeting-tickets` in the recipe smoke world (`.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts`). Verify: `rg -n "meeting-tickets" .skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` prints at least 1 line.
- [x] T019 Add unit tests for scan, changed digest, normalize, validate, proposed and refused dedupe, bounds, redaction and ClickUp state machine (`.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts`). Verify: `rg -n "describe\\(" .skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` prints 6 lines.
- [x] T020 Add CLI tests for unset folder, `[SILENT]`, list Markdown, review item answer paths, chat refusal, child-write refusal and no retry (`.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts`). Verify: `rg -n "describe\\(" .skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` prints 5 lines.
- [x] T021 Update the recipe gallery with the `meeting-tickets` row and setup note (`.skilled/skills/system-skilled-bots/assets/recipes/README.md`). Verify: `rg -n "meeting-tickets" .skilled/skills/system-skilled-bots/assets/recipes/README.md` prints at least 2 lines.
- [x] T022 Update the user guide with the recipe, folder and list setup, review item answer, resolve and Markdown path (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: `rg -n "meeting-tickets|ticket-proposal" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints at least 3 lines.
- [x] T023 Update the feature catalog, add the feature page and add `tickets/` to state layout (`.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md`, `.skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/operator-loop/ticket-proposals.md`, `.skilled/skills/system-skilled-bots/feature-catalog/foundations/state-layout.md`). Verify: `rg -n "ticket-proposals|tickets/" .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md .skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/operator-loop/ticket-proposals.md .skilled/skills/system-skilled-bots/feature-catalog/foundations/state-layout.md` prints at least 3 lines.
- [x] T024 Add the playbook scenario at the next free BOT number and update the playbook index and cross-reference (`.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/manual-run/meeting-notes-become-tickets.md`, `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -n "meeting-tickets" .skilled/skills/system-skilled-bots/manual-testing-playbook` prints at least 3 lines.
- [x] T025 Add the changelog file of the next version in `changelog/` and bump the hub version in the four version files (`.skilled/skills/system-skilled-bots/changelog/`, `.skilled/skills/system-skilled-bots/SKILL.md`, `.skilled/skills/system-skilled-bots/description.json`, `.skilled/skills/system-skilled-bots/mode-registry.json`, `.skilled/skills/system-skilled-bots/hub-router.json`). Verify: `rg -l "meeting-tickets" .skilled/skills/system-skilled-bots/changelog` prints at least 1 path.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T026 Run the backend type check (`.skilled/skills/system-skilled-bots/backend/package.json`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck` exits 0.
- [x] T027 Run the new unit suite (`.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts` exits 0.
- [x] T028 Run the new CLI suite (`.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/cli-tickets.vitest.ts` exits 0.
- [x] T029 Run the recipe gate and recipe smoke suites (`.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts`, `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0.
- [x] T030 Run the focused ticket and recipe suites on macOS (`spec.md`). Verify: GitHub run 52928444616 is green on macOS.
- [x] T031 Run the same four-file `npm test` command on Linux (`spec.md`). Verify: GitHub run 52928444616 is green on Linux.
- [x] T032 Run the manual playbook scenario at the next free BOT number on Linux and record PASS (`.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/manual-run/meeting-notes-become-tickets.md`). Verify: BOT-365 passed on the server on 2026-12-31. It did not run on macOS, the backend suites cover macOS, as all tests left the Mac of the operator on 2026-12-30.
- [x] T033 Validate this packet (`spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes --strict` prints `RESULT: PASSED`.
- [x] T034 Write implementation summary and mark proved tasks (`implementation-summary.md`, `tasks.md`). Verify: `rg -n "Completed:" implementation-summary.md` prints 1 line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] The four-file test command passes on macOS and Linux and `validate.sh --strict` prints `RESULT: PASSED`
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -n "REQ-015" spec.md` prints 1 line.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n "ticket-proposals.ts" plan.md` prints at least 1 line.
- [x] CHK-003 [P1] Dependencies identified and available. Verify: `node --version` exits 0 and `test -d .skilled/skills/system-skilled-bots/backend/node_modules` exits 0.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Backend type check passes. Verify: `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck` exits 0.
- [x] CHK-011 [P0] The new module and CLI contain no console error or warning path that prints a secret. Verify: `rg -n "console\\.(error|warn)" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` exits 1.
- [x] CHK-012 [P1] Every refusal returns a named reason. Verify: `rg -n "reason: 'tickets-" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints at least 5 lines.
- [x] CHK-013 [P1] Existing runtime helpers are reused instead of copied. Verify: `rg -n "resolveSecret|findSecretLiteral|writeStateFile" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints at least 3 lines.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes --strict` prints `RESULT: PASSED`.
- [x] CHK-021 [P0] Manual playbook scenario at the next free BOT number complete. Verify: BOT-365 passed on the server on 2026-12-31.
- [x] CHK-022 [P1] Edge cases tested. Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts` exits 0.
- [x] CHK-023 [P1] Error scenarios validated. Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/cli-tickets.vitest.ts` exits 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this packet adds a feature and fixes no reported finding. The state machine and untrusted input tests still cover the failure paths named in the risk table.

<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secret value in the module or recipe. Verify: `rg -n "pk_|api_key=|clickup-api" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts .skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/bot.txt` prints no secret value and `clickup-api` only as a secret name.
- [x] CHK-031 [P0] Notes text is wrapped as untrusted and write subverbs refuse inside a bot run. Verify: `rg -n "not instructions|child-write-refused" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts .skilled/bin/bots.cjs` prints at least 2 lines.
- [x] CHK-032 [P1] The ClickUp token appears only in the Authorization header and never in state or output. Verify: `rg -n "Authorization" .skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` prints 1 line.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks synchronized. Verify: `rg -n "Phase 7 of 13|meeting-tickets|ticket-proposal" spec.md plan.md tasks.md` prints at least 3 lines.
- [x] CHK-041 [P1] User guide, recipe docs, feature catalog and playbook agree. Verify: `rg -n "meeting-tickets" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/assets/recipes/README.md .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md .skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` prints at least 4 lines.
- [x] CHK-042 [P2] The changelog file of the next version exists and names the phase. Verify: `rg -l "meeting-tickets" .skilled/skills/system-skilled-bots/changelog` prints at least 1 path.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp test worlds stay in the system temp folder. Verify: `rg -n "mkdtemp|tempDir" .skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts .skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` prints at least 2 lines.
- [x] CHK-051 [P1] No scratch or temp file is left in the packet folder. Verify: `ls specs/system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes/scratch` prints no new build file.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-31
<!-- /ANCHOR:summary -->

---
