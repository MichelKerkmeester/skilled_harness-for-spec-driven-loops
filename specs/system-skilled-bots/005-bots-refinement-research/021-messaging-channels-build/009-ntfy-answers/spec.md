---
title: "Feature Specification: Phase 9: ntfy-answers"
description: "An ntfy notice cannot answer a prompt. This phase adds up to three answer buttons that post a single-use token to an anonymous write-only reply topic, which the bot reads over an outbound stream, so no notification ever carries a credential."
trigger_phrases:
  - "ntfy answers"
  - "ntfy reply topic"
  - "single use answer token"
  - "ntfy action buttons"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: ntfy-answers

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
| **Phase** | 9 of 17 |
| **Predecessor** | 008-ntfy-notify |
| **Successor** | 010-email-channel |
| **Handoff Criteria** | An ntfy answer button resolves its prompt once, a replayed token is refused, and no notification carries a credential |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #10 second step (answer buttons) (wave 4, effort M, risk Medium (a topic leak exposes prompt text)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: Answer buttons on ntfy notices and the reply-topic reader. Starting runs and chatting stay forbidden by the tier d policy from phase 005.

**Dependencies**:
- 005-channel-verb-policy: the tier d answer-only rule
- 006-prompt-escalation: holders, so ntfy can sit beside a chat
- 008-ntfy-notify: the ntfy transport this phase extends

**Deliverables**:
- Up to three `http` actions per notice, posting `itemId:choice` plus a single-use HMAC token to the reply topic
- A reply-topic reader over an outbound JSON stream that burns each token on first use
- ntfy as a prompt holder beside a chat, through phase 006
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An ntfy notice can carry up to three action buttons, but an action that publishes needs write access, and ntfy access tokens grant full account access. Putting a long-lived token in a notification would hand anyone who sees the notification the whole account.

### Purpose
The operator can answer a prompt from an ntfy notification, and nothing in the notification can be reused.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'ntfy' lib/channel.ts lib/delivery.ts ../../../bin/bots.cjs
(exit 1)
$ ls lib | rg -i 'ntfy'
(exit 1)
$ rg -n 'createHmac' lib/channel-approval.ts lib/channel-link.ts
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. No ntfy transport exists before phase 008, and no HMAC is used in the approval or link code.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add up to three `http` actions to a prompt notice; each posts to a random reply topic with a body of `itemId:choice` and a single-use HMAC token bound to both.
- Read the reply topic over an outbound JSON stream, verify the token, burn it on first use, and pass the answer through the verb check, the roster actor bound to the topic, and the per-item lock.
- Refuse a replayed, forged or expired token and log the refusal without its value.
- Let an ntfy topic hold a prompt beside a chat through phase 006's holders.

### Out of Scope
- Free-text answers - ntfy actions carry fixed bodies; numbered choices only
- Configuring the reply topic's access - an operator action, OA-2

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-ntfy.ts` | Modify | Actions, the reply-topic reader |
| `runtime/lib/channel-approval.ts` | Modify | Token issue, verification and burn |
| `runtime/lib/installer.ts`, `plist-render.ts`, `systemd-render.ts` | Modify | The ntfy listener job for the reply topic |
| `runtime/tests/channel-ntfy.vitest.ts`, `channel-approval.vitest.ts` | Modify | Answer, replay, forgery and expiry cases |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The reply-topic design and its ACL |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | A button press posts `itemId:choice` and a token, and the reader resolves the prompt once. |
| REQ-002 | A replayed token is refused and the prompt is not answered twice. |
| REQ-003 | No notification body, header or action carries the access token. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | A forged token, or a token for another item or choice, is refused. |
| REQ-005 | An ntfy answer passes the verb check (answer only) and the roster check like any chat answer. |
| REQ-006 | An ntfy topic can hold a prompt beside a chat, and an answer in either sends the answered-via note to the other. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: An ntfy action with a replayed token is refused: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t replay` exits 0.
- **SC-002**: A notification carries no credential: `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts -t "no credential"` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Phases 005 and 006 | Without them an ntfy answer could start runs or could not sit beside a chat | This phase starts after both merge. |
| Risk | The reply topic name leaks | Med | A leaked name lets someone post, but every post needs a valid single-use token bound to one item and choice. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The reader handles a press within 2 seconds of the post under the fake server.

### Security
- **NFR-S01**: Tokens are HMAC-SHA256 with a key held in the secrets store, compared in constant time, and expire with the prompt.

### Reliability
- **NFR-R01**: A dropped stream reconnects and reads from its last message id, so no press is lost.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A notice for a prompt with one choice carries one action.
- Maximum input: A prompt with more than three choices sends three actions and a deep link for the rest.
- Failure path: The stream drops mid-press: the reconnect reads the post and resolves it once.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 11/25 | About 600 LOC over 7 files, tests included |
| Risk | 14/25 | A credential design on a shared-secret channel |
| Research | 6/20 | Facts confirmed; the design is inferred |
| **Total** | **31/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which side sends an ntfy `http` action, the phone or the server? UNKNOWN in the research; the design holds either way, because the token, not the sender, is checked.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
