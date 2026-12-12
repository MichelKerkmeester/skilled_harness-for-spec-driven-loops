# Iteration 3: Q2 (part B) - Request queue, drain, approvals and standing grants

## Focus
This iteration covers the request queue's claim and lock protocol, how the drain recovers orphaned claims, definition approval, standing grants (scope, expiry, revocation, audit), retention of needs-you items, and the delivery idempotency question left UNKNOWN in iteration 2. It skips the parent research's R1 to R19. The `done/` retention gap (R10) was rechecked and is fixed.

## Actions Taken
1. Read the queue's header contract, `enqueueRequest`, the owner sidecar writer `writeOwner`, `claimRequest` and `orphanedClaimDetail` in `request-queue.ts`, then the drain's orphan loop in `request-drain.ts`.
2. Read `approval.ts` (digest scope, approve and check) and the manual-run approval branch in `runner.ts`.
3. Read the standing grant store in `state-root.ts` (write, read, list, revoke), the ladder in `approval-ladder.ts`, the auto-answer path in `needs-you.ts` and the kind vocabulary in `action-kind.ts`.
4. Read the delivery module header and grepped the retention settings for the done folder, seen markers and needs-you items.
5. Checked the `grants` CLI route and its in-run bar in `.skilled/bin/bots.cjs`.

## Findings

1. **P2: A race between two drains can leave a live claim without its owner sidecar, and the drain can then run that request a second time.** `writeOwner` deletes a sidecar whose owner is dead and then retries the exclusive create [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:527-548]. If two drains both read the same dead sidecar, both can delete it and both can end up with "their" sidecar at the same path. The drain that loses the rename then removes that path [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:562-567], which deletes the sidecar of the drain that won. Once a claim has no sidecar, `orphanedClaimDetail` falls back to the claimed file's mtime and a 5-minute grace period [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:91] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:586-597]. `rename` keeps the mtime from when the request was enqueued, so a request that waited in the inbox for more than 5 minutes reads as orphaned at once. If no dispatch evidence exists yet, for example while the precheck is still running, the drain puts the request back in the inbox with one more attempt [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:609-633]. A later pass would then run it while the first run is still going. [INFERENCE: this needs a stale sidecar from an earlier crash and two drains running at once. POSIX rename preserving mtime is standard behavior but was not tested here.] Recommendation: (a) have the losing drain delete the sidecar only when the file still holds its own pid and start token; (b) when a claim has no sidecar, measure age from the claim time and not the file mtime, for example by touching the file on claim, or drop the fallback for claims made before sidecars existed. Add a race test beside `runtime/tests/race.vitest.ts`. Effort S, risk low.

2. **P2: A manual run silently re-approves any drift, including a BOT.md that an earlier unattended run rewrote.** The approval model rests on "a manual run is never refused for drift, because the operator typing it is the approval" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:9-14]. The runner skips `checkApproval` for manual runs and calls `approveDefinition(..., by: 'manual-run')` with no notice [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1261-1278]. So an operator who types `bots run X` to see why the nightly fire refused with `definition-drifted` approves the edited precheck, isolation or personality, often without reading it. Recommendation: when a manual run's digests differ from the stored approval, print the drifted files (the same list `checkApproval` builds [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:162-171]) and record an `approval-renewed-over-drift` observation on the run. Optionally, require `--approve` before a manual run writes the approval. Effort S, risk low.

3. **P2 (inferred): The approval digest covers only BOT.md, AGENTS.md and `bots/config.json`, so anything those files point to can change without being detected.** Only those three digests are stored and compared [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:121-133] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:162-166]. `precheck` is a free shell string in the definition [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:103]. A precheck such as `./scripts/check.sh`, or a bot-local skill file, is not hashed, so a write-capable run can edit the script, and the next unattended fire runs it as shell. [INFERENCE: this assumes prechecks may call repo scripts. Whether bot-local skills are loaded into the prompt unhashed is UNKNOWN in this iteration.] Recommendation: have the checker warn when a precheck or postcheck names a repo-relative path, and optionally include those paths in the approval digest. Effort M, risk low.

4. **P2: A standing grant covers an entire action kind for a bot, so a "send" grant approves every send question the bot itself writes.** A grant id is `<botId>.<kind>` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:383]. Only six kinds exist [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/action-kind.ts:19], and the ladder answers any question of a granted kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:77-80] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:597-601]. The bot writes the question text that gets classified, so a grant given for "send the digest to #team" also approves "send the customer list to an external address" for the next 24 hours. Existing guards: a 24-hour cap [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:361], the `other` kind is refused [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:412-413], and ambiguous words such as `order` and `transfer` are excluded from grants [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/action-kind.ts:179-182]. Recommendation: add an optional target narrowing to a grant, such as a recipient, channel or domain taken from the granting question's `action` text. A later question is then answered only when its target matches, and otherwise it asks. Effort M, risk med (changes the grant schema and the ladder).

5. **P3: Issuing or revoking a grant leaves no history.** A new grant overwrites the single file for its bot and kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:415-427], and revoke unlinks it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:517-524]. Grant use is recorded, on the answered item's `answer.grantId` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:652] and as a run observation [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1952]. But after an overwrite or revoke, nobody can answer "who granted what, when, and when was it withdrawn". Recommendation: append `grant-issued`, `grant-replaced` and `grant-revoked` events to an owner-only JSONL file under the grants folder, and show it from `bots grants list --history`. Effort S, risk low.

6. **P3: Seen markers grow without bound by default.** `seenMarkerDays` defaults to null, which keeps every marker [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:39-40] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:103]. Even with it set, markers from sources that sign no timestamp are never pruned [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:18-20]. Each queued event leaves one file, so busy intakes (cron requests, chat lines, post-commit triggers) pile up files in one directory. Recommendation: set a finite default for signed sources (for example 30 days) and have doctor report the marker count per identity. Unsigned sources keep their markers by design. Effort S, risk low.

7. **P3 (partial): No retention path for expired or answered needs-you items was found.** Item state is derived on read as open, answered or expired [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:320-322]. A grep for prune or retention in `needs-you.ts`, and for a needs-you prune across `runtime/lib` and `scripts`, found nothing, and `RetentionConfig` bounds only done requests and seen markers [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:37-40]. [INFERENCE: items accumulate, and every inbox read re-derives the state of all of them.] Whether the screen or `bots.cjs` prunes them is UNKNOWN. Recommendation: add a `needsYouDays` retention to the existing prune pass. Effort S, risk low.

8. **Resolved from iteration 2: delivery is deliberately at most once, so a two-phase redelivery marker should not be adopted.** Each send creates an exclusive claim file before it is made. An uncertain result is recorded as `unknown` and never retried, "because a duplicate notice costs more than a lost one" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:5-10]. Chat targets go through the durable send queue, not a direct send [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:20-23]. The background-agents pattern noted in iteration 2 is at least once, the opposite trade-off. [INFERENCE: the only remaining gap is visibility. An `unknown` delivery should appear in status or doctor so a lost failure notice gets seen.] Effort S, risk low.

9. **Confirmed strengths (no recommendation needed):**
   - Rename-based claims with temp files written in `tmp/` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:5-15].
   - Exclusive seen-key dedupe, which loses an event rather than running it twice [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:194-229].
   - Orphan recovery that quarantines on dispatch evidence and defers while a dead run's child still works [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:607-622].
   - The R10 fix: done-folder retention, 200 per identity [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:102] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:381-395].
   - A grants bar inside bot runs, so a bot cannot list or revoke its own grants [SOURCE: .skilled/bin/bots.cjs:2266-2278].

## Ruled Out
- Grant expiry tampering: `readLiveGrant` rejects grants dated in the future, grants that last more than 24 hours and grants for the wrong bot or kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:441-465]. No gap.
- An apparent contradiction in ARCHITECTURE.md (line 124 says "refused in every form", line 651 says list and revoke manage grants). Line 124 describes the bar inside a bot run [SOURCE: .skilled/bin/bots.cjs:2266-2278], so it is not a real conflict.

## Dead Ends
- None. Every direction yielded evidence.

## Edge Cases
- Ambiguous input: "queue file layout" was read as the identity-scoped request queue, not the chat send queue (`channel-queue.ts`). The send queue is deferred to the Q3 chat plumbing pass.
- Contradictory evidence: only the ARCHITECTURE.md wording above, which resolved.
- Missing dependencies: none.
- Partial success: finding 7 rests on a negative grep and is marked partial.

## Sources Consulted
- .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:5-30,84-96,186-229,381-395,520-600
- .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:600-680
- .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:1-173
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1260-1280,1952
- .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:361,383,402-530
- .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:1-106
- .skilled/skills/system-skilled-bots/runtime/lib/action-kind.ts:1-40,179-182
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:585-655
- .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:1-30
- .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:37-40,102-103
- .skilled/bin/bots.cjs (grants route and bar)
- .skilled/skills/system-skilled-bots/ARCHITECTURE.md:124,651

## Assessment
- New information ratio: 0.89 (7 fully new findings, 2 partially new: finding 8 resolves an earlier UNKNOWN, finding 9 confirms known strengths).
- Questions addressed: Q2.
- Questions answered: none. Q2 is now substantially covered across iterations 2 and 3, but the listener, daemon and tunnel kept-alive jobs have not been inspected, so Q2 is not marked fully answered.

## Questions Answered
- None fully answered. Q2 is mostly covered: iteration 2 covered the run path and scheduling, and this iteration covers the queue, drain, approvals, grants, needs-you retention and delivery.

## Questions Remaining
- Q3, Q4 and Q5. Residual for Q2: how the listener, daemon and tunnel kept-alive jobs restart and back off.

## Reflection
- What worked and why: reading each state-changing primitive, such as `writeOwner`, `claimRequest` or `writeStandingGrant`, alongside its reader showed the cross-function race and the missing audit trail, which a single-file read would miss.
- What did not work and why: a negative grep cannot prove that needs-you items are never pruned, because the pruning might live in the Rust screen.
- What I would do differently: grep the Rust TUI crate as well when checking retention.

## Recommended Next Focus
Q3: memory and skill proposals (`memory.ts`, `skill-proposal.ts`), the chat send queue (`channel-queue.ts`, `channel-approval.ts`), the terminal screen and the CLI. Include whether the screen prunes needs-you items (residual from finding 7) and how an `unknown` delivery is shown to the operator.
