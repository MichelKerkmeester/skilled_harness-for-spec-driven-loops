---
title: "Implementation Summary: Phase 5: channel-verb-policy"
description: "Every channel now declares a trust tier, one table gives each tier its verbs, and starting a run, chatting and answering each ask the channel before the roster, so a weakly proven channel can answer but never start a run."
trigger_phrases:
  - "channel verb policy summary"
  - "trust tier verbs"
  - "verb refused reply"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/005-channel-verb-policy"
    last_updated_at: "2026-12-13T00:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the channel verb policy"
    next_safe_action: "Coordinator review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/conversation.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-005"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-channel-verb-policy |
| **Completed** | 2026-12-13 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

What a chat may do now depends on how well its channel proves who sent the message. Every channel declares a trust tier, one table maps tiers to verbs, and the three entry points ask that table before the roster.

### Tier and verb table

`ChannelDescriptor` gained `tier` (`a` to `e`). Terminal, Telegram, Slack and Signal are tier a and WhatsApp is tier b, so no shipped channel lost a verb. `TIER_VERBS` in `lib/channel.ts` is the one table: a and b grant answer, start and chat; c and d grant answer only; e grants answer only after a link and never start or chat. `channelVerbCheck(channel, verb, linked)` returns `allowed`, `verb-refused` or `link-required`, and `verbRefusedReply` is the one-line refusal that names the channel and the verb, such as `This email chat lacks the start verb, so no run was started.`

### The three checks

- **Start.** `mayStartFromChat(stateRoot, identity, actor, channel, verb)` now takes the channel's descriptor and the verb, asks the tier table first and then runs the unchanged roster check. The actor may be null for an unlinked chat, which is how tier e's link condition is decided. The four chat transports pass their own descriptor and `start`, and answer `verb-refused` with the refusal line ahead of the address check, as they already answer `M24` and `M17`.
- **Answer.** `answerFromChat` checks `answer` before it resolves a press or a typed reply, then calls the answer seam, whose roster check and per-item lock are untouched.
- **Chat.** `storeChannelMessage` checks `chat` before it reads secrets or writes a line, and refuses with reason `channel-verb-refused`. A channel name with no descriptor gets the weakest tier, so it never chats.

Both `answerFromChat` and `storeChannelMessage` take an optional `tier`, which is how the tests drive a tier c and a tier e chat before such a channel exists. `narrowTier` takes the weaker of it and the descriptor's tier, so a passed tier can narrow a channel and never widen it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/channel.ts` | Modified | `ChannelTier`, `ChannelVerb`, `tier` on every descriptor, `TIER_VERBS`, `channelVerbCheck`, `verbRefusedReply` |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts` | Modified | `mayStartFromChat` gains the channel and the verb; `ChatVerbCheck` |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts` | Modified | The answer check before a press or typed reply resolves |
| `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts` | Modified | The chat check before a network chat line is stored |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-signal.ts`, `channel-whatsapp.ts` | Modified | Pass the descriptor and `start`, and reply to a refused verb |
| `.skilled/skills/system-skilled-bots/runtime/tests/channel.vitest.ts`, `channel-link.vitest.ts`, `channel-approval.vitest.ts`, `conversation.vitest.ts` | Modified | Tier table, tier c and tier e fixtures per verb, existing channels keep every verb |
| `.skilled/skills/system-skilled-bots/runtime/tests/channel-conformance.vitest.ts` | Modified | The transport gate literal now carries the channel and verb |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md` | Modified | The tier table, the order of the checks and the refusal line |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md`, `feature-catalog/operator-loop/messaging-channels.md` | Modified | Tier first, then roster, in the trust-gate paragraphs, the flow diagram and the catalog overview; the moved line citations |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `695-r021-005` from `e7c3f6813d3`, fast-forwarded from the integration branch. The baseline suite ran on that commit before the first edit. Each acceptance command ran first, then the whole runtime suite and the type check from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The tier is asked before the roster | A forged mail naming a roster actor must not reach the roster for a verb its channel lacks; the roster check still runs for every allowed verb and is never replaced |
| `mayStartFromChat` takes the descriptor, not the channel name | A tier c or e fixture can then be tested before such a channel joins `CHANNEL_NAMES`; the transports pass `CHANNEL_DESCRIPTORS[CHANNEL]` |
| The refusal is `verbRefusedReply`, not a new `M` id | The `M` table is pinned to golden files in another packet, the same choice the sibling phase made for its new lines |
| The transport gate asks `start`, and `storeChannelMessage` asks `chat` | An `@bot` line starts a run, so `start` is the verb the spec names for it; the chat check guards the conversation store itself |
| An unknown channel name in `storeChannelMessage` gets tier e | Fail closed: a name with no descriptor has no declared proof |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/channel.vitest.ts -t tier` (REQ-001) | PASS, 3 passed: every descriptor's tier is in the table, existing tiers pinned, verb grants per tier |
| `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "answer only"` (REQ-002) | PASS, 1 passed: tiers c and d refuse start and chat to a roster owner, allow answer, and a tier c press records `M07` |
| `npx vitest run --no-coverage tests/channel-link.vitest.ts tests/conversation.vitest.ts` (REQ-003) | PASS; no existing expectation changed for tier a or b, and a new case pins every verb of every shipped channel to `approver` and `not-approver` as before |
| `npx vitest run --no-coverage tests/channel-link.vitest.ts -t "tier e"` (REQ-004) | PASS, 1 passed: start refused with and without a link, answer `link-required` unlinked and `approver` linked, a tier e press records `M07` |
| `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t verb` | PASS, 1 passed |
| `npx vitest run --no-coverage tests/conversation.vitest.ts -t verb` | PASS, 2 passed: tiers c and e refused with no conversation file; tier a and b reach the address check; an unknown channel is refused |
| Fails before the fix | The `answer only` and `tier e` cases call `mayStartFromChat` with a tier c and e channel; at BASE the function ignored the channel and returned `approver` for a roster owner |
| Whole runtime suite | Baseline at `e7c3f6813d3`: 2054 passed of 2054, 108 files, exit 0. Final: 2064 passed of 2064, 108 files, exit 0; +10 tests, no regressions |
| `npm run typecheck` | exit 0 |
| Review fixes | `tests/channel.vitest.ts`, `channel-link`, `channel-approval`, `conversation`, `channel-conformance` and `capability-report`: 164 passed of 164, exit 0. The narrow-only case (`pager` with tier a still refused) would reach `bot-unknown` without `narrowTier`. `npm run typecheck` exit 0 |
| Comment hygiene grep over `git diff -U0 e7c3f6813d3 -- .skilled` | No lines (exit 1) |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The answer refusal cannot be tested until a tier refuses answer.** Every tier grants `answer` to a linked chat, and `answerFromChat` only ever sees a linked actor, so its refusal branch guards a future change to the table and no test drives it. The tests show tiers c and e still answer. Nor does any transport-level test show an `@bot` line on a tier c channel getting the refusal line and queueing nothing, because no tier c transport exists yet; the first weak-tier transport child (email or ntfy answers) must add that test: an `@bot` line that gets `verbRefusedReply` and leaves no request in the queue.
2. **Group chats keep their own rule.** Approvals in a group are still refused with `M16`; the research's mention-only flag for start or chat in a group is not part of this phase.
3. **The start check also covers reset.** The transports run the `start` gate before the reset command, so on a future channel without `start`, a reset is refused with `This <channel> chat lacks the start verb, so no run was started.` It is unreachable today, since every shipped channel is tier a or b, and a channel without `chat` has no conversation file to reset. The first weak-tier chat transport may move the reset branch out from under the `start` gate.

### Seams for the merge

- None stubbed. `ChannelDescriptor` gained `tier`; a sibling that adds descriptor fields (pacing in 003, new channels in 007 onward) touches the same object literals in `CHANNEL_DESCRIPTORS`, and every new channel must set `tier`, which the type check enforces.
- `mayStartFromChat` has a new signature. A sibling transport (Discord, Matrix, email, ntfy, SMS, iMessage, Teams) calls it as `mayStartFromChat(options.stateRoot, options.identity, actor, CHANNEL_DESCRIPTORS[CHANNEL], 'start')`, and the conformance test pins that literal for the four shipped transports.
<!-- /ANCHOR:limitations -->
