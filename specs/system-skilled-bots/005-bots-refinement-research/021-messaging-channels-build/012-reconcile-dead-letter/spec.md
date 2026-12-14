---
title: "Feature Specification: Phase 12: reconcile-dead-letter"
description: "An unknown or failed queue entry is visible only by reading queue files, and nothing asks the provider whether an unknown send landed. This phase adds a reconcile hook per adapter and a dead-letter view with resend and dismiss."
trigger_phrases:
  - "reconcile unknown send"
  - "dead letter view"
  - "bots channel dead"
  - "resend dismiss"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: reconcile-dead-letter

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 17 |
| **Predecessor** | 011-degradation-ladder |
| **Successor** | 013-matrix-adapter |
| **Handoff Criteria** | `bots channel dead` lists unknown and failed entries, resend makes a new entry and dismiss closes one, and an adapter that can look up a send turns unknown into sent or not sent |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #15 (wave 5, effort M, risk Not rated in the research) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: A reconcile hook on each adapter that can answer, and a CLI view. Automatic resend of an unknown entry stays forbidden.

**Dependencies**:
- 004-per-part-cursor: the part receipts that say which parts landed

**Deliverables**:
- An optional `reconcile(entry)` on the transport contract answering sent, not sent or unresolved
- `bots channel dead [--json]`, `bots channel resend <key>` and `bots channel dismiss <key>`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An entry that ends `unknown` or `failed` stays in the queue with no view and no action, so the operator finds it only by reading files. Some providers can say whether a message landed, but nothing asks them, so every `unknown` costs a manual check.

### Purpose
The operator sees every send that may not have landed in one list, and can resend or dismiss each one.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'reconcile|dead-letter|deadLetter' lib/channel-queue.ts ../../../bin/bots.cjs
(exit 1)
$ rg -n "advance\(entry, 'unknown'\)" lib/channel-queue.ts
876:          advance(entry, 'unknown');
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No reconcile or dead-letter code exists, and the only path to `unknown` is the uncertain-send branch at line 876.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an optional `reconcile` method to the transport contract and implement it where a provider can look up a sent message by the client id the runtime sent; other adapters answer unresolved.
- Run reconcile for `unknown` entries on the listener tick and move them to `delivered` or `failed` on a definite answer.
- Add `bots channel dead [--json]` listing `unknown` and `failed` entries with age, channel, chat and landed parts.
- Add `bots channel resend <key>` (a new entry with a new key, after a confirmation line) and `bots channel dismiss <key>` (marks it dismissed).

### Out of Scope
- Automatic resend of an unknown entry - the queue stays at-most-once
- A terminal screen panel for dead letters - not asked for; the CLI view comes first

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel.ts` | Modify | The optional reconcile method on the contract |
| `runtime/lib/channel-queue.ts` | Modify | Reconcile on the tick, dismissed marker, resend |
| `runtime/lib/channel-slack.ts` | Modify | Reconcile by client message id where the API supports it |
| `.skilled/bin/bots.cjs` | Modify | The three verbs |
| `runtime/tests/channel-queue.vitest.ts`, `cli-channel.vitest.ts` | Modify | Reconcile, list, resend and dismiss cases |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The dead-letter view |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-001 | `bots channel dead --json` lists every `unknown` and `failed` entry with its key, channel, chat, age and landed parts. | `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t dead` exits 0 |
| REQ-002 | Resend creates a new entry with a new key and never reuses the old one; dismiss marks the entry and removes it from the list. | `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t resend` and `-t dismiss` exit 0 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-003 | An adapter with a lookup turns an `unknown` entry into `delivered` or `failed` on a definite answer and leaves it on unresolved. | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t reconcile` exits 0 |
| REQ-004 | Existing `bots channel` verbs keep their output. | `npx vitest run --no-coverage tests/cli-channel.vitest.ts` exits 0 with the baseline cases unchanged |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The dead-letter view lists an unknown entry and dismiss removes it: `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t dead` exits 0.
- **SC-002**: Reconcile resolves an unknown entry on a definite answer: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t reconcile` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Phase 004's part receipts | The view cannot say which parts landed | This phase starts after phase 004 merges. |
| Risk | Resend duplicates a message that did land | Med | Resend prints the landed parts and asks for a confirmation line; it is never automatic. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which providers can look up a sent message by client id? Slack is the planned first; the build records each adapter's answer in the channel reference.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Goal**: See `goal.md`
