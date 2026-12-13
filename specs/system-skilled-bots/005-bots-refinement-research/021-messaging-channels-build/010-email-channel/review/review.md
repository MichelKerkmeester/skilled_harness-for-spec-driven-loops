---
title: "Review: 010-email-channel"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "010-email-channel review"
importance_tier: "normal"
contextType: "general"
---
# Review: 010-email-channel

Reviewed `git diff 4507185e285..HEAD` (commit `8b7e386f4f5`) in worktree `720-r021-010` against `spec.md` REQ-001 to REQ-005, `acceptance-criteria.md` AC-001 to AC-005 and research recommendation #11 (`017-messaging-channels-research/research/research.md`, tier (c) mail). This was a security review, because email is spoofable. Paths below are relative to `.skilled/skills/system-skilled-bots/`.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F-001 | P1 | `runtime/lib/channel-email.ts:641`; `assets/channels/email.md` step 3 | The alignment check accepts only a `dkim=pass` that carries `header.d`. Gmail's own stamp names the signer as `header.i=@domain` and writes no `header.d` (`dkim=pass header.i=@example.com header.s=... header.b=...`). This header shape is from my own knowledge of Gmail and was not checked against a live mailbox. A probe that fed that shape to `trustEmail` with authserv-id `mx.google.com` returned `email-dkim-unaligned`. | The setup sheet uses `mx.google.com` as its example authserv-id. A bot mailbox hosted at Gmail would refuse every genuine answer, and the operator would get no reply explaining why. The failure is closed, not a security hole, but the channel would not work on the provider the docs point to. No fixture covers any real provider's stamp. Reach: any operator whose bot mailbox is at a provider that writes only `header.i`. | When `header.d` is absent, accept a `dkim=pass` whose `header.i` domain (the part after `@`) equals the From domain. RFC 6376 requires `i` to be `d` or a subdomain of it. Add a Gmail-shaped fixture. Alternatively, document which receiving servers work and change the sheet's example. Before OA-3, capture one real header per likely provider. |
| F-002 | P1 | `runtime/lib/channel-email.ts:18`, `:962-963`; `runtime/lib/channel-queue.ts:1088-1090` | The plaintext reference is kept at rest. `promptBody` puts `bots-<32 hex>` in the body. `cursorParts` hands that body to `cursor.plan`, and the queue writes it into the notice entry. A probe in a throwaway world found the reference in `channels/queue/notice-<run>-email.json` after one prompt send. `tokens.json` held only the digest. The entry stays on disk while the prompt is open, because retention spares an open item's entry. | The module header ("stored only as a digest"), the implementation summary and the reference section 12 all state digest-only storage, and this review was asked to hold the change to that property. The reference is the second factor that covers a receiving server that fails to strip forged headers. Anyone who can read the state root, or a backup or sync copy of it, holds a usable reference for every open prompt. The `notice` test checks only `tokens.json`, so it misses this. | Choose one. (a) Store the parts with a placeholder in place of the reference and substitute it at submit time. On a resumed send, mint a new reference for the remaining parts and drop the old record. (b) Accept the residual and correct the three claims to "digest only in `tokens.json`; the notice text in the queue entry carries it until retention". Either way, extend the `notice` test to scan the whole state root. |
| F-003 | P2 | `runtime/lib/channel-link.ts:681-702` (reached from `channel-email.ts:1157-1158`) | The builder's open item, rated below under "Link-code spam". It is confirmed and slightly wider than stated. Five wrong codes from DKIM-valid strangers void the pending email code. Each distinct stranger address also adds a `lockouts` entry that is never pruned, even when no code is pending. In a probe, 205 stranger mails from 205 addresses left 205 entries. | The pending code can be voided at will, so email linking can be denied for as long as an attacker keeps sending. An attacker who owns a domain gets unlimited addresses for free, so `links.json` grows without bound. That file is read on every inbound mail and every send. Availability only: nothing is linked and no reply is sent. | Do not write a lockout for an email sender when no code is pending. Prune `lockedUntil: null` entries once the code they guessed against expires. Optionally, let `bots channel link email` take the expected address, so other senders never reach `pairChat`. |
| F-004 | P2 | `runtime/lib/channel-email.ts:1276-1287` | A re-issue wake (`woke === 'reissue'`) does not read the inbox. Only `exists` does. A mail that lands between `fetchSince` and the start of the IDLE, and that the binding does not report as `exists`, waits until the next mail arrives. | Reconnect reads missed mail once (tested). The re-issue path is the gap in "read missed mail". It depends on how the future binding maps untagged EXISTS responses. | Call `readInbox` after every wake, including `reissue`, which is cheap because the position filters it. Or state in the `idle()` doc that it must resolve `exists` at once when the box grew since the last fetch. |
| F-005 | P2 | `runtime/lib/channel-email.ts:607-613` | The check for automatic mail is narrow. `!auto.startsWith('no')` reads `Auto-Submitted: notreally` as a human mail (probe). `List-Id`, `List-Unsubscribe`, `X-Autoreply`, `X-Auto-Response-Suppress` and an empty `Return-Path` or `MAILER-DAEMON` From are not treated as automatic. | No backscatter is possible, because only a linked address that passed the trust rule is ever written to (verified). What remains is at most one refusal reply per mail to a linked address's non-compliant autoresponder or list copy. Notices carry `Auto-Submitted`, so a compliant responder never starts the exchange. | Compare the first token of `Auto-Submitted` to `no` exactly. Treat `List-Id` or `List-Unsubscribe`, an empty `Return-Path` and a `mailer-daemon` or `postmaster` local part as automatic. Add one case for each. |
| F-006 | P2 | `runtime/lib/channel-email.ts:439-449` | `parseAuthenticationResults` splits each result's properties on whitespace without honouring quotes. One quoted value that contains a space, such as `reason="signature verification failed"` on an unrelated second DKIM result, makes the whole header `email-auth-malformed` (probe). Microsoft 365 stamps that start with `spf=pass` and carry no authserv-id are also refused (probe). | The failure is closed, so this is availability only: genuine answers fail at some providers, and no reply says why. | Tokenise properties with a quote-aware split, the same as `splitOutsideQuotes`, on whitespace. List Microsoft 365 as unsupported in the reference. |
| F-007 | P2 | `runtime/lib/channel-email.ts:132-133`, `:971` | Rating of the reference carried in the subject. It does not widen who can answer. An answer still needs the topmost own-server stamp, an aligned pass, a linked address, the holder check, the reference bound to that address, and the notice's reference when `In-Reply-To` names a notice. It does widen who sees the second factor: MTA logs, notification previews and mailbox listings show subjects more often than bodies. Separately, the comment says the reference is "read without case", but the `bots-` prefix is matched case-sensitively, so `BOTS-<hex>` is not found (probe). | The exposure is acceptable given F-002 and the DKIM gate, but it should be stated. The case mismatch is a small accuracy gap. | Add one sentence to reference section 12 saying the subject copy is visible to anything that logs subjects. Make the prefix case-insensitive (`/i` on the prefix) or reword the comment. |
| F-008 | P2 | `runtime/lib/channel-email.ts:947`, `:972` | A resumed prompt send mints a new `noticeId`. The reference record keeps the first send's id, and that id was never posted, because the last part had not landed. | For a resumed multi-part prompt, a reply's `In-Reply-To` matches no record, so the "another prompt's reference on a reply to this mail" check is lost for that prompt. The reference is still required. | On resume, reuse the record's `messageId` for the last part, looked up by the recovered reference's digest. |
| F-009 | P2 | `runtime/lib/channel-email.ts:958` | When `tokens.json` does not parse, the `SyntaxError` message becomes the queue entry's error message. Node's JSON errors quote a fragment of the input, and that file holds addresses. | Code comments say a queue error "reaches the job's log", so a damaged store could put an address into a log line. Only reachable with a damaged file. | Map the failure to a fixed message, such as `email-store-invalid: tokens.json does not parse`. |
| F-010 | P2 | `runtime/lib/channel-email.ts:1172-1173` | An HTML-only reply from a linked, authenticated address is dropped as `email-body-empty` with no reply. | The operator answered and hears nothing. The address is already authenticated and linked, so telling it is safe. | Queue one line saying a plain-text reply is needed. |
| F-011 | P2 | `runtime/lib/channel-email.ts:648` | The BOM in the `firstLine` regex is a raw invisible U+FEFF character in the source (this cell no longer embeds it). | Easy to lose in an edit, and unreadable in review. | Write `/^\uFEFF/`. |
| F-012 | P2 | `runtime/tests/channel-email.vitest.ts` | Several tricky inputs have no case: display-name, comment and encoded-word From tricks, a Unicode digit (fullwidth `２`, Arabic-Indic `٢`), `List-*` or `MAILER-DAEMON`, and the re-issue gap. My probes show the current code handles the From and digit cases correctly, as listed under Verified below. | Without these cases, a later parser change could regress them unnoticed. | Add a table-driven `fromAddress` case and a digit case to `strict answer`. |

## Link-code spam by a DKIM-valid stranger (builder's open item 4)

I agree that this is denial of service only, and I rate it P2 (F-003). It is confirmed by a probe in a throwaway world.

- **Guessing.** The pending code is per channel and allows five failures in total across all senders (`MAX_PAIR_ATTEMPTS`). A stranger's chance of linking is 5 in 10^6 per minted code. To try at all, the stranger must know the bot's mailbox address and send a mail that passes the trust rule for their own domain.
- **No reply.** A wrong or locked code gets no reply (`channel-email.ts:1161-1163`), so it causes no backscatter.
- **Voiding the code.** The builder's statement holds: five stranger mails void the operator's pending code.
- **What the builder did not state.** The lockout map has no bound, and the attack can be sustained.

Neither point blocks the merge. Both are worth a follow-up before a live mailbox is connected (OA-3).

## What I verified and how

- **The trust rule.** It reads only the first `authentication-results` header. The authserv-id is compared without case. Alignment requires `header.d` to equal the From domain. A mail must have exactly one From header. A tsx probe of `fromAddress` covered display-name, comment, encoded-word, escaped-quote and nested-comment tricks. In each case it returned the real angle address (the attacker's), or null for group, list, route and trailing-text forms. A duplicate `Authentication-Results` with a forged one below, and a folded forged continuation, both resolve on the topmost header only. `Sender` and `Reply-To` are ignored, and a reply goes only to the trusted From.
- **The trust tests can fail.** `forged` asserts that the forged-below, wrong-authserv, unaligned and unstamped mails are refused. Reading the lowest header, dropping the authserv check or dropping alignment would each fail the test.
- **The reference.** It is `randomBytes(16)` (128 bits). `tokens.json` stores the sha256 digest. The lookup runs `timingSafeEqual` over every stored digest with no early exit, and binds the reference to its address and to the notice its `In-Reply-To` names. It burns only when `answerFromChat` returns a reply with no reason (a recorded M07 or M08). The press path runs the tier check, the holder check, the roster and the per-item lock through `answerItem`. The `token` and `strict answer` tests confirm that refused answers burn nothing.
- **The strict first line.** `parseReply` accepts ASCII `[0-9]+`, `yes`, `y`, `no` and `n`. The probe sent fullwidth and Arabic-Indic digits: both read as chat and got the start-verb refusal. A UTF-7 body is refused as malformed. A `multipart/alternative` reply is answered from its plain part (the genuine fixture has plain `2` and HTML `1`). A text/plain attachment that comes first in a `multipart/mixed` is read as the body. That is the operator's own composition, so it is not a finding.
- **Backscatter.** Forged, unlinked, automatic and own-address mail is dropped with no reply (`takeMail` order: seen, size, parse, trust, automatic, own address, link). A send to an unlinked address fails `channel-unlinked` before any mail is written. Every outbound mail carries `Auto-Submitted: auto-generated`.
- **UID and UIDVALIDITY.** Seen records are keyed `uidValidity:uid`. The position is persisted after each mail. The `n+1:*` quirk is filtered (`uid > lastUid`). A changed UIDVALIDITY resets to `uidNext - 1`, which is at-most-once, never a double answer. A mail that throws is retried at the head of the queue. Nothing a sender controls reaches a throwing path: every decode is inside a `try`, and the index stays within the choices.
- **Logs.** Refusals log their kind only. A lost connection logs the error code only. The listen row is `private: true`, so its ready line names no address. The `genuine` test asserts that no log contains the reference, the address, the prompt or the password.
- **The client seam.** `channel-email.ts` imports no `net`, `tls` or `http` module and calls no `fetch`. `bots.cjs` `sendTransports` and `listenVerb` pass no `client`, so a real host gets `email-client-missing` from the probe, from setup and from every send. `cli-channel-setup -t email` asserts that `fetch` is never called and that the password never prints.
- **Comment hygiene.** `git diff -U0 4507185e285..HEAD -- .skilled | grep -nE '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|OA-3|ADR-|specs/)'` found no match (exit 1).
- **Tests and type check:**
  - `npx vitest run --no-coverage tests/channel-email.vitest.ts`: 12 passed, exit 0.
  - `npm run typecheck`: exit 0.
  - The changed test files (`channel-approval`, `channel-conformance`, `channel-link`, `channel-setup`, `channel`, `cli-channel-setup`, `cli-setup`, `delivery`, `first-run-setup`, `import-closure`): 10 files, 404 passed, exit 0.
- **Probes.** The probe scripts are in the session scratchpad. Each stateful probe ran in a throwaway world, with `SKILLED_BOTS_STATE_ROOT` and `HOME` set to a fresh folder that was deleted afterwards.

Not checked: the whole runtime suite, which is the integration branch's gate, and any live mailbox, which waits for OA-3.

## Re-check after the fixes

Re-checked `git diff 8b7e386f4f5..2c2169ee9b6` (the fixes) and the merge `536c1807446` (iMessage and the push step) in worktree 720. Every probe used fakes only, in a throwaway world with `SKILLED_BOTS_STATE_ROOT` and `HOME` set to a fresh folder that was deleted afterwards.

### Status of the first-pass findings

| ID | Status | Evidence |
| --- | --- | --- |
| F-001 | Fixed | `dkimSigner` takes `header.d`, or else the domain of `header.i`. The Gmail fixture `gmail.eml` passes under `-t providers`. In a probe, every case below was refused: a forged lower header over a failing topmost stamp, a `header.i` at a subdomain or parent of the From domain, a `header.d` at a subdomain or parent, `header.d=evil.test` with `header.i=@example.com` (where `header.d` wins), a `header.i` with no `@`, and a passing result that appears only inside a comment. |
| F-002 | Fixed, with a new P2 (F-014) | The queued parts now carry `{prompt reference <record id>}`, and the reference is filled in only for the outgoing mail. After a prompt send, a probe walked the whole state root and found no file containing the reference. A resumed send rebuilds the same reference and reuses the record's notice id, and the record count stays at 1. After an app-password rotation, a resumed send mints a new reference. A reference that was already delivered keeps answering after rotation, because its digest does not depend on the password. That is safe: rotation does not invalidate open prompts, it only re-keys new and resumed ones. |
| F-003 | Fixed, bounded | With no code waiting, 50 strangers wrote 0 lockout entries. With one code waiting, 50 strangers wrote 5 entries and voided the code. Four codes produced 20 entries in total. The remaining residual: the `lockedUntil: null` entries (fewer than five failures from one address) are never pruned. They are bounded at five per code the operator mints, so this is acceptable. |
| F-004 | Fixed | Every wake now reads the inbox, including a re-issue. `-t idle` covers it. |
| F-005 | Fixed | A probe treated each of these as automatic: an `Auto-Submitted` value other than `no` (including `notreally` and an empty value), `List-Id`, an empty or `<>` Return-Path, and `mailer-daemon` or `postmaster` senders. `Auto-Submitted: no (human)` stays human. `X-Autoreply` and `Precedence: auto_reply` are still not covered. That is minor, because no reply ever reaches an unlinked or forged sender. |
| F-006 | Fixed | Properties are now split with quotes honoured. In a probe, `header.d="example.com"` passes. A quoted `reason` that contains `; dkim=pass header.d=example.com` cannot fake a result. A result after a semicolon with no space parses. The Microsoft 365 stamp parses with no authserv-id. |
| F-007 | Fixed | The prefix is matched without case. The reference doc now says the subject copy is visible to anything that logs or previews subjects. |
| F-008 | Fixed | The resume probe above shows the reused notice id. |
| F-009 | Fixed | A damaged or unreadable store now produces a fixed message that quotes none of the file. |
| F-010 | Fixed | A linked address that sends an HTML-only mail now gets `EMAIL_PLAIN_TEXT_REPLY`. |
| F-011 | Fixed | The source now writes `/^\uFEFF/`. |
| F-012 | Fixed | New cases `from`, `link spam` and `providers` were added, and `strict answer` now includes fullwidth and Arabic-Indic digits. |

### New findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F-013 | P1 | `runtime/lib/channel-email.ts:735-738`; `spec.md` REQ-001; `implementation-summary.md` Key Decisions | The new `dmarc=pass` path trusts a mail whose topmost stamp has a passing DMARC result for the From domain. DMARC passes through relaxed alignment by default, and through SPF as well as DKIM. A probe trusted a mail whose topmost stamp was `dkim=fail header.d=example.com; spf=pass smtp.mailfrom=bounce.example.com; dmarc=pass header.from=example.com`. That mail is SPF-aligned only. On the DKIM path, the same probe refused a `header.d=sub.example.com` signer, yet a relaxed DMARC pass built on that signer would be accepted. The summary justifies the path as "the same strict equality", which is not what a DMARC pass guarantees. | The `dkim=pass` rule was chosen to be strict. The DMARC path brings back SPF's shared-infrastructure weakness: when the From domain's SPF includes a shared sending platform, another tenant of that platform can get an SPF-aligned pass. It also brings back relaxed alignment, which accepts any sibling subdomain signer. The reference is still required, so this weakens the first of two factors rather than opening the gate. Neither provider fixture needs the path: Gmail passes through `header.i` and Microsoft 365 through `header.d`. Reach: any linked address whose domain has a DMARC record and an SPF policy that includes shared infrastructure. | Remove the DMARC path. Then REQ-001 needs no amendment, because "aligned `dkim=pass`" holds as written. If the coordinator keeps the path, amend REQ-001 through a decision record approved by the operator, naming SPF-aligned and relaxed-aligned passes as accepted. Correct the summary's rationale, and change the `providers` case so that it pins the decision either way. |
| F-014 | P2 | `runtime/lib/channel-email.ts` `referenceFor`, `issueToken` | `tokens.json` now stores the record id and `sha256(HMAC(app password, record id))` for each record. Together they let anyone test a password guess offline. A probe confirmed it: the right password verifies and a wrong one does not. | Anyone who reads the state root, or a backup or sync copy of it, can run a fast offline guessing attack on the mailbox password. Provider-generated app passwords make this impractical. A human-chosen password used as the "app password" would be at risk. Before this fix, the digests of random references revealed nothing. Separately, when the secret store is the file store under the state root, the app password itself sits on disk there. | Key the HMAC with a separate random key kept in the vault, such as a `<secret>-reference-key` generated on first issue, rather than the app password. A rotation of that key then also has its own clear meaning. |
| F-015 | P2 | `assets/channels/email.md` step 3; `skilled-bot-execution/references/messaging-channels.md` section 13, row "A server with no authserv-id" | The `none` pin, rated honestly. An attacker sending from their own server cannot get a header above the stamp that the receiving Microsoft service prepends, because the receiving MTA adds its trace headers on top. A probe confirmed the topmost-only rule under `none`: a named topmost header with an unnamed pass below it was refused, and an unnamed failing topmost header with an unnamed pass below it was refused. Under `none`, though, there is no RFC 8601 deletion of forged instances, because there is no id to match them against. On any path where Microsoft writes no stamp, the attacker's own unnamed topmost header is the one read, and it passes. Such paths may include inbound connectors from on-premises or partner servers, hybrid routing, and some paths inside one tenant. I did not verify against a live tenant which paths go unstamped. | Without that guarantee, the reference becomes the only factor on an unstamped path. The sheet's current wording, "store none only for such a server", does not tell the operator what to check. | Setup and the sheet should warn plainly. Use `none` only for a cloud-only Exchange Online mailbox that receives mail directly from the internet, with no inbound connectors and no hybrid routing. A header with no server name cannot be told apart from one a sender wrote. On a path Microsoft does not stamp, only the prompt reference protects an answer. Before OA-3, capture a real Exchange Online header to confirm that it stamps every external mail, and check whether its `ARC-Authentication-Results`, which carries a server name, could pin a named id instead. |

### The merge

`536c1807446` kept both channels in every list: the `CHANNEL_NAMES` order ends `imessage`, `email`, and both rows are in `LISTEN_TRANSPORTS` and the usage line. iMessage keeps section 12 of the reference, email is section 13 and the failure table is section 14. The conformance counts are 55/34/21.

### Should REQ-001 be amended?

Only if the DMARC path stays. AC-001 now records the widening "as the coordinator directed", but REQ-001 is unchanged and no decision record backs the change. That leaves the frozen requirement and the code saying different things. My recommendation is F-013: drop the DMARC path and keep REQ-001 as written. The `header.i` fallback is a reading of "aligned `dkim=pass`" and needs no amendment. If the operator wants DMARC accepted, amend REQ-001 to "aligned `dkim=pass`, or a `dmarc=pass` for the From domain, which also admits SPF-aligned and relaxed-aligned passes", backed by an ADR.

### Checks on the re-check

- A run of 12 files in a throwaway root passed 454 tests, exit 0. It covered `channel-email`, the seven builder files (`channel-link`, `channel-conformance`, `channel-webpush`, `cli-channel-setup`, `channel-setup`, `channel-approval`), the other tests that call `pairChat` (`channel-discord`, `channel-teams`, `channel-transports`, `cli-channel`) and `channel-imessage`.
- `npm run typecheck`: exit 0.
- A comment-hygiene grep on the added lines of `channel-email.ts`, `channel-link.ts` and `channel-email.vitest.ts` found no match (exit 1).

## Second re-check

Re-checked `git diff 536c1807446..9d5f54f1cb3` (the fixes) and the merge `43363e20082` (ntfy answer buttons and the bot author loop) in worktree 720. Probes used fakes only, in a scratchpad world with `SKILLED_BOTS_STATE_ROOT` and `HOME` pointed at a fresh folder. The F-011 rows above used to hold raw U+FEFF characters that I wrote. They now read `\uFEFF`, and the file holds no raw U+FEFF.

### Status

| ID | Status | Evidence |
| --- | --- | --- |
| F-013 | Fixed | The DMARC path is gone (`channel-email.ts:747-748`). REQ-001 holds as written and needs no amendment. Each of these was refused `email-dkim-unaligned` in a probe: my F-013 probe (topmost `dkim=fail`, `spf=pass` for a bounce subdomain, `dmarc=pass`), a DMARC-only pass, and a sibling `header.d=mail.example.com` signer with `dmarc=pass`. The `header.i` fallback still needs an aligned `dkim=pass` in the topmost trusted header. It was refused for `dkim=fail` or `temperror` with an aligned `header.i`, for an aligned `header.i` only in a lower forged header, for a subdomain `header.i`, for another domain's `header.i`, for `header.d=evil.test` with an aligned `header.i`, for a `header.i` on an `spf` result, and under a wrong authserv-id. A genuine `header.i` stamp passes. |
| F-014 | Fixed | Setup now generates `<secret>-reference-key` (`randomHex(32)`, so 64 hex digits and 256 bits) through `generatedSecretStep`. `settings` refuses a malformed key: a probe got `email-reference-key-invalid`. A probe also confirmed the reference handling. No file under the state root holds a sent reference. `tokens.json` with the right app password does not verify. Only the vault's reference key rebuilds a digest, so `tokens.json` alone allows no offline guess. A resumed send reproduces the same reference and notice id. After the key rotates, an open prompt's delivered reference is refused `email-token-key-rotated`: nothing is answered or burnt, and the linked address gets the "did not match an open prompt" reply. A send resumed after rotation mints a new reference, and that reference answers. With the vault's file store, the key is a 0600 file under the state root. The reference says "nothing on disk outside the vault", which is accurate. |
| F-015 | Fixed | The `none` warning text is in setup (`EMAIL_AUTHSERV_NONE_WARNING`, printed by `emailAuthservStep` when `none` is stored), in sheet step 3 (`assets/channels/email.md:23`) and in reference section 13 (row "A server with no authserv-id"). The wording names a cloud-only Exchange Online mailbox, no inbound connectors, no hybrid routing, and the reference as the only factor on an unstamped path. See F-017 for one gap. |
| F-005 residual | Fixed | In a probe, `X-Autoreply: yes`, `Precedence: auto_reply` and `Precedence: AUTO_REPLY` all read as automatic, and a plain human mail does not. |

### The merge

`43363e20082` kept both link seeders in `channel-support.ts` (`seedNtfyReplyLink` and `seedEmailLink`) and both conformance cases. The conformance test expects 55 cases (`channel-conformance.vitest.ts:105`). The reference tier table keeps email on tier c and ntfy, which answers through its reply topic, on tier d, and ntfy's descriptor is still `tier: 'd'`.

### New findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F-016 | P1 | `runtime/tests/cli-channel-setup.vitest.ts:804-822` with `runtime/lib/channel-setup.ts:1224` | The email setup test fails at HEAD, and it fails every time. In my batch and again when run alone, `email: checks the stored values with no network and names the missing mail client, never the password` failed with `expected ... to contain 'bots: email probe failed: email-client-missing...'`. Its stdout holds only the sheet. The test stores five values. Setup now has a sixth step, the generated reference key, before `config`, so the walk no longer reaches the probe. The harness passes its own explicit env (`channel-support.ts:101-110`), so my throwaway env did not cause this. Neither `9d5f54f1cb3` nor the merge touched this email case. | A test in the child's own changed set is red. The commit message reports 456 passed for a 12-file run that includes this file, and the failure shows that number does not match this HEAD. The integration branch's whole-suite gate would fail on it. | Update the case for the sixth value: store `email-reference-key`, or assert that the walk generates it before the probe. Then rerun `cli-channel-setup` alone and record the real count. |
| F-017 | P2 | `runtime/lib/channel-setup.ts:361-374` | The `none` warning prints only when setup's own step stores the value. When `email-authserv-id` was set beforehand through `bots secret set`, which reference section 13 shows as a manual path, the step reads as done and the warning never prints. | An operator who follows the manual path never sees the warning at setup. The sheet and the reference still carry it, so this is minor. | Have the step's `check` print the warning whenever the stored value is `none`, or print it in the probe step. |

### Checks on the second re-check

- A run of 13 files in a throwaway root (the 12 re-check files plus `channel-ntfy`): 12 files passed, 1 failed, 487 passed and 1 failed, exit 1. The only failure is F-016, and it reproduces when `cli-channel-setup -t email` runs alone (1 failed, 1 passed, exit 1).
- `npm run typecheck`: exit 0.
- A comment-hygiene grep on the added lines of `channel-email.ts`, `channel-setup.ts`, `channel-link.ts`, `channel-email.vitest.ts` and `channel-setup.vitest.ts` found no match (exit 1). `channel-email.ts` holds no raw U+FEFF.

## Third re-check

Re-checked `cb29f8a466c` (F-016 and F-017), `bd1b4e6de7f` (email tests kept off a keychain) and `8424132d4b3` (the secret names row), and the merges `be047085b59` (SMS and skill pins) and `99792f7405b` (reconcile and dead letters), in worktree 720. All runs and probes used fakes only, under `SKILLED_BOTS_STATE_ROOT` and `HOME` pointed at a scratchpad folder. A recording fake `security` and `secret-tool` sat first on `PATH`. No real keychain program was run.

### Status

| ID | Status | Evidence |
| --- | --- | --- |
| F-016 | Fixed | The CLI email case now stores all six values in the file store, `email-reference-key` among them, and reaches the probe. A new case covers a walk that has to make the key itself: with no keychain program on `PATH`, the key lands in the file store and the walk reaches `email-client-missing`. Each case asserts that every stored name's backend is `file`. `cli-channel-setup` passed in the batch below. |
| F-017 | Fixed | The warning moved into the email probe (`channel-email.ts`, `EMAIL_AUTHSERV_NONE_WARNING`, logged when the stored authserv-id is `none` without regard to case). Setup's probe routes that log to `io.out`, and `listen` routes it to stderr, so the warning prints however the value was stored. `channel-setup` covers three cases: stored by setup, set beforehand as `None` with `bots secret set`, and a named server. The warning prints exactly once for each `none` case and never for the named one. The line names no address. |

### No email test reaches a keychain

- **Fake on `PATH`.** I ran the full 17-file batch below with a recording fake `security` and `secret-tool` first on `PATH`. A probe confirmed that `hostKeychainProgram()` resolved to the fake under that `PATH`. Nothing called the fake: no call log was ever written.
- **Where the CLI vault reads `PATH`.** The CLI passes no `secretOptions` (`bots.cjs` has none), so its vault reads `process.env.PATH`. The CLI email cases stub that to node's own folder plus `/bin`, which holds no keychain program on macOS, and assert that every name is file-backed.
- **The library email tests.** They store values with `store: 'file'` and `env: { PATH: '' }`. Their transports read file-backed entries, which spawn no program.
- **Limit of the proof.** The run proves no call happened in these 17 files. It does not cover a future test that writes a secret without naming the file store while `/usr/bin` is on `PATH`.

### Hand-corrected counts

- **Conformance: 60 = 37 undeclared + 23 declared.** Confirmed by recomputing it. The count is `CONFORMANCE_OPERATIONS` (5) times `CHANNEL_NAMES` (12, SMS included), which is 60. The declared count is the number of true cells in the test's `capabilityMatrix()`, which is 23: terminal 1, telegram 3, slack 3, signal 1, whatsapp 1, ntfy 2, discord 3, teams 3, webpush 2, imessage 1, sms 1, email 2. A probe found 0 cells where the test matrix differs from the library's `CAPABILITY_MATRIX`. For the degradation-ladder merge, recompute with the same rule. The total changes only if the ladder adds a channel or an operation to `CONFORMANCE_OPERATIONS`. The declared count changes for each capability cell the ladder turns on, and the two matrices must still agree cell for cell.
- **Install guide: nineteen steps.** Confirmed. The table lists 9 fixed steps (`state`, `config`, `bot`, `commit-trigger`, `checker`, `job:drain`, `tool:cargo`, `screen`, `font`) and 10 channel offers.
- **First run: 10 no answers.** Confirmed. `CONFIGURED_CHANNELS` holds the 11 network channels, and first run drops `imessage` (`first-run-setup.ts:1244-1245`). That leaves 10 offers, telegram through email with SMS included, and the test answers each with one `no`.

### Reconcile and dead letters with an email entry

This was a probe on the transport with a fake client.

- **Dead letter.** A prompt whose submission timed out ended `unknown` (`timeout`) and is listed as a dead letter with 1 part and no landed parts. The entry on disk holds no reference, and its error message names no address.
- **Reconcile.** The email transport defines no `reconcile`, so `reconcileUnknown` returns no lines for it. The unknown entry waits for the operator, and nothing is resent on its own.
- **Resend.** `resendDeadLetter` queues the original text under a `resend-` key, with no placeholder and the item kept. The drain then issues a new record and fills a new reference into the mail. No dead letter is left after that.
- **Answering after a resend.** A reply that carries the original reference (it may have landed) answers through its own record. A later reply that carries the new reference with another choice gets the "already answered" reply and leaves the answer unchanged. No file under the state root holds either reference, and no log line names the address.

### New findings

None.

### Checks on the third re-check

- The 17 files ran in a throwaway root with the recording fake keychain programs first on `PATH`: `channel-email`, `channel-link`, `channel-conformance`, `channel-webpush`, `cli-channel-setup`, `channel-setup`, `channel-approval`, `channel-discord`, `channel-teams`, `channel-transports`, `cli-channel`, `channel-imessage`, `channel-ntfy`, `channel-sms`, `channel-queue`, `command-assets` and `bot-check`. All 17 files passed, 707 tests passed, exit 0, and the fake recorded no keychain call.
- `npm run typecheck`: exit 0.
- A comment-hygiene grep on the lines added since `43363e20082` in `channel-email.ts`, `channel-setup.ts`, `channel-email.vitest.ts`, `channel-setup.vitest.ts` and `cli-channel-setup.vitest.ts` found no match (exit 1).

## Final confirm after the degradation ladder

Re-checked the merge `202d02e3fc7` (the degradation ladder, run cost and the Omega research) in worktree 720. Probes and runs used fakes only, under `SKILLED_BOTS_STATE_ROOT` and `HOME` pointed at a scratchpad folder, with recording fake `security` and `secret-tool` first on `PATH`. The fakes recorded no call.

### Counts

- **Library matrix: 25 declared of 60.** A probe recounted `CAPABILITY_MATRIX` cell by cell over the five conformance operations and the 12 channels: terminal 1, telegram 4, slack 4, signal 1, whatsapp 1, ntfy 2, discord 3, teams 3, webpush 2, imessage 1, sms 1, email 2. That gives 25 declared and 35 undeclared. The builder's recount is right. Telegram and Slack each gained their `file` cell from the ladder, and the 23 the declared line had auto-merged at was stale.
- **The test's own matrix agrees.** `capabilityMatrix()` in `channel-support.ts` differs from the library's matrix in 0 cells.
- **The case lists agree.** `channel-conformance.vitest.ts` lists 60 `runCase` cases, 35 under R1 R2 and 25 under R3 R4 R5. None is duplicated, each case's title matches its `runCase` argument, and the set equals `conformanceCases()` exactly, with nothing missing and nothing extra. The two Telegram and Slack `file` cases moved from the undeclared list to the declared list.

### The email ladder

| Rule | Right? | Does the `ladder` case fail when the rule is broken? |
| --- | --- | --- |
| A prompt always takes the buttons rung | Yes. Email declares buttons and sets no count or label cap, so `promptRung('email', ...)` is `buttons` for any list, the empty list included. | Yes. Capping email at 10 buttons in a scratch copy failed `expected 'numbered' to be 'buttons'` (`channel-email.vitest.ts:448`). |
| An SMTP 550 ends `failed` with no fallback mail | Yes. The email transport never sets `formRefused`, so `refusedOutright` is never true and the drain sends no second mail. A fallback mail would carry no reference anyway. | Yes. Marking the 5xx `formRefused` in a scratch copy failed `expected [ {...} ] to deeply equal []` (`:469`). |
| A resent file part goes out as its link text | Yes. `resendDeadLetter` requeues a file entry's fallback as plain text, and the test pins `[link]`. | For the resend, yes: the builder's own mutation (resending the caption) covers it. For the first send, no: see F-018. |
| `threadModel: 'none'` keeps `ops#oncall@example.com` whole | Yes. `chatTarget` and `splitChatThread` leave the address unsplit, and the conformance thread case pins it. | Not mutated. The assertion is direct. |

### The builder's flagged gap: a buttons prompt with no choices

This was a probe through `drainQueue` with the email transport over a fake client.

- **With the production hook.** Both an item with two options and a yes or no item go out on the buttons rung with a reference.
- **With no `beforeSend` hook.** The drain sees `choices === null`, falls to `numbered` and sends the fallback text with no reference (`channel-queue.ts:1332-1334`). The mail is delivered, and a reply to it is refused "no reference": it fails closed and answers nothing.
- **When the hook refuses.** The entry is held, still `queued`, and not sent.
- **Every production drain passes the hook.** The three channel-queue drains in `bots.cjs` (lines 2190, 2245 and 2691) each pass `drainHooks`, whose `beforeSend` returns `writePromptEntry`'s choices, a `string[]` that is never null. The other `drainQueue` calls in `bots.cjs` belong to the request queue.
- **Verdict.** No production path reaches the gap, so it is not a finding. If a future caller drains without the hook, an email prompt would arrive unanswerable by mail. That fails closed, but the operator would not be told. Optional hardening: have the email transport refuse, or add a reference to, a `text` intent that carries an `itemId`.

### New finding

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F-018 | P2 | `runtime/tests/channel-email.vitest.ts:485-494` | The `ladder` case never sees the text of a file part's first send on email. That send fails with a 550 before the fake records it. The case checks only the recorded form `link` and then the text of the resend. In a scratch copy I made the shared `link` rung send the caption instead of the fallback (`planFor`, `channel-queue.ts:1089-1090`). `ladder` still passed, and so did `channel-queue` and `channel-format` (106 passed). `channel-transports` and `cli-channel` did not load in the scratch copy, so whether they catch it is UNKNOWN. | The message's claim that "a file part goes out as its link text" has no email test on the first send, and a regression in the shared rung could send the bare caption, which loses the file. The behaviour at HEAD is right. | In `ladder`, send one file part that succeeds and assert `mail.sent[0].text` is the link. The shared rung's own test belongs to the ladder child. |

### Checks

- The 18 files ran in a throwaway root with the recording fake keychain programs first on `PATH`: `channel-email`, `channel-link`, `channel-conformance`, `channel-webpush`, `cli-channel-setup`, `channel-setup`, `channel-approval`, `channel-discord`, `channel-teams`, `channel-transports`, `cli-channel`, `channel-imessage`, `channel-ntfy`, `channel-sms`, `channel-queue`, `command-assets`, `bot-check` and `channel-format`. All 18 files passed, 763 tests passed, exit 0, and the fakes recorded no keychain call.
- `npm run typecheck`: exit 0.
- A comment-hygiene grep on the lines the merge added to `channel.ts`, `channel-email.ts`, `channel-email.vitest.ts`, `channel-conformance.vitest.ts` and `channel-support.ts` found no match (exit 1).
- Mutation runs took place in a scratchpad copy of the runtime only. The worktree's code was not edited.

COUNTS p0=0 p1=0
