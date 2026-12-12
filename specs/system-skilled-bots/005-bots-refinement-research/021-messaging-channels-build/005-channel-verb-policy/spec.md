---
title: "Feature Specification: Phase 5: channel-verb-policy"
description: "Starting a run from chat uses the same check as answering a prompt, so a weakly proven channel such as email or ntfy would also be able to start runs. This phase gives each channel a trust tier and default verbs, answer, start and chat, and checks the verb."
trigger_phrases:
  - "channel verb policy"
  - "trust tier"
  - "may start from chat"
  - "answer only channel"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: channel-verb-policy

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 17 |
| **Predecessor** | 004-per-part-cursor |
| **Successor** | 006-prompt-escalation |
| **Handoff Criteria** | Each channel declares a tier, and an answer-only channel refuses an `@bot` start with a reply while it can still answer |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #4 (wave 3, effort S, risk Low) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: The tier on each descriptor, the default verbs per tier and the verb check on start, chat and answer. The roster stays one role.

**Dependencies**:
- None. The research lists none; it must land before any weak-tier channel holds prompts.

**Deliverables**:
- A trust tier (a to e) on every channel descriptor
- Default verbs per tier: a and b answer, start and chat; c and d answer only; e answer only after a link and never start
- `mayStartFromChat` and the chat and answer paths checking the channel's verbs, with a reply on refusal
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`mayStartFromChat` returns the approver check, so every linked approver on every channel may both answer and start any bot. Today every channel proves its sender well, but the next channels (email, ntfy answers, SMS, iMessage) prove the sender weakly, and without a policy a forged mail or a leaked ntfy topic could start runs.

### Purpose
What a chat may do depends on how well its channel proves who sent it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -A2 'export function mayStartFromChat' lib/channel-link.ts
121:export function mayStartFromChat(stateRoot: string, identity: string, actor: string): ApproverCheck {
122-  return isApprover(stateRoot, identity, actor);
123-}
$ rg -n 'tier|verbs' lib/channel.ts
(exit 1)
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. `mayStartFromChat` is the approver check (lines 121 to 123), and the channel descriptor has no tier or verb field.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `tier` field to the channel descriptor and set it for every existing channel: terminal, Telegram, Slack and Signal tier a, WhatsApp tier b.
- Define the default verbs per tier in one table in `lib/channel.ts`.
- Give `mayStartFromChat` the channel and the verb, and check `chat` on a conversation message and `answer` on a prompt answer.
- Reply with a one-line refusal that names the verb the channel lacks.

### Out of Scope
- A per-actor or per-bot role split - only if teams become a goal; an open operator question in the parent spec
- A per-channel verb override in config - no current requirement; the tier defaults are the policy

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel.ts` | Modify | The tier field, the verb table |
| `runtime/lib/channel-link.ts` | Modify | `mayStartFromChat` gains channel and verb |
| `runtime/lib/channel-approval.ts` | Modify | Check `answer` before resolving |
| `runtime/lib/conversation.ts` | Modify | Check `chat` before a conversation message runs |
| `runtime/tests/channel-link.vitest.ts`, `channel-approval.vitest.ts`, `conversation.vitest.ts` | Modify | A tier c fixture channel per verb |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The tier table |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-001 | Every channel descriptor declares a tier, and the verbs follow the tier table. | `npx vitest run --no-coverage tests/channel.vitest.ts -t tier` exits 0 and fails if a descriptor has no tier |
| REQ-002 | An answer-only channel refuses an `@bot` start with a reply and still answers a prompt. | `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` exits 0 with a tier c fixture |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-003 | The existing channels keep every verb they have today. | `npx vitest run --no-coverage tests/channel-link.vitest.ts tests/conversation.vitest.ts` exits 0 with no changed expectation for tier a and b |
| REQ-004 | A tier e channel refuses start before and after a link and answers only after a link. | `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "tier e"` exits 0 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: An answer-only channel refuses `@bot` starts: `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` exits 0.
- **SC-002**: No existing channel loses a verb: the runtime suite exits 0 with no changed expectation for Telegram, Slack, Signal or WhatsApp.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | The roster check in `answer.ts` | The verb check must not replace it | The verb check runs before the roster check and never instead of it. |
| Risk | A wrong tier on an existing channel removes a verb operators use | Med | REQ-003's test pins today's behaviour for every existing channel. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Does the operator want per-actor roles (owner versus member, per bot)? Not needed for this phase; listed in the parent spec as an open operator question.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Goal**: See `goal.md`
