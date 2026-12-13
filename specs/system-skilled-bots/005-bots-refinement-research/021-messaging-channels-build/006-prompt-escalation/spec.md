---
title: "Feature Specification: Phase 6: prompt-escalation"
description: "The approval index holds one chat per prompt, so a bot that targets two chats shows working buttons only in the first. This phase lets one prompt live in several chats as holders, with opt-in escalation to a second chat after a timeout, first answer wins and an answered note everywhere else."
trigger_phrases:
  - "prompt escalation"
  - "approval holders"
  - "answered via channel"
  - "multi chat prompt"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: prompt-escalation

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 17 |
| **Predecessor** | 005-channel-verb-policy |
| **Successor** | 007-discord-adapter |
| **Handoff Criteria** | A second chat receives a prompt only after the escalation timeout, the first answer wins, and every other holder gets the answered-via note |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #5 step two (wave 3, effort M, risk Medium (a UX invariant and the edit fan-out)) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: The approval index shape, escalation timing, the answered fan-out and per-holder failure handling. The roster check and the per-item lock are unchanged and stay the security gate.

**Dependencies**:
- 002-channel-names-and-hygiene: the reply to a press outside the holders
- 005-channel-verb-policy: the verb policy that decides which channels may hold a prompt

**Deliverables**:
- `prompts[itemId].holders[]` in the approval index with a read-time migration from the single-holder form
- Opt-in escalation: the preferred chat first, a second chat only after a per-bot timeout
- An "answered via <channel>" edit or follow-up to every other holder
- A failed send that drops only the failing holder
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The approval index holds one chat per item, a recorded choice in the code. While that chat's entry exists, a press from a second chat answers nothing; once it is gone, any chat's press reaches `answer()`. So in a bot with two targets the second chat's buttons look live but are dead until the first chat's entry goes. The security gate is the roster check and the per-item lock, not this binding, so the binding can grow without weakening who may approve.

### Purpose
One prompt can live in several chats, reaches the second only when the first stays silent, and every chat sees how it was answered.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'The index holds one chat per item' lib/channel-approval.ts
706:    // The index holds one chat per item, so another chat's press answers nothing.
$ rg -n 'holders' lib/channel-approval.ts
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. The comment at line 706 records the one-chat rule; no `holders` field exists yet.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Change the index entry to `holders[]`, ordered by preference, and read a single-holder entry as one holder.
- Add a per-bot opt-in `escalateAfter` duration; with it set, the second target gets the prompt only after that time with no answer. Without it, behaviour stays single-holder.
- On the first answer, under the existing lock, send every other holder an "answered via <channel>" edit where the channel can edit, or a follow-up where it cannot.
- On a failed send to one holder, remove only that holder.
- Admit a weak-tier holder only when its channel has the `answer` verb from phase 005.

### Out of Scope
- Broadcast to every chat at once - eliminated in the research: more interruptions and more chats that can approve
- A per-actor role split - only if teams become a goal

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel-approval.ts` | Modify | Holders, escalation timer, answered fan-out, per-holder failure |
| `.skilled/bin/bots.cjs` | Modify | The `afterFailed` path drops one holder |
| `runtime/lib/definition.ts` | Modify | The optional `escalateAfter` field on a bot's channel targets |
| `runtime/tests/channel-approval.vitest.ts`, `definition.vitest.ts` | Modify | Escalation, fan-out, migration and failure cases |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The holder and escalation rules |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | With `escalateAfter` set, a second chat receives the prompt only after that time passes with no answer. |
| REQ-002 | The first answer from any holder wins under the existing lock, and every other holder receives the answered-via note. |
| REQ-003 | Without `escalateAfter`, behaviour matches the single-holder index, including the phase 002 reply on a second-chat press. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | A failed send to one holder removes only that holder. |
| REQ-005 | A single-holder index file on disk reads as one holder without a rewrite until it changes. |
| REQ-006 | A holder on a channel without the `answer` verb is never added. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A second chat receives a prompt only after the timeout and receives the answered-via edit: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t escalation` exits 0.
- **SC-002**: Single-holder behaviour is unchanged without the opt-in: `npx vitest run --no-coverage tests/channel-approval.vitest.ts` exits 0 with the old cases unchanged.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Phase 002's dead-press reply and phase 005's verb policy | Without them a weak-tier holder or a silent press could return | This phase starts after both merge. |
| Risk | Two holders answer in the same second | Med | The existing per-item lock decides; the loser gets the answered-via note, and a test races two answers. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The answered fan-out to 5 holders queues all notes in one drain pass.

### Security
- **NFR-S01**: Escalation never widens who may approve: the roster check runs on every answer as today.

### Reliability
- **NFR-R01**: A restart between escalation and answer keeps the holders, because the index is persisted as today.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A bot with one target never escalates, whatever `escalateAfter` says.
- Maximum input: A bot with 5 targets escalates one at a time, in preference order.
- Failure path: Every holder's send fails: the prompt stays answerable in the terminal and the failure is reported.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 11/25 | About 600 LOC over 6 files, tests included |
| Risk | 13/25 | Changes a recorded UX invariant and the edit routing |
| Research | 5/20 | The research names the shape and the security gate |
| **Total** | **29/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- What default `escalateAfter` should a new bot suggest? None: the field is opt-in and has no default, so nothing escalates unless the operator sets it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
