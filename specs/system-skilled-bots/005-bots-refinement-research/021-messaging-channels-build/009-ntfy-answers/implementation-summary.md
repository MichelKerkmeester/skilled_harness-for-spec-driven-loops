---
title: "Implementation Summary: Phase 9: ntfy-answers"
description: "An ntfy prompt notice now carries up to three answer buttons. Each posts the item, the choice and a single-use HMAC token to a write-only reply topic, which the listener reads over one outbound stream, so no notification carries a credential and no token answers twice."
trigger_phrases:
  - "ntfy answers implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/009-ntfy-answers"
    last_updated_at: "2026-12-13T06:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Closed the two re-check findings"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-ntfy.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/delivery.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-009"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Which side sends an ntfy http action, the phone or the server? Still unknown; the design holds either way because the token, not the sender, is checked."
    answered_questions:
      - "How is the reply topic bound to a roster actor? On the host, by bots channel link ntfy, which checks the roster itself; no code travels back through a write-only topic."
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
| **Spec Folder** | 009-ntfy-answers |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base commit** | `4507185e285` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

An ntfy prompt notice can now be answered from the phone, and nothing in the notification can be reused.

`bots channel link ntfy [--as <name>] [--secret <name>]` runs on the host. It checks the actor against the roster, makes the reply topic (`skilled-reply-` and 128 random bits) and the answer key (256 random bits) once, keeps them in the vault as `ntfy-reply` and `ntfy-answer-key`, and writes one link record `ntfy:<reply topic>` naming the actor. It prints the reply topic and the two `ntfy access` lines the operator runs on the server: everyone write-only, the bot's user read. No code is minted, because nothing can carry one back through a write-only topic.

Until that link exists, ntfy behaves exactly as phase 8 left it: delivery queues one title line and no item, and the chat beside it holds the prompt. Once linked, delivery queues ntfy a prompt with its item, the approval index admits the ntfy topic as a holder, and the transport draws one `http` button per choice, at most three, labelled as a chat draws them. Each button posts `<item id>:<choice>:<token>` to `<server>/<reply topic>` with `Firebase: no` and no other header. The token is an HMAC-SHA256 under the answer key over a purpose label, a 128-bit nonce, the item and the choice. The open tokens sit in `channels/ntfy/answers.json`, keyed by nonce and bound to the item, the choice and the notice topic, and expire with the item. The title gains `: needs your decision`, and a prompt with more than three choices keeps the deep link for the rest.

The listener, given a checkout, holds one outbound JSON stream on the reply topic with the bot's own token, after one anonymous read the server must refuse. Each press is checked in order: the body's shape, the HMAC in constant time, the token still open in the store, the reply topic still linked, then `answerFromChat` with the linked actor, which runs the tier check, the roster check and the per-item lock. Only a recorded answer burns the token, with every other token of its item, so a refused press spends nothing and a replay finds no token. A press that fails the shape or the HMAC check writes nothing, nothing counts guesses and nothing locks out, and refusals are logged by reason alone at most 20 a minute. The id of the last message taken is kept in `channels/ntfy/reply-cursor.json`, so a dropped or silent stream reopens from it after a wait that starts at one second and doubles to a minute, and a press made while it was down is read then.

The HMAC issue and verify moved into `channel-approval.ts` with the purpose label, and web push now calls them with its old label `webpush-answer`, so web push tokens are byte for byte what they were and the two channels share one token design.

### Review fixes

The review in `review/review.md` found one P1 and six P2 issues. All seven are fixed in a second commit, and the two P2 issues its re-check found in a third:

- **The stream position is written only after a verified press (F1).** The reader keeps the id of the last message in memory and saves `reply-cursor.json` only after a press whose token verified. A forged or malformed post moves the position in memory and writes nothing, and after a restart it is reread at the cost of the HMAC check alone. The `forged` and `malformed` cases assert that the saved file is byte for byte unchanged, and the `drop` case asserts that it names the verified press, not the stranger's post before it.
- **A refused press is answered (F2).** A press clears its notification from the phone, so a press that verified but was refused by the roster, the tier, the lock or an expired item gets a short notice on the notice topic, `Answer to <item id> not taken: <reason>`, with the deep link and no token or question.
- **No push gateway sees a notice (F3).** The notice post carries `Firebase: no`, as each button's post already did.
- **The actor is in the token (F4).** The HMAC covers the actor the reply topic was linked to when the notice went out, so after a relink to someone else the old buttons refuse `ntfy-token-forged`. The shared helpers take the actor as an optional last argument, and with none the HMAC input is what it was, so web push tokens are unchanged: a probe against the old formula matched 400 of 400.
- **Stream edges (F5).** A line over 64 KB is skipped and logged once, and the stream reads on. The reconnect wait drops back to one second only after a stream stayed open for 30 seconds, not on any HTTP 200.
- **The link changes no config (F6).** `bots channel link ntfy` refuses `ntfy-not-set-up` when setup never ran and `secret-name-mismatch` when `--secret` names another vault name than the channel reads its token from. It never writes the channel config.
- **A guess costs no file I/O (N1, from the re-check).** Binding the actor had put a links read in front of the HMAC check. The listener now holds the linked actor in memory, reading it when a stream opens, once a minute while it stays open, when it sends a prompt and after a verified press, and a verified press is refused `channel-unlinked` when the link names someone else by then. The `forged` case counts every file call under the state root during a flood of 18 well-shaped guesses and expects none.
- **Refusal notices are bounded and never block the reader (N2, from the re-check).** At most one notice per item a minute and five a minute in all, sent beside the reader without being awaited. The `roster` case pins that a second refused press of the item sends no second notice, and a new case pins that a press after a stalled notice post is answered inside the post's timeout.
- **Linked means ready (F7).** `replyPathState` in `channel-approval.ts` reports a reply path as ready only when the vault still holds the reply topic the link names and a usable answer key. A link that lost either holds no prompt, is sent notices only, and `bots channel list` prints `answers ntfy off: <reason>; link again with bots channel link ntfy`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-ntfy.ts` | Modified | Buttons on a prompt notice, the token store, the reply-topic reader, the cursor and `linkNtfyReplyTopic` |
| `runtime/lib/channel-approval.ts` | Modified | `issueAnswerToken` and `verifyAnswerToken` with a purpose label, `REPLY_PATH_CHANNELS`, and the holder and notify-only rules for a channel answered through a linked reply path |
| `runtime/lib/channel-webpush.ts` | Modified | Its two token helpers call the shared ones with its own label; no behavior change |
| `runtime/lib/channel.ts` | Modified | ntfy declares `buttons` |
| `runtime/lib/delivery.ts` | Modified | The notify-only test asks `chatOnlyNotifies`, so an unlinked ntfy topic still gets one title line and a linked one gets the prompt |
| `.skilled/bin/bots.cjs` | Modified | `channel link ntfy` links the reply topic with no code; `channel send ntfy` names the reply topic in its refusal; `channel list` reports a linked reply path that cannot answer |
| `runtime/tests/channel-ntfy.vitest.ts` | Modified | A fake reply topic that streams; the notice, answer, replay, forged and lapsed, roster, malformed, store failure, readable reply topic and drop cases |
| `runtime/tests/channel-approval.vitest.ts` | Modified | The token case and three holder cases; one assertion now pins an unlinked ntfy chat |
| `runtime/tests/installer.vitest.ts` | Modified | `listen:ntfy` installs as a kept-alive job under launchd and systemd |
| `runtime/tests/cli-channel-setup.vitest.ts` | Modified | The link with no roster, the link that prints the reply topic, and the send refusal |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | ntfy buttons is a declared conformance case |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 8 "The reply topic", the tier table and the escalation note |
| `assets/channels/ntfy.md`, `runtime/lib/README.md` | Modified | The setup sheet's answer step and vault names, and the module row with its imports |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was brought to the integration head `4507185e285` by fast-forward, which was already in place. The affected test files ran first on that base. The shared token helpers and the holder rule came first, then the transport's buttons and reader, the CLI link, the tests and the docs. Each piece was checked with its targeted test file, and two mutations confirmed the new cases bite: with the burn removed the answer and replay cases fail, and with the HMAC check bypassed the forged case fails. No real ntfy server, token or phone was used: every case runs against a fake server on a loopback port, and every probe used a throwaway state root that was deleted afterwards.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The actor is bound to the reply topic by a host verb, not a code | A write-only topic carries nothing back, so a code could only be typed into it in the clear. The host already resolves and roster-checks the actor, as `startLink` does |
| An unlinked ntfy topic stays notify-only | Delivery's phase 8 rule keeps the question off the ntfy entry and the prompt with the chat. Only a linked reply path makes ntfy's buttons answerable, so only then does ntfy hold a prompt |
| `REPLY_PATH_CHANNELS` names ntfy alone | Web push also draws buttons and takes no text, but links devices rather than its group, so a generic rule would have changed it. One explicit list keeps web push as it was |
| The answer key is a separate vault value, never the access token | The ntfy server sees the access token on every call, so an HMAC keyed by it could be forged by whoever runs the server, ntfy.sh included |
| The token burns only after the answer is recorded, with every token of its item | A refused press must cost nothing, and once an item is settled its other tokens can answer nothing new |
| A guess writes nothing and locks nobody out | Posts from someone who learned the reply topic cannot grow a file or stop the operator answering; the HMAC check needs no file |
| The token helpers are shared with web push | One token design for both phone channels, with a purpose label so a token from one never verifies on the other |
| No installer, plist or systemd change | `listen:ntfy` already installs as a kept-alive job restarted after a failed exit; the listener it runs now reads the reply topic |
| The reply cursor moves after the press is handled, and reaches the disk only after a verified press | A crash between the two rereads the press, which then finds its token burned. Moving it first could lose a press. Saving it on every message would let a stranger's posts cost a write each |
| A refused verified press is answered with a notice, and `clear` stays on the buttons | A notification that stays after a press invites the same press again; a notice naming the reason tells the operator the item is still open without one |
| The actor is an optional last argument of the shared token helpers | Web push passes none and keeps its byte-identical tokens; ntfy binds the linked actor so a relink cannot re-attribute buttons already sent |
| The link refuses rather than rewrites the config | Setup owns the vault name the access token is read from and whether the channel is on; a link that changed either could point every send at a token that is not there |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `4507185e285`, before any change: `channel-ntfy`, `channel-approval`, `channel-webpush`, `channel-conformance`, `delivery`, `cli-channel-setup`, `cli-channel`, `channel-link`, `channel`, `installer`, `answer`, `channel-setup`, `channel-transports`, `channel-queue` | 14 files, 651 passed, exit 0 |
| Final, the same 14 files plus `import-closure.vitest.ts` | 15 files, 700 passed, 0 failed, exit 0. Delta +16 new tests: `channel-ntfy` +10 (12 to 22), `channel-approval` +4, `installer` +1, `cli-channel-setup` +1; conformance moved one ntfy case from undeclared to declared. `import-closure` holds 33 and has no base figure |
| `suite-shape`, `cli-verb-aliases`, `listener-credentials` | 3 files, 23 passed, exit 0 |
| `npm run typecheck` | exit 0 |
| AC commands: `channel-ntfy -t answer`, `-t replay`, `-t "no credential"`, `-t forged`, `-t roster`, `-t malformed`; `channel-approval -t ntfy`, `-t "ntfy token"`; `installer -t ntfy`; `channel-link -t "answer only"` | each exit 0: 4, 1, 1, 1, 1, 1, 4, 1, 1 and 3 passed |
| Mutation: burn removed; HMAC check bypassed | the answer and replay cases fail; the forged case fails |
| Comment hygiene and hardcoded-secret searches on the diff from `4507185e285` | no match, exit 1 each |
| Whole runtime suite | Not run by the builder: the build brief gates on the affected files and the coordinator runs the whole suite once at merge |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED after `repair-derived.cjs --apply` re-derived the graph metadata |
| Review fixes: the 18 files the review ran (the 15 above plus `suite-shape`, `cli-verb-aliases`, `listener-credentials`; `channel-webpush` is among them) | 18 files, 727 passed, 0 failed, exit 0. Against the review's 723 on the same files, +4: `channel-ntfy` +2 (relink, long line), `channel-approval` +2 (actor-bound token, answer key gone) |
| Review fixes: `npm run typecheck` | exit 0, no diagnostics |
| Re-check fixes: the same 18 files plus `channel-imessage` | 19 files, 767 passed, 0 failed, exit 0; against 766 after the merge, +1 (the stalled-notice case) |
| Re-check fixes: mutations | With the links read put back before the HMAC check, the `forged` case fails; with the notice awaited inside the reader, the stalled-notice case fails |
| Review fixes: web push token bytes, a tsx probe of 200 tokens made with the old formula and 200 issued by the new code | matched 400 of 400, exit 0, under a throwaway state root that was then deleted |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live check.** Every case runs against a fake server. The live press waits for OA-2, which now also includes the two `ntfy access` lines `bots channel link ntfy` prints.
2. **ntfy.sh is still refused by phase 8's deny-all check.** This phase does not change that, so the reply-topic design is only usable on a self-hosted deny-all server until the operator settles phase 8's open question.
3. **Which side sends an `http` action is unknown.** If the ntfy server rather than the phone sends it, the design still holds, because the token is checked and not the sender.
4. **The first stream reads every message the server still keeps.** Old presses there find their tokens gone and are refused, logged by reason within the 20-a-minute budget.
5. **One reply topic per channel.** A second `bots channel link ntfy` keeps the stored topic and replaces the actor, and buttons already sent then refuse; `bots channel unlink ntfy` removes the link and, as for any channel, turns the channel off.
6. **`bots doctor` does not report a reply path that cannot answer.** `bots channel list` does; the doctor's channel section was left as it is to keep the shared-file edit narrow.

### Seams for the merge

- **Setup** (`channel-setup.ts`) is unchanged: `bots channel setup ntfy` still has no link step, and the operator runs `bots channel link ntfy` afterwards. A later change could add a link step that calls `linkNtfyReplyTopic`.
- **Other phone channels** (email, SMS, iMessage) can reuse `issueAnswerToken` and `verifyAnswerToken` in `channel-approval.ts` with their own purpose label, and join `REPLY_PATH_CHANNELS` only if their answers come back on a path the host links.
- Files likely to conflict with siblings: `channel-approval.ts` (the hold rules and the new token section), `delivery.ts` (the notify-only line in the chat branch), `channel.ts` (the ntfy capability row), `bots.cjs` (the `link` and `send` branches of `channel`), `channel-webpush.ts` (the token helpers), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows and counts), `cli-channel-setup.vitest.ts` (the ntfy section and the web push link case) and section 8 of `messaging-channels.md`.
<!-- /ANCHOR:limitations -->
