---
title: "Implementation Summary: Phase 12: reconcile-dead-letter"
description: "Every send that may not have arrived now shows in one list, bots channel dead, with resend and dismiss as the only ways out, and a Slack listener asks the provider about each unknown send and settles it on a definite answer."
trigger_phrases:
  - "reconcile dead letter implementation summary"
  - "dead letter view summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/012-reconcile-dead-letter"
    last_updated_at: "2026-12-13T07:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the reconcile hook, the Slack lookup and the dead-letter verbs"
    next_safe_action: "Coordinator reviews and merges into the integration branch, then runs the whole suite there"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-012"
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
| **Spec Folder** | 012-reconcile-dead-letter |
| **Completed** | 2026-12-13 |
| **Status** | Complete |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Before this change an entry that ended `unknown` or `failed` sat in the queue with no view and no action, and the retention sweep deleted it after 14 days whether or not anyone had looked. Now every such entry is a dead letter: it shows in `bots channel dead`, it is counted in `bots channel list`, which the `/doctor:bots` listener leg reads, and it stays on disk until the operator resends or dismisses it. Nothing in the runtime ever posts it again on its own.

### The dead-letter view

A dead letter is an entry in `unknown` or `failed` that carries no `dismissedAt` mark and is not a queued prompt the approval index ended with `item-answered`, which was cancelled on purpose. `bots channel dead [--json]` lists each with its key, channel, chat, state, age since its last move, the parts on record as landed and the error. `bots channel resend <key>` prints what landed, says the whole message goes again, and asks a typed yes. On yes it queues the message under `resend-` plus a hash of the old key and marks the old entry `dismissedAt` and `resentAs`, so the old key is never reused and a resend run twice finds the first one's entry. A prompt whose item is no longer open is refused. `bots channel dismiss <key>` marks the entry closed. Both take the entry's drain claim, so neither races a drain or a reconcile.

### Reconcile

The transport contract gains an optional `reconcile(query)` that answers `sent` with the platform id, `not-sent`, or `unresolved`. A listener's tick runs it at most every 5 minutes for its own channel's `unknown` entries that stood still for 2 minutes and moved less than 24 hours ago, asking about the part that may have landed. `sent` records the part and makes the entry `delivered` when no part is left, or `failed` with `reconcile-incomplete` when later parts were never posted. `not-sent` makes it `failed` with `reconcile-not-sent`. Anything else leaves it as it was. The run record and the status stamp follow each move, and a failed prompt drops its holder through the same hook the drain uses.

Slack is the one transport with a lookup. Every posted part now carries message metadata of type `skilled_bots_send` with its key and part, and the lookup reads `conversations.history`, or `conversations.replies` for a thread, as a form post with `include_all_metadata`, from a minute before the entry was queued, up to 5 pages. A full read with no match is `not-sent`; a refused read or a longer history is unresolved.

WhatsApp writes its sent record before it reports a part landed, so a later `failed` status webhook now names the part (`part 2 of 3: ...`), records it as `failedPart` so the view does not count it as landed, and also fails an `unknown` entry, since the report settles that the message did not arrive whole.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel.ts` | Modified | `ReconcileQuery`, `ReconcileAnswer` and the optional `reconcile` on `ChannelAdapter` |
| `runtime/lib/channel-queue.ts` | Modified | Optional `dismissedAt`, `resentAs` and `failedPart` on an entry; `isDeadLetter`, `listDeadLetters`, `dismissDeadLetter`, `resendDeadLetter`, `reconcileUnknown`, `createReconciler`; retention keeps a dead letter; the failure report names its part and settles an unknown entry |
| `runtime/lib/channel-slack.ts` | Modified | Send metadata on each part, a form-encoded call for the history reads, and `reconcile` |
| `runtime/lib/channel-approval.ts` | Modified | Reads the `item-answered` kind from the queue module, so the view and the cancel share one name |
| `.skilled/bin/bots.cjs` | Modified | `channel dead`, `channel resend`, `channel dismiss`, the `dead` lines in `channel list`, and the reconcile on the listener tick |
| `runtime/tests/channel-queue.vitest.ts` | Modified | Reconcile and dead-letter cases; the retention case now keeps an open dead letter and sweeps a dismissed one |
| `runtime/tests/channel-transports.vitest.ts` | Modified | Slack lookup cases, the listener tick case, and the metadata in the Slack golden |
| `runtime/tests/cli-channel.vitest.ts` | Modified | The three verbs and the `dead` line in `channel list` |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | A Dead Letters subsection, each adapter's lookup answer, the retention and list rows |
| `.skilled/commands/doctor/bots.md`, `assets/doctor-bots-auto.yaml`, `assets/doctor-bots-confirm.yaml`, `assets/doctor-bots-presentation.txt` | Modified | The listener leg names each channel with a dead letter and its repair |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `723-r021-012` on branch `worktrees/723-r021-012`, fast-forwarded to the integration head `14e1815945d`, which holds sibling 004's part cursor. The targeted baseline ran first on that head. The listener tick test was checked by turning the reconcile call in the tick off: it then failed on its 20 s wait, and passed again with the call back. No terminal screen output changed, so no screenshots were retaken.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A dead letter is exempt from the 14-day retention until it is closed | The operator asked that a send which may not have arrived stays visible until an explicit action. The sweep counts the 14 days from the dismissal or resend |
| A resend posts the whole message, after a typed yes that names the landed parts | A part's stored text is the transport's escaped cut, so resending only the open parts would escape them twice. The confirmation is the at-most-once guard the spec's risk row names |
| The resend key is derived from the old key | It is never the old key, and a resend cut short and run again finds its own entry instead of queuing the message twice |
| Reconcile fails a message whose uncertain part landed while later parts were never sent | Goal D1 forbids any automatic post, even of parts that never went out, so the operator decides on the rest |
| The `dead` line and the JSON `dead` list appear only when a dead letter exists | Decision D004: an old verb keeps its output, so a list with no dead letter reads exactly as before |
| Slack looks a part up through message metadata | It is the client id a Slack post can carry and a history read returns, so a match is definite |
| Status needed no change | `bots status` already shows each run's delivery row; reconcile and a delivered resend update that row through the run record |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `14e1815945d`, 22 targeted files | 678 passed, exit 0 |
| `tests/cli-channel.vitest.ts -t dead`, `-t resend`, `-t dismiss` | PASS, 5 passed each, exit 0 |
| `tests/channel-queue.vitest.ts -t reconcile` | PASS, 7 passed, exit 0 |
| `tests/channel-transports.vitest.ts -t "slack reconcile"` | PASS, 4 passed, exit 0 |
| `tests/cli-channel.vitest.ts` | PASS, 36 passed, the 31 baseline cases unchanged |
| The 22 targeted files, final state | PASS, 698 passed (678 plus 20 new), exit 0 |
| `npm run typecheck` | PASS, exit 0 |
| Comment hygiene grep on the diff | Prints nothing |
| `validate.sh --strict` on this folder | RESULT: PASSED |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The whole suite was not run here.** The builder brief keeps it for the coordinator's merge gate, so T008 ran the 22 files that touch or import the changed modules.
2. **The Slack lookup's API shape is read from Slack's documentation, not from a live call.** No real credential may be used, so `metadata` on `chat.postMessage` and `include_all_metadata` on the history reads are pinned by fakes only. A workspace that rejects metadata would fail every Slack send, so the first real send after the merge is the check.
3. **A lookup is unresolved for a thread whose first message was pruned.** The thread is worked out from the run's first delivered message; reconcile only asks within 24 hours, well inside the 14-day retention.
4. **Retention of a dead letter is unbounded until it is closed.** That is the operator's ask; a host that never closes them keeps every file.

### Seams for the merge

- **Sibling 004 (part cursor)** is merged in. Reconcile reads its part states and the drain's platform-failure race path keeps the new `failedPart` because it rewrites the entry it read from disk.
- **Sibling 002 (retention)** set the 14-day sweep for every final entry. This phase exempts an open dead letter, and its retention test now pins that.
- **Phase 013 (Matrix)** can implement `reconcile` with its transaction id; the queue side needs nothing more.
- **Files likely to conflict with siblings:** `lib/channel-queue.ts` (the retention sweep, the failure report, the new last section), `lib/channel-slack.ts` (the send payload, the `call` helper), `.skilled/bin/bots.cjs` (`parseChannel`, `channelVerb`'s list branch, the listener tick, USAGE), `tests/channel-transports.vitest.ts` (the Slack golden), and the doctor listener-leg assets.
<!-- /ANCHOR:limitations -->
