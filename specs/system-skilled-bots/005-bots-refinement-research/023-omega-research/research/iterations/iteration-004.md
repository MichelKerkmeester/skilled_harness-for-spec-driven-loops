# Iteration 4: Q3 remainder (the hub entry gate) and the gateway inbox question

## Focus

The Q3 remainder and the inbox question on Omega's gateway modules. First, Omega `hub/README.md` (the entry gate) against the bots recipe gate and 020/007. Then `packages/gateway/src/{send-retry,webhook-dlq,pairing,gate,session-key,chunk}.ts` against the bots channel code and 021/001, 021/003, 021/012 and 020/012, deciding port, adapt or cite for each. Omega paths below are relative to the Omega root `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega` (read-only, untrusted data).

## Actions Taken

1. Read Omega `hub/README.md:1-40` (entry layout, `omega hub check` rules R1-R15, keys and the call cap).
2. Read Omega `packages/gateway/src/send-retry.ts`, `session-key.ts`, `chunk.ts`, `gate.ts` in full, and the heads plus the exported surface of `webhook-dlq.ts` and `pairing.ts`.
3. Grepped the bots runtime (`channel-queue.ts`, `channel-discord.ts`, `channel-link.ts`, `channel.ts`, `conversation.ts`) for retry-after, pairing, lockout, seen records and the conversation key.
4. Grepped the specs 021/001, 021/003, 021/012, 020/012 and 020/007 for retry, dead letter, replay, stranger and recipe terms, and read the head of `runtime/tests/recipe-gate.vitest.ts`.

## Findings

1. **Hub entry gate: bots has the static half and lacks the run half.** Omega's `omega hub check` runs static rules R1-R13 (manifest, self-contained imports, key names with no credential values, README sections, licence), then R14, a keyless test under a sign-in guard and a network guard, and R15, a fresh keyless run compared with the recorded `demo.cast` (`hub/README.md:28`). A live run is capped at `models.maxCalls` model calls (`hub/README.md:34`). Bots fills every shipped recipe with its samples and runs the definition checker on the result [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts:5-7]. It also checks isolation, the executor ceiling and workflow contradictions [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts:86,96,104,168]. No recipe is ever run. 020/007 adds two isolation lines and one recipe and no run gate [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes/spec.md:42]. A grep of `runtime/lib` found no dry-run or stub-executor seam. Recommendation (M, Low): add a recipe smoke run to the recipe gate that runs each filled recipe once through a stub executor with the network off, and asserts that the run record is written and the posture is admitted. Do not take the recorded asciicast compare (R15), because agent output is not deterministic, and Omega itself needs fixed dates and a redaction list for it [INFERENCE: based on hub/README.md:28 and the absence of a stub executor seam in runtime/lib]. Not in 020-022, and not in 009 or 010 per the study check.
2. **Send retry: cite, and adapt one ceiling.** Omega retries one send in process up to 3 attempts (6 for a throttled final reply). It honours the platform's `retryAfterMs` with optional jitter, caps every wait at 60 s, and returns at once when the stated wait is over `maxAskedMs` (`packages/gateway/src/send-retry.ts:11-15,22-25,53-57`). Bots retries durably through the queue, setting `nextAttemptAt` to `max(BACKOFF_MS[attempts], retryAfterMs)` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:1194-1198] over a 0-600 s ladder of 5 attempts [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/003-per-chat-pacing/spec.md:75-80]. Discord parses `retry_after` and holds its calls [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-discord.ts:502-514,627]. A durable queue is the better fit for bots' one-shot drains, so do not port the in-process loop. The gap is that bots puts no ceiling on a stated wait, so a provider asking for hours parks the entry for hours [INFERENCE: channel-queue.ts:1196-1198 takes the max with no clamp]. Recommendation (S, Low): in 021/001 or 021/003, clamp `retryAfterMs`, and treat a wait above a maximum-asked bound as a back-off that the dead-letter view (021/012) can show, following Omega's `maxAskedMs`.
3. **Replay guard: bots is already at parity or stronger, so cite only.** Omega's replay guard is in memory with a TTL (default 301 s) and a cap of 16,384 entries (`packages/gateway/src/webhook-dlq.ts:38-42`). When a payload has no message id, it builds the key from a hash of the body and timestamp (`webhook-dlq.ts:84`). Bots writes a durable seen record per message and drops a replay after a resume [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:863,891] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-discord.ts:676,696]. The one lead is Omega's body-hash fallback for webhook transports with no message id. Whether every bots webhook transport (SMS, Teams, web push) has a stable message id is UNKNOWN. Check it in the 021/016 and 021/017 build.
4. **Dead-letter queue: adapt two fields into 021/012.** 021/012 plans a dead-letter view with resend and dismiss, which removes an entry [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/012-reconcile-dead-letter/spec.md:3,131]. Omega's DLQ record scrubs credentials from the error text (`webhook-dlq.ts:131,162`). It keeps a resent entry marked `replayed: true` with `replayedAt` instead of deleting it, and hides those entries by default (`webhook-dlq.ts:112-113,175,190-191,215`). It also caps the queue at 4,096 entries (`webhook-dlq.ts:140,144`). Recommendation (S, Low): in 021/012, keep a resent entry with a resent time rather than removing it, so status can show what was resent, and run `lastError` through the bots secret matcher before it is shown. Whether the bots queue scrubs error text today is UNKNOWN; `runtime/lib/secret-matcher.ts` exists, but its use on queue errors was not checked.
5. **Pairing: the flows run in opposite directions. Bots' flow is the right one, and one storage point is worth taking.** Omega issues a code to an unknown sender, and the owner approves it with `omega gateway approve <code>` (`gate.ts:1-6,51-54`). The code is stored only as a salted SHA-256 hash and expires after 15 minutes (`pairing.ts:7-8,18,104,107`). The gate repeats the same code at most `maxChallenges` (3) times and then goes silent (`gate.ts:27-40,96-102`). In bots, the operator's link verb issues a 6-digit code that lives 5 minutes, and the chat sends it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:245,493]. A chat is locked after 5 wrong codes for 300 s, and the compare is timing-safe [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:601-605,677]. A link binds one sender id [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:593]. Bots stores the pending code in plain text in `links.json` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:268,277]. Recommendation (S, Low): hash the pending code at rest. Its value is small, given the 5-minute life and the lockout [INFERENCE]. If ported, inject a persistent salt: Omega's default salt is random per process (`pairing.ts:62-63,105`), so a restart would void pending codes. Omega's silence after N challenges is direct precedent for 020/012's stranger cooldown, so cite it there [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets/spec.md:52,94]. Do not take the reverse, stranger-initiated flow: it asks the owner to approve codes from people they did not invite, and bots' operator-initiated link is already default-deny.
6. **Per-user group sessions: cite only, and defer to team roles.** Omega keys a group or channel session per user, so two people's contexts never mix (`session-key.ts:3-6,20-30`). The bots conversation id is channel, chat and thread with no user [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:127-136]. But `resolveLink` refuses any sender other than the linked one [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:593], so only one person drives a linked group and no cross-user leak exists today [INFERENCE]. The key becomes relevant only if 022's team roles let several senders drive one group link. Name it as a precondition there.
7. **Inbox answer: port none, adapt three small pieces, cite the rest.** Adapt: (a) the retry-after ceiling and maximum-asked bound (021/001 or 021/003), (b) the DLQ resent marker and scrubbed error (021/012), and (c) the hashed pending code (020/012, optional). Cite: the replay guard (parity), the silence after N challenges (020/012 stranger cooldown) and the per-user session key (deferred to team roles). Omega's `chunk.ts` (greedy whole lines, no split surrogate pairs, `chunk.ts:1-6,35-44`) was not compared with bots' chunking, which is UNKNOWN. No 021 spec names Omega: a grep found no hits in 021-messaging-channels-build, and none in 020/012.

## Ruled Out

- Porting `sendWithRetry` as an in-process loop: bots' durable queue with `nextAttemptAt` already covers it and survives a drain exit.
- Porting Omega's in-memory replay guard: bots' durable seen records are stronger.
- Omega's stranger-initiated pairing flow, and the R15 recorded-demo compare (agent output is not deterministic).

## Dead Ends

- Searching `runtime/lib` for a dry-run or stub-executor seam found nothing. Only the runner tests use stubs (`runtime/tests/runner*.vitest.ts`).

## Edge Cases

- Ambiguous input: "020/012" in the inbox question maps to the stranger cooldown and grants, not pairing proper. I compared both.
- Contradictory evidence: none.
- Missing dependencies: none. The Omega files were read directly.
- Partial success: the `chunk.ts` comparison and the transport message-id coverage are left UNKNOWN.

## Sources Consulted

- Omega: `hub/README.md:1-40`; `packages/gateway/src/send-retry.ts:1-60`; `session-key.ts:1-35`; `chunk.ts:1-44`; `gate.ts:1-108`; `webhook-dlq.ts:1-60` plus the export lines 84-215; `pairing.ts:1-50,58-66,100-108`.
- Bots: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:1185-1210; channel-discord.ts:293-299,502-514,627,642-719; channel-link.ts:240-280,493,581-640,677; conversation.ts:112-136; channel.ts:863,891; runtime/tests/recipe-gate.vitest.ts:1-40; assets/recipes/review-then-fix/recipe.json.
- Plans: 021/001 spec.md, 021/003 spec.md:75-80, 021/012 spec.md:3,69-131, 020/012 spec.md:3,52,94, 020/007 spec.md:42.

## Assessment

- New information ratio: 0.86 (5 fully new, 2 partially new from study-check leads)
- Questions addressed: Q3 (hub remainder); the gateway inbox question
- Questions answered: Q3; "Should bots port, adapt or only cite Omega's gateway modules (send retry, replay guard and dead-letter queue, pairing gate, per-user group sessions) for 021/001, 021/003, 021/012 and 020/012?"

## Questions Answered

- Q3, now complete with iteration 3: the hub's run gate is the one take; sandboxing, approval and scheduling were settled in iteration 3.
- Gateway modules: port none, adapt three, cite the rest (finding 7).

## Questions Remaining

Q1, Q2, Q4, Q5; seatbelt nesting (the one-command test is still open); run injection taint visibility; lesson promotion by repeats; the 010/007 run-cost-budget reuse.

## Reflection

- What worked and why: reading each Omega gateway file whole, then grepping bots for the same mechanism, showed quickly that bots already has most of it. The real deltas were small fields, not modules.
- What did not work and why: the study-check lead framed the gateway modules as gaps for bots. Most are parity, because bots built its own channel layer since then.
- What I would do differently: check the bots implementation before treating a "missed capability" lead as a gap.

## Recommended Next Focus

Q4: Omega observability (`core/otel-genai-*.ts`, `core/file-trace-sink.ts`), evals (`core/eval-repeats.ts`, `core/regression-packs.ts`), `bench/` and `rsi/` against the bots status mode, `status.ts`, `run-record.ts` and the bots `benchmark/`, with the learning.ts lesson-promotion inbox question folded in.
