---
title: "Implementation Summary: Phase 4: per-part-cursor"
description: "A long message that fails part way now resumes at the part that failed and posts no part twice: each queue entry keeps a part cursor, every part's receipt is written as it lands, and an entry from before parts existed reads as one part."
trigger_phrases:
  - "per part cursor implementation summary"
  - "queue entry schema v2 summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/004-per-part-cursor"
    last_updated_at: "2026-12-13T02:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the per-part cursor, the read-time migration and the resume rule"
    next_safe_action: "Coordinator reviews and merges into the integration branch, then runs the whole suite there"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-per-part-cursor |
| **Completed** | 2026-12-13 |
| **Status** | Complete |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A long message that stops part way no longer loses its tail. Before this change a failure on chunk 3 of a five-chunk message after chunks 1 and 2 landed ended the whole entry `unknown`, and chunks 3 to 5 were never sent. Now the entry records each chunk as it lands, so an offline or rate-limited chunk 3 is retried from chunk 3, and an uncertain one ends only that chunk and the entry `unknown`, with chunks 1 and 2 on record.

### The part cursor

A queue entry is now written in schema 2 and holds `parts`, each with its text, a state (`queued`, `sending`, `delivered` or `unknown`) and the platform ids it produced. A new entry holds one part with the whole text. The transport's first send reports its own cut through `SendCursor.plan`, and each post reports its id through `SendCursor.landed`, which the drain writes to the entry at once together with the next part marked `sending`. The last part's receipt is written with the outcome, so a one-part message costs no extra write. Once a part has landed the cut is fixed, and a later send gets the stored part texts and `fromPart`, the first part that did not land, and posts from there.

With a cursor, a transport's error describes the failing part alone: `landedUnrecorded` reads false because the earlier parts are on the caller's record. So an offline code on part 3 is `channel-offline` with `sentBeforeError` false, a 429 is a retryable rate limit, and a plain refusal fails the entry. A send with no cursor keeps the whole-message rule, which the existing transport tests still pin. The drain sets the stopping part to `unknown` on an uncertain error and back to `queued` on every other, and the sweep of a drain that stopped mid-send ends the part it was posting `unknown`.

`platformMessageIds` stays on the entry as the list of every part's ids in order, derived on every read and write. The thread lookup, `postedOutsideThread` and the answered-prompt edit read it unchanged, so a delivered entry's first id is still its first part's. An entry written before parts existed reads as one part carrying its state and every id, and its file is not rewritten until its state next moves. A `parts` list that is missing, empty or not whole, or an unknown schema number, reads `queue-entry-invalid` and the listing skips it, as a torn entry always was.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel.ts` | Modified | `SendCursor`, `cursorParts`, `landedUnrecorded`, and the optional cursor on `ChannelAdapter.send` |
| `runtime/lib/channel-queue.ts` | Modified | Schema 2 with `parts`, the read-time migration, the cursor in the drain, part states on every outcome and on the sweep, derived `platformMessageIds` |
| `runtime/lib/channel-telegram.ts`, `channel-slack.ts`, `channel-whatsapp.ts`, `channel-signal.ts` | Modified | Start at `fromPart`, report the cut and each landed part, read the earlier-landed guard through the cursor |
| `runtime/tests/channel-queue.vitest.ts` | Modified | Part cursor, migration, thread and torn cases. The old test that pinned an offline later chunk as `unknown` now pins the fix: queued, then resumed |
| `runtime/tests/channel-transports.vitest.ts` | Modified | Each network transport posts from part k, plans its cut and reports each part |
| `runtime/tests/queue-property.vitest.ts` | Modified | A channel-queue law over random failure points: no part reaches the provider twice where it may have landed |
| `runtime/tests/fixtures/queue-v1-entry.json` | Created | An entry in the format written before parts |
| `runtime/tests/fixtures/README.md` | Modified | The new fixture in the tree and one short section |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | A Long Messages subsection with the part cursor and resume table, the `131056` and `channel-offline` lines updated |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `705-r021-004` on branch `worktrees/705-r021-004`, fast-forwarded to the integration head `f8cef094476`, which holds siblings 001, 002, 003 and 005. The targeted baseline ran first on that head. The five new part-cursor drain tests and the rewritten offline test were then run against `BASE`'s six library files and all six failed, while the new thread test passed there, as a regression guard should. The test for a stale listed copy fails with the one line that syncs the entry from the claim's re-read removed. The property test was checked by breaking the resume rule (always re-cutting from part 0): it failed with counterexample `[4,["ok","ok","limited"],7]`, then passed again on the real code. No terminal screen output changed, so no screenshots were retaken.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The transport cuts the text and reports the cut, and the queue stores it | Only the transport knows its cut (Slack escapes before cutting and re-cuts a buttons chunk), so the queue never duplicates a split rule. A resumed send posts the stored parts, so a changed cut can never shift a part |
| The cursor is an optional second argument to `send` | Every existing caller, fake and edit keeps working, and a send with no cursor keeps the whole-message rule |
| `landed` writes the landed part and marks the next one `sending` in one write | A drain that dies after that write cannot know whether the next part went out, so the sweep ends it `unknown` instead of posting it again. This keeps the queue at most once (goal decision D1) |
| The last part's receipt rides the outcome write | A one-part message keeps its two writes, so the common case costs nothing extra |
| A part of a failed entry that never landed stays `queued` | A part only says whether it landed. The entry's state carries the outcome, and the spec names four part states |
| `platformMessageIds` is derived, never trusted from the file | Its readers see one list, and a stored list can never disagree with the parts |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `f8cef094476` | 9 channel files: 294 passed. 5 more files that import the changed modules: 275 passed. Both exit 0 |
| `tests/channel-queue.vitest.ts -t "part cursor"` | PASS, 10 passed |
| `tests/channel-queue.vitest.ts -t migration` | PASS, 3 passed |
| `tests/channel-queue.vitest.ts -t "offline part"` | PASS, 1 passed |
| `tests/channel-queue.vitest.ts -t thread` | PASS, 5 passed |
| `tests/channel-queue.vitest.ts -t torn` | PASS, 1 passed |
| `tests/channel-transports.vitest.ts -t "from part"` | PASS, 3 passed |
| `tests/queue-property.vitest.ts` | PASS, 2 passed |
| The 14 targeted files, final state | PASS, 583 passed (baseline 569 plus 14 new), exit 0 |
| The 14 targeted files, after the review fixes | PASS, 586 passed (plus 3 new), exit 0 |
| `npm run typecheck` | PASS, exit 0 |
| Comment hygiene and secrets greps on the diff | Both print nothing |
| `validate.sh --strict` on this folder | RESULT: PASSED |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A crash mid-message does not resume.** A drain that dies while posting part k leaves part k `sending`, and the next drain ends it and the entry `unknown`. The landed parts stay on record and nothing is posted twice, but the rest of the message waits for the reconcile phase. Only an offline code, a rate limit or a definite refusal leaves the entry resumable.
2. **A WhatsApp late failure marks the entry, not the part.** `failDeliveredEntry` still moves the whole entry to `failed` on a status webhook. Matching the report to one part belongs to the reconcile phase.
3. **A rollback hides schema 2 entries.** The code before this change refuses any `schemaVersion` other than 1, so after a revert every entry written in schema 2 reads as invalid and is skipped, neither sent nor pruned. Stop the drain jobs before a revert, as the plan's rollback says, and decide on those files by hand.
4. **The whole suite was not run here.** The builder brief keeps the whole vitest suite for the coordinator's merge gate, so this build ran the 14 files that touch or import the changed modules.

5. **NFR-P01 is open.** The 500-entry drain time could not be settled within 10% on a machine loaded by parallel builders (`goal.md`). It is carried to the integration-branch run.

### Review fixes

The review found no P0 or P1. Its seven P2 findings were closed in the follow-up commit:

- **F1:** a queued entry whose first open part is `unknown` or `sending` now ends `unknown` without a send, error kind `part-uncertain`. A test plants both cases and fails without the check.
- **F2:** when a platform failure report races the send, the part the send stopped at is closed as the normal outcome would close it, and a receipt from a transport that reports no parts is kept. A test covers the uncertain, refused and successful sends and fails without the fix.
- **F3:** the plan's rollback now says the old reader refuses schema 2, with its side effects. The channel reference says to restart listeners after upgrading and how to treat leftover files before a revert.
- **F4:** a drain test pins a refusal on part 3 as `failed`, with parts 1 and 2 recorded and `afterFailed` called once. The property test now injects a crash at a random post and runs two drains at once. It also queues its entry at the sequence's own start. Before, the entry was stamped with the wall clock while the passes ran on a fixed clock, so it fell due only once the passes caught up with the real time of day, and how much the law checked depended on when the suite ran.
- **F5:** NFR-R01 now states the at-most-once ending, backed by decision P007 in the parent decision record.
- **F6:** the sweep loop takes the entry from the file when it is no longer `sending`, as the main path does.
- **F7:** the `failed` troubleshooting row now covers a long message refused part way and the attempt rule for rate limits.

### Seams for the merge

- **Sibling 001 (offline classification)** is merged in. Its pre-connect allowlist is untouched. The cursor only changes the `landed` flag the four transports pass to it.
- **Sibling 003 (pacing)** is merged in. The pacing wait still sits on its own line before each call that carries the 30 s timeout, inside the part loop.
- **Phase 011 (degradation ladder) and phase 012 (reconcile)** start from this schema. Phase 012 can match a `failDeliveredEntry` report to a part through the sent records, which WhatsApp writes before `landed` fires.
- **Files likely to conflict with siblings:** `lib/channel-queue.ts` (the drain loop, the read path), the four transport send loops and the parent `decision-record.md` (row P007).
<!-- /ANCHOR:limitations -->
