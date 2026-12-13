---
title: "Implementation Summary: Phase 16: teams-channel"
description: "Microsoft Teams is now a chat channel at tier b. A loopback webhook checks every Bot Framework token against Microsoft's published keys before the body is parsed, replies go out proactively, and a prompt is an Adaptive Card that resolves once."
trigger_phrases:
  - "teams channel implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/016-teams-channel"
    last_updated_at: "2026-12-13T04:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the Teams transport, its setup and its docs against local fakes"
    next_safe_action: "Coordinator reviews and merges into the integration branch, then runs the whole suite there"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-teams.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-setup.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-016"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Which local port does the Teams listener bind? 127.0.0.1:8790, the port the coordinator assigned so webhook listeners never clash."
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
| **Spec Folder** | 016-teams-channel |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base commit** | `8a897d1341d` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`teams` joins the one channel-name list at tier b, the signed-webhook tier, so it may answer, start and chat. It declares text, buttons, edit and group facts, and refuses a reaction or a file before any I/O. Its descriptor cuts at 4,000 code points and spaces posts to one conversation half a second apart, which keeps Teams' 60 posts in 30 seconds.

The new `lib/channel-teams.ts` binds `127.0.0.1:8790` and answers `POST /api/messages` only. A body over 256 KiB answers 413. The Bot Framework token is checked before the body is parsed: RS256 only, the signature against the key its `kid` names, then the issuer `https://api.botframework.com`, the audience (the app id) and the lifetime with five minutes of skew. A missing, malformed or forged token answers 401 with an empty body. After the parse the activity's `serviceUrl` must equal the token's claim and be https to a Microsoft Bot Connector or Teams host, a key endorsed for named channels must name `msteams`, and an activity from another tenant or from no tenant is dropped. A body past 256 KiB is not read further and its connection is closed. The app id and the tenant id are kept in memory until the vault changes. The signing keys come from the OpenID metadata document, read only from https on `login.botframework.com` with no redirect followed, are kept in `channels/teams-keys.json`, are fetched again only for an unknown key id or a set older than a day, and never more than once a minute. A failed fetch keeps the cached keys.

A message activity then runs the same pipeline WhatsApp uses: seen record, link or pairing code, `answerFromChat` with the roster and per-item lock, then the start gate `mayStartFromChat(..., CHANNEL_DESCRIPTORS[CHANNEL], 'start')` before the one `enqueueFromCheckout`. A card press arrives as a message whose `value.skilledAction` carries `approval-v1:<item>:<n>`, and an unlinked sender's press is dropped in silence. Every validated message records the conversation's service address under `channels/teams-conversations/`. A send reads that reference, takes an app token from `<login>/<tenant>/oauth2/v2.0/token` (cached until five minutes before expiry), waits its pacing turn, then posts with a 30 s timeout. A buttons intent puts an Adaptive Card with one `Action.Submit` per choice on the last part, and an edit `PUT`s a card with the answer line and no buttons. The per-part cursor is honoured, and failures follow the shared classifier: a pre-connect code before any part landed is `channel-offline`, a 429 or 412 backs off with `Retry-After`, and a timeout, 5xx or unreadable 2xx is uncertain and never repeated.

`bots channel setup teams` stores the app password, app id and tenant id, writes the config, probes the vault, adds the roster owner, installs `listen:teams` after printing the loopback address the operator's ingress must forward to, and links the chat. The installer reserves 8790 against intake jobs, and `bots channel listen teams` runs the transport.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-teams.ts` | Created | Webhook, token check, key cache, conversation references, cards and the proactive send |
| `runtime/lib/channel.ts` | Modified | `teams` in the name list, its capability row and its descriptor at tier b |
| `runtime/lib/delivery.ts` | Modified | `teams` acknowledges a send |
| `runtime/lib/plist-render.ts`, `runtime/lib/installer.ts` | Modified | `TEAMS_LISTEN_PORT` 8790, reserved against intake jobs |
| `runtime/lib/channel-setup.ts` | Modified | The Teams step table, probe and removal line |
| `.skilled/bin/bots.cjs` | Modified | The `listen` transport row and the usage line |
| `assets/channels/teams.md`, `assets/channels/README.md` | Created, Modified | The sheet setup prints, with the Azure steps as operator actions |
| `skilled-bot-execution/references/messaging-channels.md`, `INSTALL-GUIDE.md`, `runtime/lib/README.md` | Modified | Section 9 for Teams, the tier, secret and address rows, the setup walk and the module row |
| `runtime/tests/channel-teams.vitest.ts` | Created | 12 cases on a local key pair, key server and Bot Connector |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | Teams in the conformance matrix, the source-level gate checks and the thread check |
| `runtime/tests/channel.vitest.ts`, `channel-setup.vitest.ts`, `cli-channel-setup.vitest.ts`, `cli-setup.vitest.ts`, `first-run-setup.vitest.ts`, `import-closure.vitest.ts`, `event-intake.vitest.ts` | Modified | The list, tier, interval and edit rows, the sheet, the setup walk, the sixth channel offer, the listener closure and the reserved port |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was fast-forwarded to `8a897d1341d`, and the 19 targeted files and the type check ran there before the first edit. The transport and its tests came first, then the name list, conformance, setup, the CLI row and the docs, each checked with its targeted file. No Microsoft endpoint was contacted and no app was registered: an RSA pair made in the test signs every token, and loopback servers stand for the key endpoint, the Bot Connector and the login endpoint.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The token is checked before the parse, and the service address after it | Signature, issuer, audience and lifetime need no body, so a forged call never reaches the parser. The `serviceUrl` claim binds a token to the address the activity names, which needs the body |
| Key refresh at most once a minute, cached set kept on failure | An unknown `kid` is the one input an attacker controls, so it must not turn into a fetch per call. A key server outage must not stop known keys |
| The service address is stored per conversation from every validated message | Teams may move a conversation, and the newest address is the one that answers. A conversation that never wrote has no address, so its send fails before any call |
| 502 and 504 stay uncertain, though Microsoft suggests retrying them | The queue is at-most-once. A repeated post after a gateway error could post a prompt twice. 429 and 412 are refusals, so they back off |
| Half a second per conversation | Teams documents 7 a second and 60 in 30 seconds per conversation, and the pacer has one interval, so the tighter window decides |
| Port 8790 | The coordinator assigned one port per webhook listener: WhatsApp 8787, SMS 8788, web push 8789, Teams 8790 |
| A typed number answers a card prompt too | Teams declares numbered replies, and the approval path lets a typed reply answer a buttons prompt on a channel that declares them. The card's fallback text numbers the choices, so a client that cannot draw the card still has a working answer. Teams is the only channel that declares both, so no other channel's behaviour changed |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, 19 targeted files on `8a897d1341d` | 732 passed, exit 0. `npm run typecheck` exit 0 |
| Final batch A, the same 19 files | 740 passed, exit 0, no failure. Delta +8, read from the added cases rather than per-file counts: the five Teams matrix cases and the Teams row of the thread check in conformance, the Teams setup walk, and the Teams entry of the listener import closure |
| Final batch B: `channel-teams` plus `event-intake`, `cli-intake`, `actor`, `no-update`, `secrets`, `isolation`, `channel-transports` | 8 files, 276 passed, exit 0. These 7 importing files had no pre-edit baseline. `channel-teams` holds 12 new cases |
| AC filters on `channel-teams.vitest.ts` | `forged` 2, `loopback` 1, `card` 2, `key refresh` 1, `signer` 1, `malformed` 1, `not linked` 1, all passed |
| `channel-conformance.vitest.ts` | 61 passed, exit 0 |
| `cli-channel-setup.vitest.ts -t teams` | 1 passed, exit 0 |
| Final `npm run typecheck` | exit 0 |
| Comment hygiene and the secret-literal pattern on the diff, new files included | no match, exit 1 |
| Whole suite | Not run here. The builder brief keeps it for the coordinator's merge gate |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED |
| Review fixes, F1 to F8 | Batch A 740 passed, exit 0. Batch B 285 passed (+9 Teams cases), exit 0. `npm run typecheck` exit 0. Each new test fails when its check is removed (see the fix addendum in `tasks.md`) |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live check.** Every case runs against local fakes. The live Teams check waits for operator action OA-7: the Azure tenant, the bot registration, the app upload and an HTTPS hostname.
2. **No attachment reply.** A Teams message with a file and no text is acknowledged and dropped, with no "attachments are not supported" line.
3. **Group chats.** A group message reaches the pipeline with the bot's `<at>` mention stripped. Approvals in a group get the shared M16 refusal.
4. **The token check is unit-tested against a local signer only.** Microsoft's real key document and token shape were not fetched in this phase, so a field Microsoft adds or renames is untested until OA-7.

### Seams for the merge

- **Degradation ladder.** A typed number already answers a Teams card prompt, because Teams declares numbered replies. The ladder only needs to keep that row.
- **Shared lists.** `channel.ts` (name list, capability row, descriptor), `channel-setup.ts` (imports, `createProbe`, `channelSteps`, `removalLines`), `bots.cjs` (`LISTEN_TRANSPORTS`, usage line), `delivery.ts` (`CHANNEL_ACKNOWLEDGES`), `installer.ts` (`RESERVED_INTAKE_PORTS`), `plist-render.ts` (port constants), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows, counts 35/22/13), `channel.vitest.ts` (list string, tier map, edit row), `cli-setup.vitest.ts` and `first-run-setup.vitest.ts` (channel count), `event-intake.vitest.ts` (reserved ports), the section numbers of `messaging-channels.md`, the step counts in `INSTALL-GUIDE.md` and `assets/channels/README.md`. Siblings 007 Discord, 013 Matrix, 015 web push and 017 SMS touch the same rows.
- **Install guide counts.** After the merge with Discord the guide says sixteen steps. The runtime also has an `executor-login` step the guide's table never listed.
<!-- /ANCHOR:limitations -->
