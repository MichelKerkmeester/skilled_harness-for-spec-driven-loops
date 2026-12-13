---
title: "Feature Specification: Phase 11: degradation-ladder"
description: "Telegram sends plain text with no parse mode, no transport can send a file, and a rich part with no fallback simply fails on a channel that cannot show it. This phase gives every rich part a mandatory fallback, Markdown in each adapter's own dialect, and file sends where the platform supports them."
trigger_phrases:
  - "degradation ladder"
  - "markdown dialect"
  - "file send"
  - "rich part fallback"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: degradation-ladder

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
| **Phase** | 11 of 17 |
| **Predecessor** | 010-email-channel |
| **Successor** | 012-reconcile-dead-letter |
| **Handoff Criteria** | Every rich part carries a fallback text, receipts record which form was used, Telegram and Slack render Markdown in their dialect, and a file goes out as an upload or a link |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #12 (wave 5, effort M-L, risk Not rated in the research) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: The ladder for buttons, Markdown and files, and the declared thread model per adapter. Reactions stay out.

**Dependencies**:
- 004-per-part-cursor: the part receipts that record which form went out

**Deliverables**:
- A mandatory fallback text on every rich part, and the form used recorded on the part receipt
- Buttons to numbered reply to text code; Markdown in the adapter's dialect or stripped; a file as a native upload or a link or host path
- A declared thread model per adapter: native thread, forum topic, reply quote or none
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Telegram sends every chunk as plain text with no parse mode, and no transport can send a file, so rich output either loses its structure or fails. A part a channel cannot show has no defined fallback, and nothing records which form actually went out.

### Purpose
Rich output reaches every channel in the best form that channel can show, and the receipt says which.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'parse_mode' lib/channel-telegram.ts
(exit 1)
$ rg -n "'file'" lib/channel.ts
55:export type ChannelIntentKind = 'text' | 'buttons' | 'edit' | 'react' | 'file';
114:  'sendText' | 'receiveText' | 'buttons' | 'numberedReply' | 'groupKnown' | 'edit' | 'react' | 'file',
150:export const CAPABILITY_KEYS: readonly CapabilityKey[] = ['sendText', 'receiveText', 'buttons', 'numberedReply', 'groupKnown', 'edit', 'react', 'file'];
217:  text: 'sendText', buttons: 'buttons', edit: 'edit', react: 'react', file: 'file',
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. Telegram sets no `parse_mode`; `file` exists as an intent kind and a capability key, and the capability matrix has it false for every transport.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Require a fallback text on every button, Markdown and file part; refuse to enqueue a rich part without one.
- Walk the ladder per part and record the form used on the part receipt from phase 004.
- Render Markdown in Telegram's and Slack's dialects (and Discord's, when phase 007 is merged), escaping per dialect, or strip it.
- Send a file as a native upload on Telegram and Slack, else as a link or host path; set the `file` capability only where it works.
- Declare one thread model per adapter in its descriptor.

### Out of Scope
- Reactions - no transport supports them and no requirement asks
- Images in notices - a file part covers them

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel.ts` | Modify | Part kinds with fallback, thread model field, capability changes |
| `runtime/lib/channel-format.ts` | Create | Dialect renderers and escaping |
| `runtime/lib/channel-queue.ts` | Modify | The ladder walk and the form on the receipt |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-whatsapp.ts`, `channel-signal.ts` | Modify | Dialect use, file upload, thread model |
| `runtime/tests/channel-format.vitest.ts` | Create | Dialect and escape cases |
| `runtime/tests/channel-transports.vitest.ts`, `channel-conformance.vitest.ts` | Modify | Ladder, file and thread cases |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | The ladder and the thread table |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
| --- | --- |
| REQ-001 | Every rich part has a fallback text, and enqueueing one without it is refused. |
| REQ-002 | Each part receipt records the form that went out. |
| REQ-003 | Telegram sends Markdown in its parse mode with every reserved character escaped, and a failed parse falls back to plain text. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
| --- | --- |
| REQ-004 | A file goes out as a native upload on Telegram and Slack, and as a link or host path elsewhere. |
| REQ-005 | Every adapter declares one thread model, and the conformance suite checks it. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A buttons part on a text-only channel goes out as a numbered reply and its receipt says so: `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t ladder` exits 0.
- **SC-002**: Telegram escapes every reserved character: `npx vitest run --no-coverage tests/channel-format.vitest.ts -t telegram` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | Phase 004's part receipts | Nowhere to record the form | This phase starts after phase 004 merges. |
| Risk | An escaping bug makes Telegram reject a message | Med | A rejected parse retries once as plain text, and a property test feeds random text through the escaper. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Rendering a 4,000-character message takes under 5 ms, measured once.

### Security
- **NFR-S01**: A file send reads only files under the state root or the bot's workspace, never an arbitrary path.

### Reliability
- **NFR-R01**: A dialect failure never loses the message: the plain fallback goes out.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A part with an empty fallback is refused at enqueue.
- Maximum input: A file over the platform's size limit goes out as a link.
- Failure path: A Markdown string made only of reserved characters renders escaped.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
| --- | --- | --- |
| Scope | 15/25 | About 900 LOC over 12 files, tests included |
| Risk | 9/25 | Formatting errors fall back to plain text |
| Research | 6/20 | Ladder confirmed; dialect details per platform docs |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. Phase 007 may merge before or after this one; whichever merges second adds Discord's dialect.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
