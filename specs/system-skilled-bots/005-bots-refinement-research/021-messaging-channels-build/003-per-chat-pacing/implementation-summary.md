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

The drain gains a head-of-line gate. Before an entry is claimed, `headBefore` looks at the earlier entries of the same chat (channel plus conversation id) in queue order. Any earlier entry that is still queued or sending holds the chat, except one the drain's hook held this pass, and the later entry stays queued with the note `waits for <key> in its chat`. The pass tries each chat oldest first, and the listed copies follow every outcome, so a head that lands lets the rest of the chat go in the same pass, in order. A one-key drain (`bots channel send`) also takes the earlier open entries of its chat, so a manual send never overtakes an earlier message. A run's first message therefore stays the thread parent.

A claim older than `CLAIM_MAX_AGE_MS` (15 minutes) on the wall clock now counts as stale, so a sending head whose drain died, even with its process id reused, is ended `unknown` and its chat is released. A claim is stamped with the wall clock when it is taken, never with the pass's own instant, and refreshed every `CLAIM_REFRESH_MS` (one minute) while its send runs, so a long pass or a long message never looks stopped to another drain. The wall clock is injectable as `wallClock` on the drain input. An unparseable `nextAttemptAt` reads as due rather than holding the chat for good.

WhatsApp's `131056` (the pair rate limit) uses the offline-classification build's classifier, merged in, which returns the retryable `pair-rate-limited` kind. The drain backs off that entry only and the gate holds that one chat, so every other chat keeps draining.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel.ts` | Modified | Interval fields on the descriptor, `createChatPacer` |
| `runtime/lib/channel-telegram.ts` | Modified | Pace every post and edit per chat, group detection |
| `runtime/lib/channel-slack.ts` | Modified | Pace every post and edit per channel |
| `runtime/lib/channel-queue.ts` | Modified | Head-of-line gate in `drainQueue`, one-key drain takes its chat's earlier entries, claim age limit, unparseable time reads as due |
| `runtime/lib/channel-whatsapp.ts` | Merged | No change of its own after the merge: the sibling's classifier is kept |
| `runtime/tests/channel.vitest.ts` | Modified | Interval and pacer tests |
| `runtime/tests/channel-transports.vitest.ts` | Modified | Chunk and edit spacing tests for Telegram and Slack |
| `runtime/tests/channel-queue.vitest.ts` | Modified | Head-of-line, manual send, claim age, wall-clock stamp, hook waiver, damaged time, thread parent and `131056` tests |
| `runtime/tests/channel-approval.vitest.ts` | Modified | `answers only a delivered prompt` queues its delivered prompt first, so a one-key drain no longer has to overtake to leave the other undelivered |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Pacing and Order subsection, one failure-table row |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `694-r021-003` from `0b276ed2397` (commit `7e678af4204`). The four new drain tests were run against `BASE`'s `channel-queue.ts` and `channel-whatsapp.ts` and all four failed, then passed with the change. The review (`review/review.md`, two P1 and nine P2) was committed as written, the integration branch was merged in (`37e17ed2716`) and every finding was fixed in a follow-up commit (`b9a0c080902`). The re-check's two notes were fixed after that: the wall-clock claim stamp, whose test fails on the previous drain, and a test for the hook waiver, which fails with the waiver removed. The new manual-send and claim-age tests fail on the pre-fix drain, and the edit-spacing test fails with the edit's pacing wait removed. No terminal screen output changed, so no screenshots were retaken.
<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The pacer lives in the transport, keyed by chat | One place spaces both the chunks of an entry and the next entry drained in the same pass, with the clock the transport already injects |
| The next slot is the later of now and the last slot plus the interval | Spacing stays exact under a clock a test holds still |
| Every earlier open entry holds the chat, and a one-key drain takes them too | Letting an untried due entry pass let `bots channel send` overtake a head whose back-off had just run out. Trying the chat oldest first keeps D1's intent with no reorder path |
| An entry the drain's hook held does not hold the chat | A prompt whose item cannot be indexed must never stall its chat. The choice is recorded in the reference |
| A claim older than 15 minutes on the wall clock is stale, stamped when taken and refreshed each minute | A send ends within 30 s per chunk plus at most 3 s of pacing, so 15 minutes covers more than 25 chunks, and a reused process id can no longer hold a chat forever |
| The pacer takes its slot before sleeping | Two waits on one chat that overlap queue one behind the other instead of sharing a slot |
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
3. **How long a chat can wait.** A chat waits at most the back-off ladder (5, 25, 120 and 600 s over five attempts) per head, because `unknown` and `failed` are final, or 15 minutes for a head whose drain stopped mid-send.
4. **A transient hook hold.** A prompt held this pass because its index write failed lets the next message of its chat go first. This is deliberate and documented, so a prompt whose item is gone never stalls its chat.
5. **WhatsApp long messages.** WhatsApp declares no interval, and a `131056` on a later chunk ends the entry `unknown` because earlier chunks landed. Resuming from the failed chunk is the next phase.

### Seams for the merge

- **Sibling 001 (offline send classification)** is merged in (`37e17ed2716`). Its WhatsApp classifier is the single mapping, and in Telegram and Slack the pacing wait sits on its own line before the call that carries 001's send timeout, so pacing never counts against it.
- **Sibling 002 (channel names, retention sweep)** edits `channel-queue.ts` and the channel-name list in `channel.ts`. This build touches `ChannelDescriptor` and `CHANNEL_DESCRIPTORS` in `channel.ts`, so a new channel added there must declare both interval fields.

<!-- /ANCHOR:limitations -->
