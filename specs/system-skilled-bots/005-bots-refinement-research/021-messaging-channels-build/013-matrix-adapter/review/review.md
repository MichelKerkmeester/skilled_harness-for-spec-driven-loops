---
title: "Review: 013-matrix-adapter"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "013-matrix-adapter review"
importance_tier: "normal"
contextType: "general"
---
# Review: 013-matrix-adapter

Reviewed `git diff 8a897d1341d..HEAD` (one commit, `b418cec82b1`) in the build worktree `711-r021-013`. The diff is read as security and delivery work, with at-most-once delivery treated as a hard rule. Paths below are relative to `.skilled/skills/system-skilled-bots/runtime/` unless they start with `.skilled/`.

## Findings

| id | severity | file:line | what is wrong | why it matters | suggested fix |
| --- | --- | --- | --- | --- | --- |
| F1 | P1 | `lib/channel-matrix.ts:945-953` (and the "Rooms" row of `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md`, sheet step 4 in `assets/channels/matrix.md`) | Every invite in `rooms.invite` is joined. Nothing checks who sent it or whether a link code is pending, and this already happens on the first sync. The probe confirmed it: a stranger's invite was joined, and the stranger's `hi` queued M11 into the stranger's room. | Any user on the federation who knows the bot's user id can pull the bot into any room, a large public one included. The bot then queues M11 for every message from every member, through the same account and the same homeserver rate limit as the operator's prompts, so the operator's sends get 429s. It posts the encryption refusal into strangers' encrypted rooms. Anyone in those rooms can send wrong codes: `pairChat` counts failures per channel (`lib/channel-link.ts:678`), so those codes burn and cancel the operator's pending link code during setup. A burst of invites also runs one join after another, each with a 30 s timeout, inside the sync loop, which stalls inbound handling. | Do not auto-join by default. Join only an invite whose inviter (the `sender` of the `m.room.member` invite event in `invite_state`) is the `senderId` of an existing Matrix link, or an invite that arrives while a link code is pending. Optionally, an operator-set allow-list of user ids can also qualify. Ignore or `/leave` every other invite without replying. Add a test: a stranger's invite makes no `POST .../join`, and the linked user's invite does. Update the reference row and the sheet. |
| F2 | P1 | `lib/channel-matrix.ts:1002-1022` (classification) with `lib/channel-queue.ts:1186-1192` (last-attempt rule) and `.skilled/bin/bots.cjs:2111` (`afterFailed`) | An uncertain send is reported as `retryable: true, sentBeforeError: false`. That tells the queue nothing landed. So (a) after the fifth uncertain try the entry ends `failed`, and (b) when a retry after an uncertain try meets a definite refusal (403, or 401 after a token change), the entry also ends `failed` with `sentBeforeError: false`. The probe reproduced both while the fake homeserver held the event: (a) `failed`, 5 attempts, `server-error`, `sentBeforeError:false`; (b) `failed`, `rejected 403`, `sentBeforeError:false`. The stored message still says "the same transaction id makes the retry safe" although no retry will happen. | `failed` claims the message did not go out, which invites a resend by the operator. That breaks at-most-once for a message the room may already hold. For a prompt, `afterFailed` also removes its approval-index entry, so a prompt that did land can no longer be answered from Matrix: the typed `2` falls through as chat and gets `BOT_UNKNOWN_REPLY`. The root cause is the adapter's classification. The queue's rule is right for its contract, where retryable means provably not landed, and Matrix is the one transport that puts "may have landed" under that flag. | Give the queue an explicit signal instead of `sentBeforeError: false`, for example `sentBeforeError: true` plus `idempotentRetry: true`. The queue then retries such an entry while attempts remain and ends it `unknown`, never `failed`, when attempts run out or when a later try meets any non-success. The queue's owner has to accept this, because the change touches `channel-queue.ts`. If the coordinator defers it, record that in a decision record. The README limitation note alone is not enough under the at-most-once rule. Add a test for each of (a) and (b). |
| F3 | P1 | `lib/channel-matrix.ts:1012`, `:1019`, `:1110` (an uncertain outcome is always "retry safe") | Whether the retry is safe depends on the homeserver still remembering the transaction id, and nothing bounds that. The queue's 13 minutes of back-off is a minimum, not a maximum. `nextAttemptAt` is wall-clock, and the drain runs only while the host is awake. A laptop that sleeps right after a timed-out send retries hours or days later. A 429 `retry_after_ms` is honoured without a cap. The spec scopes transaction ids to the device, and earlier versions to the access token, so a retry after the operator replaces the token is a new scope. Synapse's in-memory cache is about 30 minutes, and its persisted mapping is believed to last about 24 hours. Other homeservers differ. These figures are inference, not checked here: Synapse's `rest/client/transactions.py` and its cleanup of `event_txn_id_device_id` would confirm them. | A late or new-token retry of a part that did land posts it a second time, with no human involved. The queue's "survives sleep" design makes that path ordinary rather than exotic. | Keep a small per-part record in `channels/matrix/` (txnId, time of the first uncertain try, fingerprint of the token). Before re-PUTting a part whose first uncertain try is older than a conservative window (well inside 30 minutes), or which was made under a different token, do not PUT blind. Either find the bot's own event by `unsigned.transaction_id` in the room's recent `/messages` and record it as landed, or return `sentBeforeError: true` so the entry ends `unknown`. Test it with a fake that forgets ids. |
| F4 | P2 | `lib/channel-matrix.ts:966` | A `limited: true` timeline is only logged, so every event in the gap is dropped. That can include a typed answer or a start command, and the sender is not told. Nothing is processed twice, so at-most-once holds. Reach: more than 100 events in one room between two syncs, for example after a long listener outage in a busy room. | An answer the person believes they sent never registers, and they hear nothing. | Backfill with `GET /rooms/{id}/messages?dir=b&from=<prev_batch>` until a seen record is met (cap the pages), then run the events oldest first. Alternatively, queue one line to a linked room saying messages may have been missed. |
| F5 | P2 | `lib/channel-matrix.ts:1020-1022` | Every non-429 4xx is a final refusal with `sentBeforeError: false`, including a body with no Matrix `errcode` (a proxy page, a 408, a 404 from a misrouted path). | Only a Matrix error that proves nothing was stored (`M_FORBIDDEN`, `M_UNKNOWN_TOKEN`, `M_MISSING_TOKEN`, `M_TOO_LARGE`, `M_BAD_JSON`, `M_NOT_JSON`) is a definite refusal. An unknown 4xx from an intermediary is not proof, and `failed` invites a resend, the same harm as F2 with narrower reach. | Treat a 4xx as definite only when it carries a known Matrix `errcode`. Treat any other 4xx as uncertain, which is safe to repeat under the same id once F2 and F3 are fixed. |
| F6 | P2 | `lib/channel.ts:306`, `lib/channel-matrix.ts:848` | `groupKnown: false` and `isGroup: false` for every room, so a linked room that later gains members gets prompts, prompt contents and run replies in front of them, and the M16 rule (no approvals in a group) never fires. A stranger cannot answer, which is verified, but they can read. | The prompt contents are exposed to people the operator did not link. This is documented as a design choice, so the severity is low. | Read `summary["m.joined_member_count"]` from the sync (or `/joined_members` before a prompt send) and treat a room with more than two joined members as a group. |
| F7 | P2 | `lib/channel-matrix.ts:890` | A reply's `m.in_reply_to` target is used only to strip the quoted fallback. A `2` sent as a reply to an old, already-answered prompt answers whichever single prompt is pending now. | The person may answer a prompt other than the one they replied to. The shared answer path behaves the same way on other channels, but Matrix carries the target, so it can tell. | When `m.in_reply_to.event_id` is present and is not a platform message id of the candidate prompt's delivered entry, reply with the existing "which prompt" line instead of answering. |

## Builder's open items, rated

- **An uncertain send ends `failed` after the fifth try.** This is a real defect, rated P1 (F2). The trigger is the queue's last-attempt rule, but the wrong input is the adapter's: it reports `sentBeforeError: false` for an outcome it knows may have landed. The fix needs a flag both sides honour, and the end state should be `unknown`. The same defect covers a definite refusal on a retry after an uncertain try, which the builder did not list.
- **A very late retry under the same txnId after the homeserver forgot it.** This is real, rated P1 (F3). Host sleep, an uncapped 429 wait and a token change each reach it without anything exotic. Bound it in the adapter.
- **A drain dying mid-send ends the entry `unknown`.** This is correct under at-most-once, so it is not a finding. Matrix could resume such a send safely only within the same window F3 needs.

## What I verified and how

- **Tests.** I ran channel-matrix plus 18 neighbouring files, with a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME` that I deleted afterwards: `channel-matrix`, `channel-approval`, `channel-conformance`, `channel-link`, `channel-ntfy`, `channel-queue`, `channel-setup`, `channel-transports`, `channel`, `cli-channel-setup`, `cli-channel`, `cli-setup`, `delivery`, `first-run-setup`, `import-closure`, `installer`, `listener-credentials`, `setup-bootstrap`, `setup-steps`. Result: 19 files passed, 732 tests passed, exit 0, in 644 s on a loaded machine. The builder did not list its 18 files, so my set is my own pick and its count differs from the builder's 806. I did not run the whole suite, which happens on the integration branch.
- **Type check.** `npm run typecheck` exited 0.
- **Probe.** A tsx script in the scratchpad ran against a local fake homeserver on 127.0.0.1, with a fake token and a throwaway state root and HOME that were deleted afterwards. No real Matrix server or token was used. It confirmed F2(a): `failed`, 5 attempts, `sentBeforeError:false`, while the homeserver held the event. It confirmed F2(b): `failed`, `rejected 403`, while the homeserver held the event. It confirmed F1: a stranger's invite produced a join, and their message queued M11 into their room.
- **Answers.** `parseReply` (`lib/channel-approval.ts:774`) accepts only `^[0-9]+$` after trim, so `1st`, `1.5`, Unicode digits and leading-zero numbers do not answer. Only `body` is read and `formatted_body` is ignored, so a mismatch cannot inject anything beyond what the sender typed. A quoted reply fallback is stripped only when `m.in_reply_to` is present. `m.replace` edits are seen and skipped, redactions and reactions are passed over, `m.notice` is passed over, and the bot's own events are skipped by `whoami`'s user id. The sender is the event's homeserver-verified `sender`, never a display name. The link binds room and sender (`resolveLink`), a second person in a linked room is dropped silently (tested), and an unlinked sender gets M11 (tested). The `delivered` filter limits a typed answer to prompts delivered to that same room, so a linked user cannot answer from another room. The answer runs through `answerRefusal` (tier), `answerItem` (roster) and the per-item lock. A start runs through `mayStartFromChat(..., 'start')` before the one `enqueueFromCheckout` (IO-02).
- **Encryption.** `encryptionOf` runs before any PUT for text and edit alike, from the marker or else `GET state/m.room.encryption`. Only the exact refusal text passes, and the refusal is claimed once per room with an `O_EXCL` marker. Encryption state is scanned before the timeline in each batch. Both encrypted tests pass.
- **Sync position.** The position is written only after the whole batch (`writeSyncToken` after the room loop). A throw returns before the write, and seen records dedupe the batch when it is fetched again. The first sync skips history. A missing or corrupt `sync.json` reads as a first sync, which skips events rather than replaying them. A 429 waits at least the named wait, and a 401 stops the loop with one needs-you item.
- **Token.** The token is read from the vault on each call and sent only in `authorization: Bearer`. It never appears in a URL, `sync.json`, a marker or a queue entry. `redirect: 'manual'`, plain http only to `127.0.0.1` or `[::1]`, and an address with a user, query or fragment is refused. Every detail goes through `redactToken`, and a test asserts the token is absent from URLs and errors.
- **Health record.** Listener health comes from the shared listen lease in `listenVerb` (`.skilled/bin/bots.cjs:2206`), which the new `LISTEN_TRANSPORTS.matrix` row uses like the other listeners. Probe-before-listen and the rejection exit are shared too.
- **Single list and conformance.** `matrix` is appended to `CHANNEL_NAMES`, with one capability row, one descriptor (tier a), `CHANNEL_ACKNOWLEDGES` and the listen row. The conformance driver covers 35 cases, and Matrix was added to IO-02, IO-14, IO-19, IO-20 and IO-38.
- **Comment hygiene.** A grep of the added `.ts` and `.cjs` lines for spec paths, packet or phase numbers and REQ, AC, T, CHK or ADR ids found no match. The worktree status was clean before this file was written.

## Re-check after 65079962d66 and the merge e63b8ec675b

I re-read the fix diff (`b418cec82b1..65079962d66`) and the merge of the integration head `f09cda52a7b`. Then I probed the fixes against a local fake homeserver on 127.0.0.1, with a fake token and a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME` under my scratchpad. No real Matrix server or token was used.

### Status of the first-round findings

| id | status | evidence |
| --- | --- | --- |
| F1 | Partly fixed, residual open as R1 | With no code waiting, a stranger's invite is not joined, and neither is an invite whose stripped state shows a third person (probe). A room that turns out crowded after joining is left once `joined_members` reads more than two (builder test). A linked person's invite is joined. The open door is the code window, R1 below. |
| F2 | Fixed | The probe ended the five-try entry `unknown` with `mayHaveLanded: true`, and the uncertain-then-403 entry `unknown`, never `failed`. Prompts stay in the answer index (builder test). |
| F3 | Fixed | A retry 11 minutes after the first uncertain try made no PUT and ended `unknown` with `retry-window-passed`. A retry under a replaced token made no PUT and ended `unknown` with `token-changed`. The four `uncertain/*.json` records hold neither token, and the only state file that holds a token is the vault's own `secrets/matrix.value`. |
| F4 | Fixed | A limited sync in a linked room reads the gap back through `/messages` (`dir=b`, from `prev_batch` to the saved `since`, at most 5 pages). A read that may heal fails the sync, so the position does not move. A gap it cannot close queues one notice, keyed by the gap token. Checked by code read and the builder's test. |
| F5 | Fixed | A 404 with an HTML body is `unconfirmed-refusal`, `sentBeforeError: true`, `idempotentRetry: true` (probe). Only the six Matrix codes that prove nothing was stored are final. |
| F6 | Partly fixed, residual open as R2 | A send into a room of three is refused `room-shared`, and a sync carrying `summary` with three members passes the room over. Inbound reading still has the gap described in R2. |
| F7 | Fixed | A typed choice that replies to a prompt answers only that prompt. A reply to a closed prompt gets `MATRIX_REPLY_TARGET_REPLY` and leaves the other open prompt untouched (builder test, which I ran). |

### New findings

| id | severity | file:line | what is wrong | why it matters | suggested fix |
| --- | --- | --- | --- | --- | --- |
| R1 | P1 | `lib/channel-matrix.ts` `mayJoin`, `writePendingInvites` (newest 20 kept) | Inside the code window, a direct invite from anyone is admitted, and the 20-slot buffer keeps the newest invites regardless of who sent them. The stranger cannot grow the buffer, but can fill it. The probe ran this sequence: the operator's direct invite, then 25 direct invites from one stranger, then `startLink`. Result: buffer 20, the operator's invite evicted and never joined, and all 20 of the stranger's rooms joined. | Anyone who knows the bot's id can keep a rolling set of direct invites open, so the moment setup issues a code the bot joins up to 20 of their rooms and not the operator's. Wrong codes from those rooms count against the one pending code (`PendingCode.failures` counts every chat of the channel), so five of them cancel it. The joined rooms stay joined after the window and get M11 on every message, which is the harm F1 named. | Key the buffer by inviter, so one user id holds at most one slot and cannot evict others. Within the window, join only when exactly one direct invite qualifies, and join none (logging the inviter ids) when several do. A stronger alternative is to take the operator's Matrix id at setup and admit only that inviter. Leave every room joined under the window that is not linked when the code is used or expires. Test the flood case. |
| R2 | P2 | `lib/channel-matrix.ts` `handleEvent` (`members !== null && members > 2`) and `SYNC_FILTER` | A membership change without a `summary` forgets the room's count, and `handleEvent` reads a null count as "may read". The probe sent a linked room a batch holding a third person's `m.room.member` join and then ada's message, with no summary. The message was taken (`events 2, emitted 1`, a reply queued) and the count stayed null. The send gate still refuses the reply. The filter sets no `lazy_load_members`, and I infer that Synapse sends `summary` only when lazy-loading is on (not checked against Synapse's source). If that holds, this is the common path on a real server, not the edge. | "Neither read nor sent to" is not held on the read side. The linked person's message in a room that just gained a member can start a run or answer a prompt delivered there earlier. | Add `"state": {"lazy_load_members": true}` to the room filter. When a batch changes a room's membership and carries no summary, read `joined_members` before handling that room's events (`syncOnce` is async), and treat an unknown count as shared. |
| R3 | P2 | `lib/channel-queue.ts` the `else if (entry.mayHaveLanded === true)` branch | An entry ended `unknown` through `mayHaveLanded` keeps the last try's error as stored. After an uncertain try and then a 403 (probe), the entry reads `state: unknown, error: rejected, sentBeforeError: false`. | The state is right today, but the stored error says nothing landed. Any later code that keys on `error.sentBeforeError` instead of `state` or `mayHaveLanded` will read the entry as safe to resend. That is the main trap for the reconcile and dead-letter child. | In that branch, set the stored error to the uncertain one (for example kind `part-uncertain` with `sentBeforeError: true`), or keep the first uncertain error beside it. |
| R4 | P2 | `lib/channel-matrix.ts` `recordUncertainTry` and `clearUncertainTry` | A record is cleared only when its part lands. An entry that ends `unknown` leaves its `uncertain/<hash>.json` forever, and `sweepChannelState` does not walk `channels/matrix/`. | The folder grows slowly, without bound. This is safe, because a stale record only blocks a later resend under the same key. | Sweep records older than the window plus a margin together with the channel sweep. |
| R5 | P2 | `implementation-summary.md:168` | The seam note still says reconcile "could use Matrix's idempotent send to resolve an `unknown` entry by sending it again". After 10 minutes, `put` refuses exactly that, and a resend under a new key gets a new txnId with no dedupe. | Whoever builds reconcile will act on this line. | Replace it with: resending a Matrix `unknown` entry is safe only under the same key and inside the window, and is otherwise refused. |

### Merge check

- **The one list.** `CHANNEL_NAMES` is terminal, telegram, slack, signal, whatsapp, ntfy, discord, teams, webpush, imessage, sms, matrix. `CAPABILITY_MATRIX`, `CHANNEL_DESCRIPTORS`, `CHANNEL_ACKNOWLEDGES` (plus desktop), `LISTEN_TRANSPORTS` and both usage lines in `bots.cjs` each hold all twelve where they apply. `channel-setup.ts` branches on all eleven non-terminal channels. No conflict markers are left in the merged files.
- **Conformance 60/37/23.** This is correct. Twelve channels times five operations is 60. The declared operations add up to 23 in both `lib/channel.ts` and the test copy in `channel-support.ts` (1+3+3+1+1+2+3+3+2+1+1+2), which leaves 37 undeclared.
- **Other channels.** `idempotentRetry` is spread only when it is true, and `mayHaveLanded` is set only when `sentBeforeError` and `idempotentRetry` are both set. With a stub telegram transport, an exhausted retryable error still ends `failed`, and a `sentBeforeError` error still ends `unknown`. Neither file gains a `mayHaveLanded` key, and the stored error keeps its five fields.

### Note for the reconcile and dead-letter child (not yet merged)

- **The terminal state is right.** A Matrix entry that may have landed ends `state: unknown`, and that should be the key.
- **A queued entry can already carry the flag.** While it is being retried, the entry is `queued` with `mayHaveLanded: true`. A dead-letter or age-out pass over `queued` entries must check that flag and end the entry `unknown`, never `failed` or resendable.
- **The stored error can say the opposite (R3).** On an `unknown` entry, `error.sentBeforeError` may be `false`, so the child must never decide on that field.
- **Copying an entry can lose the flag.** The flag lives on the entry, not on the error. Code that copies an entry field by field, for example into a dead-letter folder, must carry `mayHaveLanded`.
- **A resend cannot rely on the transaction id (R5).** It is not idempotent once 10 minutes have passed or under a new key.
- **The ordering is easy.** All of the new queue logic sits in one `else if` chain that the child edits anyway.

### What I ran

- **Tests.** I ran `channel-matrix`, `channel-conformance`, `channel-queue`, `channel-transports`, `channel-setup`, `cli-channel-setup`, `channel-link`, `first-run-setup` and `cli-setup` with a throwaway state root and HOME. Result: 9 files passed, 481 tests passed, exit 0, in 398 s. I did not run the whole suite, which happens on the integration branch.
- **Type check.** `npm run typecheck` exited 0.
- **Probe.** A tsx script ran against the fake homeserver, as described at the top of this section. It covered F2, F3, F5, the other-channel stub, the F1 flood and window, and the F6 no-summary path. Its output is quoted in the tables above.
- **Comment hygiene.** The added comment lines of the fix commit carry no spec paths or ids.

## Second re-check: 4dd1bb6dbd0, 0089b8e1e4c and 11fe23963bb

I left the code untouched. Mutations ran on a copy under my scratchpad, with the runtime's `node_modules` symlinked in. Probes ran against a local fake homeserver, with a fake token and a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME`.

### Status of the first re-check's findings

| id | status | evidence |
| --- | --- | --- |
| R1 | Fixed as asked, but the fix opens N1 below | Each inviter now holds one slot, a flood of one stranger's invites plus the operator's invite joins nothing, and a window room still unlinked when its code closes is left (builder tests). Mutations: making a lone qualifier unnecessary fails the flood test (M8). Removing the slot rule in the loop alone does not fail it (M7), because `writePendingInvites` dedupes as well. Removing both fails it (M7b). Undoing the wrong-code rule fails the window test (M9). |
| R2 | Fixed | When the count is unknown, the room is counted through `/joined_members` before its messages are read, and the filter now sets `lazy_load_members`. Undoing the count-first block fails "counts the members before reading" (M10). |
| R3 | Fixed | The `mayHaveLanded` branch stores `sentBeforeError: true`. Removing that line fails the uncertain-then-refused Matrix test (M6). |
| R4 | Fixed | `sweepMatrixUncertainTries` removes a record once its entry is delivered, failed, unknown or gone. A record without a key goes after 24 hours, and a queued entry's record is kept (builder test). |
| R5 | Fixed | `implementation-summary.md` now says resending is safe only under the same key, inside the window and under the same token. |

### The mayHaveLanded rules

Each rule's test fails with that rule undone. These mutation runs were on the copy, each test run alone.

| rule | mutation | result |
| --- | --- | --- |
| Reconcile never settles a flagged entry as not sent | the guard made `false` (M1) | "reconcile never settles as not sent..." failed |
| The dead-letter view reads the entry's flag | the flag read from `error.sentBeforeError` instead (M2) | "the dead-letter view carries..." failed |
| The queue refuses an unconfirmed resend (`queue-may-have-landed`) | the refusal made `false` (M3) | "refuses to resend an entry that may have landed..." failed |
| `channel resend` names the doubt before the yes | `doubted = false` (M4) | "resend of an entry that may have landed says so..." failed |
| Answered-first cancel ends a flagged entry `unknown` | `landed = false` (M5) | "escalation: a queued prompt whose earlier try may have landed..." failed |

One write outside these rules can still end an `unknown` entry `failed`: `failDeliveredEntry`, which accepts `unknown`. Only a platform's own failure report calls it, and Matrix never sends one, so it is not a finding here.

### The stall fix and ordering

`syncOnce` now makes every read a batch needs first: summary or member count, gap backfill, and `/joined_members` for rooms with an unknown count. Only then does it handle any message. Rooms are handled in the same `Object.entries` order as before, and events within a room in the same `gap` then `timeline` order. Encryption marks still come before each room's messages, and a gap notice is still queued ahead of that room's replies, keyed by its gap token. The one change is that a failed read now stops the batch before any room's events are taken, where before it stopped after earlier rooms had been taken. The position is not saved in either case, and seen records already made a refetch harmless. The ordering semantics are unchanged.

### New findings

| id | severity | file:line | what is wrong | why it matters | suggested fix |
| --- | --- | --- | --- | --- | --- |
| N1 | P0 | `lib/channel-matrix.ts` `takeEvent`, the block starting `if (windowRoom(event.chatId) && /^[0-9]{6}$/.test(...))` | In a room joined for the code window, a wrong six-digit code is dropped before `pairChat`, so it counts toward neither the code's 5-failure limit nor the per-chat lockout. The right code still pairs. Probe: a stranger's direct invite was pending when the code was issued (the operator follows setup's own order, code first, then the direct chat). The stranger's room won the window and was joined. 2000 wrong codes from it left `failures: 0`, no lockout and the code pending. Then the right code linked `@mallory:evil` as actor `ada`, the roster owner. | Before this fix, 5 wrong codes deleted the code, so guessing it was hopeless. Now the only bound is how fast the bot takes events: 5 to 17 ms per event on this machine, which is about 18,000 to 60,000 guesses in one 5-minute code, or roughly 2 to 6 percent against a 6-digit code. The stranger keeps a fresh invite pending and gets that chance on every setup run. Success gives a stranger the owner's chat powers: starting runs and answering approvals. The odds depend on homeserver delivery rates I could not measure, so they may be lower in practice, but impact and reach are both real. | Count wrong codes from a window room against a cap of its own (for example 3), then leave the room and close the window without spending the operator's code. Better still, take the operator's Matrix user id at setup and admit only that inviter, and pair only that sender, in the window. That also closes N2. Add a test: N wrong codes from a window room, then the right one, does not link. |
| N2 | P2 | `lib/channel-matrix.ts` the `qualifying.length > 1` branch | One stranger's fresh direct invite, sent alongside the operator's, makes the window join nothing. Renewing it every few minutes keeps that true. The log names both inviters, but nothing lets the operator choose. | Matrix onboarding can be blocked by anyone who knows the bot's id. This is an availability problem, not a privilege one. | The same operator-id rule as N1, or a setup prompt that picks one of the logged inviters. |

### Conformance count

The branch has 12 channels, not 13, and Matrix is one of them. `CHANNEL_NAMES` is terminal, telegram, slack, signal, whatsapp, ntfy, discord, teams, webpush, imessage, sms, matrix. Every name, Matrix included, has a row in `CAPABILITY_MATRIX` and in the test copy in `channel-support.ts`, and `conformanceCases()` walks `CHANNEL_NAMES` times 5 operations, which gives 60. Declared, cell by cell (sendText, buttons, edit, react, file):

- terminal 1
- telegram 4 (sendText, buttons, edit, file)
- slack 4 (same)
- signal 1
- whatsapp 1
- ntfy 2
- discord 3
- teams 3
- webpush 2
- imessage 1
- sms 1
- matrix 2 (sendText, edit)

That makes 25 declared and 35 undeclared. The lib matrix and the test copy agree. The 23 of the first re-check became 25 because the degradation ladder (merged in 0089b8e1e4c) gave telegram and slack `file`. The builder's 60/25 is right, and so is the test's 60/35/25.

The next merge: the integration head `64c90ea1a66` has email as its twelfth name and expects 60/35/25, with the same eleven shared rows plus email 2. Once merged, the branch should read 13 names and `13 x 5 = 65` cases. Declared is 23 shared + email 2 + matrix 2 = 27, leaving 38 undeclared. Check that all 13 names are in `CHANNEL_NAMES`, both capability tables and `LISTEN_TRANSPORTS`, that the test expects 65/38/27, and that the declared cells add up the same in the lib and in `channel-support.ts`.

### Merge 0089b8e1e4c

No conflict markers are left. `LISTEN_TRANSPORTS` holds no duplicate rows. The golden fixture's two help lines name Matrix (`tests/fixtures/golden/cli-plain-output.txt:161` and `:189`).

### What I ran

- **Tests.** `channel-matrix`, `channel-conformance`, `channel-queue`, `channel-transports` and `cli-channel` in the worktree, with a throwaway state root and HOME: 5 files passed, 380 tests passed, exit 0.
- **Type check.** `npm run typecheck` exited 0.
- **Mutations.** M1 to M10 and M7b ran on the scratch copy, as listed above.
- **Probe N1.** Run against the fake homeserver. At 2000 guesses the follow-up sync failed because the fake closed an idle socket, a fake-side artifact. A 20-guess run linked the stranger as `ada`, with `failures: 0`.
- **Comment hygiene.** The added comment lines of both fix commits carry no spec paths or ids.

COUNTS p0=1 p1=0
