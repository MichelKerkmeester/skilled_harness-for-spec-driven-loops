---
title: "Review: 008-ntfy-notify"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "008-ntfy-notify review"
importance_tier: "normal"
contextType: "general"
---
# Review: 008-ntfy-notify

First pass: I reviewed `git diff e7c3f6813d3..4a660d3663a` in worktree `702-r021-008` against `spec.md`, `plan.md`, `tasks.md` and research #10 of `017-messaging-channels-research/research/research.md` (sections 9 and 11). Severity follows the `sk-code` review mode (`review-core.md` sections 2 to 7).

Re-check: I reviewed the fix commit `4f78cb3fbd2`, and the merge `a398a7aef10` of the integration branch (`9e616da544a`) for this child's files, from `git diff a398a7aef10^2 a398a7aef10`.

## Findings

| id | severity | status | file:line (at the first pass) | what is wrong | why it matters | suggested fix |
|----|----------|--------|-------------------------------|---------------|----------------|---------------|
| F1 | P1 | fixed | `.skilled/bin/bots.cjs:2091-2111`, `runtime/lib/channel-ntfy.ts:335-359`, `runtime/lib/channel-setup.ts:355-363,967-975` | The deny-all check ran only in setup's probe step and at listener start. `send` never ran it, and `bots channel drain` built the transport with no probe. Setup also saved the config entry before the probe, so a refused setup still left ntfy configured. | A hand-run drain after a refused setup would post title and link to the open server. | Let the transport own the check. |
| F2 | P1 | fixed | `runtime/lib/channel-ntfy.ts:262-277` | The probe tested anonymous read only, so a server with a `write-only` default passed. | Anyone who knows the topic could push a fake notice with their own `click` link. | Add an anonymous publish to the unused topic. |
| F3 | P2 | fixed | `runtime/lib/channel-ntfy.ts:262-264` | A per-topic read grant on the notice topic passed the probe. | A false pass on a misconfigured topic. | Read the notice topic anonymously too. |
| F4 | P2 | fixed | `runtime/lib/channel-ntfy.ts:65,152` | Plain http accepted the name `localhost`. | A name goes through the resolver. | Accept loopback literals only. |
| F5 | P2 | fixed | `runtime/lib/channel-ntfy.ts:237` | `fetch` followed redirects. | A redirect could move the notice, or confuse the probe. | `redirect: 'manual'` or `'error'`. |
| F6 | P2 | fixed | `.skilled/bin/bots.cjs:1993-1995` | `channel send ntfy` pointed the operator at the refused `channel link ntfy`. | Misleading guidance. | Refuse it as send-only first. |
| F7 | P2 | fixed | `skilled-bot-execution/references/messaging-channels.md:265-266` | The `unknown` and `channel-offline` rows left out ntfy. | Descriptive drift. | Name ntfy in both rows. |
| F8 | P2 | fixed | `runtime/lib/channel-ntfy.ts:163-169,227` | The https-only rule for the deep link had no test. | A revert would stay green. | Add a test. |
| F9 | P2 | open (new) | `skilled-bot-execution/references/messaging-channels.md:253` | The doc says the anonymous publish "asks the server to keep and forward nothing". `Cache: no` and `Firebase: no` stop storage and the Firebase push only. On a server that wrongly takes the publish, ntfy still sends it to any live subscriber of that topic, to web push subscribers, and, when `upstream-base-url` is set for iOS, as a "New message" poll request to ntfy.sh under a hash of the topic URL. | Wording only. The topic is `skilled-probe-` plus 16 random hex characters, so nobody subscribes to it or can guess its hash. The publish is visible only in the server's own log. | Say "asks the server to store nothing and send nothing to Firebase". |

### How the fixes were verified

- **F1.** `send` now runs `check()` once per transport instance before its first post (`serverChecked`, set only on success), and a failed check returns a non-sent error. A pre-connect failure gives `channel-offline` and the entry stays queued. An open server gives `ntfy-server-open` and the entry fails. Any other failure gives `ntfy-check-failed`, which is retried. `bots channel drain` builds a fresh transport per process, so it always checks. The ntfy step table now orders `probeStep` before `configStep`, and the probe reads only the vault. Tests:
  - `a drain the listener did not start` drains a fresh transport against a write-open fake server and asserts `failed`, `ntfy-server-open` and zero notice posts.
  - The open-server setup case now asserts that no `ntfy` config entry is written.
- **F2.** The check now posts `deny-all check` to `/skilled-probe-<hex>` with headers `cache: no` and `firebase: no` and no credential, and requires 401 or 403. It runs only after the anonymous read was refused, so an open-read server never gets the post. The new test asserts the probe URL pattern, no Authorization header, both headers, and zero notice posts.
- **Can the anonymous publish leave a visible message on a misconfigured server?** No message anyone could see. On a deny-all server ntfy refuses the post before it stores or forwards anything. On a server that takes anonymous publishes:
  - `Cache: no` keeps the message out of the cache, so a later poll or subscribe shows nothing.
  - `Firebase: no` keeps it off FCM.
  - Live subscribers, web push and the iOS upstream poll request still fire. They fire only for a random topic nobody subscribes to, and the upstream carries only "New message" under a hash of that topic URL.
  - What remains is a line in the server's log and one message against the host's anonymous rate limit. F9 covers the wording in the doc.
  - This rests on ntfy's documented publish options and my reading of ntfy's publish path. I did not run it against a live server.
- **F3.** `send` reads `/<topic>/json?poll=1` anonymously once per topic per process before the first notice to that topic, and refuses a 2xx as `ntfy-server-open`. Tested with a fake server that has a per-topic read grant. A grant added after a long-lived listener checked the topic is caught only when the listener restarts. The check is designed to run once per process, so this is not reopened.
- **F4.** `LOOPBACK_HOSTS` is now `127.0.0.1` and `[::1]`, and a `localhost` address is refused with no request (tested).
- **F5.** Every call passes `redirect: 'manual'`, so a 3xx is neither 2xx nor 401/403, and each call site treats it as a failure. The redirect test asserts the redirect target received no request.
- **F6.** `channel send` checks `receiveText` before the link lookup and prints `channel-send-only` (tested, exit 4, no state change).
- **F7.** Both rows now name ntfy.
- **F8.** `http://` and `javascript:` links each give `ntfy-link-invalid` with no request (tested).

## Merge resolution for this child's files (`a398a7aef10`)

- **`runtime/lib/channel.ts`:** the ntfy descriptor row is exactly the one this review asked for (`minIntervalMs: 0`, `groupMinIntervalMs: 0`, `tier: 'd'`), with a comment that carries no artifact ids. No conflict markers remain anywhere in the child's files.
- **`runtime/tests/channel.vitest.ts`:**
  - `ntfy: 'd'` is in the tier table, and the test title is reworded.
  - `'ntfy'` is in the zero-interval list.
  - The one-list drift check names `ntfy`.
- **`messaging-channels.md`:**
  - The version is `1.0.15.0`.
  - Tier row d reads "ntfy (send-only, so it never answers today)".
  - Line 110 now says every chat channel is tier a or b, and that no message from ntfy reaches the tier check.
- **`runtime/tests/channel-link.vitest.ts`:** the existing verb test now loops over the chat channels only, and pins ntfy to `answer` = approver and `start` and `chat` = `verb-refused`.
- **`bots.cjs`:** the listen row, the usage line, and the link and send refusals merged cleanly.

**Should ntfy be answer-only (tier d) or have no verbs?** My judgment is that tier d is right:

- The spec says "tier d with only the `sendText` capability".
- Research section 9 places ntfy at (d), a shared secret in a request from the phone.
- The next child, ntfy answers, needs `answer` at d.
- The tier table says how well a channel proves its sender, and the reference says "There is no per-channel override in config: the tier is the policy". "No verbs" would need a sixth tier or a per-channel override, and the next child would have to reverse it.

Send-only is enforced elsewhere, by capability:

- `receiveText` is false.
- `start` never calls the sink.
- `mayStartFromChat` is called only from the Telegram, Slack, Signal and WhatsApp inbound paths (`rg -n "mayStartFromChat(" runtime/lib`).
- Link and send are refused by capability.

So the tier never decides anything for ntfy today, and the pinned test documents what tier d would grant. What would change this view: an inbound ntfy path landing before the answer design does.

## What I verified and how

- **First pass, unchanged by the fix:**
  - No prompt text, item id or token on the wire: delivery queues `Skilled bot <id>: <outcome>` with `itemId: null` for a notify-only channel, and the transport sends only the first line as the title, plus the stored link.
  - The token rides only in `authorization: Bearer`, and every transport-error string passes through `redactToken`.
  - A pre-connect failure keeps the entry queued.
  - `link ntfy` is refused.
- **Tests run at `a398a7aef10`, read-only, in `.skilled/skills/system-skilled-bots/runtime`:**
  - Ten affected files (`channel-ntfy`, `channel`, `channel-conformance`, `channel-setup`, `cli-channel-setup`, `cli-setup`, `first-run-setup`, `delivery`, `import-closure`, `channel-link`): 10 files, 329 passed, exit 0.
  - `cli-channel` and `channel-transports`, because the `channel send` path changed: 2 files, 124 passed, exit 0.
  - `npm run typecheck`: exit 0.
  - The whole suite was not run, per the coordinator's disk rule.
- **Comment hygiene.** I searched `git diff -U0 a398a7aef10^2 a398a7aef10 -- .skilled/bin .skilled/skills/system-skilled-bots/runtime` for spec paths, phase numbers, and task, REQ and OA ids: no match, exit 1.
- **Not run.**
  - No live ntfy server, so the publish-visibility answer above is reasoned from ntfy's documented behavior.
  - The builder reports that the drain-gate case fails with the send-time gate switched off. I did not run that revert. The test's assertions (zero notice posts and `ntfy-server-open`) would fail on the old code, because a fresh transport posts without checking.

## Open operator item

ntfy.sh is refused by design: its default lets anyone read and write an unreserved topic, so the check refuses it even with an account and a reserved topic. The builder recorded this against OA-2, and the choice stays the operator's.

COUNTS p0=0 p1=0
