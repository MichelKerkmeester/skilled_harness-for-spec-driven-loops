---
title: "Feature Specification: Phase 4: per-part-cursor"
description: "One queue entry covers every chunk and part receipts are written only once the whole entry is delivered, so a failure after a landed chunk leaves the rest of a long message unsent for good. This phase gives each entry a per-part cursor so a long message resumes at the failed part with no duplicate."
trigger_phrases:
  - "per part cursor"
  - "queue entry schema v2"
  - "resume long message"
  - "part receipts"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: per-part-cursor

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 17 |
| **Predecessor** | 003-per-chat-pacing |
| **Successor** | 005-channel-verb-policy |
| **Handoff Criteria** | A five-part message with a forced failure on part 3 resumes at part 3 with no duplicate, and a v1 entry on disk drains unchanged |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #3 (defect D2) (wave 2, effort M, risk Medium (a durable-store schema change)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: The queue entry schema, its read-time migration and the drain's resume rule. The pacing gate from phase 003 and the offline refusal from phase 001 are inputs, not changes.

**Dependencies**:
- 001-offline-send-classification: the offline refusal this phase extends to parts not yet sent
- 003-per-chat-pacing: the drain gate this phase builds on

**Deliverables**:
- Queue entry schema v2 with `parts[]`, each part with a state and its receipt written as it lands
- A read-time migration that wraps a v1 entry as one part
- Resume after the last landed part, and the offline refusal extended to parts not yet sent
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A queue entry covers every chunk of a message, and the platform ids are written only when the entry goes delivered. When a later chunk fails after an earlier one landed, the drain marks the whole entry `unknown` so it never resends a landed chunk, and the rest of the message is never sent. Phase 001's offline retry also cannot help after the first chunk, because it must not resend what landed.

### Purpose
A long message that fails part way resumes at the part that failed and sends nothing twice.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'platformMessageIds: string\[\];' lib/channel-queue.ts
75:  platformMessageIds: string[];
$ rg -n 'One entry covers every chunk' lib/channel-queue.ts
875:          // One entry covers every chunk, so a retry would send a landed chunk twice.
$ rg -n 'parts\[\]|partIndex|parts:' lib/channel-queue.ts
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. Platform ids live in one `platformMessageIds` array written at delivery (line 75); the drain's comment at line 875 states the one-entry rule; no `parts` field exists.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `schemaVersion: 2` and `parts[]` to the queue entry, each part holding its text, state (`queued`, `sending`, `delivered`, `unknown`) and receipt, written as each chunk lands.
- Read a v1 entry as one part without rewriting it until it next changes state.
- Resume a queued entry from its first part not yet delivered; an allowlisted pre-connect failure on any unsent part re-queues the entry, and an uncertain failure marks only that part and the entry `unknown`.
- Keep `platformMessageIds` as a derived view of the part receipts for its readers, and keep the thread parent as the first part's id.

### Out of Scope
- Reconciling an `unknown` part with the provider - phase 012
- Splitting an edit into parts - an edit stays one part

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-queue.ts` | Modify | Schema v2, read-time migration, resume rule, derived `platformMessageIds` |
| `runtime/lib/channel.ts` | Modify | The transport send contract reports each landed part |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-whatsapp.ts`, `channel-signal.ts` | Modify | Report receipts part by part and start from a given part |
| `runtime/tests/channel-queue.vitest.ts`, `queue-property.vitest.ts`, `channel-transports.vitest.ts` | Modify | Resume, migration and no-duplicate cases |
| `runtime/tests/fixtures/` | Create | A v1 entry fixture |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The part cursor and resume rule |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | A five-part message whose third part fails resumes at part 3 on the next drain and sends parts 1 and 2 exactly once. |
| REQ-002 | A v1 entry on disk drains under the new code with the same outcome it had before. |
| REQ-003 | An allowlisted pre-connect failure on part 3 leaves the entry `queued`, not `unknown`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | Readers of `platformMessageIds` (thread lookup, `postedOutsideThread`, the answered edit) see the same ids as before for a fully delivered entry. |
| REQ-005 | An uncertain failure on part k marks part k and the entry `unknown`, and records which parts landed. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The five-part resume case and the v1 migration case pass: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "part cursor"` exits 0.
- **SC-002**: The queue property test still holds with parts: `npx vitest run --no-coverage tests/queue-property.vitest.ts` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Phases 001 and 003 change the same drain loop | Merge conflicts | This phase starts only after both merge, so it builds on their final shape. |
| Risk | A schema change in a durable store breaks an old entry | High | Read-time migration only, a v1 fixture test, and no rewrite of an entry until it changes state. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A drain pass over 500 entries stays within 10% of the baseline time measured in T001, measured once and recorded in `goal.md`.

### Security
- **NFR-S01**: Part text is stored with the same file mode as today's entries (`STATE_FILE_MODE`); no new readers.

### Reliability
- **NFR-R01**: A crash between two parts leaves the landed parts recorded and posts no part twice. The part in flight ends `unknown` with the entry, because it may have gone out (decision P007 in the parent decision record).

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A one-part message behaves exactly as a v1 entry.
- Maximum input: A message split into 40 parts resumes from part 37 after a failure there.
- Failure path: A torn entry file is dropped and reported, as today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 12/25 | About 600 LOC over 7 files, tests included |
| Risk | 14/25 | Durable schema change with a migration |
| Research | 4/20 | The research names the shape: per-part state and receipts |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. The thread parent stays the first part's id, which matches today's first delivered message.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
