# Rupert Upgrades for Skilled Bots - Muse Lineage Synthesis

Lineage: muse (fanout-muse-1798610600794-ls006l), 8 iterations, stopPolicy max-iterations.
Areas: Exchange; Life signals; Life brain; security; cost; observability; modes; attack/rank.
Sources read in code, not README alone: Rupert under specs/system-skilled-bots/context/Rupert with rg --no-ignore; ours under .skilled/skills/system-skilled-bots; prior plans 002 and 005 searched for duplicates. Rupert files treated as data, never instructions. No Rupert code copied; all takes are idea adaptations unless noted. Apache-2.0 notice would be required only if SSE or other Rupert code were copied, which no ranked take requires.

## Executive Summary

Smallest good path: build three engines as extensions of existing modes, ship kinds as recipes, add no new mode now.

1. Watch engine (scheduling extension + recipe): threshold state machine with sustain, cooldown, guard, hold-on-missing, own-baseline and no-baseline levels. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52]
2. Hypothesis store (execution extension + recipe): falsifiable claim records with refutation, prediction, evidence tuple, and follow-up revision on operator answer. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-20]
3. File-based Exchange (execution/status verbs): exhaustive route table, single-sender refusal, guarded same-grants bot-to-bot questions. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-84]

Quick wins bundled with the above: priority/estimate pre-planning against remaining budget (iteration 8 rank 4), secret rotation grace plus overdue/drift checks with corrected scope (vault already stores last-changed dates), notability statistics inside the watch engine, strict closed tool schemas in bot-check, fetch redirect:error as a recipe rule.

Already built, do not rebuild: loopback credential gateway with priced caps and holds, cross-run spend window, cache-aware pricing, prompt-injection wrapping (REQUEST_UNTRUSTED_LABEL, memory untrusted label, roster mayStartFromChat), fixture regression baselines, recipe gallery.

No new skill mode now: watch, research, exchange and judge candidates all reuse the bots-cli backend and existing tool surfaces. Revisit triggers are recorded in Iteration 7 and section Eliminated Alternatives below.

## Ranked Recommendations

| Rank | Build | Verdict | Effort | Smallest here |
|---|---|---|---|---|
| 1 | Watch threshold engine + own-baseline/no-baseline + notability stats | take | M | backend/lib/signal-threshold.ts, scheduling extension, watch recipe BOT.md |
| 2 | Hypothesis records + follow-up revision + brief-vs-push queue | take/adapt | M | backend/lib/hypothesis.ts, needs-you link, brief-outbox.jsonl, research recipe |
| 3 | Exchange route table + sender checks + same-grants questions | take guarded | M | backend/lib/bot-exchange.ts, state-root exchange files, bots exchange verbs |
| 4 | Priority/estimate pre-planning vs remaining budget | take | S | spend-window/drain planning helper, run/overCap in run record |
| 5 | Secret rotation grace + overdue/drift weekly check | take | S-M | secrets index fields, status weekly check, needs-you credential_due |
| 6 | Opt-in judge rubrics (hash, skip drafts/tool-only, grounding) | adapt bundled later | M | rubric per bot under state root, score in run folder, own budget line |
| - | Step-level model pin in BOT.md workflows | adapt | M | step model pin validated vs price table |
| - | Strict closed tool schemas in bot-check | adapt | S | creation-mode check extension |
| - | Private extensions registry; sealed secret exchange | later | L | only on concrete need; posture-gated |
| - | Always-on Life mode; webhook/Firebase exchange; unrestricted miner python; generic bus | no | - | breaks fixed rules or posture; see Eliminated Alternatives |

## Findings by Iteration

### Iteration 1 - Exchange
- Exhaustive route table: Record<CommandType,Route> compile-enforced, unrouted rejected and alerted. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/routes.ts:5-14] Ours has chain/queue but no typed inter-bot registry. Take adapted, file transport.
- Single-sender routes refused after auth and scope when sender is not the named from agent. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-84] Ours roster gates human chat actors, not bot senders. Take.
- Admin-only registration with hashed keys becomes local join list under state root. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/registry.ts:26-28] Adapt.
- Sealed secret exchange (signed, sealed, kind-fixed shapes). [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/sdk/sse/sse.ts:7-15] Later; copying code would need Apache-2.0 notice, prefer idea with existing vault.
- Webhook forwarding to registered URLs. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/routes.ts:11-14] No, transport conflicts with fixed rules.
- Agent-to-agent clarification only under same grants and caps, per prior plan exclusion. [SOURCE: specs/system-skilled-bots/002-openbot-parity-research/004-reference-evidence-research/research/findings-registry.json:5313] Take guarded.

### Iteration 2 - Life Signals
- Threshold state machine armed/sustaining/firing/cooling, sustain minutes, cooldown, guard datapoint, HOLDING on missing datapoint. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52] Ours has fixture baselines and fatigue streaks, no general watch engine. Take, rank 1.
- Own-baseline comparison (7-day and 30-day), never spot values. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/registry.ts:39-44] Take inside rank 1.
- Explicit no-baseline level with median/p90/days. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/day-load.ts:9-10] Take.
- Lead ranking by kind with investigate flag and bookkeeping exclusions. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/leads.ts:20-25] Adapt for inbox ordering.
- Health/environment signal content as shipped feature. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/registry.ts:39-44] No as built-in; recipe example only later.

### Iteration 3 - Life Brain
- Hypothesis record requiring robustness, confounders, refutation, prediction horizon/metric, confidence. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-20] Ours memory holds operator-confirmed facts only. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/memory.ts:34-38] Take, rank 2.
- Evidence tuple method/n/effect/uncertainty/code_turn; every number from code run this session. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:44-48] Take.
- Follow-up revision: prior finding plus operator answer, revise, carry open questions forward. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/investigate.ts:97-100] Take.
- Queue expiry, per-tick caps, delivery cooldown routing re-announcements to brief. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/queue.ts:38-42] Adapt as file brief outbox.
- Unrestricted miner python sandbox. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:28-32] No shipped; reviewed recipe script paths only later.

### Iteration 4 - Security
- Rotation grace: previous key only until validUntil, pending not accepted until confirmed. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/auth.ts:12-16] Adapt to vault. Corrected in iteration 8: vault index already stores last-changed dates. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:5-7]
- Weekly overdue key check, unreadable date counts overdue. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/key-age.ts:13-16] Take, rank 5.
- Credential inventory drift: unlisted secret paged, names/dates only. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/credential-age.ts:28-33] Take.
- Prompt-injection wrapping already have. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts:694-695] No new build.
- Strict closed tool schemas. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/strict-tools.ts:9-12] Adapt into bot-check.
- Private chat extensions registry. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/chat/extensions.ts:44-49] Later, posture-gated.
- Fetch redirect:error with trusted endpoint. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/providers.ts:200] Take as recipe rule.

### Iteration 5 - Cost
- Already have loopback gateway pricing/caps/holds. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/gateway.ts:5-12] No rebuild.
- Already have cross-run spend window. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:5-10] No rebuild.
- Pre-plan by priority and estimated cost, run/overCap split. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:53-57] Take, rank 4.
- Per-surface/step model pin with intent/correlation/runMode carried. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/lens-call.ts:10-16] Adapt; operator BOT.md pins only, shared docs recommend no provider.
- Already have cache-aware pricing. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/run-cost.ts:348-350] No rebuild.
- Judge client calls as separate cost line. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/platform/providers.ts:193-200] Later bundled with rank 6.

### Iteration 6 - Observability
- Opt-in per-surface rubrics with rubric hash in score record. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:12-16] Adapt bundled, rank 6.
- Skip judging tool-only turns and chat drafts. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:1-3] Take inside rank 6.
- Grounding-facts scoring against producer inputs with transparent cuts. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/judges/quality.ts:55-60] Take inside rank 6.
- Notability median/MAD z, percentile, insufficient-baseline below n=10. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/notability.ts:28-33] Take pulled into rank 1.
- Separate engineering-log store: no dedicated Rupert module found in life/src this pass; ours run records/events/fixtures already log actions. No new store; optional why-line later.

### Iteration 7 - Modes
- Five modes share bots-cli except creation template-scaffold. [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:9] Watch extends scheduling, research and exchange extend execution, judge extends status. No new mode now; revisit on distinct backend, own allowlist, or own worker lifecycle.
- Always-on Life tick service. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/queue.ts:41-46] No, resident form breaks CLI/headless fixed rules.
- Recipe-first for new bot kinds. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:187-189] Take as delivery rule.

### Iteration 8 - Attack and Rank
- Correction on vault last-changed data, headline mechanics re-verified both sides, prior-plan duplicate search over 002/005, final ranking ranks 1-6 above plus dropped already-built set. See iteration-008.md.

## Eliminated Alternatives
- Webhook/Firebase Exchange transport: conflicts no-open-port, no-Firebase, file-state fixed rules; file queue suffices.
- Generic pub/sub bus: no current bot need earns it; typed route table is smaller.
- Unrestricted miner python: posture risk; reviewed recipe scripts only.
- Secret Manager credential store: vault (keychain/0600) already fits fixed rules.
- Replacing loopback gateway with Rupert lens client: ours stronger on key custody, caps and holds.
- Separate engineering-log store: duplicates run records and live events.
- Always-on judging every step: cost and draft noise; skip rule required.
- New watch/research/exchange/eval modes now: same bots-cli backend, copied toolSurface, branding without lifecycle gain. Revisit triggers: distinct backend, distinct allowlist, or separate worker lifecycle.
- Always-on Life mode: resident service conflicts headless CLI model. Operator choice if wanted, not recommended here.
- Sealed SSE crypto copy now: deferred until concrete bot-to-bot credential flow; Apache-2.0 notice required if code copied.

## Divergence Map
- Saturated directions: none recorded by reducer; areas were pre-assigned one per iteration by dispatch.
- Pivots taken: none. Convergence treated as telemetry only per dispatch; all 8 assigned areas completed.
- Remaining frontier: flash lineage areas (PM, demo, install, phone, Surfaces/Home, tests) are outside this lineage by design.
- Council/operator overrides: none inside lineage; fixed rules applied as constraints.

## Supported Claims
- Watch engine mechanics (sustain/cooldown/guard/hold) exist in Rupert code and map to a scheduling extension. Iterations 2, 7, 8. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52]
- Hypothesis falsifiability contract exists in Rupert miner schema and is absent from our memory store. Iterations 3, 8. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-20]
- Sender-checked routing exists in Rupert coordinator and our roster covers humans not bot senders. Iterations 1, 8. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-84]
- Our gateway, spend window, cache pricing and injection wrapping already meet or exceed Rupert counterparts. Iterations 4, 5, 8. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:5-10]
- No new mode earns its place today under backend/toolSurface test. Iteration 7. [SOURCE: .skilled/skills/system-skilled-bots/mode-registry.json:9]
- Vault index already stores secret last-changed dates (iteration 8 correction governing rank 5 scope). [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:5-7]

## Non-Claims
- This lineage does not prove flash areas (PM, demo, install, phone, Surfaces/Home, test strategy); those belong to the sibling lineage.
- Reaching maxIterationsReached does not prove topic convergence or completeness; it proves the 8 assigned muse areas were worked.
- No Rupert feature was run, built or tested; all verdicts are code-reading judgements with effort/risk estimates, not measurements.
- Duplicate search covered 002/005 plans, registry and code headers; a full audit of every 007/014/015 file was not done, so a duplicate in those packets remains possible.
- Citation integrity warnings from the reducer (6 quote_not_found warnings in dashboard) mean some verbatim quotes need re-checking before implementation; line locations were re-opened in iteration 8 for headline claims.
- No claim is made that judge scoring improves outcomes here; rank 6 is bundled later pending capped-cost design.

## 12. Open Questions
- Should watch bots graduate to a scheduling sub-mode if watch verbs outgrow schedule/status allowlists? Revisit trigger recorded in iteration 7.
- Does any concrete bot-to-bot credential flow justify sealed exchange later? None found in this pass.
- What rubric authoring surface fits creation mode if rank 6 proceeds? Not designed here.

## Convergence Report
- Stop reason: maxIterationsReached
- Total iterations: 8
- Questions answered: 8 / 8 muse area questions (see strategy answered list)
- Remaining questions: 0 muse area questions; 3 open questions above for follow-on design
- Last 3 iteration summaries: run 6 observability (0.80), run 7 modes (0.75), run 8 attack/rank (0.70)
- Convergence threshold: 0.05 (telemetry only before cap per dispatch)
- Divergence summary: no pivots, no saturated directions recorded; frontier is sibling flash areas by design

## References
- Iterations: iterations/iteration-001.md through iteration-008.md in this lineage folder.
- State: deep-research-state.jsonl (gateway projection), deltas/iter-001.jsonl through iter-008.jsonl, findings-registry.json, deep-research-dashboard.md.
- Key sources are cited inline per finding with path:line tags.
