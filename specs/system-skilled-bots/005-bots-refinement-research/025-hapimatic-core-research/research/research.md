# Hapimatic-core and Skilled bots

## 1. Executive Summary

Seven `cli-codex` iterations on model `gpt-6.3-astra` at medium effort compared the public `SolidPD/hapimatic-core` repository (commit `dea4b466f670e2bb331ac9f84fa4b2609753d592`) with `system-skilled-bots`. The run ended on a codex usage limit at iteration 8, not on convergence. All six key questions were answered.

Hapimatic is a many-session agent harness with a server, a web app and machine federation. Most of what makes it different (live peer prompts across machines, a session browser, FTS transcript search, worktree trash, automatic deadline picks) either conflicts with operator decisions or has no demonstrated bots failure behind it. Five small changes did clear the bar. Each fixes a concrete bots gap, and two of them are correctness bugs:

1. A workflow chain silently loses its next step when that step's inbox rename fails, and the kept seen marker makes every later try look like a duplicate.
2. A queued request whose provider reported a reset time retries on a fixed 10-minute floor, because dispatch keeps the marker and drops the reset time.
3. The planned cross-run spend window (024/010) would under-count spend when the run-record folder cannot be listed, because the status reader returns an empty list on that error.
4. The bots terminal chat search misses a phrase that a soft wrap splits across two rows.
5. A token-priced run cost does not record which model's rate priced it.

Hapimatic's core is AGPL-3.0-only and Skilled is MIT, so all five are ideas to implement independently. No hapimatic code should be copied.

## 2. Ranked Recommendations

Hapimatic paths below are relative to the pinned clone and written as `hapimatic:path:line`. Skilled paths carry `[SOURCE:]` tags. The orchestrator re-opened every line cited in this section on both sides.

### R1. Report a failed successor enqueue instead of dropping the chain step (bots run, chains)

- **Gap.** In an approved A-then-B workflow, if B's inbox rename fails after its seen marker is written, `enqueueRequest` returns `enqueue-rename-failed` and keeps the marker on purpose [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:217-233]. `queueReadySteps` then hits `if (!sent.ok) continue;`, so B is neither queued nor reported [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:565-566]. The drain's `done` branch ignores `followChain`'s return and prints A as `ran` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:818-821]. A later pass finds the marker, gets `duplicate`, and counts B as started with no inbox file [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:567-568]. The chain stops with no line saying so.
- **Hapimatic evidence.** The owning node returns the recipient's outcome separately from the sender's: a hook denial comes back as `{ok:false, denied:{...}}`, and an accepted send returns `accepted`, `queueDepth` and the message id (`hapimatic:server/src/web/routes/federation/sessionData.ts:375-402`).
- **Why bots misses it.** A 004 review called this path clean because "a duplicate still counts as started, correctly, since a prior queue record exists" [SOURCE: specs/system-skilled-bots/004-continuous-improvement/review/cycle-01/lineages/swe/iterations/iteration-003.md:66]. The rename-failure branch breaks that premise: the marker exists but the queue record does not.
- **Smallest change.** Have `queueReadySteps` collect `{stepId, reason}` for each failed enqueue and return it beside the queued ids. Have the drain print one extra notice line only when that list is non-empty, leaving the `ran` line, return ids and marker unchanged. Test: force a rename failure for B only, then check one notice, no B in the inbox and no retry. A normal enqueue and a real duplicate stay quiet.
- **Decision check.** No 020, 021, 022 or 024 decision touches chain enqueue reporting. 021 D004 (old verbs keep their output plus a one-line notice) is satisfied by adding a line. Effort S, risk low. Iterations 2 and 6.

### R2. Honor a verified provider reset time when deferring a queued request (bots run, request queue)

- **Gap.** A provider-unavailable failure defers with a fixed floor of 10 minutes [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:77] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:261], and the delay is `max(30 s x 2^deferrals capped at 15 min, floor)` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:858-859]. Dispatch keeps only the matched marker and drops any reset time [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:995-998] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1183-1184]. A refusal at 10:00 with a known 11:00 reset is retried at 10:10, 10:25 and so on, each try spending a dispatch. This run hit the same case live: codex printed "You've hit your usage limit ... try again at 11:26 AM", and the `dispatch_failure` row the runtime recorded holds only `matchedMarker: "rate limit"` (this packet's `research/deep-research-state.jsonl`).
- **Hapimatic evidence.** The detector prefers the structured reset Claude Code records and falls back to parsing the text (`hapimatic:cli/src/claude/utils/rateLimitDetector.ts:148-166`). The recovery service accepts a reset only when it is at least a minimum lead away and inside the window's length (`hapimatic:server/src/services/autoRecoveryService.ts:924-965`).
- **Why bots misses it.** The provider floor was sized for "rarely recovers within the busy-bot delays" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:72-77], with no channel for a time the provider already stated.
- **Smallest change.** Carry an optional `resetAt` (epoch ms) from the executor's failure row through dispatch to the failed outcome. In the drain route, pass `minDelayMs = max(PROVIDER_WAIT_MIN_MS, resetAt - now)` to the existing `deferRequest`, so its persisted `notBefore`, identity and attempt count survive a drain restart. Ignore a missing, past, unparseable or implausibly far reset (for example more than 7 days). Spend caps stay out of this route.
- **Decision check.** 024 D003 says a cost-capped run is never retried; this route excludes the spend cap (`BUDGET_SPENT` already quarantines) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:264]. 024/002 (retry-after ceiling) covers outgoing channel sends, not the request queue, so there is no overlap. Effort S to M; it needs a reset field in the deep-loop runtime's failure row, which is the larger half. Risk low. Iterations 1 and 6.

### R3. Treat an unreadable run-record folder as incomplete in the planned spend window (024/010 amendment)

- **Gap.** `readRecords` returns `{records: [], skipped: []}` when `readdirSync` throws, the same result as an empty folder [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:819-826]. The Draft cross-run spend window sums metered records with gateway requests, and its acceptance tests cover the ledger and window state but not an unreadable metered history [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/spec.md:165]. With a $5 cap, $4 metered and $1 in the gateway, a failed listing reads as $1 and the bot keeps spending.
- **Hapimatic evidence.** Telemetry recovery splits debt dates into ones it can recompute and ones past retention, keeps the expired aggregates and says so in one line, rather than recomputing a partial day as if it were complete (`hapimatic:server/src/telemetry/executor.ts:194-221`).
- **Why bots misses it.** The status reader is deliberately tolerant for display; the spend window would reuse a reader whose failure mode is silence.
- **Smallest change.** Add one failure fixture and one requirement to 024/010 before it is built: the window's reader distinguishes a listing failure from an empty folder and pauses with one unreadable-spend notice. Keep `readRecords` tolerant for status.
- **Decision check.** 024 D001 routes work that amends a Draft child through that child; 024/010 is Draft. No second ledger, per 024 D003. Effort S, risk low. Iteration 7.

### R4. Search the bots terminal chat on logical text, not on wrapped rows (bots status, TUI)

- **Gap.** Chat search lowercases each drawn `ChatLine::Text` row and tests `contains` on it [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:756-762], after the text was wrapped to the pane width [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:445-449]. A phrase that a soft wrap splits, such as "release date", is not found in the screen, while the CLI search on the same conversation finds it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1066].
- **Hapimatic evidence.** Transcript search matches stored text before any presentation, via FTS5 `MATCH` or `LIKE` over the whole row (`hapimatic:server/src/store/transcriptIndexStore.ts:408-420`).
- **Why bots misses it.** The search runs over the layout's output instead of the message text the layout came from.
- **Smallest change.** Match each message's logical text (joining soft-wrapped rows, keeping hard breaks and message boundaries) and map a hit to the first display row it starts on. Take only the ordering idea, not an index. Test one hit at two widths and zero hits across two separate messages. This is a static counterexample; it was not reproduced in a running terminal.
- **Decision check.** 021 D005 and 022 D006 (dark screen only) are untouched; no theme change. No earlier TUI research covers search across wraps. Effort S to M, risk low. Iteration 5.

### R5. Record which model's rate priced a token-measured run cost (bots run, cost record)

- **Gap.** When usage comes as tokens, `costFor` resolves a model name and its rate, but the record keeps only `costUsd` and a `costSource` of `tokens@<pricedAt>@<basis>` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts:379-384] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:552-553]. For an unpinned codex run the posture model is null [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:363-365], so a saved record cannot say which rate row produced $0.00228.
- **Hapimatic evidence.** Usage rows carry `modelId` (falling back to the resolved model) and `modelProvider` beside the token counts (`hapimatic:cli/src/agent/runners/runAgentSession.ts:187`, `:402-407`).
- **Why bots misses it.** The 022/003 cost build fixed default pricing but did not persist the pricing basis.
- **Smallest change.** Add an optional `pricingModel` to the measured cost only when token pricing succeeds, using the name `costFor` already chose; keep the null posture pin. Extend the codex fixture to assert the name, and an executor-reported dollar total to assert its absence.
- **Decision check.** 024 D003 (unpriced model refused under a cap) is untouched. Effort S, risk low, value modest: it is audit clarity, not a fix for a wrong number. Iteration 4.

## 3. Observations (below the recommendation bar)

- **Live peer messaging across machines.** Hapimatic lets a session message, read or start another session on any machine (`hapimatic:cli/src/claude/utils/hapiOrchestrationTools.ts:229`, `hapimatic:server/src/web/routes/machines.ts:405`). Bots children cannot queue or answer another bot, by design, and the operator chose one always-on VM with no relay (021 D001, P001; 022 D001). No bots failure needs it. Iteration 2.
- **Automatic deadline picks.** Hapimatic can pick a pin option when a deadline passes, for low-risk reversible options only (`hapimatic:server/src/store/pinDeadlineRules.ts:60`). Bots expiry grants nothing, and a live grant needs prior operator action [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:80]. Taking it would weaken the approval ladder. Iteration 3.
- **Missed-fire policy.** Hapimatic skips interval tasks more than 1.5 intervals late. 024 D004 already kept the bots `run` default over a tighter late-fire cutoff. Iteration 3.
- **Gemini CLI backend and account rotation.** Hapimatic runs Gemini and OpenCode over ACP and picks accounts from cached utilization (`hapimatic:cli/src/daemon/sessionSpawner.ts:575`). Bots has no Gemini executor, but no bot needs one; account rotation conflicts with the metered-key guard. Iteration 4.
- **ACP permission fallback.** Hapimatic's permission helper falls back to the first option when no kind matches, which could pick an allow (`hapimatic:cli/src/agent/permissionAdapter.ts:174`). Bots narrows tools at launch and 021 D002 and 022 D004 forbid bypass modes. A caution, not a recommendation. Iteration 4.
- **Session browser and FTS transcript index.** No measured latency or navigation failure justifies a web service or an index; bots already searches a bot's conversations [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:1063]. Iteration 5.
- **Worktree trash and recovery.** Bots retains dirty trees and changed tips and removes unforced [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:687-696]; no demonstrated loss justifies a trash collector. Iteration 5.
- **Tmux reattach after a daemon restart.** Hapimatic's own README excludes Gemini and OpenCode and warns of prompt replay. Bots already separates claimed, undispatched and opted-in recovery with a cap [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:650-696]. Iteration 1.

## 4. License

- Hapimatic's `LICENSE` is the GNU AGPL v3, and `package.json` and `cli/package.json` declare `AGPL-3.0-only`. `NOTICE` says the core is a modified version of `tiann/hapi` (AGPL-3.0-only), the cli package contains MIT-licensed happy-cli code (see `cli/NOTICE`), and `gateway/` sits outside the AGPL core.
- Skilled is MIT [SOURCE: LICENSE:1]. Copying AGPL code into Skilled would make the combined work AGPL and would carry AGPL's network-source obligation for a modified, remotely used version. So AGPL files can only inform ideas implemented independently.
- MIT code may be copied with its copyright and permission notice, but only after checking the exact passage against a pinned MIT upstream revision. Of the 61 distinct hapimatic source files cited in the finding deltas of iterations 1 to 5, 56 carry an `AGPL-3.0-only` header and 5 carry `MIT AND AGPL-3.0-only` (iteration 6 count, not re-counted by the orchestrator). None is MIT alone, so no cited passage is cleared for copying.
- All five recommendations are ideas only. None needs copied code. Iteration 6.

## 5. Already Done, Already Planned or Rejected

| Candidate | Status | Where |
|-----------|--------|-------|
| Cost-capped run never retried; spend ledger keyed by request id | Planned | 024 D003, 022/010 |
| Retry-after ceiling on outgoing channel sends | Planned | 024/002 |
| Tighter late-fire cutoff | Rejected | 024 D004 |
| Relay or cross-host message bus | Rejected | 021 P001, 021 D001, 022 D001 |
| Permission bypass in any executor | Rejected | 021 D002, 022 D004 |
| Cross-run spend window itself | Planned (R3 amends its tests) | 023 rank, 024/010 |
| Withdrawal of obsolete questions | Researched | 023-omega-research |

## Eliminated Alternatives

- Universal tmux replay of every bot: it would repeat prompts and bypass the drain's claimed and undispatched distinctions.
- In-memory reset timers like hapimatic's: a drain restart would lose them; R2 uses the queue's persisted `notBefore` instead.
- Porting the ACP adapter: it brings interactive permission decisions into a headless run.
- A second spend ledger or a longer run-folder limit: cost lives in the records directory, so retention is not the cause (iteration 7).
- Broadcasting one decision to several chats: 021 P006 keeps opt-in escalation only.

## Divergence Map

No divergent pivots ran; the convergence mode was `default`. Saturated directions: none recorded. Remaining frontier: hapimatic areas not read in depth are the web app's other routes, the `infrastructure/cloud-vm` scripts and the shared package beyond pins.

## Supported Claims

Every claim below rests on citation evidence; the registry rates every finding `weak` (citation oracle, no execution), and the citation entries in `evidenceIntegrity.citations` are unverified by the runtime. The orchestrator re-opened the lines named in section 2.

- R1 gap: [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:217-233], [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:565-568], [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:818-821]. Iterations 2, 6.
- R2 gap: [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:77], [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:858-859], [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1183-1184]. Iterations 1, 6.
- R3 gap: [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:819-826]. Iteration 7.
- R4 gap: [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:756-762]. Iteration 5.
- R5 gap: [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts:379-384]. Iteration 4.
- License: Skilled MIT [SOURCE: LICENSE:1]; hapimatic headers as listed in section 4. Iteration 6.

## Non-Claims

- No recommendation was reproduced at runtime. R1, R3 and R4 are static counterexamples; their proposed tests have not run.
- The stop reason (a codex usage limit) says nothing about whether the topic is exhausted. The convergence script could not have stopped the run anyway: the coverage graph did not load (see section 7), so every pass returned CONTINUE.
- No hapimatic code was checked against its MIT upstream, so this synthesis does not clear any passage for copying.
- Nothing here measures how often a rename failure or a provider reset occurs in real bot use.

## 6. Open Questions

- Which executors report a trusted, machine-readable reset time? Codex printed a wall-clock time in prose in this run; R2 needs a structured field or a strict parser, and that lives in the deep-loop runtime's failure row.
- Should R3 land as a 024/010 spec amendment before that child is built, or as a follow-up child? 024 D001 suggests the amendment.
- Hapimatic areas not read: `web/` routes beyond sessions, transcripts and pins; `infrastructure/cloud-vm`; most of `shared/`.

## 7. Method and Evidence Limits

- Executor `cli-codex`, model `gpt-6.3-astra` (the id the live Codex model cache lists as GPT-6.3-Astra, with `medium` supported), reasoning effort `medium`, service tier `fast`, sandbox `workspace-write`, one `codex exec` per iteration through `dispatch-iteration.cjs`.
- The deep-loop runtime's own `node_modules` is empty on this checkout, so the run resolved `tsx` and `zod` from the spec-kit dependency root through `NODE_PATH`. The coverage graph's ESM import of `better-sqlite3` ignores `NODE_PATH`, so the graph never loaded. Convergence returned CONTINUE with no graph decision on every pass, and graph upserts were skipped.
- A usage-limit dispatch failure stopped the loop before any redispatch, so the limit was not retried around and the executor was not switched.
- The subject was a shallow, read-only clone under the session temp folder; nothing from it was installed, built or run.

## 8. References

- Subject: `https://github.com/SolidPD/hapimatic-core` at `dea4b466f670e2bb331ac9f84fa4b2609753d592`.
- Iterations: `research/iterations/iteration-001.md` to `iteration-007.md`; resource map: `research/resource-map.md`.
- Prior work: `../023-omega-research/research/research.md`; decision records in `../021-messaging-channels-build/`, `../022-cloud-hosting-build/`, `../024-omega-recs-build/` and the parent.

## Convergence Report

- Stop reason: executor unavailable, codex usage limit ("You've hit your usage limit ... try again at 11:26 AM"), at iteration 8 dispatch
- Total iterations: 7 completed, 1 failed at dispatch and not retried
- Questions answered: 6 / 6
- Remaining questions: 0
- Last 3 iteration summaries: run 5: web list, transcript search and worktrees (0.9); run 6: license (0.83); run 7: telemetry retention and spend history (0.9)
- Convergence threshold: 0.05
- Divergence summary: no divergent pivots recorded
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
