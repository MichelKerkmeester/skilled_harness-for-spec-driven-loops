---
title: "Implementation Summary: Phase 7: discord-adapter"
description: "Discord is now a tier a chat channel over the Gateway: a press is acknowledged before anything is written for it, a relaunched listener resumes instead of identifying, the identify count stops a start before Discord's daily limit, and a rejected token stops the listener for good."
trigger_phrases:
  - "discord adapter implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/007-discord-adapter"
    last_updated_at: "2026-12-22T00:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Ticked the open criteria on the closeout runs"
    next_safe_action: "None: the phase is closed"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-discord.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-setup.ts"
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/runtime/tests/channel-discord.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-007"
      parent_session_id: null
    completion_pct: 100
    open_questions:
      - "Can a Discord session resume after a full process restart? Proven against the fake Gateway only; the live answer waits for OA-1."
    answered_questions:
      - "Where does the session live? channels/discord-session.json under the identity's state folder, with the session id, sequence, resume address, the bot's user id and every identify of the last 24 hours, and never the token."
      - "What is the health flag? channels/discord-health.json, written when a start refuses at the stop line and removed once a session is live again."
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
| **Spec Folder** | 007-discord-adapter |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base commit** | `bf660fbff54` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`discord` joins the one channel-name list at tier a, with `sendText`, `receiveText`, `buttons`, `groupKnown` and `edit` declared, a 2,000 code point cut, a 7-day seen window and an interval of 0 on both pacing fields, because Discord paces by route headers and names no per-chat figure. Its buttons are capped at 80 code points a label and 25 a prompt, five rows of five, so a longer choice or a longer list goes out in the text form, as a long label does on Slack. A long message is sent part by part through the shared cursor, so a later part that fails is retried from that part and no part that landed is posted again.

The new `lib/channel-discord.ts` opens the Gateway with Node's own WebSocket and asks for the guild-message and direct-message intents only, never message content. A guild message is read only when it mentions the bot, and a guild chat is a group, so it can neither link nor approve. Sends and edits go over REST with `allowed_mentions` set to none, buttons in action rows of five, the shared 30-second timeout, and the pacing wait and the route wait ahead of that timeout. Every chat id and message id is checked as a snowflake before it reaches a URL.

A press is acknowledged with a type 6 deferred update before anything is written for it: only a read of its seen record comes first. It then takes the same link check, roster check and item lock as every chat transport. The press token is held in memory, so the rewrite of the pressed prompt goes through the interaction token for 14 minutes, a minute inside Discord's 15, and through the bot-message edit after that or when the token is refused.

`channels/discord-session.json` keeps the session id, the last sequence a dispatch carried once it was taken, the resume address, the bot's user id and the instant of every identify in the last 24 hours. A start resumes whenever a session is on file, and its own stop closes with 4000 so the session stays resumable. A resume address that is neither a `discord.gg` host nor the host of the configured Gateway is dropped, so the token is never sent elsewhere. Each identify is written before it is sent. A start that would identify at 900 refuses, writes `channels/discord-health.json` with the count and the instant the oldest identify leaves the window, and stops, and `bots channel listen discord` prints `bots: discord stopped: identify-cap: ...` and exits 0. A refused resume forgets the session and the next connect identifies once, counted.

A 401 on any bot-token call, or a Gateway close with 4004, raises the shared listener rejection notice and stops the loop, so the listen verb exits 0 through its existing deliberate-stop path and a relaunch spends one REST probe and no identify. Every 401, 403 and 429 is counted, and 1,000 in 10 minutes hold every call with `invalid-request-guard`. A pre-connect failure returns `channel-offline` through the shared classifier.

`bots channel setup discord` walks the Telegram order: the token, the config, a REST probe that opens no Gateway, the roster, the `listen:discord` job and the link. The listener job needed no installer change: the label, the plist and the systemd unit all derive from the one list, and a test pins its 60-second floor on both backends.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-discord.ts` | Created | The transport, its probe, the session file, the identify counter, the health flag and the invalid-request guard |
| `runtime/lib/channel.ts` | Modified | `discord` in the name list, its capability row, its descriptor and its 80 code point button cap |
| `runtime/lib/delivery.ts` | Modified | `discord` acknowledges its sends |
| `runtime/lib/channel-queue.ts`, `runtime/lib/channel-approval.ts` | Modified | `promptForm` and `takesTypedReply` read the new per-channel button count cap |
| `runtime/lib/channel-setup.ts` | Modified | The Discord step table, probe, rejection line and removal line |
| `.skilled/bin/bots.cjs` | Modified | The `listen` transport row, the usage lines and the stopped line for a transport that halted itself |
| `runtime/lib/README.md` | Modified | A module row for `channel-discord.ts` and the setup edges |
| `assets/channels/discord.md`, `assets/channels/README.md` | Created, Modified | The sheet setup prints and its row |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 9 for Discord, the identify limit, the tier and seen tables, and two failure rows |
| `INSTALL-GUIDE.md` | Modified | The first-run row, check output and step counts gain `channel:discord`, and the removal lines name Discord |
| `feature-catalog/operator-loop/messaging-channels.md`, `feature-catalog/scheduling/launchd-installer.md` | Modified | The listener channel lists name discord |
| `runtime/tests/channel-discord.vitest.ts` | Created | A fake Gateway and REST server on one loopback port, and scripted-fetch cases |
| `runtime/tests/channel-approval.vitest.ts` | Modified | A 26-choice Discord prompt goes out as text and takes a typed reply |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | Discord in the conformance matrix and in the receipt, link, surface, gate and thread checks |
| `runtime/tests/cli-channel-setup.vitest.ts`, `installer.vitest.ts` | Modified | Discord setup and the `listen:discord` job on launchd and systemd |
| `runtime/tests/channel.vitest.ts`, `channel-queue.vitest.ts`, `channel-setup.vitest.ts`, `import-closure.vitest.ts`, `cli-setup.vitest.ts`, `first-run-setup.vitest.ts`, `cli-channel.vitest.ts` | Modified | The one list, the capability, tier, interval and button-cap facts name `discord`, the sheet check covers it, its listener reaches no runner, `bots setup` offers a sixth channel, and the unknown-channel case uses `irc` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was brought to the integration head `bf660fbff54` by a fast-forward, and the targeted baseline ran there before the first change. The transport and its fake servers came first, then the name list, the conformance rows, setup, the CLI row and the docs, each checked with its targeted file. No real Discord call, token or message was made: every case runs against the fake Gateway and REST server on a loopback port or a scripted fetch.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Stop line at 900 identifies, a tenth under the limit | A counter that missed an identify, such as one sent by another process with the same token, still stops short of the reset |
| Count an identify before it is sent | A crash between the send and the write would otherwise leave an identify Discord counted and the file did not |
| A start that can resume still resumes at the stop line | Discord does not count a resume, so only a start that must identify is refused |
| The listen verb exits 0 on the stop line and on a rejected token | That is the exit the listener's rejection rule already treats as a deliberate stop. A relaunch spends one REST probe and no identify |
| Keep the sequence only once its dispatch is taken | A relaunch then replays an event that failed half way, and the seen record decides it again, so no press is lost |
| Trust a resume address only on `discord.gg` or the configured Gateway host | A resume carries the token, and the address comes back from a file |
| A refused press-token edit falls back to the bot-message edit | The interaction token is not the bot token, so its refusal says nothing about the bot and must not stop the listener |
| Guild messages need the guild-message intent, read only when they mention the bot | Discord sends mention content without the message content intent, and every other guild message is dropped without a write |
| The listener job needed no installer or renderer change | The listen label, the plist and the systemd unit all read the one name list, so a test pins the job instead |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, 19 targeted files on `bf660fbff54` before any change | 683 passed of 683, exit 0 |
| Baseline, `tests/channel-transports.vitest.ts` on the same base | 98 passed of 98, exit 0 |
| Baseline `npm run typecheck` | exit 0 |
| Final, the same 19 files plus `tests/channel-discord.vitest.ts` | 20 files, 716 passed, exit 0 |
| Final, `tests/channel-transports.vitest.ts` | 98 passed, exit 0 |
| Delta | +33 tests, 0 failed: the new file 19, conformance +9, `cli-channel-setup` +3, installer +1, import-closure +1. Four existing assertions that pinned the old channel facts were updated: the edit and tier rows and the zero-interval list in `channel.vitest.ts`, the button cap in `channel-queue.vitest.ts`, and `cli-channel.vitest.ts`, which used `discord` as its unknown channel and now uses `irc` |
| Final `npm run typecheck` | exit 0 |
| `-t ack`, `-t resume`, `-t "identify cap"`, `-t 401`, `-t "late edit"`, `-t offline` | 5, 3, 3, 3, 1 and 1 passed, each exit 0 |
| The ack case bites | With the acknowledgement moved after the answer path, the ack case fails |
| Whole suite | Not run by the builder. Passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files |
| Comment hygiene on the diff from the base, untracked files included | no match, exit 1 |
| After merging the integration branch (`a12bc2ebb51`), 10 channel files | 372 passed, exit 0; typecheck exit 0 |
| After the review fixes, the same 10 files | 379 passed, exit 0: +7, all new Discord cases |
| After the review fixes, `channel-approval`, `cli-channel`, `cli-setup`, `first-run-setup`, `channel-link` | 180 passed, exit 0, including the new 26-choice case |
| After the review fixes, `npm run typecheck` | exit 0 |
| Re-check fixes: `tests/channel-discord.vitest.ts` | 26 passed, exit 0 |
| Re-check fixes: the 10 channel files plus `channel-approval` | 402 passed in 11 files, exit 0: the 10 files hold 379 as before, since the replay case was rewritten, not added; typecheck exit 0 |
| Each review fix bites | Undoing each fix in turn fails its case: F1, F3, F4, F5, F6 and F7 one case each, F2 both cursor cases |
<!-- /ANCHOR:verification -->

---

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | The type 6 acknowledgement before any disk write for the press | The ack case reads the item and the seen record inside the fake's callback handler: no answer and no seen record yet | Pass |
| NFR-S01 | The token never in the session file or a log | The handshake case asserts the session file holds no token; every send error, probe line and listen line is checked for it | Pass |
| NFR-R01 | A dropped socket resumes from the last sequence without losing a press | The resume case drops the socket with no close frame and the same listener resumes from the kept sequence | Pass |

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Live resume after a full restart is UNKNOWN.** The fake Gateway takes the resume. Whether Discord takes one from a new process waits for OA-1. If it refuses, each relaunch identifies once and the stop line still holds.
2. **The health flag is a file, not yet a `bots channel list` line.** The listener's stopped line reaches the job log, and the flag sits in `channels/discord-health.json`.
3. **The invalid-request count is kept per process.** The listener, each `bots channel drain` and each run's delivery build their own transport and count apart, and a restart counts from zero, while Discord's 10,000 in 10 minutes is per address. The guard sits a tenth below that limit, so only a refusal storm across many processes at once could pass it. The channel reference says so.
4. **A deterministic event failure is replayed on every resume.** An event that fails the same way each time holds the kept sequence until a ready event starts a fresh session. Nothing is lost and nothing is answered twice, because the seen records drop what was taken.

### Review fixes

The review found three P1 and five P2 findings, all fixed after the integration branch with the per-part cursor was merged in. Its re-check found no P0 or P1 and two P2s, F9 and F10, fixed after it.

| Finding | Fix | Test that fails without it |
|---------|-----|----------------------------|
| F1 (P1) a zombie close waited forever for a close event Node's WebSocket never fires | A socket the transport closes, on a missed heartbeat, a reconnect or an invalid session, is settled after `DISCORD_CLOSE_WAIT_MS` (5 s) whether or not its close event comes, and a late event from it is ignored. `stop` uses the same path | `a silent Gateway` > `gives up on a socket whose heartbeat goes unanswered`, on fake timers with a socket that never reports its close |
| F2 (P1) `send` ignored the per-part cursor | `send(intent, cursor?)` cuts through `cursorParts`, posts from `fromPart` with the buttons on the last part, reports each part with `cursor.landed` and reads an earlier landed part through `landedUnrecorded`, as the other four transports do | `cursor: a 429 on part 2 of 3` through `drainQueue`, and `cursor: a resumed buttons prompt` on the transport |
| F3 (P1) more than 25 buttons drew a sixth row Discord refuses | `BUTTON_COUNT_MAX` (Discord 25) in `channel.ts`, read by `promptForm` and `takesTypedReply`, so a longer list goes out as text and a typed number answers it | `channel-approval.vitest.ts` > `sends a Discord prompt of 26 choices as text` |
| F4 (P2) a failed event was skipped once a later one was kept | After a failed event no later sequence is kept until a ready or resumed event, so the next resume replays it | `an event that fails is replayed` |
| F5 (P2) a press waited behind earlier events for its acknowledgement | The socket handler sends the type 6 callback when the dispatch arrives, after the seen-record read, and the queued take awaits that same call | `acknowledges a press the moment it arrives` |
| F6 (P2) a fatal close spent an identify on every relaunch | A close with 4010 to 4014 writes a `gateway-closed` health flag. A start reads it and stops before connecting, and a passing `bots channel setup discord` probe clears it | `a Gateway closed for good`, plus the setup probe case in `cli-channel-setup.vitest.ts` |
| F7 (P2) no test between 14 and 15 minutes | A case at 14.5 minutes asserts the bot-message edit | `edit boundary` fails with the edit window set to the full 15 minutes |
| F8 (P2) the per-process invalid-request count was undocumented | Documented in the channel reference and in limitation 3 | Documentation only |
| F9 (P2, re-check) the resumed event cleared the hold, but Discord sends it after the replay, so an event that failed again in the replay was saved past | The hold is cleared when a resume is sent, not on the resumed event, so a replayed event that fails again holds the sequence past it. The fake Gateway now replays missed events before the resumed event | `holds the sequence before a failed event through a resume whose replay fails it again` fails with the old handler: the second resume names sequence 3, not 1 |
| F10 (P2, re-check) the silent-socket case did not show late events are ignored | The abandoned socket delivers a dispatch, a close and an error after the deadline; the session, the socket count and the running state stay unchanged | Fails with the settled-socket guard removed from the message handler |
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Modify `installer.ts`, `plist-render.ts` and `systemd-render.ts` | Unchanged, pinned by an installer test | The listen job already derives from the one name list |
| T012 runs the whole runtime suite | Targeted files at build time, the whole suite on 2026-12-21 | The builder brief left the whole suite to the coordinator |
| Files to Change list | Also `delivery.ts`, `lib/README.md`, `assets/channels/discord.md` and its README, two feature catalog pages and seven existing test files | A new name in the one list adds a delivery row, a setup offer and a step sheet, and those tests and pages describe output this change alters |

### Seams for the merge

- None left open. The first build said no seam was needed, which was wrong for the per-part cursor: it landed on the integration branch after this base. The integration branch was merged in and `send` now takes the cursor.
- Files likely to conflict with sibling channel children: `channel.ts` (the name list, the capability, descriptor, button cap and button count rows), `channel-queue.ts` (`promptForm`), `channel-approval.ts` (`takesTypedReply`), `channel-setup.ts` (`createProbe`, `channelSteps`, the failure and removal lines), `bots.cjs` (`LISTEN_TRANSPORTS`, the usage lines), `delivery.ts` (`CHANNEL_ACKNOWLEDGES`), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows and counts), `first-run-setup.vitest.ts` and `cli-setup.vitest.ts` (the channel offer count), `INSTALL-GUIDE.md` (the first-run rows and step counts) and the section numbers of `messaging-channels.md`.
- No screen change, so no screenshots were retaken.
