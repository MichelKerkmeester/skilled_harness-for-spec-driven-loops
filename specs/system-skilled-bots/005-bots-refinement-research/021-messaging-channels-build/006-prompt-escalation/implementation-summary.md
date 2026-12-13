---
title: "Implementation Summary: Phase 6: prompt-escalation"
description: "One prompt can now be held by several chats. A bot that sets escalateAfter reaches its later targets one at a time after the prompt goes unanswered, the first answer wins under the existing roster check and lock, every other holder is told how it was answered, and a failed send drops only its own chat."
trigger_phrases:
  - "prompt escalation implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/006-prompt-escalation"
    last_updated_at: "2026-12-13T03:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed the second re-check finding R-10"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/delivery.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/definition.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-006"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions:
      - "Where does the escalation clock live? In approvals.json beside the prompts, as one escalation entry per item, so a restart keeps it."
      - "Which listener escalates? Every listener's drain pass, before it reads the queue, so the target is sent in that pass by whichever listener owns its channel."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core + level2-verify | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-prompt-escalation |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base commit** | `bf660fbff54` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

An approval index entry now carries `holders[]`, every chat that holds the prompt in the order each was reached. The old `channel`, `conversation` and `sentAt` fields stay and repeat the first holder, so a reader that knows one chat per prompt, including the code before this change, reads the chat that holds it first. An entry on disk with no holder list reads as one holder, and a read never writes, so the file keeps its old shape until something changes it.

A bot opts in with `delivery.escalateAfter`, a whole number of minutes or hours from `1m` to `24h`, parsed to `escalateAfterMs`. With it set, delivery queues a parked question to the first chat target that can hold a prompt, and to any notify-only target listed before it, and hands every later chat target to the index as one escalation entry: the run id, the time, the item's expiry, when the next target is due and each waiting target with the exact text delivery built and checked. Those targets read `not-attempted` with evidence `escalation-waiting` in the run record until their own send records its outcome. Every listener's drain pass calls `escalatePrompts` before it reads the queue. The clock starts when the first chat is sent the prompt, at its holder write. Until then the delivery-time deadline, delivery plus `escalateAfter`, decides, so a first chat that is never sent holds no one back; a step taken on the deadline starts the clock, and the first chat is recorded as reached so it still joins the holders when its prompt goes out late. A due escalation reaches one target per step: a chat that may hold the prompt is queued the prompt under the run's notice key and recorded as reached, an ntfy target is queued its one-line notice and never holds, and a chat whose channel cannot answer is skipped so the next target goes in the same step. The next step is due `escalateAfter` later. An answered item reaches no one else, and an unreadable or expired one ends its escalation. A reached chat joins the holders when its own send goes out, through the same `writePromptEntry` the drain always called, and only while the item is open: once it is answered that write is refused `item-answered`, so the drain never sends a stale prompt. A chat that may not hold a prompt is never written.

The answer path is unchanged up to the lock. Whichever answer removes the entry, winner or loser, takes the recipients in the same locked step: every holder plus every chat escalation reached that does not hold the prompt yet, whose queued prompt is ended `failed` with `item-answered`. It marks the escalation told, then queues one `Prompt <item> was answered via <channel>: Answered <choice> by <actor>.` note to each recipient whose prompt the edit pass cannot rewrite, leaving out the answering chat and its channel. A Slack or Telegram holder keeps its existing in-place rewrite and gets no second message. An answer given on the host stops escalation and tells the chats through the same step on the next drain pass, naming `the terminal`. The told mark keeps every chat to one note, even after retention clears the queue entries that keyed it. A press from a chat that is not a holder still gets the open-elsewhere reply. A failed send drops only its own chat's hold, and once no chat holds the prompt the next escalation target is due at once. `bots channel list` counts a prompt once in each chat that holds it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-approval.ts` | Modified | Holders with the read-time migration, the escalation entry, `writeEscalation`, `escalatePrompts`, `mayHoldPrompt`, the answered fan-out and the holder checks in the typed and press paths |
| `runtime/lib/definition.ts` | Modified | The optional `delivery.escalateAfter` field and its refusal `delivery.escalateAfter-invalid` |
| `runtime/lib/delivery.ts` | Modified | Defers later chat targets of an opted-in parked question and records the escalation |
| `runtime/lib/runner.ts` | Modified | Passes the bot's escalation time to delivery |
| `.skilled/bin/bots.cjs` | Modified | The drain's pass hook escalates after the rewrite sweep, and `channel list` counts each holder |
| `USER-GUIDE.md`, `feature-catalog/definition/bot-definition-contract.md` | Modified | One sentence each naming `escalateAfter`, its range, its refusal and the reference section |
| `runtime/tests/channel-approval.vitest.ts` | Modified | Migration, escalation timing and order, the verb rule, failure, the answered fan-out, the race and the roster |
| `runtime/tests/definition.vitest.ts`, `delivery.vitest.ts`, `cli-channel.vitest.ts` | Modified | The field's parse, the delivery deferral through a real run, and the CLI drain's per-holder failure and held count |
| `runtime/tests/fixtures/approval-index-v1.json`, `fixtures/README.md` | Created, Modified | A single-holder index file and its row |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | The holder rule and a new "Escalation to More Chats" subsection with `escalateAfter`, the send-started clock and who is told |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was fast-forwarded to the integration head `bf660fbff54`, and the 13 targeted test files and the type check ran there before the first edit. The index changes came first, then the definition field, delivery's deferral and the runner hand-off, then the CLI hook, each followed by the type check. The tests were written against the drain hooks the CLI really uses, and every case runs against fake transports in temp state roots. No real channel, token or message was used.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The escalation entry lives in `approvals.json` beside the prompts, not in the run record | The approvals lock already orders every holder write, so a reached chat and its holder admission can never interleave, and a restart keeps the clock (NFR-R01) |
| The waiting targets store the text delivery built | Delivery's secret check ran over that text, so a later send carries only checked text and the approval module needs no message builder |
| The first-holder fields stay and repeat `holders[0]`, and the schema version stays 1 | A rollback reads a multi-holder file as its first holder, as the plan's rollback asks, and every existing reader keeps working |
| A holder joins only when escalation reached it | Without the opt-in a second target's send still never shares the buttons, so the single-holder behaviour is exact (REQ-003) |
| An escalated send takes the run's notice key for its channel | A run tells each channel once today. A second chat on a channel already told is skipped, the same rule a second same-channel target meets without escalation |
| The edit keeps its `from <channel>` wording, and the follow-up says `answered via` | Changing the edit line would change output the existing cases pin. The follow-up is new text, so it carries the research's wording |
| The fan-out runs only for an item with an escalation, and the escalation stays until the item expires | A prompt without the opt-in is told by its rewrite, as before. Keeping the escalation after the answer keeps its reached chats and its told mark, which the stale-prompt refusal and the one-note rule both read |
| The recipients are taken and the entry removed in one locked step | Whichever answer removes the entry tells the others, so a loser settling before the winner cannot drop the third holder |
| The escalation clock starts at the first chat's holder write, with the delivery time plus `escalateAfter` as a deadline until then | A first chat sent promptly gives the second a full escalation time from its send, and a first chat that is never sent (listener down, no transport, stuck head, refused holder write) cannot block the rest. After a long gap with no drain, both chats may now go out in one pass; reaching someone outranks the spacing |
| `runner.ts` changed though the spec does not list it | Delivery has no definition in hand, so the runner passes the escalation time the same way it passes the senders |
| A notify-only target in the list is reached in turn, and one listed before the first holder goes at once | The operator orders the list, so "ping my phone if nobody answers in Slack" is a target after the chat, and a phone listed first is notified first |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, 13 targeted files on `bf660fbff54` before any edit (`channel-approval`, `definition`, `cli-channel`, `delivery`, `channel-queue`, `channel-conformance`, `channel-transports`, `channel-ntfy`, `no-update`, `routine`, `run-logic-review`, `runner`, `answer`) | 13 files, 492 passed, exit 0 |
| Baseline `npm run typecheck` | exit 0 |
| Same 13 files from the final state | 13 files, 511 passed, 0 failed, exit 0: +19 tests (channel-approval +12, cli-channel +3, definition +2, delivery +2) |
| After the review fixes, the same 13 files | 13 files, 517 passed, 0 failed, exit 0: +6 (channel-approval +5, delivery +1) |
| After the review fixes, `npm run typecheck` | exit 0 |
| The five new channel-approval cases against the reviewed library (`git show HEAD:` copy, restored after) | 5 failed; against the fixed library, 5 passed |
| `npm run typecheck` from the final state | exit 0 |
| `-t escalation` in `channel-approval.vitest.ts` | 6 passed, exit 0 |
| `-t "answered via"` | 3 passed, exit 0 |
| `-t race` / `-t migration` / `-t "no answer verb"` / `-t roster` / `-t "open in"` | 1, 1, 1, 2 and 2 passed, each exit 0 |
| `cli-channel.vitest.ts` whole file, then `-t holder` | 29 passed; 3 passed, each exit 0 |
| `definition.vitest.ts -t escalateAfter` / `delivery.vitest.ts -t escalation` | 2 passed / 2 passed, each exit 0 |
| `quality-gate.cjs --files` on the 10 changed code and fixture files | gate `NO_BLOCKER_FOUND`, 0 findings, exit 0 |
| Comment hygiene on the diff from the base, the new fixture included | no match, exit 1 |
| Secret scan on the diff from the base | no match, exit 1 |
| Whole runtime suite | Not run here, by the coordinator's rule: builders gate on the affected files and the whole suite runs once on the integration branch at merge |

### Test Coverage Summary

| Surface | Happy path | Edge case |
|---------|------------|-----------|
| Index read | A single-holder file reads as one holder | The file is byte-identical until a write, and the first write adds `holders` and no `escalations` key |
| `escalateAfter` | `10m`, `2h` and `24h` parse | A bare number, `0m`, seconds, `25h`, `1441m`, text and a list are refused |
| Delivery | The first chat gets the question now and the later target waits in the index | A bot without the field still queues every chat target at once |
| Escalation | The second chat gets it only after 10 minutes and then holds it | One target per step in list order, a notice-only ntfy step, a skipped chat that cannot hold, a host answer that ends it |
| Fan-out | A Signal holder gets the "answered via telegram" note | A Telegram holder gets its rewrite and no note, a host answer tells every holder once over two passes |
| Failure | A failed escalated send leaves the first holder | Every holder failing leaves none, the item stays open, and the next target is due at once |
| Race and roster | The second holder's answer lands while the first records its own, the item resolves once | An escalated holder off the roster is refused `answer-not-approver` |
<!-- /ANCHOR:verification -->

---

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | The fan-out to every holder is queued in one drain pass | One `queueAnsweredNotes` call queues every note before the entry is removed, so the next pass sends them all, each under its chat's pacing. Measured with two holders; five holders were not built as a test, because a run tells each channel once and four answering channels exist | Pass, with the five-holder case argued rather than run |
| NFR-S01 | Escalation never widens who may approve | Every holder answer goes through the same `answer()` call with its roster check; the roster test refuses an escalated holder off the roster | Pass |
| NFR-R01 | A restart between escalation and answer keeps the holders | Holders and the escalation entry are in `approvals.json`, and every test reads them back from disk | Pass |

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The race tests are interleavings, not two processes.** One runs the winner's whole settle inside the loser's answer call, the other runs the loser's whole settle between the winner's record and its settle. The concurrent two-process case is the answer module's own lock test, which this change does not touch.
2. **A second chat on a channel the run already told is skipped.** The run's notice key names one chat per channel, so a bot listing two Slack channels reaches only the first, with or without escalation.
3. **A target never reached shows `not-attempted` forever when the item is answered first.** Its evidence stays `escalation-waiting`. A target reached but answered before its send keeps that row too, while its queue entry reads `failed` with `item-answered`.
4. **The edit text did not change.** A Slack or Telegram holder reads `Answered <choice> by <actor> from <channel>.` in place, not the words "answered via".
5. **A chat that answered, and any chat on its channel, gets no note.** It learns from its own reply.
6. **After a long gap with no drain, the first and the second chat can be sent in one pass.** The delivery deadline has passed by then, and reaching someone is the point of escalation.

### Review fixes

The review found one P1 and six P2 findings, all fixed. R-01: a chat escalation queued but had not sent yet is now in the fan-out, its queued prompt is ended `item-answered`, and the holder write refuses a stale prompt, tested for a chat and a host answer. R-02: the recipients are taken and the entry removed in one locked step, tested with the loser settling first and a third holder told. R-03: the escalation carries a told mark, tested by deleting every queue entry and running the sweep again. R-04: the clock starts at the first chat's holder write, tested with a 30-minute gap. R-05: a delivery case pins that a deferred ntfy target stores and sends only the title line. R-06: `USER-GUIDE.md` and the definition contract name `escalateAfter`. R-07: the reference says who is told and when. Each of the five new channel-approval cases fails against the reviewed library and passes against the fixed one.

### Re-check fixes

The re-check found one P1 and one P2. R-08: starting the clock only at the first chat's send let a first chat that is never sent block every later target. The delivery-time `nextAt` is now a deadline while the escalation has not started, a step taken on it starts the clock, and the first chat is recorded as reached so a late first send still joins the holders. Tested with the first chat's transport absent: nothing at 9 minutes, the second chat at 11. R-09: ending a queued escalated prompt now writes `escalation-cancelled: item-answered` on its run record row, and the queue's state table names this as the one move outside it. Both new tests fail against the library before this fix and pass after.

### Second re-check fix

R-10: when the first chat's queued prompt is cancelled, its run record row read `queued` with its notice key for good, because only `escalation-waiting` rows were matched. The `queued` row whose evidence is that chat's notice key is now matched too, and both kinds end `not-attempted` with `escalation-cancelled: item-answered`. A delivery test through `runBot` fails against the previous library and passes after. The channel reference now says that after a long gap with no drain the first and second chat can go out in one pass, by design.

### Seams for the merge

- **ntfy answers** will give ntfy buttons and a reply topic. `mayHoldPrompt` reads `receiveText`, so an ntfy chat becomes a holder once that capability is declared, and `isNotifyOnly` in delivery stops treating it as a notice target.
- **Email and the weak-tier channels** reach holder admission through `chatMayHoldPrompt`, which reads the link file only for a tier that grants `answer` after a link.
- Files likely to conflict with siblings: `channel-approval.ts` (the press path and the index reader), `delivery.ts` (the chat branch of `deliverRecord`), `bots.cjs` (`drainHooks` and the `channel list` held lines), `definition.ts` (`parseDelivery`), the `version` line and section 1 of `messaging-channels.md`, and the end of `channel-approval.vitest.ts`.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| T011 and CHK-021 run the whole runtime suite | 13 targeted files and the type check | The coordinator's builder brief forbids whole-suite runs in builder worktrees; the coordinator runs it at merge |
| Files to Change lists five files | Also `runner.ts`, `delivery.ts`, `delivery.vitest.ts` and the fixtures README | The opt-in must travel from the definition to the send, and the new fixture needs its row |
| The fixture item id | Uses `T19` in its timestamp | The phase's hygiene check pattern `T0[0-9]{2}` matched a `T09` timestamp in the test, a false positive |
