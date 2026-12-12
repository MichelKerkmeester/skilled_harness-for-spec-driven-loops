---
title: "Implementation Summary: Phase 3: per-chat-pacing"
description: "Each chat now receives its messages in order and no faster than its provider allows: a per-chat interval on the descriptor, a pacer in the Telegram and Slack transports and a head-of-line gate in the drain."
trigger_phrases:
  - "per chat pacing implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/003-per-chat-pacing"
    last_updated_at: "2026-12-12T23:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified per-chat pacing and the head-of-line gate"
    next_safe_action: "Coordinator reviews and merges into the integration branch, after 001 when both are ready"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-per-chat-pacing |
| **Completed** | 2026-12-12 |
| **Level** | 1 |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

The channel descriptor now declares `minIntervalMs` and `groupMinIntervalMs`: Telegram 1000 and 3000 (20 a minute in a group), Slack 1000 and 1000, terminal, Signal and WhatsApp 0. A new `createChatPacer` in `channel.ts` remembers the slot of the last post to each chat and sleeps through the transport's injected clock until the interval has passed. The Telegram and Slack transports wait on it before every post and edit, so the chunks of one entry and the next entry to the same chat are spaced alike, while another chat never waits. A Telegram chat id that starts with `-` is a group.

The drain gains a head-of-line gate. Before an entry is claimed, `headBefore` looks at the earlier entries of the same chat (channel plus conversation id) in queue order. An earlier entry that is sending, claimed by another live drain, or queued and not yet due holds the chat, and the later entry stays queued with the note `waits for <key> in its chat`. The listed copies follow every outcome of the pass, so a head that lands lets the rest of the chat go in the same pass, in order. A run's first message therefore stays the thread parent.

WhatsApp keeps the numeric `error.code` on a refused result, and `131056` (the pair rate limit) now returns a retryable `rate-limited` error. The drain backs off that entry only and the gate holds that one chat, so every other chat keeps draining.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel.ts` | Modified | Interval fields on the descriptor, `createChatPacer` |
| `runtime/lib/channel-telegram.ts` | Modified | Pace every post and edit per chat, group detection |
| `runtime/lib/channel-slack.ts` | Modified | Pace every post and edit per channel |
| `runtime/lib/channel-queue.ts` | Modified | Head-of-line gate in `drainQueue`, listed copies kept in step with the file |
| `runtime/lib/channel-whatsapp.ts` | Modified | `error.code` on the refused result, `131056` backs off |
| `runtime/tests/channel.vitest.ts` | Modified | Interval and pacer tests |
| `runtime/tests/channel-transports.vitest.ts` | Modified | Chunk spacing tests for Telegram and Slack |
| `runtime/tests/channel-queue.vitest.ts` | Modified | Head-of-line, thread parent and `131056` tests |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Pacing and Order subsection, one failure-table row |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `694-r021-003` from `0b276ed2397`. The four new drain tests were run against `BASE`'s `channel-queue.ts` and `channel-whatsapp.ts` and all four failed, then passed with the change. No terminal screen output changed, so no screenshots were retaken.
<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The pacer lives in the transport, keyed by chat | One place spaces both the chunks of an entry and the next entry drained in the same pass, with the clock the transport already injects |
| The next slot is the later of now and the last slot plus the interval | Spacing stays exact under a clock a test holds still |
| An untried, due earlier entry does not hold the chat | D1 freezes the gate to a head in flight or in back-off. A full pass sends that entry first anyway, and a one-key drain (`bots channel send`) is not held behind an entry it never touches |
| An entry the drain's hook held does not hold the chat | It stays due and untried, so the rule above covers it, and a prompt whose item cannot be indexed never stalls its chat |
| The chat key leaves out the platform thread | The provider limit is per chat, and a topic inside it shares the chat's pace |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Baseline | Pass | `npx vitest run --no-coverage`: 107 files, 2000 tests passed, exit 0 on `0b276ed2397` |
| Unit | Pass | `tests/channel.vitest.ts -t interval`: 3 passed |
| Integration | Pass | `tests/channel-transports.vitest.ts -t spacing`: 2 passed. `tests/channel-queue.vitest.ts -t "head of line\|thread\|131056"`: 6 passed |
| Defect proof | Pass | The 4 new drain tests fail on `BASE`'s drain and WhatsApp transport |
| Full suite | Pass | 107 files, 2009 tests passed, exit 0 (+9 new, 0 lost) |
| Typecheck | Pass | `npm run typecheck` exit 0 |
| Comment hygiene | Pass | `git diff -U0 0b276ed2397 \| rg '^\+.*(021-\|[Pp]hase [0-9]\|T0[0-9]{2}\|REQ-0)'` prints nothing |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Pacing is per process.** The pacer is in memory, so a listener and a separate `bots channel drain` sending to one chat at once are not spaced against each other.
2. **No live 429 measurement.** The intervals come from provider documentation. The optional five-chunk live send is an operator action and was not run.
3. **A head that never reaches a final state.** A chat waits at most the back-off ladder (5, 25, 120 and 600 s over five attempts) per head, because `unknown` and `failed` are final.

### Seams for the merge

- **Sibling 001 (offline send classification)** also edits `channel-whatsapp.ts` to keep `error.code` and map `130429`, `80007`, `4` and `131056`. This build adds a `code` field to the refused `ChunkResult` and a `WHATSAPP_PAIR_RATE_LIMIT` branch in `chunkError`. On merge, keep 001's classifier as the one mapping and make sure `131056` still returns a retryable error for that entry. The `-t 131056` test in `channel-queue.vitest.ts` checks the result end to end.
- **Sibling 001 in `channel-queue.ts`**: the gate is a filter at the top of the send loop in `drainQueue`, before the claim. 001's refusal path sits in the error branch after the send. Expect a textual conflict only if 001 reshapes the loop head.
- **Sibling 002 (channel names, retention sweep)** edits `channel-queue.ts` and the channel-name list in `channel.ts`. This build touches `ChannelDescriptor` and `CHANNEL_DESCRIPTORS` in `channel.ts`, so a new channel added there must declare both interval fields.

<!-- /ANCHOR:limitations -->
