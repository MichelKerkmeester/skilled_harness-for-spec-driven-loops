---
title: "Implementation Plan: Phase 7: Tickets from Meeting Notes"
description: "Add one opt-in recipe for plain text meeting notes, a bots tickets verb family, one needs-you review item per proposal and one state file per bot under the state root, with proposal validation and an operator-only ClickUp post."
trigger_phrases:
  - "tickets from meeting notes plan"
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
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: Tickets from Meeting Notes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript backend and CommonJS CLI on Node 22 or newer |
| **Framework** | Existing bots runtime and `bots` CLI |
| **Storage** | One owner-only JSON state file per bot under the state root |
| **Testing** | Vitest in the backend package and the existing recipe gate |

### Overview
Add `backend/lib/ticket-proposals.ts` as the one owner of the ticket proposal logic and `bots/tickets/<bot-id>.json` state. Add the `tickets` verb to `.skilled/bin/bots.cjs` and a `meeting-tickets` recipe whose precheck calls `tickets check` and whose postcheck calls `tickets collect`. The run reads pending notes only through a redacted untrusted block, writes a proposal list in its worktree and never calls ClickUp. Each proposal becomes one `ticket-proposal` review item in the needs-you inbox through `writeNeedsYouItem`, the same write path as memory and skill proposals. The operator answers it in the app, in a linked chat or with `bots answer`. A yes answer runs the ClickUp read and create call in the operator process. Without a stored list id or the `clickup-api` secret no review item is made and `bots tickets list` prints the Markdown list.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] Open questions reviewed by the operator

### Definition of Done
- [x] All acceptance criteria met
- [x] `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts tests/cli-tickets.vitest.ts tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0 on macOS and Linux
- [x] Docs updated (spec/plan/tasks, user guide, recipe docs, feature catalog, playbook, changelog)
- [x] `node .skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs --folder specs/system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes --apply` and `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes --strict` print `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Monolith module with an operator-side CLI verb.

### Key Components
- **`ticket-proposals.ts` state owner**: One file per bot at `identityStatePaths(stateRoot, identity).tickets/<bot-id>.json` holds `schemaVersion`, `botId`, `folder`, `listId`, `seen`, `pending`, `proposals` and `refusedTitles`. It also owns the title normal form, extension filter, proposal validation, Markdown rendering and the operator ClickUp confirm flow.
- **`bots tickets` CLI verb**: `folder`, `check`, `read`, `collect`, `list` and `resolve` subverbs. `check`, `read` and `list` are read safe. `folder`, `collect` and `resolve` refuse inside a bot child with `bots: child-write-refused`. There is no `yes` or `no` subverb.
- **`ticket-proposal` review item**: A new needs-you item kind at `needs-you.ts:78` with field validation beside `needs-you.ts:579`. Items are written through `writeNeedsYouItem` at `needs-you.ts:1005` after a completed run, like the memory proposal at `runner.ts:4018`. The review kind sits beside `answer.ts:262` and runs the ClickUp confirm in the operator answer process.
- **`meeting-tickets` recipe**: A worktree bot with a cron trigger, precheck `node .skilled/bin/bots.cjs tickets check "{{bot_id}}"` and postcheck `node .skilled/bin/bots.cjs tickets collect "{{bot_id}}" tickets-proposed.json`. Its default schedule stays `*/15 * * * *` because the precheck costs no model call. It reads notes only through `bots tickets read` and writes only its proposal file in its worktree.
- **ClickUp post step**: Operator-only code called from the `ticket-proposal` review kind in `answer.ts`. It reads the `clickup-api` secret through `resolveSecret`, reads open tasks from the stored list id, compares normal titles and writes `sending` before a create `POST`. A `tickets resolve` run clears the `unconfirmed` state.

### Data Flow
1. The operator runs `bots tickets folder <bot-id> <folder> --list <list-id>` once. The folder and the list id land in the same state file.
2. The cron fires `bots tickets check <bot-id>`. It scans direct `.md`, `.txt`, `.vtt` and `.srt` files by content digest, records new or changed files under `pending` and exits non-zero with one setup line when no folder is set or prints `[SILENT]` when nothing is new.
3. The child runs `bots tickets read <bot-id>` and receives each pending file under a fixed untrusted label with known stored secrets redacted.
4. The child writes `tickets-proposed.json` in its worktree with `title`, `sentence` and `source` entries. The postcheck runs `bots tickets collect <bot-id> tickets-proposed.json` in the same worktree. `collect` validates every entry, drops duplicate normal titles that were proposed or refused, writes proposals into the state file, marks the pending files seen and removes the proposal file.
5. After the completed run, and only when a list id is stored and the `clickup-api` secret exists, the runner writes one `ticket-proposal` review item per new proposal through `writeNeedsYouItem`. The item shows the title, the sentence, the source file and the ClickUp list by name or id. Without either setting no review item is made.
6. The operator answers the item in the app through `app/src/cli/write.rs:171`, in a linked chat through `channel-approval.ts:1389` and `answerItem`, or with `bots answer` through `bots.cjs:1755` and `answer.ts:590`. The new review kind beside `answer.ts:262` handles the answer. A chat that cannot show the whole item offers only the refusal.
7. A yes answer runs the ClickUp confirm in the operator process. It checks open tasks, writes `sending`, sends the create call and records `created` or `unconfirmed`. A no answer stores the refused title and sends no call. After `unconfirmed` the operator runs `bots tickets resolve <bot-id> <proposal-id> --created <task-id>` or `--not-created`. `bots tickets list <bot-id>` always prints the Markdown list.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

N/A: this packet adds a feature and fixes no reported finding. The shared surfaces below are still named because the new verb and state path touch them.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Owns every identity state path | update | Add `tickets` to `IdentityStatePaths` and `identityStatePaths` |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Owns needs-you item kinds and writes | update | `ticket-proposal` is a valid item kind with its required fields |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Writes memory proposal items after a completed run | update | Completed run with list id and secret writes one `ticket-proposal` item per proposal |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Settles review items from every channel | update | `ticket-proposal` review kind confirms in the operator process and refuses confirm in a chat |
| `.skilled/bin/bots.cjs` | Owns verb parsing, help and child refusals | update | `node .skilled/bin/bots.cjs help tickets` prints the new verb. Child test exits 2 |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Pins the shipped general recipes | update | Gate test lists nine general recipes and passes `meeting-tickets` |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Prepares a world for every recipe | update | Smoke run of `meeting-tickets` completes with a seed notes file |
| `.skilled/skills/system-skilled-bots/app/src` | Reads needs-you items and answers through `app/src/cli/write.rs:171` | existing consumer | No file change. The new item kind uses the same item read and answer path |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Operator guide | update | New section names the recipe, the folder and list setup, the review item answer and every `tickets` subverb |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

- Setup reads the current state layout, verb table and recipe gate.
- Implementation adds the state folder, the module, the CLI verb, the recipe and the docs.
- Verification runs the new tests on macOS and Linux and checks the recipe gate and smoke suite.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Folder scan, extension filter, digest tracking, title normal form, proposal validation, dedupe, bounds, secret redaction, ClickUp post state machine with injected fetch | Vitest in `backend/tests/ticket-proposals.vitest.ts` |
| Integration | CLI subverbs, precheck `[SILENT]`, unset folder line, child-write refusal, Markdown list, recipe gate and smoke | Vitest in `backend/tests/cli-tickets.vitest.ts`, `recipe-gate.vitest.ts` and `recipe-smoke.vitest.ts` |
| Manual | The next free BOT number runs a throwaway world with one note, one proposal, one review item, one yes and one blocked retry | `skilled-bot-execution/manual-testing-playbook/manual-run/meeting-notes-become-tickets.md` |

Reused existing functions: `writeStateFile` and `identityStatePaths` from `state-root.ts`, `PRECHECK_SILENT_MARKER` from `runner.ts`, `writeNeedsYouItem` from `needs-you.ts`, `collectAllKnownSecrets` and `findSecretLiteral` from `dispatch.ts`, `createSecretRedactor` and `encodedSecretForms` from `secret-matcher.ts`, `findHiddenCharacter` from `memory.ts`, `resolveSecret` from `secrets.ts`, `CLICKUP_API_BASE`, `POLL_REQUEST_TIMEOUT_MS`, `POLL_RETRY_LIMIT` and `POLL_RETRY_AFTER_MAX_SECONDS` from `event-poll-clickup.ts` and `isBotChild` from `.skilled/bin/bots.cjs`. No existing ClickUp create function is present in the general runtime, so the module adds its own list read and create post.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 or newer and existing `backend/node_modules` | Internal | Green | No runtime and no tests |
| `clickup-api` vault secret and a ClickUp list id | External | Yellow | No review item is made. The proposal list and Markdown output still work |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Existing tests fail after the recipe is added, a second ClickUp ticket is created after an uncertain call, or an old bot changes behavior without naming the precheck or postcheck. Also revert if the new review kind breaks an existing answer path.
- **Procedure**: Revert the build commit for this phase. The feature is opt-in, so old bots need no migration. Optionally delete `<state root>/<identity>/tickets/<bot-id>.json` to discard saved proposals and seen file digests.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase handoff |
<!-- /ANCHOR:phase-deps -->

---
