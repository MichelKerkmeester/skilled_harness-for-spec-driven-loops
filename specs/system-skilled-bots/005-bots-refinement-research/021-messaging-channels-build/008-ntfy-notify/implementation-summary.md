---
title: "Implementation Summary: Phase 8: ntfy-notify"
description: "ntfy is now a send-only channel. A notice to an ntfy topic carries a title and the operator's deep link, never the prompt, the token rides the Authorization header only, and setup and the listener refuse a server anonymous callers can read."
trigger_phrases:
  - "ntfy notify implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/008-ntfy-notify"
    last_updated_at: "2026-12-13T01:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the send-only ntfy channel"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-ntfy.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/delivery.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-setup.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-008"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions:
      - "Where does the deep link come from? An operator-chosen https URL stored as the vault name <secret>-link, the same for every notice."
      - "Who drains an ntfy notice? The listen:ntfy job: its start only holds the lease, and its 60 second tick drains the ntfy queue."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 008-ntfy-notify |
| **Completed** | 2026-12-13 |
| **Level** | 1 |
| **Base commit** | `e7c3f6813d3` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`ntfy` joins the one channel-name list, so the delivery targets, the config, the listen job label and the CLI lists take it with no second list. It declares `sendText` alone and every other capability false, so a button, an edit, a reaction or a file to it is refused before any I/O, and it has no inbound path to answer or start anything.

The new `lib/channel-ntfy.ts` posts one JSON publish per notice to `<server>/` with `topic`, `title`, `message` and `click`. The title is the first line of the queued text with its whitespace collapsed and cut to 80 code points, and the message and tap target are the stored deep link. Nothing after the first line is read. Delivery queues a notify-only channel one line, `Skilled bot <id>: <outcome>`, and no item id, so the prompt's text never reaches the ntfy queue entry and a chat target beside it still holds the prompt. The token, the server address and the link are read from the vault inside each call: `<secret>`, `<secret>-server` and `<secret>-link`. The token goes only in `Authorization: Bearer`, and every error passes through `redactToken`. Plain http is taken only for a loopback server, and the link must be https.

The server check reads and publishes to an unused random topic with no credential and refuses the server with kind `open` when either is answered, then checks the token on `/v1/account` and refuses a 401 or 403 as `rejected` and an anonymous `*` user as failed. The transport owns the check: setup's probe runs it before the config step, so a refused server is never saved as a channel, `bots channel listen ntfy` runs it at start, and `send` runs it once per process before its first post and then reads each notice topic once without a credential, so `bots channel drain` against a server opened since setup posts nothing (`ntfy-server-open`, failed). No call follows a redirect: a 3xx answer is a refusal. Plain http is taken only to the loopback literals `127.0.0.1` and `[::1]`. `bots channel setup ntfy` walks three secret steps, the probe, the config and the `listen:ntfy` job, with no roster and no link step. `bots channel listen ntfy` runs the transport: its start only holds the lease, so the listener's tick drains the ntfy queue. A pre-connect failure, in the check or the post, returns `channel-offline`, which the drain keeps `queued` with its attempt count. `bots channel link ntfy` and `bots channel send ntfy` are refused `channel-send-only`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-ntfy.ts` | Created | The send-only transport, its probe and the title and server helpers |
| `runtime/lib/channel.ts` | Modified | `ntfy` in the name list, its capability row and its descriptor |
| `runtime/lib/delivery.ts` | Modified | A notify-only channel is queued one title line and no item, and `ntfy` acknowledges |
| `runtime/lib/channel-setup.ts` | Modified | The ntfy step table, its probe, its failure lines and its removal line |
| `.skilled/bin/bots.cjs` | Modified | The `listen` transport row, the usage line and the `channel-send-only` refusal on `link` and `send` |
| `runtime/lib/README.md` | Modified | A module row for `channel-ntfy.ts` and the setup edges |
| `assets/channels/ntfy.md`, `assets/channels/README.md` | Created, Modified | The sheet setup prints and its row |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 8 for ntfy with the deny-all rule and the iOS upstream note, and the listen channel list |
| `runtime/tests/channel-ntfy.vitest.ts` | Created | Fake ntfy server cases: the notice, the token, the open server, the http server, offline |
| `runtime/tests/cli-channel-setup.vitest.ts` | Modified | Setup on a deny-all and an open fake server |
| `runtime/tests/delivery.vitest.ts` | Modified | An ntfy target beside a chat target |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | ntfy in the conformance matrix: four undeclared cases and one declared |
| `runtime/tests/channel.vitest.ts`, `channel-setup.vitest.ts`, `import-closure.vitest.ts` | Modified | The one list now names `ntfy`, the sheet check covers it, its listener reaches no runner |
| `runtime/tests/first-run-setup.vitest.ts`, `cli-setup.vitest.ts` | Modified | `bots setup` offers one channel per name, so three cases answer a fifth offer and the check document lists `channel:ntfy` |
| `INSTALL-GUIDE.md`, `feature-catalog/operator-loop/messaging-channels.md`, `feature-catalog/scheduling/launchd-installer.md` | Modified | The first-run rows and check output gain `channel:ntfy`, and the listener channel lists name ntfy |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline ran on the clean base before the first change to an existing file. The new transport and its tests came first, then the name list, the delivery rule, setup and the CLI row, each checked with its targeted test file. The whole runtime suite and the type check ran once from the final state. No real ntfy server, token or phone was used: every case runs against a fake server on a loopback port.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The deep link is one operator-chosen https URL in the vault as `<secret>-link` | The host has no web page of its own to link into. One stored link, such as the bot's chat link, needs no new config key and keeps run and item ids off the wire |
| The title is the queued text's first line, cut to 80 code points, and delivery queues only that line for a notify-only channel | Two guards for one rule: delivery never puts the prompt in the ntfy entry, and the transport never reads past the first line whatever an entry holds |
| A notify-only channel's entry carries no item id | With an item id the drain would bind the prompt to ntfy, and a press in the chat beside it would get "open in ntfy" for a prompt nobody can answer there |
| The server address is a vault value, `<secret>-server`, as WhatsApp's phone number id is | The channel config holds a secret name and a switch only, and adding a key would change a frozen contract |
| The deny-all check reads an unused random topic without a credential | It tests the server's default rather than a topic that has its own rule, and it publishes nothing |
| Plain http only on loopback, the link https only | The token travels in a header, and a tap on the link opens it on the phone |
| `listen:ntfy` is the drainer | Each listener drains its own channel on its tick. Without a listener an ntfy notice would wait for a manual `bots channel drain`, and the installer and both renderers already take any listed channel |
| `link ntfy` is refused in the CLI by capability, not by a second name list | A link code can never come back on a send-only channel, and the capability row is the one place that says so |
| The install guide, two feature catalog pages and two setup tests changed, beyond the files the spec lists | Adding a name to the one list adds a `bots setup` channel offer and a listener channel, so those pages and tests describe output this change alters. Leaving them would leave them wrong |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline `npx vitest run --no-coverage`, base `e7c3f6813d3`, before any change to an existing file | 2054 passed of 2054, 108 files, exit 0 |
| Baseline `npm run typecheck` on the base | exit 0 |
| `npx vitest run --no-coverage tests/channel-ntfy.vitest.ts` | 7 passed, exit 0. `-t "no prompt text"` 2 passed, `-t token` 3 passed, `-t offline` 1 passed |
| `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t ntfy` | 3 passed, 9 skipped, exit 0. With the anonymous-read check removed from the probe, the open-server case fails, so it catches the missing check |
| `npx vitest run --no-coverage tests/delivery.vitest.ts -t ntfy` | 1 passed, exit 0 |
| `rg -n "ntfy" lib/channel.ts` | lines 27 (the name list), 223 (the capability row) and 254 (the descriptor) |
| Gate batch A: `channel-ntfy`, `channel`, `channel-conformance`, `channel-setup`, `cli-channel-setup`, `cli-setup`, `first-run-setup`, `delivery`, `import-closure` | 9 files, 302 passed, exit 0 |
| Gate batch B: `channel-queue`, `channel-transports`, `channel-approval`, `channel-link`, `cli-channel`, `cli-chat`, `answer`, `installer`, `conversation` | 9 files, 441 passed, exit 0 |
| Delta on the gated files | 726 base tests in the 17 existing files (all passing in the base run) became 736, plus 7 in the new file: +17 tests (conformance +5, cli-channel-setup +3, delivery +1, import-closure +1, channel-ntfy +7), 0 failed |
| After the review fixes: `npm run typecheck` | exit 0 |
| After the review fixes: 11 affected files (`channel-ntfy`, `channel`, `channel-conformance`, `channel-setup`, `cli-channel-setup`, `cli-setup`, `first-run-setup`, `delivery`, `import-closure`, `cli-channel`, `channel-queue`) | 362 passed, exit 0. `channel-ntfy.vitest.ts` now holds 12 cases (+5: anonymous publish, notice topic grant, non-https link, redirect, drain gate). With the send-time gate switched off, the drain-gate case fails |
| Final `npm run typecheck` | exit 0 |
| Whole suite | Not the gate here. Two whole runs from the final state hit a full disk shared with the sibling builders: 2034 passed and 37 failed, then 1967 passed and 104 failed, nearly every failure `ENOSPC` or a `git` command that could not write. The first run's only real failures were three `first-run-setup` cases and one `cli-setup` case that count the channel offers, fixed since and passing in batch A. The coordinator then ruled that builders gate on the affected files and the whole suite runs once on the integration branch at merge |
| Comment hygiene on the diff from the base, untracked runtime files included | no match, exit 1 |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED after `repair-derived.cjs --apply` re-derived the graph metadata |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Open operator question (OA-2): ntfy.sh is refused by design.** Its default lets anyone read and publish to an unreserved topic, so the deny-all check refuses it even with an account and a reserved topic. The parent's operator action OA-2 offers an ntfy.sh account as an option, and the frozen decision D2 that the server must be deny-all rules it out. The operator decides whether a reserved-topic check should ever replace the default check for ntfy.sh.
2. **No live check.** Every case runs against a fake server. The live notice waits for OA-2.
3. **An open server stops the listener with exit 1.** The kept-alive job then restarts every 60 seconds and fails the same way until the server is closed. The line names the fix.
4. **The check runs once per process.** A server opened while one listener keeps running is not seen until that listener restarts. Each topic's anonymous read is cached the same way.

### Review fixes

The review found two P1 and six P2 findings, all fixed: the transport now gates every first post on the server check and setup probes before it saves the config (F1), the check also publishes anonymously to the unused topic and requires a refusal (F2), each notice topic is read anonymously before its first notice (F3), plain http takes only loopback address literals (F4), every call passes `redirect: 'manual'` and a 3xx is a refusal (F5), `bots channel send ntfy` is refused `channel-send-only` instead of naming the refused link verb (F6), the reference's `unknown` and `channel-offline` rows name ntfy (F7), and a non-https deep link has a test (F8).

### Seams for the merge

Resolved when the integration branch was merged in: the ntfy descriptor takes `minIntervalMs: 0`, `groupMinIntervalMs: 0` and `tier: 'd'`, the channel tests list `ntfy: 'd'` and add ntfy to the zero-interval list, the verb-policy test in `channel-link.vitest.ts` keeps every verb for the chat channels and pins ntfy to answer alone, the reference's tier table names ntfy at d, and `cli-setup` keeps both `channel:ntfy` and `executor-login`. After the merge, typecheck exited 0 and 18 channel, setup and delivery test files passed 780 tests, the verb-policy file in a second run after its fix. The rows below are the record of what the merge needed.

- **Per-chat pacing** adds `minIntervalMs` and `groupMinIntervalMs` to `ChannelDescriptor`. The ntfy descriptor needs both, `0` and `0`: a notice is one post and ntfy names no per-topic figure.
- **The channel verb policy** adds `tier` to `ChannelDescriptor`. The ntfy descriptor takes `tier: 'd'`. It declares no `receiveText`, so it never reaches an answer or a start whatever the tier grants.
- **ntfy answers** will give ntfy buttons and a reply-topic reader. `isNotifyOnly` in `delivery.ts` reads `receiveText` and `buttons`, so once ntfy declares buttons its entries carry the item again and the full-prompt rule there must be revisited, and `start` in `channel-ntfy.ts` becomes the reader.
- Files likely to conflict with siblings: `channel.ts` (descriptor rows and the name list), `channel-setup.ts` (the step table and `createProbe`), `bots.cjs` (`LISTEN_TRANSPORTS`), `delivery.ts` (the chat branch of `deliverRecord`), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows and counts) and the section numbers of `messaging-channels.md`.
<!-- /ANCHOR:limitations -->
