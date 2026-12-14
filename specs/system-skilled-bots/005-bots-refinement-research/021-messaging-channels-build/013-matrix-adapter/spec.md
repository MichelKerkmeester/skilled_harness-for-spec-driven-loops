---
title: "Feature Specification: Phase 13: matrix-adapter"
description: "Matrix is an open, self-hostable chat network that proves its sender like Telegram, and it is the only provider with an idempotent send. This phase adds a Matrix transport over the client-server API for unencrypted rooms, with a transaction id on every send."
trigger_phrases:
  - "matrix adapter"
  - "matrix sync loop"
  - "matrix txnId idempotent send"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 13: matrix-adapter

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 17 |
| **Predecessor** | 012-reconcile-dead-letter |
| **Successor** | 014-imessage-host-mac |
| **Handoff Criteria** | A Matrix send carries a stable transaction id so a retry cannot duplicate, the sync loop resumes from its token, and an encrypted room is refused with a clear message |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #16 (wave 5, effort M, L with end-to-end encryption, risk Not rated in the research; judged Medium for the crypto store (parent decision P002)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: Unencrypted rooms only, over plain HTTP calls to the client-server API. End-to-end encryption needs a crypto store and a library, so it waits for the operator's dependency approval.

**Dependencies**:
- 001-offline-send-classification: the cause-code classifier
- 002-channel-names-and-hygiene: the one channel-name list
- 003-per-chat-pacing: the per-chat interval

**Deliverables**:
- `lib/channel-matrix.ts`: a `/sync` long-poll loop with a persisted `next_batch` token, send and edit
- A transaction id derived from the queue entry and part, so a retried send is idempotent
- Numbered-reply answers at tier a, and a refusal for encrypted rooms
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
There is no Matrix transport. Matrix is the only provider in the research with a client transaction id, so it is the one channel where a retried send provably cannot duplicate. Whether common clients default direct messages to end-to-end encryption is UNKNOWN in the research, and an encrypted room needs a crypto store this runtime does not have.

### Purpose
The operator can get prompts and answer them in an unencrypted Matrix room, and a retried send never duplicates.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'matrix' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
lib/channel.ts:149:/** Every capability key, in the order a matrix row lists them. */
lib/channel.ts:153:export const CAPABILITY_MATRIX: Readonly<Record<ChannelName, ChannelCapabilities>> = Object.freeze({
$ ls lib | rg -i 'matrix'
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. The only `matrix` hits are the capability matrix itself (channel.ts 149 and 153); no Matrix transport exists.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `matrix` to the one channel-name list at tier a.
- Run a `/sync` long-poll loop with a persisted `next_batch`, using only `fetch`.
- Send with a transaction id derived from the entry key and part index, so a retry of an uncertain send is safe to repeat.
- Answer prompts by numbered reply; edit with `m.replace` where the room allows it.
- Detect an encrypted room and reply once that encryption is not supported yet.

### Out of Scope
- End-to-end encryption - needs a crypto library and store; an operator approval (OA-4)
- Reactions as answers - UNKNOWN support in the research; numbered reply covers answers

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-matrix.ts` | Create | The transport |
| `runtime/lib/channel.ts` | Modify | Name, descriptor, capability row, tier a |
| `runtime/lib/channel-setup.ts`, `.skilled/bin/bots.cjs` | Modify | `bots setup channel matrix` |
| `runtime/lib/installer.ts` | Modify | The Matrix listener job |
| `runtime/tests/channel-matrix.vitest.ts` | Create | Fake homeserver cases |
| `runtime/tests/channel-conformance.vitest.ts` | Modify | Matrix in the table |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | Matrix setup and the encryption limit |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | Every send carries a transaction id derived from the entry key and part, and repeating an uncertain send with the same id posts one message. |
| REQ-002 | The sync loop resumes from its persisted `next_batch` after a restart and handles each event once. |
| REQ-003 | An encrypted room is detected and refused with one reply, and no plaintext is sent into it. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | A numbered reply from a linked sender answers a prompt through the roster and lock path. |
| REQ-005 | The transport passes the conformance suite at tier a. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A repeated uncertain send posts one message: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t txnId` exits 0.
- **SC-002**: An encrypted room is refused: `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t encrypted` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Operator action OA-4: a bot account and access token | No live check | A fake homeserver covers every requirement. |
| Risk | Default direct messages are encrypted, so the adapter cannot reach them | High | The refusal says so plainly; encryption is the named follow-up, gated on OA-4's dependency approval. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A sync with 100 events is handled in under 1 second under the fake server.

### Security
- **NFR-S01**: The access token comes from the secrets store and never appears in a log or the state file.

### Reliability
- **NFR-R01**: A restart never replays an event before the persisted `next_batch`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: An empty sync returns and the loop waits again.
- Maximum input: A sync with 500 events across many rooms is handled in order per room.
- Failure path: The homeserver returns 429: the loop waits for `retry_after_ms`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 14/25 | About 1,100 LOC over 10 files, tests included |
| Risk | 10/25 | Encryption excluded keeps the risk moderate |
| Research | 9/20 | Matrix facts not re-checked in the re-synthesis |
| **Total** | **33/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Do common clients default direct messages to end-to-end encryption, which would make this adapter L rather than M? UNKNOWN; the operator's answer under OA-4 decides whether encryption becomes its own phase.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
