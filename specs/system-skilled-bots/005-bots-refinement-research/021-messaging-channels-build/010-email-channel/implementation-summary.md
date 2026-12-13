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
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Merged the degradation ladder beside email"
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

The new `lib/channel-email.ts` talks to an injected mail client: SMTP submit, IMAP connect, fetch since a UID, IDLE and close. No mail library is approved yet (OA-3), so the only client is a test fake. On a real host the probe, setup and every send name `email-client-missing` instead of pretending. A send goes only to a linked, lowercase address. It waits its pacing turn, then submits under the shared 30 s limit and classifier: a pre-connect cause code before any part landed is `channel-offline`, SMTP 5xx is `rejected`, 4xx is `server-busy`, and a timeout or any other error is uncertain. The per-part cursor is honoured. Every notice carries `Auto-Submitted: auto-generated`. A prompt mail adds its numbered choices and a reference, `bots-` and 32 hex digits, in the subject and on the last line. The reference is an HMAC of a random record id keyed by a reference key of its own, 256 random bits setup stores in the vault, cut to 128 bits. Nothing on disk outside the vault holds it: `tokens.json` keeps its sha256 digest, and the parts the queue keeps carry a placeholder that names the record, filled in only for the mail. A send resumed after a crash rebuilds the same reference and reuses the notice id the record holds, so a reply to the resumed notice still binds.

Inbound, the listener reads the inbox over IDLE, issues it again every 29 minutes, and after a drop backs off from 5 s, reconnects and reads what it missed. It writes a listener health record on each outcome. Each mail then passes these checks in order:

1. A seen record keyed by UIDVALIDITY and UID drops a mail read before.
2. A mail over 256 KiB, or one that does not parse, is refused unread.
3. The topmost `Authentication-Results` must carry the stored authserv-id, or none when setup pinned that shape with `none`, and hold a `dkim=pass` whose signer (`header.d`, else the domain of `header.i`) equals the domain of the one From address. A `dmarc=pass` is never proof on its own. No other instance of that header is ever read.
4. An automatic mail is dropped, as is the channel's own address. Automatic means an `Auto-Submitted` value other than `no`, a bulk, list or junk `Precedence`, `List-Id` or `List-Unsubscribe`, an empty or `<>` `Return-Path`, or a `mailer-daemon` or `postmaster` sender.
5. An unlinked address is told nothing, unless the mail carries six digits while a link code waits. A correct code links it and is confirmed. With no code waiting, nothing is written for the address.

For a linked address, a first line that is not a bare number, YES or NO gets the start-verb refusal through `mayStartFromChat(..., 'start')`, and nothing is queued. A bare answer must carry exactly one reference. That reference must be found by a constant-time compare over every digest, issued to this address, unspent, unexpired, and the one belonging to the notice the reply answers. The answer then goes through `answerFromChat` as a press, so the tier, the roster and the per-item lock decide it, and the reference burns only once the answer is recorded. A linked address whose mail has no plain-text line, such as an HTML-only reply, is told to answer in plain text. Forged, unlinked and automatic mail gets no reply. No log line names an address, a subject, a body or a reference.

`bots channel setup email` stores the app password, the mailbox address, the authserv-id and the two servers, writes the config and stops at the probe until a library is approved. `bots channel listen email` runs the transport and prints its ready line without the address.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/channel-email.ts` | Created | Mail client interface, parser, trust rule, references, strict answer, IDLE listener, send |
| `runtime/lib/channel.ts` | Modified | `email` in the name list, its capability row and its descriptor at tier c |
| `runtime/lib/delivery.ts` | Modified | `email` acknowledges a send |
| `runtime/lib/channel-setup.ts` | Modified | The email step table with its generated reference key and the warning on a `none` authserv-id, probe, link line and removal line |
| `.skilled/bin/bots.cjs` | Modified | The `listen` transport row (private ready line) and the usage line |
| `assets/channels/email.md`, `assets/channels/README.md` | Created, Modified | The sheet setup prints, with the authserv-id step |
| `skilled-bot-execution/references/messaging-channels.md` | Modified | Section 14 EMAIL, after 12 IMESSAGE and 13 SMS from the integration branch, with the trust rule, the tier row, the secret rows and the listener list; the failure table becomes 15 |
| `INSTALL-GUIDE.md`, `runtime/lib/README.md`, `feature-catalog/operator-loop/messaging-channels.md` | Modified | The eighteenth setup step and the email walk, the module row, the listener list |
| `runtime/tests/channel-email.vitest.ts`, `runtime/tests/fixtures/email/` | Created | 16 cases over a fake mail client and a fake clock; six raw replies, Gmail's and Microsoft 365's stamps among them |
| `runtime/lib/channel-link.ts` | Modified | A run-out lock is dropped on the next pairing write, whichever chat makes it |
| `review/review.md` | Created | The coordinator's review, committed unchanged with its fixes |
| `runtime/tests/channel-support.ts`, `channel-conformance.vitest.ts` | Modified | Email in the conformance matrix through a fake SMTP client. Beside iMessage, SMS, ntfy's declared buttons and the ladder's Telegram and Slack files the counts are 60 cases, 35 undeclared and 25 declared. Email's thread model is `none` |
| `runtime/tests/channel-approval.vitest.ts` | Modified | The answered-via note reaches an email holder |
| `runtime/tests/channel.vitest.ts`, `channel-link.vitest.ts`, `channel-setup.vitest.ts`, `cli-channel-setup.vitest.ts`, `cli-setup.vitest.ts`, `first-run-setup.vitest.ts`, `import-closure.vitest.ts`, `delivery.vitest.ts` | Modified | The list, tier and verb rows, the sheet, the setup walk, the ninth channel offer, the listener closure, and an unsupported-channel example that no longer named a real channel |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was already at `4507185e285`, and the 11 targeted files ran there before the first edit. The transport and its tests came first, then the name list, conformance, the approval note, setup, the CLI row and the docs, each checked with its targeted file. No mail server was contacted and no credential was used: a fake client stands for SMTP and IMAP, and a fake clock drives the IDLE re-issue and the reconnect wait. Two checks were proven by mutation and then reverted: reading the lowest `Authentication-Results` instead of the topmost fails `forged`, and never burning the reference fails `genuine`. The review fixes followed on `8b7e386f4f5`, after a 7-file baseline. Six more mutations, each reverted, made a new case fail: no `header.i` fallback and no DMARC rule fail `providers`, the plain reference in the stored parts fails `notice`, no recovery on resume fails `send errors`, no pending-code gate fails `link spam`, and no read at the re-issue fails `idle`.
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
| The signer falls back to `header.i` | Gmail writes `header.i=@domain` with no `header.d`, so a Gmail mailbox refused every answer. The fallback is still an aligned `dkim=pass` from the topmost header with strict equality, so REQ-001 stands as written |
| No DMARC path | A first fix accepted `dmarc=pass`. The re-check showed DMARC passes on SPF alone and on a relaxed match with a sibling subdomain, and neither provider fixture needs it, so it was dropped and its SPF-only probe is a refusal case |
| Microsoft 365 is pinned by `none` | Its topmost header names no server. Loosening topmost-only was ruled out, so the operator stores `none`, and a pinned host then reads only a topmost header with no authserv-id and refuses one that names any server. The probe, which setup and the listener both run, and the sheet warn that it suits only a cloud-only Exchange Online mailbox with no inbound connectors or hybrid routing, however the value was stored |
| The reference is keyed by a reference key of its own | The queue keeps the parts on disk, so the reference is filled in only at send time, and a vault key lets a resumed send rebuild it. Keying it by the app password let anyone with `tokens.json` test password guesses offline, so setup generates 256 random bits used for nothing else. The lookup also rebuilds the reference from the current key, so rotating the key voids every open prompt |
| Email pairs only while a code waits | Each stranger's six digits wrote a lockout entry forever. With the gate, strangers add at most five entries per code the operator mints, and a run-out lock is dropped on the next write |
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
| Review fixes: baseline on `8b7e386f4f5`, 7 files (`channel-email`, `channel-link`, `channel-conformance`, `channel-webpush`, `cli-channel-setup`, `channel-setup`, `channel-approval`) | 234 passed |
| Review fixes: the same 7 files after | 237 passed, exit 0. Delta +3: the `providers`, `from` and `link spam` cases |
| Review fixes: `channel-email.vitest.ts` | 15 passed, exit 0 |
| Review fixes: `channel-discord`, `channel-teams`, `channel-transports`, `cli-channel`, which reach `pairChat` | 4 files, 180 passed, exit 0. No pre-edit baseline was taken for these, and none of their tests changed |
| Review fixes: `npm run typecheck` | exit 0 |
| Merge of `worktrees/679-bots-claude-code-dark-match` (`ade17bc30d6`, iMessage and the push step) | 12 files conflicted, each resolved keeping both channels. The conformance total went to 55. After: 7 files (`channel`, `channel-link`, `channel-conformance`, `import-closure`, `delivery`, `channel-email`, `channel-imessage`) 233 passed; 8 files (`channel-setup`, `cli-channel-setup`, `cli-setup`, `first-run-setup`, `channel-approval`, `channel-webpush`, `cli-channel`, `installer`) 401 passed; `channel-discord`, `channel-teams`, `channel-transports` 149 passed; each exit 0, and `npm run typecheck` exit 0 |
| Re-check fixes: baseline on `536c1807446`, the 12 re-check files | 454 passed |
| Re-check fixes: the same 12 files after | 456 passed, exit 0. Delta +2: the `reference key` case and the setup case for the `none` warning. `npm run typecheck` exit 0 |
| Merge of `worktrees/679-bots-claude-code-dark-match` (`66e511a86bb`, ntfy answer buttons and the bot author loop) | 3 files conflicted, each resolved keeping both sides: the conformance counts (55/33/22), the email and ntfy link seeders, and the tier table with its paragraph. After: the 12 re-check files 463 passed, `channel-ntfy`, `channel` and `import-closure` 79 passed, each exit 0, and `npm run typecheck` exit 0 |
| Correction on the re-check counts | The 456 (12 files, the tree committed as `9d5f54f1cb3`) and 463 (12 files, the merge tree committed as `43363e20082`) counts were observed, but `cli-channel-setup` passed in them only because the CLI walk, which names no secret store, filed the generated reference key in this host's login keychain. Where no keychain answers, as in the reviewer's sandbox, that case fails. The 454 baseline, the 79 for `channel-ntfy`, `channel` and `import-closure`, and every count from earlier rounds predate the key step and are unaffected |
| Second re-check fixes: 13 files (the 12 plus `channel-ntfy`), fresh log, on `43363e20082` plus this change | 488 passed, 13 files, exit 0. The count of `skilled-bots` login keychain items was 4 before and after the run, so no test wrote the keychain. `npm run typecheck` exit 0 |
| Keychain guard on the email tests | `cli-channel-setup`, `channel-email` and `channel-conformance`: 123 passed, exit 0. The `skilled-bots` login keychain item count was 4 before and 4 after |
| Merge of `worktrees/679-bots-claude-code-dark-match` (`5741262d6b6`, the SMS channel and skill pin references) | 14 files conflicted, each resolved keeping both sides, SMS before email. Recounted by hand and again from the merged matrix: 60 conformance cases, 37 undeclared and 23 declared, where the total line had auto-merged at 55. The install guide had auto-merged at eighteen steps and first run at nine offers; both are nineteen and ten now. Two failures in the skill pin files were fixed here. `cli-golden-output` already failed on the integration head, whose golden file still held the usage text from before SMS; it now holds the SMS and email lines. `bot-check` failed on its `delivery-channel-unknown` fixture, which named `email:ops` as an unknown channel since before this build; it now names `pager:ops`, the same change `delivery.vitest.ts` got. After: batch A, the 13 files plus `channel-sms`, 522 passed, exit 0; batch B, the nine skill pin files plus `first-run-setup`, `cli-setup`, `channel`, `import-closure` and `delivery`, 590 passed, exit 0; `npm run typecheck` exit 0. The `skilled-bots` login keychain item count was 4 before batch A and 4 after batch B |
| Merge of `worktrees/679-bots-claude-code-dark-match` (`2ddd075fb65`, channel reconcile, dead letters and the regenerated golden output) | 2 files conflicted. The channel reference conflicted only on its version line; every line the integration side added is in the merged copy, and the email rows, SMS 13, email 14 and the failure table at 15 hold. The golden output took the integration copy and was regenerated with `BOTS_GOLDEN_UPDATE=1`; its diff against that copy is the one `channel listen` line that adds email. After: batch A 14 files 537 passed; batch B 14 files 590 passed; batch C, `channel-queue` and `command-assets`, 83 passed; each exit 0, and `npm run typecheck` exit 0. The `skilled-bots` login keychain item count was 4 before batch A and 4 after batch C |
| Merge of `worktrees/679-bots-claude-code-dark-match` (`6113862f93b`, the degradation ladder, run cost capture and the Omega research) | 3 files conflicted, each resolved keeping both sides. `channel.ts`: the ladder's thread model on every descriptor, and email's is `none`, so an address whose local part holds `#` is never split as a thread. The channel reference: its version line only; every line the ladder side added is in the merged copy, and the threads table and the refusal paragraph now name email. The conformance counts, recounted by hand from the merged matrix: 5 operations times 12 channels is 60 cases; the true cells are terminal 1, Telegram 4, Slack 4, Signal 1, WhatsApp 1, ntfy 2, Discord 3, Teams 3, web push 2, iMessage 1, SMS 1 and email 2, which is 25 declared and 35 undeclared, where the declared line had auto-merged at 23. The 35 listed undeclared and 25 listed declared case names match. A new `ladder` case checks email's rungs, that an SMTP 550 on a prompt sends no fallback mail, that a resent prompt carries a fresh reference, and that a file part goes and is resent as its link text; it failed when the 550 was marked a form refusal and when the resend sent the caption. The help text did not change, so the golden output was not regenerated; its diff against the integration copy is the one email line. After: batch A 14 files 560 passed; batch B 14 files 590 passed; batch C, `channel-queue`, `command-assets` and `channel-format`, 116 passed; each exit 0, and `npm run typecheck` exit 0. The `skilled-bots` login keychain item count was 4 before the merge and 4 after batch C |
| Whole suite | Not run here. The builder brief keeps it for the coordinator's merge gate |
| `validate.sh --strict` on this folder | Errors 0, Warnings 0, RESULT: PASSED, after `repair-derived.cjs` refreshed the graph metadata |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No mail library, no live check.** Every case runs against a fake client. The real binding and the live mailbox check wait for operator action OA-3, which approves a library, supplies a mailbox and an app password, and names the authserv-id.
2. **Plain text only.** An HTML-only reply has no plain part, so it answers nothing, and the linked address is told to answer in plain text. On the degradation ladder email draws no file and no Markdown, so a file part goes out, and is resent, as its link text, and a Markdown part goes out plain. Email keeps no list of form refusals, because its numbered rung would carry no reference to answer by, so a refused prompt mail ends failed with no second mail.
3. **Strict DKIM alignment.** A sender whose mail is signed only by a parent domain (`header.d=example.com` for `ops@mail.example.com`) is refused. Relaxed alignment needs a public suffix list.
4. **Wrong link codes spend the pending code.** An attacker who passes DKIM for their own domain can send five wrong six-digit codes and void the operator's pending code. That is a denial of service only, and the operator mints a new code. The links file no longer grows with it: at most five entries per minted code.
5. **The reference sits in the subject.** The operator's own mail server and client keep it, and anything that logs or previews subjects sees it, so anyone who reads that mailbox could answer. They still need DKIM for the linked address, which is the second factor. On disk, nothing outside the vault's reference key can rebuild it.
6. **The `none` pin trusts the server to stamp every mail.** A host pinned with `none` reads a topmost header that names no server. Microsoft 365 stamps every mail it takes in. A server that does not would let a sender's own id-less header stand topmost, so the probe and the sheet warn to store `none` only for a cloud-only Exchange Online mailbox with no inbound connectors or hybrid routing. No real provider header was captured: the Gmail and Microsoft 365 fixtures follow the shapes the review named.
7. **Test keys left in the login keychain.** The four CLI runs of the email setup case before the fix filed a generated test key each in this host's login keychain, as `skilled-bots` items with accounts `email-reference-key@<scope>` for deleted temp folders. They hold random test values and nothing reads them. They were left for the operator to remove, because deleting keychain items is not this build's call.

### Seams for the merge

- **Mail library binding.** `EmailClientFactory` in `channel-email.ts` is the one seam. `bots.cjs` passes no client, so a real binding adds `client` to the listen context and the send table once OA-3 approves a library.
- **Shared lists.** `channel.ts` (name list, capability row, descriptor), `channel-setup.ts` (imports, `createProbe`, `channelSteps`, `removalLines`, `linkStep`), `bots.cjs` (`LISTEN_TRANSPORTS`, usage line), `delivery.ts` (`CHANNEL_ACKNOWLEDGES`), `channel-support.ts` and `channel-conformance.vitest.ts` (matrix rows, counts 60/35/25 with iMessage, SMS, ntfy buttons and the ladder's file uploads, the thread design table), `channel.vitest.ts` (list string, tier map), `channel-link.vitest.ts` (tier c filter), `cli-setup.vitest.ts` and `first-run-setup.vitest.ts` (channel count), `import-closure.vitest.ts`, the section numbers of `messaging-channels.md`, the step count in `INSTALL-GUIDE.md` and `assets/channels/README.md`. iMessage (014), ntfy answers (009) and SMS (017) are already merged in beside email, which comes last in each list. Sibling 013 Matrix touches the same rows.
- **`delivery.vitest.ts`.** Its unsupported-channel example now names `pager:ops`, because `email` is supported.

### Retaken screenshots

None. No change here alters what the terminal screen draws.
<!-- /ANCHOR:limitations -->
