---
title: "Feature Specification: Phase 2: channel-names-and-hygiene"
description: "Adding a channel means editing seven name lists, queue entries and seen records grow without bound, a press in a second chat gets no reply, attachments vanish silently, and a quick tunnel can be kept alive for WhatsApp. This phase fixes all five with small changes."
trigger_phrases:
  - "channel name single list"
  - "queue and seen retention"
  - "dead button press reply"
  - "attachments not supported reply"
  - "quick tunnel warning"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: channel-names-and-hygiene

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 17 |
| **Predecessor** | 001-offline-send-classification |
| **Successor** | 003-per-chat-pacing |
| **Handoff Criteria** | One channel-name list feeds every other list, terminal entries and seen records past their age are gone after one listener tick, a second-chat press and an attachment each get a reply, and a quick tunnel install prints the warning |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the messaging channels build, which turns the messaging channels research into working code: a send queue that survives sleep and long messages, a per-channel verb policy, and new channels.

**Source**: research recommendation #8, #7, #5 step one, #13 (defect D6) and #14 (wave 1, effort five times S, risk Low) in `../../017-messaging-channels-research/research/research.md` section 11.

**Scope Boundary**: Five small fixes that share no code path: the name list, retention on the listener tick, the dead-press reply, the attachment reply and the quick-tunnel warning. Conversation retention belongs to the bots logic build (020), not here.

**Dependencies**:
- None. The research lists none for any of the five items.

**Deliverables**:
- One exported channel-name list in `lib/channel.ts` that every other list derives from
- Retention of terminal queue entries (14 days) and of `seen/` records (redelivery window plus margin) on the listener tick
- A reply "this prompt is open in <channel>" instead of a silent `item-unknown`
- A once-per-chat "Attachments are not supported yet" reply on Telegram, Slack and WhatsApp
- A one-line warning when the WhatsApp tunnel is installed kept-alive in quick mode
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The channel names are typed out in seven lists across the runtime and the CLI, so a new channel must touch all of them. Queue entries in a final state and `seen/` records are never pruned. A button press from a second chat answers nothing and gets no reply while the first chat holds the prompt. Non-text messages are marked seen and dropped with no reply. The tunnel job can run a quick tunnel, whose hostname changes on every start, as the kept-alive WhatsApp intake behind Meta's fixed callback URL.

### Purpose
A new channel touches one list, channel state stays bounded, and no chat action fails silently.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "'telegram', 'slack', 'signal', 'whatsapp'" lib/channel.ts lib/delivery.ts lib/conversation.ts ../../../bin/bots.cjs
lib/delivery.ts:49:export const DELIVERY_CHANNELS = ['desktop', 'telegram', 'slack', 'signal', 'whatsapp'] as const;
lib/delivery.ts:55:export const CHAT_CHANNELS = ['telegram', 'slack', 'signal', 'whatsapp'] as const;
lib/conversation.ts:111:export const NETWORK_CHAT_CHANNELS = ['telegram', 'slack', 'signal', 'whatsapp'] as const;
../../../bin/bots.cjs:295:const CHANNEL_NAMES = ['telegram', 'slack', 'signal', 'whatsapp'];
../../../bin/bots.cjs:298:const LISTEN_CHANNELS = ['telegram', 'slack', 'signal', 'whatsapp', 'terminal'];
lib/channel.ts:147:export const CHANNEL_NAMES: readonly ChannelName[] = ['terminal', 'telegram', 'slack', 'signal', 'whatsapp'];
lib/channel.ts:276:export const CONFIGURED_CHANNELS = ['telegram', 'slack', 'signal', 'whatsapp'] as const;
$ rg -n 'prune' lib/channel-queue.ts lib/channel.ts
lib/channel-queue.ts:673: * conversation is the chat's own. A queue entry pruned since the send is no
$ rg -n "'item-unknown'" lib/channel-approval.ts
707:    return replyOutcome(null, itemId, 'item-unknown');
$ rg -n "message.type !== 'text'" lib/channel-whatsapp.ts
590:    if (message.type !== 'text' || typeof body !== 'string') {
$ rg -n "'tunnel', '--url'" lib/plist-render.ts
270:    : [input.toolPath, 'tunnel', '--url', WHATSAPP_LOCAL_URL];
```

Measured from `.skilled/skills/system-skilled-bots/runtime` on `5bd376a5991`, 2026-12-12. `(exit 1)` marks a search that found nothing. Seven lists name the channels (bots.cjs 295 and 298, conversation.ts 111, delivery.ts 49 and 55, channel.ts 147 and 276, plus the `ChannelName` type at channel.ts 23); no prune exists in the queue or channel code; a second-chat press returns `item-unknown` (line 707); WhatsApp drops non-text at line 590; the quick tunnel form is at plist-render.ts 270.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Export one ordered list of channel names from `lib/channel.ts` and derive `ChannelName`, `CHANNEL_NAMES`, `CONFIGURED_CHANNELS`, `DELIVERY_CHANNELS`, `CHAT_CHANNELS`, `NETWORK_CHAT_CHANNELS` and the CLI's two lists from it, with a test that fails when any list drifts.
- Prune on the listener tick: terminal queue entries (`delivered`, `failed`, `unknown`) older than 14 days, and `seen/` records older than the channel's declared redelivery window plus margin (at least 36 hours for WhatsApp, 24 hours for Telegram), with the window added to the channel descriptor.
- Reply to a press from a chat that does not hold the prompt with "this prompt is open in <channel>", and document the existing fallback: once the first chat's entry is gone, the second chat's buttons work.
- Reply "Attachments are not supported yet" once per chat to a non-text inbound on Telegram, Slack and WhatsApp.
- Print one stderr line when the WhatsApp tunnel job is installed kept-alive in quick mode, in both the launchd and the systemd renderer, and keep the install's own output.

### Out of Scope
- A default conversation retention - the bots logic build owns it as `channels.conversationDays` from the skilled integration research, rank 13
- A full channel declaration v2 - the research demoted it; descriptor fields arrive with the features that read them
- Refusing the quick tunnel outright - a warning keeps old setups working; decision P003 in the parent decision record

### Files to Change

| File Path | Change Type | Description |
| --- | --- | --- |
| `runtime/lib/channel.ts` | Modify | The one name list, derived lists, the seen retention field on the descriptor |
| `runtime/lib/delivery.ts`, `runtime/lib/conversation.ts` | Modify | Derive their lists |
| `.skilled/bin/bots.cjs` | Modify | Read the runtime list for `CHANNEL_NAMES` and `LISTEN_CHANNELS`; the tunnel warning line |
| `runtime/lib/channel-queue.ts` | Modify | Prune terminal entries past 14 days |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-whatsapp.ts` | Modify | Prune `seen/` on the tick; the attachment reply |
| `runtime/lib/channel-approval.ts` | Modify | The dead-press reply |
| `runtime/lib/plist-render.ts`, `runtime/lib/systemd-render.ts`, `runtime/lib/installer.ts` | Modify | The quick-tunnel warning |
| `runtime/tests/channel.vitest.ts`, `channel-queue.vitest.ts`, `channel-approval.vitest.ts`, `channel-transports.vitest.ts`, `installer.vitest.ts` | Modify | One case per fix |
| `skilled-bot-execution/references/messaging-channels.md` | Modify | Retention windows, the dead-press reply and fallback, the attachment reply, the tunnel warning |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-001 | Every channel-name list in the runtime and the CLI derives from one exported list, and a test fails when any list differs from it. | `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` exits 0, and `rg -n "'telegram', 'slack', 'signal', 'whatsapp'" .skilled/skills/system-skilled-bots/runtime/lib .skilled/bin/bots.cjs` prints only the source list |
| REQ-002 | One listener tick deletes terminal queue entries older than 14 days and `seen/` records older than the channel's window plus margin, and keeps everything younger. | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t retention` exits 0 with a 13-day and a 15-day entry, and a 30-hour and a 40-hour WhatsApp seen record |
| REQ-003 | A press from a chat that does not hold the prompt gets the reply "this prompt is open in <channel>". | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "open in"` exits 0 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
| --- | --- | --- |
| REQ-004 | A non-text inbound on Telegram, Slack or WhatsApp gets "Attachments are not supported yet" once per chat, and a second one in the same chat gets no second reply. | `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t attachments` exits 0 |
| REQ-005 | Installing the WhatsApp tunnel kept-alive in quick mode prints one stderr warning line and still installs; a named tunnel prints none. | `npx vitest run --no-coverage tests/installer.vitest.ts -t "quick tunnel"` exits 0 for both renderers |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `seen/` and terminal entries past their age are gone after one tick: `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t retention` exits 0.
- **SC-002**: A second-chat press gets a reply: `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "open in"` exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
| --- | --- | --- | --- |
| Dependency | The CLI is CommonJS and the list lives in the TypeScript runtime | The CLI cannot import the list directly | Read it through the CLI's existing runtime loader, or pin the CLI copy with a test that compares it to the runtime list. |
| Risk | Pruning `seen/` too early lets a redelivered message run twice | Med | The window is the platform's documented redelivery time plus margin: 24 hours on Telegram, 36 hours on Meta, and a test pins both. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Slack Socket Mode and Signal redelivery windows are UNKNOWN in the research; this phase keeps their `seen/` records for 7 days until a source settles them.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Goal**: See `goal.md`
