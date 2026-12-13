---
title: "Implementation Summary: Phase 17: sms-channel"
description: "SMS is now an answer-only channel through Twilio at tier e: a loopback webhook refuses any request without a valid X-Twilio-Signature, only a leading choice number from a linked phone answers a prompt, and a text never starts a run or chats."
trigger_phrases:
  - "sms channel implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/017-sms-channel"
    last_updated_at: "2026-12-13T03:50:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the SMS channel against a fake Twilio"
    next_safe_action: "Coordinator reviews and merges into the integration branch, then runs the whole suite there"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-sms.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/delivery.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-setup.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-017"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "How does a yes or no prompt work when words never answer? It asks for 1 or 2, and 1 maps to yes in the answer path."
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
| **Spec Folder** | 017-sms-channel |
| **Completed** | 2026-12-13 |
| **Status** | Complete |
| **Level** | 2 |
| **Base commit** | `8a897d1341d` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`sms` joins the one channel-name list at tier e with `sendText`, `receiveText` and `numberedReply` declared, a 1600 code-point cut, a one-second pacing interval and a seen-record ack. The tier table already refused start and chat at e and granted answer only after a link, so no policy code changed.

The new `lib/channel-sms.ts` serves a webhook on `127.0.0.1:8788` only. A request with no `X-Twilio-Signature` is refused 403 before its form is decoded, a form that does not decode strictly is refused 400, and a signature that is not HMAC-SHA1 under the auth token over the stored public URL plus the sorted fields is refused 403 before any field is read. A taken text is dropped on redelivery by its `MessageSid` seen record. An unlinked number can only pair by the host's code, and only the successful link earns a reply. A linked number's text answers only through its leading choice number (1 to 999), passed to `answerFromChat` as the bare number, so STOP, START, HELP and every word answer nothing and get no reply. A text that addresses a bot is checked with `mayStartFromChat(..., CHANNEL_DESCRIPTORS.sms, 'start')`, which refuses it, and the phone gets the start refusal line; there is no enqueue path. A send posts each part to the Messages endpoint with Basic auth after the pacing wait, under the 30 second call limit, with the per-part cursor and the shared send classifier: pre-connect is `channel-offline`, a dropped socket, a timeout, a 5xx or an unreadable success are uncertain, 429 or code 20429 is a retryable throttle, code 21610 is `sms-opted-out`.

A yes or no prompt delivered by SMS asks `Reply 1 for YES or 2 for NO.`, because a word is no answer there. `NUMBERED_ANSWERS_ONLY` in `channel.ts` names the channels that take numbers only, and `delivery.ts` passes it to `choiceBlock`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-sms.ts` | Created | Transport, webhook, signature check, form decode, choice parser, probe |
| `runtime/lib/channel.ts` | Modified | `sms` in the one list, its capability row and descriptor, `NUMBERED_ANSWERS_ONLY` |
| `runtime/lib/delivery.ts` | Modified | `sms` acknowledges; the yes or no choice block names the numbers on a numbers-only channel |
| `runtime/lib/channel-setup.ts` | Modified | The sms step table, probe, link-step webhook line and removal line |
| `runtime/lib/plist-render.ts`, `runtime/lib/installer.ts` | Modified | `SMS_LISTEN_PORT` 8788 and its reservation against an intake job. `systemd-render.ts` needed no change |
| `.skilled/bin/bots.cjs` | Modified | The `listen` row and two usage lines |
| `runtime/tests/channel-sms.vitest.ts` | Created | 17 cases against a loopback fake Twilio and the listener on an ephemeral port |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | sms in the conformance matrix: four undeclared cases and one declared |
| `runtime/tests/channel.vitest.ts`, `channel-link.vitest.ts`, `channel-setup.vitest.ts`, `cli-channel-setup.vitest.ts`, `import-closure.vitest.ts`, `cli-setup.vitest.ts`, `first-run-setup.vitest.ts` | Modified | The one list, tier and interval rows, the step sheet, three setup cases, the listener closure, and one more first-run channel offer |
| `assets/channels/sms.md`, `assets/channels/README.md` | Created, Modified | The sheet setup prints and its row |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 9 SMS (fees, keyword rule, signature), tier e row, secret names, fixed address; the failure section is now 10 |
| `INSTALL-GUIDE.md`, `feature-catalog/operator-loop/messaging-channels.md`, `runtime/lib/README.md` | Modified | The first-run rows gain `channel:sms`, the listener list names sms, one module row |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline ran on the targeted files before the first change to an existing file. The transport and its tests came first, then the name list, delivery, setup and the CLI row, each checked with its targeted file. No real Twilio account, number, text or credential was used: every case runs against a fake REST server and a fake signer on loopback.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| No reply to an unlinked number except the link confirmation | A reply costs a fee and goes to the number the request names, so a wrong-code or not-linked reply would let a forged sender make the host text anyone |
| Words get no reply from a linked number either, except a text starting with `@` | The carrier answers its own keywords, and a reply to STOP would fail anyway |
| A missing signature is refused before the form decode, a wrong one after it | The signature covers the decoded fields, so it cannot be checked first; a missing header needs no decode |
| The public URL is a vault value, `<secret>-webhook-url` | Twilio signs the exact address it calls, and the channel config holds a secret name only |
| Yes or no prompts ask for 1 or 2 on SMS | Otherwise a yes or no prompt could never be answered on a channel that takes no words |
| `INSTALL-GUIDE.md`, the feature catalog page and the lib README changed beyond the spec's file list | Adding a name to the one list adds a first-run channel offer and a listener channel, so those pages describe output this change alters |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, base `8a897d1341d`, before any change to an existing file | 13 files 550 passed, plus `channel-transports`, `channel-queue`, `channel-ntfy` 164 passed: 714, exit 0 |
| `npm run typecheck`, final state | exit 0 |
| Targeted gate: `channel-sms`, `channel`, `channel-conformance`, `channel-link`, `channel-setup`, `cli-channel-setup`, `cli-channel`, `cli-setup`, `first-run-setup`, `delivery`, `import-closure`, `installer`, `channel-approval`, `answer`, `channel-transports`, `channel-queue`, `channel-ntfy` | 17 files, 740 passed, exit 0. Delta: +26 (16 new, 10 in existing files), 0 failed |
| After that run: `channel-sms` and `cli-channel-setup` reruns for the renamed fixtures and two added cases | 32 passed, then `channel-sms` alone 17 passed, exit 0 |
| Per-criterion filters | `-t signature` 2, `"no start"` 1, `loopback` 1, `keyword` 3, `answer` 7, `malformed` 2, `"not linked"` 1, `fake` 2, `send` 6; `channel.vitest.ts -t "one list"` 3; `channel-link.vitest.ts -t "tier e"` 1; `cli-channel-setup.vitest.ts -t sms` 3; all passed |
| Mutation check | With the signature check replaced by `false`, `-t signature` reported 1 failed, so the case catches a missing check; restored |
| Comment hygiene over `git diff -U0 8a897d1341d` | no match, exit 1 |
| Hardcoded secret search | no match after renaming two fixture constants |
| Whole suite | Not run here: the coordinator brief bars it in a builder worktree and runs it once on the integration branch at merge |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED after `repair-derived.cjs --apply` re-derived the graph metadata |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live check.** Every case runs against a fake. The live text waits for the operator's Twilio account, number, A2P 10DLC registration and fees (OA-8).
2. **The pacer is per phone, Twilio's limit is per sending number.** Texts to two phones at once are not spaced against each other.
3. **Secret base length.** The longest derived suffix is 12 characters, so a base over 52 characters derives names the vault refuses; unlike WhatsApp, `channel link sms --secret` does not check that bound up front.
4. **The signature cost check** asserts under 2 ms per check over 2000 runs on this host, not a production bound.

### Seams for the merge

- None stubbed. The descriptor already carries `tier`, `minIntervalMs` and `groupMinIntervalMs`.
- Files likely to conflict with siblings 007, 013, 015 and 016: `channel.ts` (the name list, matrix and descriptor rows), `delivery.ts` (`CHANNEL_ACKNOWLEDGES`), `channel-setup.ts` (the step table, `createProbe`, `ProbeAnswer`, `removalLines`), `bots.cjs` (`LISTEN_TRANSPORTS` and the usage lines), `channel-support.ts` and `channel-conformance.vitest.ts` (rows and counts), `channel.vitest.ts` (the one-list string and tier map), `first-run-setup.vitest.ts` (the count of `no` replies), `cli-setup.vitest.ts`, `import-closure.vitest.ts`, `INSTALL-GUIDE.md` and the section numbers of `messaging-channels.md`.
<!-- /ANCHOR:limitations -->
