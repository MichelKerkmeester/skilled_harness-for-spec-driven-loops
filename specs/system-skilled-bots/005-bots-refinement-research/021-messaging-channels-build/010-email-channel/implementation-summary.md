---
title: "Implementation Summary: Phase 10: email-channel"
description: "Email is now an answer-only channel at tier c. A mail is trusted only by the topmost Authentication-Results from the operator's authserv-id with an aligned dkim=pass, answers only with its prompt's single-use reference and a bare first line, and a forged or unlinked sender is never written to."
trigger_phrases:
  - "email channel implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/010-email-channel"
    last_updated_at: "2026-12-13T05:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the email transport, its setup and its docs against a local fake mail client"
    next_safe_action: "Coordinator reviews and merges into the integration branch, then runs the whole suite there"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-email.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/channel-setup.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-021-010"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Does email need a local listen port? No. IMAP and SMTP are outbound connections, so SERVICE_PORTS is unchanged."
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
| **Spec Folder** | 010-email-channel |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base commit** | `4507185e285` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`email` joins the one channel-name list at tier c, the mail tier, so it may answer a prompt and never start a run or chat. It declares text, buttons and numbered replies, and refuses an edit, a reaction or a file before any I/O. Its descriptor cuts at 64,000 code points and names no pacing interval, because no mail server publishes a per-recipient figure. A sent mail cannot be rewritten, so an answered prompt an address holds is told with the answered-via note from prompt escalation.

The new `lib/channel-email.ts` talks to an injected mail client: SMTP submit, IMAP connect, fetch since a UID, IDLE and close. No mail library is approved yet (OA-3), so the only client is a test fake. On a real host the probe, setup and every send name `email-client-missing` instead of pretending. A send goes only to a linked, lowercase address. It waits its pacing turn, then submits under the shared 30 s limit and classifier: a pre-connect cause code before any part landed is `channel-offline`, SMTP 5xx is `rejected`, 4xx is `server-busy`, and a timeout or any other error is uncertain. The per-part cursor is honoured. Every notice carries `Auto-Submitted: auto-generated`. A prompt mail adds its numbered choices and a reference, `bots-` and 32 hex digits from 128 random bits, in the subject and on the last line. The store keeps only its sha256 digest.

Inbound, the listener reads the inbox over IDLE, issues it again every 29 minutes, and after a drop backs off from 5 s, reconnects and reads what it missed. It writes a listener health record on each outcome. Each mail then passes these checks in order:

1. A seen record keyed by UIDVALIDITY and UID drops a mail read before.
2. A mail over 256 KiB, or one that does not parse, is refused unread.
3. The topmost `Authentication-Results` must carry the stored authserv-id and hold a `dkim=pass` whose `header.d` equals the domain of the one From address. No other instance of that header is ever read.
4. An automatic mail is dropped, as is the channel's own address.
5. An unlinked address is told nothing, unless the mail carries its own six-digit link code, which links it and is confirmed.

For a linked address, a first line that is not a bare number, YES or NO gets the start-verb refusal through `mayStartFromChat(..., 'start')`, and nothing is queued. A bare answer must carry exactly one reference. That reference must be found by a constant-time compare over every digest, issued to this address, unspent, unexpired, and the one belonging to the notice the reply answers. The answer then goes through `answerFromChat` as a press, so the tier, the roster and the per-item lock decide it, and the reference burns only once the answer is recorded. Forged, unlinked and automatic mail gets no reply. No log line names an address, a subject, a body or a reference.

`bots channel setup email` stores the app password, the mailbox address, the authserv-id and the two servers, writes the config and stops at the probe until a library is approved. `bots channel listen email` runs the transport and prints its ready line without the address.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-email.ts` | Created | Mail client interface, parser, trust rule, references, strict answer, IDLE listener, send |
| `runtime/lib/channel.ts` | Modified | `email` in the name list, its capability row and its descriptor at tier c |
| `runtime/lib/delivery.ts` | Modified | `email` acknowledges a send |
| `runtime/lib/channel-setup.ts` | Modified | The email step table, probe, link line and removal line |
| `.skilled/bin/bots.cjs` | Modified | The `listen` transport row (private ready line) and the usage line |
| `assets/channels/email.md`, `assets/channels/README.md` | Created, Modified | The sheet setup prints, with the authserv-id step |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 12 EMAIL with the trust rule, the tier row, the secret rows and the listener list; the failure table becomes 13 |
| `INSTALL-GUIDE.md`, `runtime/lib/README.md`, `feature-catalog/operator-loop/messaging-channels.md` | Modified | The eighteenth setup step and the email walk, the module row, the listener list |
| `runtime/tests/channel-email.vitest.ts`, `runtime/tests/fixtures/email/` | Created | 12 cases over a fake mail client and a fake clock; four raw replies |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | Email in the conformance matrix through a fake SMTP client, counts 50/30/20 |
| `runtime/tests/channel-approval.vitest.ts` | Modified | The answered-via note reaches an email holder |
| `runtime/tests/channel.vitest.ts`, `channel-link.vitest.ts`, `channel-setup.vitest.ts`, `cli-channel-setup.vitest.ts`, `cli-setup.vitest.ts`, `first-run-setup.vitest.ts`, `import-closure.vitest.ts`, `delivery.vitest.ts` | Modified | The list, tier and verb rows, the sheet, the setup walk, the ninth channel offer, the listener closure, and an unsupported-channel example that no longer named a real channel |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was already at `4507185e285`, and the 11 targeted files ran there before the first edit. The transport and its tests came first, then the name list, conformance, the approval note, setup, the CLI row and the docs, each checked with its targeted file. No mail server was contacted and no credential was used: a fake client stands for SMTP and IMAP, and a fake clock drives the IDLE re-issue and the reconnect wait. Two checks were proven by mutation and then reverted: reading the lowest `Authentication-Results` instead of the topmost fails `forged`, and never burning the reference fails `genuine`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The topmost header only, and strict alignment (`header.d` equals the From domain) | RFC 8601 has a conforming server delete forged instances carrying its own id, so only the topmost is the server's. Strict equality needs no public suffix list, and a relaxed rule without one could align `co.uk` |
| The reference is accepted from the subject or anywhere in the body | A client may drop the quoted body but keeps the subject. The reference proves possession of the notice, so a quoted copy is enough; only the answer line is strict |
| A reply to one notice must carry that notice's reference | The spec asks that another prompt's token be refused, and the only thing that says which prompt a reply answers is its `In-Reply-To` or `References`. A Message-ID the channel never issued is ignored |
| The answer goes through the press path with the reference's item | A typed reply with two prompts open in one mailbox would be ambiguous. The reference names the item, so the bare number picks the choice, and a number past the last choice is told the range before the answer path runs |
| Never reply to a forged, unlinked or automatic sender | No backscatter, and no loop with an autoresponder. Linking sends only the confirmation of the link the mail's own code made, after the trust rule passed |
| No listen port | IMAP IDLE and SMTP are outbound, so 8791 stays free and `SERVICE_PORTS` is unchanged |
| A first connect starts at the server's next UID | Mail already in the box never answers anything, and a changed UIDVALIDITY resets the same way |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, 11 targeted files on `4507185e285` | 426 passed, exit 0 |
| Final batch A, the same 11 files | 435 passed, exit 0. Delta +9: five email conformance cases, the email answered-via case, two email setup cases and the email entry of the listener import closure |
| `channel-email.vitest.ts` | 12 passed, exit 0 |
| Final batch B: `answer`, `channel-discord`, `channel-queue`, `channel-teams`, `channel-transports`, `channel-webpush`, `cli-intake`, `cli-run`, `event-intake`, `executor-login`, `installer`, `listener-credentials`, `queue-property`, `runner-kill`, `status` | 15 files, 624 passed, exit 0. No pre-edit baseline was taken for these files, and none of their tests changed |
| AC filters on `channel-email.vitest.ts` | `notice` 3, `forged` 1, `genuine` 1, `token` 1, `no start` 1, `idle` 1, `malformed` 1, `not linked` 1, all passed |
| `channel-approval.vitest.ts -t email`, `channel.vitest.ts -t "one list"`, `channel-link.vitest.ts -t "answer only"` | 1, 3 and 3 passed |
| Final `npm run typecheck` | exit 0 |
| Comment hygiene and the secret-literal pattern on the diff, new files included | no match, exit 1 |
| Whole suite | Not run here. The builder brief keeps it for the coordinator's merge gate |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED, after `repair-derived.cjs` refreshed the graph metadata |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No mail library, no live check.** Every case runs against a fake client. The real binding and the live mailbox check wait for operator action OA-3, which approves a library, supplies a mailbox and an app password, and names the authserv-id.
2. **Plain text only.** An HTML-only reply has no plain part, so it answers nothing. Rich parts and attachments wait for the degradation ladder.
3. **Strict DKIM alignment.** A sender whose mail is signed only by a parent domain (`header.d=example.com` for `ops@mail.example.com`) is refused. Relaxed alignment needs a public suffix list.
4. **Wrong link codes spend the pending code.** An attacker who passes DKIM for their own domain can send five wrong six-digit codes and void the operator's pending code. That is a denial of service only, and the operator mints a new code.
5. **The reference sits in the subject.** The operator's own mail server and client keep it, so anyone who reads that mailbox could answer. They still need DKIM for the linked address, which is the second factor.

### Seams for the merge

- **Mail library binding.** `EmailClientFactory` in `channel-email.ts` is the one seam. `bots.cjs` passes no client, so a real binding adds `client` to the listen context and the send table once OA-3 approves a library.
- **Shared lists.** `channel.ts` (name list, capability row, descriptor), `channel-setup.ts` (imports, `createProbe`, `channelSteps`, `removalLines`, `linkStep`), `bots.cjs` (`LISTEN_TRANSPORTS`, usage line), `delivery.ts` (`CHANNEL_ACKNOWLEDGES`), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows, counts 50/30/20), `channel.vitest.ts` (list string, tier map), `channel-link.vitest.ts` (tier c filter), `cli-setup.vitest.ts` and `first-run-setup.vitest.ts` (channel count), `import-closure.vitest.ts`, the section numbers of `messaging-channels.md`, the step count in `INSTALL-GUIDE.md` and `assets/channels/README.md`. Siblings 009 ntfy answers, 013 Matrix, 014 iMessage and 017 SMS touch the same rows.
- **`delivery.vitest.ts`.** Its unsupported-channel example now names `pager:ops`, because `email` is supported.

### Retaken screenshots

None. No change here alters what the terminal screen draws.
<!-- /ANCHOR:limitations -->
