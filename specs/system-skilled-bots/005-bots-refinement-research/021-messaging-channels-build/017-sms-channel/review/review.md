---
title: "Review: 017-sms-channel"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "017-sms-channel review"
importance_tier: "normal"
contextType: "general"
---
# Review: 017-sms-channel

Reviewed `git diff 8a897d1341d..HEAD` (one commit, `d6c9f6da70b`) in worktree `714-r021-017` as security and cost work. Paths below are relative to `.skilled/skills/system-skilled-bots/runtime/` unless they start with `.skilled/`.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F-001 | P1 | `lib/channel-sms.ts:279` | `smsChoiceNumber` takes a number glued to letters or punctuation. Its lookahead only refuses a following digit, so `1st thing tomorrow` reads as 1, `2nd thoughts: no` as 2, and `1.5`, `1-800 call me` and `1, wait no` as 1. Observed with a tsx probe: each returned a number, while the shared `parseReply` returns `chat` for every one of them. | On a yes or no prompt, choice 1 is YES, so a person texting `1st let me check` approves the run. The shared grammar refuses these on purpose ("a line that carries punctuation stays a chat message and never answers a prompt by accident"). The spec asks for a leading choice number, and `1st` is not one. | Require the digits to be their own token: followed by whitespace or the end of the text (a lookahead of `\s` or `$`). Add `1st`, `2nd`, `1.5`, `1-800` and `1,` to the keyword case as null. Separately, the spec's own rule still lets `1 sec` approve a yes or no prompt; the coordinator may want to tighten that to a bare number, which also matches the other channels. |
| F-002 | P2 | `lib/channel.ts:338`, `lib/channel-sms.ts:417` | The only replay defence is the `MessageSid` seen record, and the listener's tick prunes SMS seen records after 7 days plus 2 hours (`redeliveryWindowMs: UNDOCUMENTED_REDELIVERY_MS`). Twilio's signature carries no timestamp. Observed with a tsx probe: a record written at t0 is gone after `pruneSeenRecords` at t0 + 8 days, and `readSeenRecord` returns null. A seen file that does not parse also reads as unseen, and `markSeen` ignores the `false` that `writeSeenRecord` returns on `EEXIST`. | A captured signed request (an ingress or proxy log that keeps headers and body, a Twilio debugger entry, or anyone able to post to `127.0.0.1:8788`) replayed after the prune is taken again. A replayed `1` from the linked phone answers whichever single prompt is delivered to that phone at the time, not the one it was sent for. Rated P2 because the capture needs access the default deployment does not give. | Keep SMS seen records for good (`redeliveryWindowMs: null` for sms, one small file per inbound text), or much longer than the other channels. For a stronger bound, before an answer fetch the message by sid over REST and require `direction` inbound and a recent `date_created`. |
| F-003 | P2 | `lib/channel.ts:1158`, `lib/channel-approval.ts:682` | An out-of-range number from a linked phone (`3` on a two-choice prompt) gets M20, `Reply with a number from 1 to 2, or NO.` SMS never takes `NO`. A prompt with custom options also has no deny path on SMS, while every other channel accepts `no` for any prompt. | The one hint the phone gets tells the operator to send a word the channel ignores, and the word then earns no reply at all. | A numbers-only variant of M20 for `NUMBERED_ANSWERS_ONLY` channels (for example `Reply with a number from 1 to N, or answer on the host.`), and document that a deny on a custom-option prompt is answered on the host. |
| F-004 | P2 | `lib/channel-link.ts:432`, `.skilled/bin/bots.cjs:639`, `.skilled/bin/bots.cjs:855` | The 52-character bound on an SMS base secret name is not checked. `startLink` bounds only whatsapp (48) and the CLI checks 64. A 53 to 64 character base passes `channel link sms --secret` and setup, then `<base>-webhook-url` (and `-account-sid` from 54 up) is refused by the vault. The builder lists this as known limitation 3. | Fails closed (no security hole), but setup stores the auth token and then stops part way, and `listen sms` refuses with `secret-name-invalid` on a name the link verb accepted. | `SMS_SECRET_MAX = 52` beside `WHATSAPP_SECRET_MAX`, used in `startLink` and the setup base check, with one test. |
| F-005 | P2 | `tests/event-intake.vitest.ts:711`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md:2008`, `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/references/schedule-lifecycle.md:56`, `.skilled/skills/system-skilled-bots/feature-catalog/scheduling/launchd-installer.md:34` | The new reservation of port 8788 against an intake job has no test: the reserved-port case still lists only 8080 and 8787. The three docs still say only 8080 and 8787 are reserved, and the launchd page lists the listener channels without sms. | Reverting the `SMS_LISTEN_PORT` row in `RESERVED_INTAKE_PORTS` fails no test, so an intake job could later take the SMS listener's port and leave one of the two jobs restarting every minute. | Add `[8788, 'the SMS listener']` to that test's list and update the three lines. |
| F-006 | P2 | `lib/channel-sms.ts:337`, `lib/channel-sms.ts:774`, `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md` section 9 Pacing row | The pacer is keyed by recipient (`pacer.wait(intent.conversationId)`) and spaces API calls, not segments. Twilio's long-code limit is per sending number and per segment, and one 1600-character part is up to 11 GSM-7 or 24 UCS-2 segments. Each transport instance (listener, `bots channel drain`) has its own pacer. The reference says "One text a second to one phone, the rate a long code sends at", which describes the wrong limit. | Rating: adequate for the expected load of one or a few linked phones, because Twilio queues over-rate sends on its side rather than refusing them; the pacer is not what keeps the host under the number's limit. The doc line misleads anyone sizing costs or adding recipients. | Key the wait by the sending number (one key for every send) so sends from one Twilio number are spaced, and correct the Pacing row to say the limit is the sending number's and Twilio queues the excess. |
| F-007 | P2 | `lib/channel-sms.ts:453`, `lib/channel-sms.ts:497` | Every `@...` text and every out-of-range number from a linked phone queues one outbound text, with no cap. SMS From is spoofable, so a sender spoofing the linked number can make the host text the operator once per inbound message. | Not toll fraud to a number of the attacker's choosing (the reply only reaches the linked phone), but a 1:1 cost amplifier on a paid channel. | Tell a phone once per window, as `claimAttachmentNotice` does for attachments, or drop the start-refusal reply on SMS. |
| F-008 | P2 | `lib/delivery.ts:428` | Delivery sends a prompt to any `sms:` target a bot definition names, linked or not. The child's own "not linked" test delivers a prompt to the unlinked `STRANGER` number. Inbound handling never texts an unlinked number, but outbound delivery does. | Each send is a fee, and a target can be any number on earth, international premium ranges included, if a definition is edited. This is the shared delivery model, but SMS is the first channel where it costs money per message. | Either refuse an `sms:` target that no link names, or make Twilio Geo Permissions (allow only the operator's country) an explicit OA-8 setup step in `assets/channels/sms.md` and the reference. |
| F-009 | P2 | `lib/channel-sms.ts:571` | The signature is checked against the stored URL only. Twilio's own helper libraries check the URL both with and without an explicit default port (`:443`), because Twilio is not consistent about it. A tsx probe confirms a signature over `https://h.example:443/sms` is refused when `https://h.example/sms` is stored. Inferred from the Twilio library behaviour, not observed against live Twilio. | Fails closed: every text gets 403 and Twilio logs error 11200, so the operator sees no answers rather than a hole. | Accept the stored URL or its default-port twin, as Twilio's libraries do. Both bind to the operator's own host, so the check stays as strong. |

## What I verified and how

- **Signature check.** Read `twilioSignature` and `twilioSignatureOk`. The URL comes from the vault value `<base>-webhook-url`, never from the request's Host header or path, so a tunnel or proxy cannot change what is signed. Names are sorted and a repeated name's values are sorted too, which a tsx probe confirmed. The header must be 27 base64 characters plus `=` (20 bytes) before `timingSafeEqual` runs on equal-length buffers. A missing header answers 403 before the form decode. A non-form content type or a malformed form answers 400, and a wrong signature answers 403 before any field is read. The decode is strict (fatal UTF-8, `decodeURIComponent` throws), so the signed string and the acted-on fields cannot differ. Test `signature:` covers missing, wrong token, other URL, tampered body and non-base64, and then the correctly signed request is taken.
- **No text starts a run or chats.** `takeText` has no enqueue path. A text starting with `@` from a linked phone only produces the refusal line, and `mayStartFromChat` returns `verb-refused` for start and chat at tier e before the roster is read, so the M17 and M24 branches cannot fire. The listen verb's sink (`.skilled/bin/bots.cjs:2359`) only triggers a drain, so the pushed inbound event carries no authority.
- **Only a leading number from a linked phone answers.** An unlinked `From` goes to `pairChat`, and only the `linked` outcome queues a reply, so a wrong code, a lockout or a word from a stranger earns nothing (test `not linked`). A linked phone's number reaches `answerFromChat` as the bare number, which still applies the tier, the delivered-prompt filter, the roster and the per-item lock. A six-digit code from a linked phone is no choice (three-digit cap plus the digit lookahead). See F-001 for glued tokens.
- **Toll fraud from inbound.** Every queued reply is keyed to `inbound.from`, and the only reply to an unlinked number is the link confirmation earned by the host's own code (five-minute TTL, attempts capped across all senders by `MAX_PAIR_ATTEMPTS`). See F-007 and F-008 for the cost paths that remain.
- **Carrier keywords.** STOP, START, HELP, yes, no and the empty body from a linked phone answer nothing and queue no reply (test `keyword`). The webhook answers every taken request with empty TwiML, so Twilio sends no auto-reply on the host's behalf. An opted-out recipient's send ends `sms-opted-out`, not retryable.
- **Loopback bind and port.** `listen(listenPort, '127.0.0.1')`, and the test reads the bound address back. Port 8788 is added to `RESERVED_INTAKE_PORTS` (untested, F-005). The listener label is derived from the one channel-name list, so `listen:sms` is valid.
- **Dedupe across restarts.** Seen records are files written with `link` (no overwrite). The check and the write in `takeText` are synchronous in one process, and the listen lease refuses a second listener, so two deliveries of one sid cannot both pass. The record survives a restart, but not the prune (F-002).
- **`NUMBERED_ANSWERS_ONLY` scope.** It holds only `sms`, `choiceBlock` defaults `numbersOnly` to false, and the other callers (`delivery.ts:373`, `.skilled/bin/bots.cjs:2158`) pass two arguments, so every other channel still prints `Reply YES or NO.`. The secret-literal check at `delivery.ts:373` runs over the word form; the SMS variant only swaps one fixed literal, so no unchecked user text reaches the phone.
- **Secrets and bodies.** The token is read per call and travels only in the Basic header. Send errors are redacted for both the token and the Basic credential. No log line carries a body or the webhook URL value. The setup link line names the secret, not its value.
- **Comment hygiene.** `git diff -U0 8a897d1341d..HEAD -- .skilled/bin .skilled/skills/system-skilled-bots/runtime` searched for spec paths, phase numbers, task, REQ, AC, CHK and OA ids: no match, exit 1.
- **Tests run in the worktree** (with `SKILLED_BOTS_STATE_ROOT` and `HOME` set to a throwaway folder under the scratchpad):
  - `npx vitest run --no-coverage` on `channel-sms`, `channel`, `channel-conformance`, `channel-link`, `channel-setup`, `cli-channel-setup`, `delivery`, `installer`, `import-closure`, `first-run-setup` and `cli-setup`: 11 files, 467 passed.
  - `npx vitest run --no-coverage tests/channel-sms.vitest.ts`: 17 passed, exit 0.
  - `npx vitest run --no-coverage tests/event-intake.vitest.ts -t "refuses the ports"`: 1 passed, exit 0. It still lists only 8080 and 8787 (F-005).
  - `npm run typecheck`: exit 0.
  - Two tsx probes against the worktree's modules: the choice parser compared with `parseReply` (F-001), signature sorting and port variants (F-009), and the seen-record prune (F-002).
- **Not run.** The whole suite (left to the integration branch, as the brief says), and no live Twilio call.

## Re-check

Re-read `git diff d6c9f6da70b d5ef7985e66` (the fixes) and `git show --cc 53e61c4e1b9` (the merge of the integration branch with Discord). Probes used a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME` under the scratchpad, deleted afterwards.

### Finding status

| ID | Status | Evidence |
| --- | --- | --- |
| F-001 | Fixed | `smsChoiceNumber` now needs the whole text to be one number from 1 to 999 with only whitespace around it. Re-ran the probe: `1st thing tomorrow`, `2nd`, `1 sec`, `1.5`, `1, wait no`, `1-800 call me`, `2nd thoughts: no` and `1` then a newline then `STOP` all give null. Arabic-Indic (U+0661, U+0662), extended Arabic-Indic (U+06F1), Devanagari (U+0967), full-width (U+FF11, U+FF12) and mathematical bold digits all give null, because the class is ASCII `[0-9]`. `01`, `001`, `0`, `00`, `+1`, `-1`, `1e0`, `0x1`, `1 2`, `1000` and a zero-width space beside the digit give null. Whitespace padding (space, tab, NBSP, em space, leading or trailing newline, CRLF) still reads the bare number, and a leading BOM reads as 1 because JS `\s` includes U+FEFF; both are still one bare number, so that is accepted. The keyword case lists the glued texts as no answer. |
| F-002 | Fixed | `redeliveryWindowMs: null` for sms, so `pruneSeenRecords` returns 0 for it (a test prunes at now plus 8 days and expects 0). Growth: a forged request fails at the 403 before `takeText` runs, and the 405, 413 and 400 paths come earlier still, so unsigned traffic writes no seen record and no reply-cap file. A record is written only for a Twilio-signed text, one per real inbound message, which its sender and the operator both pay for. That growth is bounded by paid traffic, not by forged traffic. Accepted as residual. |
| F-003 | Fixed | M20 takes `numbersOnly`, and `answerFromChat` passes it from `NUMBERED_ANSWERS_ONLY` on all four M20 paths. SMS reads `Reply with a number from 1 to N, or answer on the host.` Other channels keep `or NO.`. |
| F-004 | Fixed | `SMS_SECRET_MAX = 52` through `channelSecretMax`, applied in `startLink` and in a new `startRefusal` that setup, check and plan run before any step, so nothing is stored. `cli-channel-setup -t sms`: 4 passed. |
| F-005 | Fixed | The event-intake case now lists `[8788, 'the SMS listener']` (1 passed). USER-GUIDE, schedule-lifecycle and launchd-installer name 8788 and sms. |
| F-006 | Fixed | `pacer.wait(from, false)`: the wait is now keyed by the sending number. The reference's Pacing row names the per-number and per-segment limit and Twilio's queueing. |
| F-007 | Fixed, with F-010 below | `claimRefusalReply` allows at most 3 replies per linked phone per hour, kept in `channels/sms-replies/<sha256 of phone>.json`. It is reached only after the link check, so only linked phones get a file. |
| F-008 | Fixed | Delivery marks a tier e target that no link names `not-attempted` with `channel-not-linked` (a links file that does not read refuses too). The transport refuses `sms-not-linked` before reading any secret or making a call. The tier is checked by value, and Discord is tier a, so only sms is affected. Test: the delivery row and a direct send both refuse. |
| F-009 | Fixed | `signedUrlForms` adds or removes `:443` only for an `https` URL with a plain host. A probe shows `:8443`, a userinfo URL and another host stay single-form, and a signature over `https://evil.example/sms` is refused against every form. |

### New finding

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F-010 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/channel-sms.ts:567` | The cap exempts only M07. Every other reply to a real numbered answer counts against it: M19 (`being answered elsewhere right now. Send your answer again`), M18 (`Your answer was not recorded`), M15 (expired), M08, M14 and the two-prompts-open reply. Three `@` texts, or three out-of-range numbers, from a sender spoofing the linked phone (or the operator's own three slips) use up the hour's budget. The operator's next real `1` that hits M19 or M18 then gets silence. | A real answer confirmation cannot be silenced, so the coordinator's question is answered no. But the notice that an answer was *not* recorded can be, and M19 is the one line that asks for a resend. The item stays open and the host shows it, so nothing is approved wrongly. | Count only replies that no answer call produced (the `@` refusal, M20 and the ambiguous reply). Exempt every outcome that `settle` returns after `answerItem` ran, since one of those follows each real answer attempt. A spoofer sending the right number would answer the prompt anyway, so this adds no amplification. |

### Merge check (19 conflicted files)

Read every `--cc` hunk under `runtime/lib`, `runtime/tests` and `.skilled/bin/bots.cjs`. Both sides are kept whole. `CHANNEL_NAMES` ends `discord, sms`. The capability matrix and descriptors hold both rows, with Discord at tier a and sms at tier e with no prune window. `BUTTON_LABEL_MAX` and `BUTTON_COUNT_MAX` keep Discord's rows, and `NUMBERED_ANSWERS_ONLY` keeps `sms` only. `channel-approval.ts` imports both `BUTTON_COUNT_MAX` and `NUMBERED_ANSWERS_ONLY`. `channel-setup.ts` keeps Discord's probe, its health clear and its removal line beside sms's. `LISTEN_TRANSPORTS` and both usage lines name both. `delivery.ts` acknowledges both. Conformance expects 40 cases (26 undeclared, 14 declared) with both sets of rows. The first-run case now answers 7 `no` replies for 7 channel offers.

### Runs (final state, worktree HEAD `53e61c4e1b9`)

- `npx vitest run --no-coverage` on `channel-sms`, `channel-conformance`, `channel`, `delivery` and `first-run-setup`: 5 files, 229 passed, exit 0.
- `npm run typecheck`: exit 0.
- `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts -t sms`: 4 passed, exit 0.
- `npx vitest run --no-coverage tests/event-intake.vitest.ts -t "refuses the ports"`: 1 passed, exit 0.
- Comment hygiene over `git diff -U0 d6c9f6da70b d5ef7985e66 -- runtime`: no match, exit 1.
- Not run: the whole suite (integration branch only) and any live Twilio call.

## Post-merge check

Reviewed `45105b4a91b` (the F-010 fix) and the merge `5c90f2bfa41`, which brought in integration `018b7a49cbb` (iMessage, Teams, web push, the ntfy-free and push work, and the advisor work), with 23 conflicted files. Every probe and run used a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME` under the scratchpad, deleted afterwards. Nothing opened, listed or stat'ed `~/Library/Messages` and nothing ran `osascript`. iMessage was checked only through its own fixture tests and by reading code and specs.

### F-010

Fixed. The cap is no longer decided by matching reply text: `answerAttempted` is set inside the `answer` seam (`lib/channel-sms.ts:542`), and the queue line (`:567`) skips the cap whenever the answer call ran. So the start refusal, the out-of-range hint and the two-prompts-open reply are capped, and every outcome after a real answer attempt goes out. The new case sends three slips (`3`, out of range) and expects 3 replies. The host then answers the item, and the phone's `2` still gets M18 (`Your answer was not recorded.`) as the fourth reply. The builder reports that the case fails on the code before the fix (3 replies, expected 4).

### New finding

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
| --- | --- | --- | --- | --- | --- |
| F-011 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/channel-sms.ts:567`, `.skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts` (`settle`, the `answer-not-approver` and `channel-roster-missing` cases) | Now that every reply after an answer call skips the cap, M14 (not an approver) and M17 (no roster) are uncapped. Neither case removes the prompt's index entry, so they repeat on every text. `rosterRemove` keeps the removed member's links. So if a phone stays linked to a removed member and still holds a delivered prompt, a sender spoofing it gets one paid M14 per `1` it sends, with no limit. M18, M15 and M08 remove the entry, so each fires once. | A narrow way around the cost cap; it needs a stale link plus a delivered prompt. It is not a security hole: nothing gets answered. | Exempt from the cap only outcomes that settle or change the item (M07, M08, M15, M18, M19), and count M14 and M17 against it. Or remove a member's links in `rosterRemove`. |

### Merge (23 conflicted files)

For each conflicted file, I listed every line either side added since the merge base `5960b41cef6` and checked it against the merged file. Every line missing from the merge is one that was combined with the other side's version of the same line (channel lists, counts, usage lines, version stamps, section numbers). None was dropped:

- **Channel list.** `CHANNEL_NAMES` ends `discord, teams, webpush, imessage, sms`, with iMessage and SMS both at tier e.
- **`NUMBERED_ANSWERS_ONLY`.** It is one table, `{ imessage: true, sms: true }` (`lib/channel.ts:495`), and its comment carries both reasons.
- **Ports.** 8788 appears once in `RESERVED_INTAKE_PORTS`, beside 8787, 8789 and 8790. `event-intake` has the no-two-ports-equal case, which also checks that every `*_LISTEN_PORT` is reserved, plus the five-port refusal case.
- **Setup.** `channel-setup.ts` holds both probes and the full channel condition, and `ProbeAnswer` names WebPush, IMessage and Sms.
- **Tests.** Conformance expects 55 cases (35 undeclared, 20 declared), 11 channels by 5 operations. First-run answers 9 `no` replies for 9 channel offers (iMessage is not offered at first run on either side). `INSTALL-GUIDE.md`'s first-run JSON lists the same 9.
- **References.** `messaging-channels.md` keeps iMessage (section 12) and SMS (section 13), the failure section is now 14, the fixed addresses name five ports, and the tier e row names iMessage and SMS.
- **Advisor, push and ntfy-free work.** The 40 integration commits were not in the conflicted set except through these shared files, and no line of theirs is missing.
- **One older gap, not new.** The launchd-installer listener list still omits teams and webpush, exactly as the integration side had it.

### Ruling: SMS delivery rule, sms only or the whole tier

The finisher limited `targetLinkedWhereRequired` to `channel !== 'sms'` (`lib/delivery.ts:88`). iMessage's reviewed design did not require a linked handle for delivery:

- `014-imessage-host-mac/spec.md` scope says "Send notices and numbered choices through `osascript`". Its REQ-004 links only inbound answers.
- Its implementation summary checks the handle's form only (a `+` number or an email, no leading hyphen).
- Its review raised no finding about outbound targets.
- `lib/channel-imessage.ts` has no link check on send.

A tier-wide rule would change iMessage's reviewed behaviour without its review, so the coordinator's question is answered: **keep sms only** for this merge.

I would still raise one point with the iMessage owner, as an open question rather than a finding against this child. An iMessage post goes out under the operator's own Apple ID, to whatever handle a bot definition names. A recycled number would get run details from the operator. That is a privacy reason, rather than SMS's cost reason, to want the same link requirement. If they agree, the change is one line, `channel !== 'sms' && channel !== 'imessage'`, plus an iMessage test.

### Runs (final state, worktree HEAD `5c90f2bfa41`)

- `npx vitest run --no-coverage` on `channel-sms`, `channel-conformance`, `channel`, `delivery`, `first-run-setup`, `channel-imessage`, `channel-link`, `channel-setup`, `cli-setup`, `import-closure`, `installer` and `event-intake`: 12 files, 574 passed, exit 0.
- `npx vitest run --no-coverage tests/cli-channel-setup.vitest.ts` (also conflicted): 22 passed, exit 0.
- `npm run typecheck`: exit 0.
- Comment hygiene on `channel-sms.ts` and `delivery.ts` over `git diff -U0 5960b41cef6 5c90f2bfa41`: no match, exit 1.
- Not run: the whole suite (integration branch only), any live Twilio call and anything that touches real Messages data.

COUNTS p0=0 p1=0
