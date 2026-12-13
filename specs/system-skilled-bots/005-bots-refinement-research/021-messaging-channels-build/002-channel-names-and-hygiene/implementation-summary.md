---
title: "Implementation Summary: Phase 2: channel-names-and-hygiene"
description: "A new channel now touches one list, the listener tick keeps the queue and seen records bounded, and a dead press, an attachment and a kept-alive quick tunnel each say something instead of failing in silence."
trigger_phrases:
  - "channel names and hygiene summary"
  - "channel retention sweep"
  - "attachments not supported reply"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/002-channel-names-and-hygiene"
    last_updated_at: "2026-12-12T21:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified all five fixes"
    next_safe_action: "Coordinator review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-002"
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
| **Spec Folder** | 002-channel-names-and-hygiene |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A new channel is now one entry in one list, and every list the runtime and the CLI read follows it. Each listener tick sweeps its channel's old final queue entries and old seen records, and a press from the wrong chat, an attachment and a kept-alive quick tunnel each get one line instead of silence.

### One channel-name list

`CHANNEL_NAMES` in `lib/channel.ts` is the one list. `ChannelName`, `NETWORK_CHANNEL_NAMES`, `CONFIGURED_CHANNELS`, `DELIVERY_CHANNELS`, `CHAT_CHANNELS` and `NETWORK_CHAT_CHANNELS` derive from it. The CLI refuses a bad channel before the runtime loads, so `channelLists()` in `bots.cjs` reads the list from the channel module's source text once per process instead of keeping its own copy. A test scans every `lib/*.ts` file and the CLI for a line naming three or more channels and allows only the source list.

### Retention on the listener tick

Each tick of `bots channel listen <channel>` runs `sweepChannelState` after its drain pass. A queue entry that ended `delivered`, `failed` or `unknown` is deleted 14 days after its last move. An entry still `queued` or `sending` is never touched, and neither is an entry whose needs-you item is still open, because a typed reply and the in-place rewrite find a prompt only through its delivered entry and `needsYou.expiryDays` can exceed 14. A seen record is deleted after its channel's `redeliveryWindowMs`, a new descriptor field, plus a 2-hour margin: 26 hours on Telegram, 38 hours on WhatsApp and 7 days plus the margin on Slack and Signal, whose windows no source documents.

### Replies instead of silence

A press from a chat that does not hold the prompt now gets `This prompt is open in <channel>, so this press was not recorded. Answer it there.` (or `another <channel> chat` on the same channel), with reason `item-open-elsewhere` in place of `item-unknown`. The existing fallback stays: once the holder's entry is gone, the second chat's press answers. A photo, file, voice note or similar from a linked chat on Telegram, Slack or WhatsApp (on Slack any message carrying `files`, with or without the `file_share` subtype or text) gets `Attachments are not supported yet. Send the message as text.` once per chat, claimed by an exclusive marker file, and an unlinked chat gets nothing.

### Quick-tunnel warning

`installSchedule` returns a new `warnings` list. A `tunnel:whatsapp` install of kind quick carries one line, `QUICK_TUNNEL_WARNING`, and still installs; `bots schedule install` prints each warning on stderr ahead of its own unchanged output. The systemd backend renders its units from the same job document, so the one installer check covers launchd and systemd.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/channel.ts` | Modified | The one name list and its derived type and network list, `redeliveryWindowMs` on each descriptor, `pruneSeenRecords`, `claimAttachmentNotice`, the dead-press and attachment reply lines |
| `.skilled/skills/system-skilled-bots/runtime/lib/delivery.ts`, `lib/conversation.ts` | Modified | Derive their lists from the network list |
| `.skilled/bin/bots.cjs` | Modified | `channelLists()` reads the runtime list; the listener tick runs the sweep; `bots schedule install` prints install warnings on stderr |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts` | Modified | `pruneTerminalEntries`, `sweepChannelState`, `TERMINAL_RETENTION_MS` |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts` | Modified | The dead-press reply |
| `.skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-whatsapp.ts` | Modified | Detect an attachment and answer it once per linked chat |
| `.skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts`, `lib/installer.ts` | Modified | `QUICK_TUNNEL_WARNING` and the report's `warnings` list |
| `.skilled/skills/system-skilled-bots/runtime/tests/channel.vitest.ts`, `channel-queue.vitest.ts`, `channel-approval.vitest.ts`, `channel-transports.vitest.ts`, `installer.vitest.ts` | Modified | One case per fix, plus the listener-tick and fallback cases |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md` | Modified | The retention table, both replies, the fallback and the tunnel warning |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `693-r021-002` from `0b276ed2397`. Each fix's acceptance command ran first, then the whole runtime suite and the type check from the final state, against a baseline run of the same suite on an untouched archive of `0b276ed2397`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The CLI reads the list from `channel.ts` source text | The parser refuses a channel before the runtime loads, and loading the TypeScript loader for a refusal would slow every channel verb. A test pins the read against the runtime list |
| The sweep runs in the CLI's listener tick, not inside each transport | The tick lives in `bots channel listen`, which is the same place for every transport, so one call covers all four |
| Seen records age by their own `seenAt`, falling back to the file time | The record's own instant is what was written at take time, and an unreadable record still ages out |
| The dead-press reply and the attachment reply are not new `M` ids | The `M` table is pinned to golden files in another packet, so both are standalone lines like `RUN_RECEIPT_REPLY` |
| Attachments are told once per chat, forever | The research asks for once per chat; the marker is tiny and keeps a chatty sender from being answered on every photo |
| The tunnel warning lives in the installer report | One check covers launchd and systemd, and `bots channel setup` keeps its own existing warning line, so setup prints no second one |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/channel.vitest.ts -t "one list"` | PASS, 2 passed |
| `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t retention` | PASS, 3 passed (13-day and 15-day entries, 30-hour and 40-hour WhatsApp seen records) |
| `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "open in"` | PASS |
| `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t attachments` | PASS, 3 passed (Telegram, Slack, WhatsApp) |
| `npx vitest run --no-coverage tests/installer.vitest.ts -t "quick tunnel"` | PASS, launchd and systemd seams |
| `rg -n "'telegram', 'slack', 'signal', 'whatsapp'" runtime/lib .skilled/bin/bots.cjs` | One line, `lib/channel.ts:27`, the source list |
| Whole runtime suite | Baseline on an archive of `0b276ed2397`: 1991 passed, 7 failed of 1998 (exit 1). Final: 2010 passed, 2 failed of 2012 (exit 1), +14 tests. The 2 final failures (`queue-property` request queue laws, `race` drain race) are timeouts under full-suite load, both also failed in the baseline, and both pass alone: 5 passed, 2 files. The other 5 baseline failures (hub-routing, isolation, runner Vibe cases) pass in the worktree and look like archive-copy artifacts |
| Whole suite after review fixes | 2015 passed, 1 failed of 2016 (exit 1): the `queue-property` timeout, a known load flake that passes alone (1 passed) |
| Review fixes | Open-prompt retention case (`-t "still open"`) failed before the fix (`expected 1 to be +0`) and passes after. Slack no-subtype file case passes. CLI `bots schedule install` stderr case passes, and fails with the print line removed. The drift check now covers multi-line arrays and union types |
| `npm run typecheck` | exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Slack and Signal windows are a stand-in.** Neither provider documents a redelivery window, so their seen records are kept 7 days plus the margin until a source settles it.
2. **`bots channel setup` keeps its own copy of the warning text.** `channel-setup.ts` was outside this phase's file list, so its literal line was not switched to `QUICK_TUNNEL_WARNING`; the two read the same today.
3. **The one-time attachment notice can be lost to a crash.** The marker is claimed before the reply is queued, so a crash between the two leaves the chat marked as told with no reply sent. It is a one-time courtesy line and the window is narrow, so the order stays.
4. **A late platform failure on a pruned entry finds nothing.** `failDeliveredEntry` reads the queue entry, so a failure reported more than 14 days after the send cannot move it. No provider reports that late.
5. **A finished entry whose prompt record is damaged or unreadable is never swept.** Retention cannot tell whether that prompt is still open, so it keeps the entry, the safe default. Such an entry stays until the needs-you file reads again or is removed by hand.

### Seams for the merge

- None stubbed. `ChannelDescriptor` gained `redeliveryWindowMs`; a sibling that adds descriptor fields (pacing, retry class) touches the same object literals in `CHANNEL_DESCRIPTORS`.
<!-- /ANCHOR:limitations -->
