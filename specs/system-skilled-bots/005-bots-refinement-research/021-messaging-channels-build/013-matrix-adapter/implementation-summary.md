---
title: "Implementation Summary: Phase 13: matrix-adapter"
description: "Matrix is now a two-way chat channel at tier a for rooms without end-to-end encryption. A /sync long poll resumes from its saved next_batch, every part is sent under a transaction id derived from the queue key and the part index so an uncertain send is retried and posts once, and an encrypted room gets one refusal line and nothing else."
trigger_phrases:
  - "matrix adapter implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/013-matrix-adapter"
    last_updated_at: "2026-12-13T10:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Counted every wrong link code against the window and told setup when a crowd joined nothing"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-matrix.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-setup.ts"
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/runtime/tests/channel-matrix.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-013"
      parent_session_id: null
    completion_pct: 95
    open_questions:
      - "Do common Matrix clients turn encryption on for a new direct chat by default? Still UNKNOWN; the operator's answer under OA-4 decides whether encryption becomes its own phase."
    answered_questions:
      - "Where does the homeserver address live? In the vault as <secret>-homeserver, as ntfy's server address does, because the channel config holds a secret name and a switch only."
      - "Is a Matrix room a group? The transport cannot tell from the API it reads, so it declares groupKnown false and links every room to the one sender who sent the code."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 013-matrix-adapter |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base commit** | `8a897d1341d` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`matrix` joins the one channel-name list at tier a, with its capability row (send text, receive text, numbered reply, edit; no buttons, no group flag, no reactions, no files) and its descriptor (a 16,384-byte UTF-8 cut, seen records kept a week, no pacing interval of its own). The config, the listener label, the delivery targets, the first-run offer and the CLI lists take it from that list with no second one.

The new `lib/channel-matrix.ts` talks to the homeserver over the client-server API with `fetch` alone. The access token (`<secret>`) and the homeserver address (`<secret>-homeserver`) are read from the vault inside each call. The token rides `Authorization: Bearer` only, plain http is taken only to `127.0.0.1` or `[::1]`, no call follows a redirect, and every detail passes through `redactToken`.

- **Sync.** A `/sync` long poll with a room-only filter and a timeline limit of 100. The `next_batch` token is saved in `channels/matrix/sync.json` only after every event of the batch was taken, so a restart resumes after the last finished batch, and an event handed over again is dropped by its seen record. The first sync of an identity learns the position and skips the history before it. A 429 waits at least the `Retry-After` or `retry_after_ms` the homeserver named, a 401 ends the loop with one needs-you credential notice, and any other failure backs off on `listener-backoff.ts`. An invite is joined.
- **Inbound.** The same pipeline the other chat transports run: seen record, link, pairing by code, the answer path with its roster check and per-item lock, then `mayStartFromChat(..., CHANNEL_DESCRIPTORS[CHANNEL], 'start')` before the one `enqueueFromCheckout`. A typed number answers a prompt, and a reply that quotes the prompt through the client's reply feature is read without the quote. The bot's own messages, `m.notice` messages from other bots, edits and every non-message event are passed over, a file is answered once per linked room, and an event of an unexpected shape is logged and skipped.
- **Send.** Each part is a `PUT /rooms/{room}/send/m.room.message/{txnId}` whose id is `matrixTxnId(entry key, part index)`, after the per-chat pacing wait and under the 30 second send timeout. A pre-connect cause code before any part landed is `channel-offline`. A timeout, a dropped socket, a 5xx or an unreadable 200 is reported `retryable: true, sentBeforeError: false`, because the retry carries the same id and the homeserver answers it with the event it already posted. A 429 carries its wait. Any other refusal is final. The per-part cursor is honoured, so a resumed send posts only the parts that did not land, each under its own id. An answered prompt is rewritten with an `m.replace` edit of its last event.
- **Encryption.** A room is known to be encrypted from its `m.room.encryption` state in a sync, from an encrypted event, or from the room state a send reads before its first post, and a marker file keeps it known. A send into such a room posts nothing, ends `failed` with `room-encrypted` and queues the room's one refusal line, claimed by an exclusive marker so the listener, a drain and a redelivery together tell a room once. The refusal line is the only text the transport ever posts into an encrypted room.
- **Setup and CLI.** `bots channel setup matrix` stores the token and the homeserver address, writes the config, probes `/account/whoami`, adds the roster owner, installs `listen:matrix` and links the room, printing the bot's user id with the code. `bots channel listen matrix` runs the transport. The installer needed no change: the listener label is derived from the one name list.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-matrix.ts` | Created | The transport: sync loop, inbound pipeline, idempotent send, edit, encryption refusal, probe |
| `runtime/lib/channel.ts` | Modified | `matrix` in the name list, its capability row and its descriptor with `tier`, `minIntervalMs` and `groupMinIntervalMs` |
| `runtime/lib/delivery.ts` | Modified | `matrix` acknowledges, so its notice can read `delivered` |
| `runtime/lib/channel-setup.ts` | Modified | The Matrix step table, its probe, its rejected-token line, the user-id line at the link step and its removal line |
| `.skilled/bin/bots.cjs` | Modified | The `listen` transport row and the two usage lines that name channels |
| `runtime/lib/README.md` | Modified | A module row for `channel-matrix.ts` and the setup edges |
| `assets/channels/matrix.md`, `assets/channels/README.md` | Created, Modified | The sheet setup prints and its row |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 9 for Matrix with the retry and encryption rules, and the lists, tier table, secret names and failure rows that name channels |
| `INSTALL-GUIDE.md`, `feature-catalog/operator-loop/messaging-channels.md`, `feature-catalog/scheduling/launchd-installer.md` | Modified | The first-run rows and check output gain `channel:matrix`, and the listener channel lists name matrix |
| `runtime/tests/channel-matrix.vitest.ts` | Created | Fake homeserver cases: probe, txnId, resume, 429, 401, encrypted, answer, not linked, malformed, volume |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | Matrix in the conformance matrix and the fake platform, plus Matrix in the chat-transport checks IO-02, IO-14, IO-19, IO-20 and IO-38 |
| `runtime/tests/cli-channel-setup.vitest.ts`, `installer.vitest.ts` | Modified | Setup's plan, probe and rejected token on a fake homeserver, and the `listen:matrix` job |
| `runtime/tests/channel.vitest.ts`, `channel-setup.vitest.ts`, `import-closure.vitest.ts`, `first-run-setup.vitest.ts`, `cli-setup.vitest.ts` | Modified | The one list, the edit and interval rows, the tier map, the sheet check, the listener closure, a sixth channel offer and `channel:matrix` in the check document |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was fast-forwarded to the integration head `8a897d1341d` first, and the baseline ran there on the 18 test files this change touches or that import what it changes, before any edit. The name list and descriptor came first, then the transport and its own fake-homeserver tests, then the shared conformance support, setup and the CLI row, then the docs. The gates ran from the final state. No real homeserver, account, token or message was used: every case runs against a fake homeserver on a loopback port or the conformance suite's in-process fake.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| An uncertain send is `sentBeforeError: true` with `idempotentRetry: true` on Matrix alone, and the queue retries such an entry and ends it `unknown`, never `failed` | Review fix. The first build reported it as `sentBeforeError: false`, which told the queue nothing landed, so a fifth uncertain try or a later refusal ended `failed` and dropped the prompt from the answer index while the room held it. At-most-once is the hard rule, so the queue now has one optional flag on the send error and one optional flag on the entry, absent on every other channel, and the coordinator authorized the queue change |
| A part in doubt is repeated only inside 10 minutes of its first uncertain try and under the same token | Review fix. A homeserver keeps transaction ids for a time of its own and per token, and a host that sleeps retries hours later. The record holds the first try's time and a hash of the token, never the token, in `channels/matrix/uncertain/` |
| Invites are joined only from a linked person, or as a direct chat close to a waiting link code, and are kept for one later check | Review fix. Any user on the federation could otherwise pull the bot into a room, burn the operator's link code and spend the rate limit. A sync shows an invite once, so an unanswered invite is kept (at most 20) and admitted if a code is issued within 15 minutes after it |
| A room with more than two people is neither read nor sent to | Review fix. A linked room that gains members would otherwise show them prompts and replies |
| A limited sync in a linked room is read back with `/messages` between the timeline's `prev_batch` and the saved position, at most 5 pages, and an unclosed gap is told to the room | Review fix. The first build only logged the gap, so a typed answer in it was lost without a word |
| A 4xx without a Matrix code that proves nothing was stored is uncertain | Review fix. A proxy page or a misrouted 404 proves nothing about what the homeserver kept |
| A typed choice that replies to a prompt answers that prompt only | Review fix. Matrix carries the reply target, so a reply to an old prompt never answers a different open one |
| The transaction id is `skilled-<first 32 hex of sha256(entry key)>-<part index>` | It depends on nothing a retry or a restart could change, it is URL-safe, and the key's own characters never reach a path |
| `groupKnown` is false and every room is linked like a direct chat | The client-server calls this transport makes carry no reliable group flag. The link binds a room to the one sender who sent the code, so anyone else in a shared room is dropped |
| The first sync skips history | A token-less sync hands over messages from before the listener existed, and answering them could start runs nobody asked for now |
| Encryption is known from three sources and kept by a marker | A sync can miss a room's state, a drain started by hand never syncs, and Matrix never turns encryption off, so a marker never goes stale |
| The refusal goes through the queue, claimed once per room | The drain stays the only sender, so the line is paced, durable and retried like any reply, and the claim stops a listener and a drain both sending it |
| `m.text`, never `m.notice`, for what the bot posts | Clients ship a default push rule that silences notices, so a prompt sent as a notice would not reach the operator's phone |
| `m.notice` from others is passed over | A notice is how bots talk to bots, and answering one could start two bots talking to each other forever |
| The 16,384-byte cut | A homeserver caps an event at 65,536 bytes of JSON and an edit carries its text twice, so a quarter leaves room for both copies and JSON escaping |
| The UTF-8 cut and edit fit are imported from `channel-telegram.ts` | Both are already exported and tested there, and a copy would be a second cut to keep in step |
| The install guide, two feature-catalog pages, `lib/README.md` and five shared tests changed beyond the spec's file list | Adding a name to the one list adds a first-run offer, a listener channel and a conformance row, so those pages and tests describe output this change alters |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `8a897d1341d`, the 18 affected files, before any edit | 18 files, 773 passed of 773, exit 0 |
| `npx vitest run --no-coverage tests/channel-matrix.vitest.ts` | 19 passed, exit 0, from the final state |
| Filters: `-t fake`, `-t txnId`, `-t resume`, `-t encrypted`, `-t answer`, `-t malformed`, `-t "not linked"` | `fake` 2, `txnId` 5, `resume` 5, `encrypted` 2, `answer` 7, `malformed` 1, `not linked` 2 passed, each exit 0 |
| `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` | Passed whole inside the 19-file gate run: 35 driver cases (5 of them Matrix) and Matrix in IO-02, IO-14, IO-19, IO-20 and IO-38. Its first run after the change, with `channel.vitest.ts`, was 80 passed and 3 failed in `channel.vitest.ts` only, the three list rows this change had to extend |
| `tests/channel.vitest.ts -t "one list"`, `tests/installer.vitest.ts -t matrix`, `tests/cli-channel-setup.vitest.ts -t matrix` | 3 passed, 1 passed, 3 passed, each exit 0 |
| The 18 affected files plus the new one, from the final state | 19 files, 806 passed of 806, exit 0. Delta +33 tests, 0 failed: 19 in the new file, and conformance +9, cli-channel-setup +3, installer +1 and import-closure +1 (its per-listener case for `channel-matrix.ts`) |
| `npm run typecheck` | exit 0 |
| Whole suite | Not run here: the builder brief forbids it in a build worktree, and the coordinator runs it once on the integration branch at merge |
| Comment hygiene on `git diff -U0 8a897d1341d -- .skilled` | no match, rg exit 1 |
| Secret pattern on `git diff 8a897d1341d -- .skilled` | Two hits, both fake fixture values for the loopback fake homeserver: `TOKEN` in `channel-matrix.vitest.ts` and `MATRIX_TOKEN` in `cli-channel-setup.vitest.ts`, the same shape as the ntfy suite's `NTFY_TOKEN`. No real credential exists anywhere in the change |
| sk-doc `validate_document.py` on the changed docs | `messaging-channels.md`, `INSTALL-GUIDE.md`, `assets/channels/README.md` and `lib/README.md` valid with 0 issues. `matrix.md` reports the same missing-overview error the shipped `ntfy.md` sheet reports, because a sheet keeps the heading set setup reads |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED |
| Review fixes, before the merge: `channel-matrix.vitest.ts` | 28 passed (was 19), exit 0. Mutations: with the `unknown` end state removed 2 cases fail, with the window check off 1 fails, with every invite joined 2 fail |
| Review fixes, before the merge: `channel-conformance`, `channel-queue`, `channel-transports` | 216 passed, exit 0, with no queue or transport test edited |
| After the merge with the integration branch (`f09cda52a7b`): `npm run typecheck` | exit 0 |
| After the merge: `channel-matrix`, `channel-queue`, `channel-transports`, `channel-conformance`, `channel`, `delivery`, `first-run-setup`, `cli-setup`, `import-closure`, `installer`, `channel-imessage`, `channel-teams`, `channel-webpush`, `channel-discord`, `channel-setup`, `cli-channel-setup`, `channel-link`, `channel-approval`, `cli-channel` | 19 files, 875 passed of 875, exit 0. `channel-conformance` holds 94 cases (10 name Matrix), `channel-queue` 53, `channel-transports` 101, `channel-matrix` 28 |
| Re-check fixes: `channel-matrix.vitest.ts` | 32 passed (was 28), exit 0. Mutations: admitting every qualifying invite fails the flood case, and counting a wrong code from a window room fails the window case |
| Re-check fixes: `channel-conformance`, `channel-queue`, `channel-transports` | 248 passed, exit 0 |
| Second merge (`ec47fb6dbfc`): golden help output | Regenerated; its diff is the two help lines that now name Matrix, nothing else |
| Integration rules, one test each, run alone | Reconcile, the dead-letter view, the queue resend refusal, the CLI resend prompt and the answered-first cancel: each fails with its rule undone and passes with it in place |
| After the second merge and the integration: `channel-matrix`, `channel-conformance`, `channel-queue`, `channel-transports`, `channel-setup`, `cli-channel-setup`, `channel-link`, `cli-channel`, `delivery`, `channel-approval`, `cli-golden-output` | 11 files, 551 passed of 551, exit 0, one fresh log. The same matrix file beside two other files stalled on the 500-event case before the reads moved ahead of the messages, and passed 212 of 212 after |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live check (OA-4).** Every case runs against a fake homeserver. The live room check waits for the operator's bot account and token.
2. **Encrypted rooms are refused, not served.** End-to-end encryption needs a crypto store and a library, an operator approval under OA-4. Whether common clients turn encryption on for a new direct chat by default is still UNKNOWN, and if they do the operator must turn it off when creating the chat.
3. **The retry window is a judgment, not a measured figure.** 10 minutes sits inside the shortest transaction id lifetime believed for Synapse (about 30 minutes in memory), which was not checked against its source. The queue's back-off reaches its fifth try after about 12.5 minutes, so a part uncertain on its first try ends `unknown` at the fifth rather than posting past the window.
4. **An entry in doubt ends `unknown`, which asks the operator to check the room.** That is the honest state for a part that may have landed; nothing finds the bot's own event by its transaction id to settle it yet.
5. **A drain that dies mid-send still ends the entry `unknown`.** That is the queue's own rule for a part marked `sending` at the next start, and it applies to every transport.
6. **Reactions are not answers.** Numbered replies cover answers; reaction support was UNKNOWN in the research and is out of scope.
7. **The 100-event sync time.** About 0.32 s on a quiet machine (one standalone run of 100 linked-room events through the whole pipeline), and 2.7 s inside the test runner while sibling builders loaded the disk. The in-suite bound is therefore 10 s, wide enough for a loaded machine and still tight enough to catch a pass that grows with the queue.

### Review fixes

The review found three P1 and four P2 findings, all fixed in this child: F1 invites, F2 the may-have-landed signal and the `unknown` end state, F3 the retry window and token fingerprint, F4 the gap read, F5 a 4xx without a Matrix code, F6 shared rooms and F7 the reply target. The queue change is two optional fields: `idempotentRetry` on the send error and `mayHaveLanded` on the entry, and the `channel-queue` and `channel-transports` suites pass unchanged, with no test edited, so every other channel behaves as before.

### Re-check fixes

The re-check found one P1 and four P2. R1: the invite list keeps one slot per inviter, a code admits one room and only when one direct chat alone qualifies, a room joined for the code is left if still unlinked when the code closes, and a wrong code from it never counts against the pending code. R2: a room whose count is unknown after a membership change is counted through `/joined_members` before its messages are read, and the sync filter lazy-loads members so a homeserver sends the summary. R3: an entry ended `unknown` because an earlier try may have landed stores `sentBeforeError: true`. R4: the records of uncertain tries carry their queue key and are swept once that entry ends or is gone, never while it is still queued. R5: the reconcile seam below. A volume case also found that the reply-target check listed the whole queue on every message; the list is now read only when a prompt or a reply target needs it.

### Second re-check fixes

The second re-check found that the R1 fix let a room joined for the code window guess without limit: it dropped a wrong six-digit code before the pairing step, so the guess counted toward nothing. Every wrong code now spends the pending code's own count, whichever room sends it, so five spend the code from any mix of rooms and no per-room lockout is written for them. The lock that follows is recorded once for the whole window in `channels/matrix/code-lockout.json`, so not even the right code pairs until its five minutes pass, and each room is told once rather than once per guess, so a flood of thousands of guesses queues one reply per room. A record whose time has passed is removed on the next read. A code that does match is still left to the path that can use it, so a linked room reads it as chat exactly as before. The builder case sends 2000 wrong codes, four from the room that won the window and 1996 from an already-linked room, so the fifth only spends the code if both rooms share one count; it then asserts the right code links nobody and the closed window leaves the room, and it fails on the code before this fix with the reviewer's symptom, `failures: 0` and the code still pending.

The second finding was an availability one: a crowd of direct chats made Matrix join nothing, and nothing said so. A crowded window now records who opened the qualifying chats in `channels/matrix/code-window.json`, and setup prints them while the code still lives, with the two ways past it: reject the other invites from the bot account and run setup again, or store the operator's own Matrix user id first. That id is the optional `<secret>-operator` value: once it is set, only a direct chat from that user can qualify, so a stranger's fresh invite can neither win the window nor crowd it. The fake homeserver also keeps idle connections for two minutes, as a homeserver does, so a sync after thousands of events never meets a socket it closed.

### Reconcile and dead-letter integration

The integration branch brought the reconcile pass and the dead-letter verbs, and each now reads the entry's own `mayHaveLanded` flag, never `error.sentBeforeError`. Reconcile never settles such an entry as not sent, because the try that may have landed went out under a key its lookup does not search. A queued prompt whose item was answered first, the one pass that ends a queued entry on its own, ends `unknown` instead of `failed` when the flag is set, and its run row reads `unknown`. The dead-letter view, in its `--json` form and its text line, carries the flag. `bots channel resend` names the part that may have landed before the typed yes, and `resendDeadLetter` refuses such an entry with `queue-may-have-landed` unless that confirmation was shown. The retention sweep already keeps every dead letter, so it needed no change. The volume case also stalled under parallel load: a member read made between two rooms met a socket the fake had closed while the first room's events were taken, and the batch was lost. Every read a sync needs is now made before any message is taken.

### Seams for the merge

- **Merged with the integration branch at `f09cda52a7b`.** Every list keeps every channel with Matrix last: the name list, the capability and descriptor rows, `CHANNEL_ACKNOWLEDGES`, `LISTEN_TRANSPORTS` and the usage lines, the setup tables, the conformance counts (60 cases, 37 undeclared, 23 declared at `f09cda52a7b`, and 60, 35 and 25 after the second merge, whose integration side held 55), the first-run offers (ten `no` replies) and the reference, where Matrix is section 14 and the failure table section 15. The missing `---` before the reference's Teams section came in with the integration branch and is left as it is.
- **The queue change** is two optional fields, `idempotentRetry` on `ChannelSendError` and `mayHaveLanded` on `QueueEntry`, and three branches in the drain's error handling. A sibling that edits `channel-queue.ts` (reconcile and dead letter) meets it in the same `else if` chain: an entry with `mayHaveLanded` must end `unknown`, never `failed` or dead-lettered as not sent.
- **Before the merge, sibling 007 (Discord)** edited the same lists. Expected conflicts, each a one-line union: the name list in `channel.ts` (both append), the capability and descriptor rows, `CHANNEL_ACKNOWLEDGES` in `delivery.ts`, `LISTEN_TRANSPORTS` and the two usage lines in `bots.cjs`, `createProbe`, `channelSteps`, `probeFailureLine` and `removalLines` in `channel-setup.ts`, the conformance counts (35 cases, 23 undeclared, 12 declared here; each sibling adds its own), `CONFORMANCE_*` tables and the fake platform in `channel-support.ts`, the chat-transport lists in `channel-conformance.vitest.ts`, the one-list string, tier map and interval list in `channel.vitest.ts`, the channel-offer count in `first-run-setup.vitest.ts` (six `no` replies here, seven with both), the `channel:` rows in `cli-setup.vitest.ts` and `INSTALL-GUIDE.md`, `LISTENER_ENTRIES` in `import-closure.vitest.ts`, and the section numbers of `messaging-channels.md` (Matrix is section 9 here and the failure table section 10).
- **The degradation ladder** brought a thread model to the descriptor. Matrix declares `none`, since this build sends plain text and threads nothing; `matrix-html` and `m.thread` are left for later.
- **The reconcile hook.** Resending a Matrix `unknown` entry is safe only under the same queue key and inside the 10-minute window of its first uncertain try, under the same token. Past the window, under a new token or under a new key, `put` refuses it or the homeserver posts it again, so reconcile and `channel resend` treat a `mayHaveLanded` entry as one that may have landed, as the integration above wires.
<!-- /ANCHOR:limitations -->
