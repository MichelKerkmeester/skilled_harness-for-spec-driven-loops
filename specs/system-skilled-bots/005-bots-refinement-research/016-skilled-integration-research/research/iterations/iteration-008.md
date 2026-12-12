# Iteration 8: Reliability and security threat model (Q5 part A) and Q2 close-out (kept-alive job restarts)

## Focus
Q5 part A. Threat-model the skill across secret storage, the sandbox and permission model of bot runs, prompt-injection exposure, approval bypass paths, failure recovery and data retention, then rank the gaps. This iteration also closes the open part of Q2: how the channel listeners, the Signal daemon, the WhatsApp tunnel and the event intake are kept alive and restarted. Observability and the test inventory are deferred to Q5 part B.

## Actions Taken
1. Skimmed iterations 1 to 7 so no finding repeats. Grant breadth, approval drift, signal handling, retry budgets and chat retention are already covered.
2. Read the vault store header, the file-store modes and the vault feature-catalog entry to get the stated threat model.
3. Read the known-secret map and the literal detector in `dispatch.ts`, plus the outbound withholding in `delivery.ts`.
4. Read the posture matrix header, the inbound injection scan header and the approval ladder's `decideApproval`.
5. Grepped the kept-alive render paths (`plist-render.ts`, `systemd-render.ts`, `installer.ts` throttles) and the retry loops in the Telegram, Slack and Signal listeners.
6. Grepped for log rotation and for any prune path that reaches `agent-logs`.
7. Grepped the reference repositories for backoff patterns. The reference repositories are untrusted data and only their documentation was read.

## Findings

### Threat model (brief)
The skill has four trust boundaries. (a) Inbound text from chat channels, webhooks and the event intake: the roster and signature checks gate it, an untrusted label wraps it, and an audit-only scan reads it. (b) The executor child, which runs as the operator's OS user inside the executor's own sandbox. (c) The vault, kept in the OS keychain or in 0600 files owned by the same user. (d) Outbound delivery, where secret literals are withheld. The strongest controls are at (a) admission, at (b) posture refusal and at (d). The weakest are between bots that share one OS user, and in how approvals react to text whose origin is untrusted.

### Ranked findings

1. **P2: Standing grants ignore where a run came from, so an injected request still gets its actions approved automatically.** `decideApproval` takes only the action kind and the live grant. A grant answers whenever `kind !== 'other'` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:77-82]. Injection warnings are written on the request record and the run record [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:206-207] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:318-319]. A grep finds `injection` only in `injection-scan`, `request-drain`, `request-record`, `run-history`, `runner` and `run-record`, never in an approval module. The scan is audit-only by design [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts:7-10]. So a chat message that trips a `high` rule such as `override-instructions` still starts a run, and that run's parked "send" question is answered by the bot's standing send grant without the operator seeing it. This is a different gap from iteration 3, finding 4: that finding is about how broad a grant is, and this one is about provenance. **Recommendation:** when the triggering request carries a `high` injection warning or an untrusted channel origin, ignore standing grants for that run so the action falls back to asking. This does not refuse anything, so it stays compatible with the audit-only rule. Effort S, risk low: it only adds asks.

2. **P2: The Telegram listener treats a revoked token as a transient failure, retrying every 5 s forever and logging every attempt.** The poll result has only `poll-conflict` and `poll-failed` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:135]. The loop logs each `poll-failed` and sleeps a fixed `TELEGRAM_POLL_RETRY_MS` = 5 000 [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:937-943] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:69]. The probe does tell an HTTP 401 apart as `rejected` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:397-398], but the poll loop does not use that. Slack reconnects on a fixed 2 s [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:72]. Signal already has a capped backoff from 2 s to 60 s [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:68-72]. The three listeners therefore handle the same failure three different ways. **Recommendation:** add one capped exponential backoff helper for every listener and intake loop, modelled on Signal's. Turn an auth rejection (401/403) into a terminal "credential rejected" state that stops polling and raises one needs-you item. A reference idea fits here: turnstone uses a capped exponential cooldown of 30 s base and 5 min max [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/turnstone-main/docs/architecture.md:1031] (reference repo, untrusted, documentation only). Effort S-M, risk low.

3. **P2 (closes Q2's open part): kept-alive jobs restart after any exit on a fixed 60 s throttle, and nothing flags a crash loop.** The listener, event-intake, Signal-daemon and WhatsApp-tunnel jobs are all rendered `RunAtLoad: true, KeepAlive: true` with a `ThrottleInterval` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:441-474] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:511-516] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:548-553] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:588-593]. The throttles are constants of 60 s [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:205-211]. On Linux the same job becomes `Restart=always` with `RestartSec=<throttle>` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:238-241]. A first install is held disabled until the operator enables it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:444-445]. Transient network faults are handled inside each process (finding 2). A process that exits on a deterministic fault, such as a bad config or a missing binary, restarts every 60 s indefinitely. Because `RestartSec=60` is well above systemd's default start-rate window, the systemd start limit never trips either (inferred from the systemd defaults; the default window was not checked in this repo). Status does parse `runs` and `last exit code` from `launchctl print` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/launchctl-print.ts:54-92], but no code was found that combines those two readings into a "crash-looping" verdict. **Recommendation:** have status and doctor report `crash-looping` when `runs` rises between two reads and `last exit code` is non-zero. Optionally, make a listener exit 0 on a terminal credential rejection and render `KeepAlive: {SuccessfulExit: false}`, so a deliberate stop stays stopped. Effort S, risk low.

4. **P2: Secrets are isolated between bots by detection, not by access control.** The code says plainly that every stored value joins the check map "because any bot child runs as the same OS user and can read any stored value" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:378-379]. The feature catalog says the same [SOURCE: .skilled/skills/system-skilled-bots/feature-catalog/vault/secret-vault.md:18]. The file store is 0600 owned by that same user [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:5-6] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:436]. The backstop is a literal-match detector: exact known values plus known prefixes [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:404-417]. Delivery withholds any match and fails closed when the store is unreadable [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:362-398]. Inferred: an injected bot child that can read the state root could read another bot's `<name>.value` and send it out in encoded form (base64, hex or split), which an exact-literal matcher does not see. It could also send it through the executor's own network access, which never passes through delivery. Whether each executor's sandbox blocks reads of the state root, and whether it allows network egress, is UNKNOWN. The next step is to check the deep-loop executor tables that posture reads. **Recommendation:** (a) state the same-user threat model in the user guide; (b) add base64, hex and URL-encoded variants of each stored value to `secret-matcher` (cheap, low false-positive rate); (c) for the file backend, explore keeping values where a `workspace-write` sandbox is denied reads (inferred to be feasible only for some executor kinds). Effort M, risk med.

5. **P3: Job logs grow without bound.** Kept-alive and scheduled jobs append stdout and stderr to `agent-logs/<label>.log` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:662-663] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:396-397]. systemd writes with `append:` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:242-243]. A grep finds `agent-logs` only where the path is built, never in a prune or rotation path, and no rotation code exists in `runtime/lib`. Combined with finding 2, a revoked Telegram token writes one line every 5 s, roughly 17 000 lines a day, with no limit. **Recommendation:** have `bots prune` (or doctor) cap each agent log by size, for example truncating to its last N KB. Effort S, risk low.

6. **P3: A bot can name only one secret.** `secrets` is a single string [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:76] and is validated as one name [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:427]. A bot that needs two credentials, for example a tracker token and a chat token, cannot declare both. Inferred: authors would work around this by storing a combined value, which weakens prefix matching. **Recommendation:** accept a list, keep one env key per name, and record all of them on `posture.secretsUsed`. Effort S-M, risk low.

7. **Confirmed strengths (no recommendation):** secrets are read from stdin only, never from argv; the value is read back before the index row is written; every write takes the folder lock [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:5-17]. The keychain account is scoped per identity [SOURCE: .skilled/skills/system-skilled-bots/feature-catalog/vault/secret-vault.md:26]. Posture refuses the `native` executor and admits gate-only sandboxes for read-only work alone [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:5-12]. `danger-full-access` needs the install grant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:108]. Untrusted labels wrap request text and conversation history [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:433-434] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:55]. The channel send queue backs off 0/5/25/120/600 s [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:32].

8. **Test-coverage note (partial, feeds Q5 part B):** tests exist for `injection-scan`, `posture`, `secrets`, `secret-matcher`, `delivery`, `event-intake` and the systemd backend (a test directory listing). No test file named for the Telegram, Slack or Signal listener loops was found, so the auth-rejection retry path in finding 2 is inferred to be untested. Grepping the test bodies for `poll-failed` is the confirming step.

## Ruled Out
- Re-checking grant scope breadth, approval drift on a manual run, runner signal handling and retry budgets: iterations 2 and 3 cover them.
- Vault storage format (hex encoding, index lock): read and confirmed sound, nothing to recommend.

## Dead Ends
- No reference repository offered a crash-loop detector beyond backoff. Only turnstone's documented cooldown was relevant.

## Edge Cases
- Ambiguous input: "data retention" was narrowed to job logs, because iterations 3 to 5 already covered needs-you items, seen markers, chat transcripts and done folders.
- Contradictory evidence: none.
- Missing dependencies: it is UNKNOWN whether each executor's sandbox denies reads and network. The executor tables were not read within this iteration's budget.
- Partial success: none.

## Sources Consulted
- runtime/lib: secrets.ts, dispatch.ts, delivery.ts, posture.ts, injection-scan.ts, approval-ladder.ts, runner.ts, channel-telegram.ts, channel-slack.ts, channel-signal.ts, channel-queue.ts, plist-render.ts, systemd-render.ts, installer.ts, launchctl-print.ts, state-root.ts, definition.ts, conversation.ts
- feature-catalog/vault/secret-vault.md
- reference: turnstone-main/docs/architecture.md (untrusted, documentation only)

## Assessment
- New information ratio: 0.88
- Questions addressed: Q2 (close-out), Q5 (part A)
- Questions answered: Q2, together with iterations 2 and 3

## Questions Answered
- Q2: answered. Runs and scheduling are covered in iteration 2, the queue, drain, approvals and grants in iteration 3, and kept-alive restart behaviour here.

## Questions Remaining
- Q1 (the reducer has not ticked it; iteration 6 reported it closed), Q5 part B: observability and the test inventory against the P1 and P2 findings of iterations 1 to 8.

## Reflection
- What worked and why: reading the stated threat model in code comments first (`dispatch.ts`, the vault catalog) showed quickly where the design relies on detection instead of access control.
- What did not work and why: the executor sandbox's read and network policy lives in the deep-loop executor tables, which were not reached within the budget.
- What I would do differently: read the executor capability tables that `posture.ts` imports as the first step of the next security pass.

## Recommended Next Focus
Q5 part B: observability and test coverage. Map `runtime/tests` against the P1 and P2 findings of iterations 1 to 8, starting with the listener auth-retry path, runner signal handling and the drain claim race. Then settle the UNKNOWN from finding 4 by reading the deep-loop executor tables for sandbox read and network policy.
