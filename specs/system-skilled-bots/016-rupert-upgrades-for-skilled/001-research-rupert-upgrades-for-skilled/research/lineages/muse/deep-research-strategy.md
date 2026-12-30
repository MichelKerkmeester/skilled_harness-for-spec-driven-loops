---
title: Deep Research Strategy Template
description: Runtime template copied to research/ during initialization to track research progress, focus decisions, and outcomes across iterations.
trigger_phrases:
  - "deep research strategy"
  - "research strategy template"
  - "research session tracking"
  - "exhausted research approaches"
  - "research stop conditions"
  - "ruled out research directions"
importance_tier: normal
contextType: planning
version: 1.14.4.0
---

# Deep Research Strategy - Session Tracking Template

Runtime template copied to `{spec_folder}/research/` during initialization. Tracks research progress across iterations.

## 1. OVERVIEW

### Purpose

Serves as the "persistent brain" for a deep research session. Records what to investigate, what worked, what failed, and where to focus next. Read by the orchestrator and agents at every iteration.

### Usage

- **Init:** Orchestrator copies this template to `{spec_folder}/research/deep-research-strategy.md` and populates Topic, Key Questions, Known Context, and Research Boundaries from config and memory context.
- **Per iteration:** Agent reads Next Focus, writes iteration evidence, and the reducer refreshes What Worked/Failed, answered questions, carried-forward questions, ruled-out directions, and Next Focus.
- **Mutability:** Mutable — analyst-owned sections remain stable, while machine-owned sections are rewritten by the reducer after each iteration. Section 3 is a generated projection from the reducer registry.
- **Protection:** Shared state with explicit ownership boundaries. Orchestrator validates consistency on resume.

### Question Injection Surface

Use `{spec_folder}/research/inbox.jsonl` to append external questions during an active run. Each line is one JSON object with:

- `id`: stable inbox record identifier
- `text`: question text to promote
- `source`: concrete source label, such as an angle bank entry, analyst strategy, or operator note
- `origin`: one of `angle-bank`, `analyst-strategy`, `frontier`, `operator`, or `legacy-import`
- `injectedAtIteration`: iteration number when the question was introduced
- `promotedQuestionId`: promoted registry question id, or `null` until promotion

The reducer reads the inbox on every reduce step and carries `origin` into the question registry and dashboard badges. Direct edits to Section 3 still work as a compatibility path, but they are attributed as `legacy-import`.

Question ownership is explicit:

- Inbox rows are immutable input.
- The reducer registry is canonical question state.
- Section 3 is rendered only from the registry view.

When an inbox row targets an existing registry question but carries different text, the reducer keeps the registry value, records `operatorDecision: needs_decision`, and appends a `question_conflict` event with both `inboxValue` and `registryValue`.

---

## 2. TOPIC
Rupert upgrades for Skilled Bots: which upgrades, improvements and new features can our skill system-skilled-bots take from the open-source agent swarm Rupert, new skill modes and wider capabilities included, and what is the smallest good way to build each one here? OPERATOR'S WORDS: it is fine to extend what skilled bots can do, and new skill modes are allowed, so look for real new capabilities a

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Exchange: sender checks, routing, agent-to-agent questions and joining - what transfers to Skilled Bots smallest?
- [x] Life signals: anomaly detection, baselines and speak-or-stay-quiet deciding - what transfers?
- [x] Life brain: research programs, briefs, confidence statements, hypothesis follow-up and memory - what transfers?
- [ ] Security: rotating keys, prompt injection, scopes, tool permission, private extensions, egress - what transfers within fixed rules?
- [x] Cost: model choice per feature, model gateway (lens), budgets and caching - what transfers without recommending a provider in shared docs?
- [x] Observability: action log, engineering log, evaluation, scoring and self-checks - what transfers?
- [x] New skill modes or bot kinds following from Rupert, judged against the five existing modes - which earn a mode vs extend vs recipe?
- [x] Attack own findings: re-open cited lines both sides, drop what already exists or is planned, rank the rest?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
Copying Firebase always-on swarm architecture, running Rupert code, or recommending a model provider in shared docs. Findings that break fixed rules are named as operator choice or no.

---

## 5. STOP CONDITIONS
Max 8 iterations (stopPolicy max-iterations). Convergence is telemetry only before cap.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Exchange: sender checks, routing, agent-to-agent questions and joining - what transfers to Skilled Bots smallest?
- Life signals: anomaly detection, baselines and speak-or-stay-quiet deciding - what transfers?
- Life brain: research programs, briefs, confidence statements, hypothesis follow-up and memory - what transfers?
- Cost: model choice per feature, model gateway (lens), budgets and caching - what transfers without recommending a provider in shared docs?
- Observability: action log, engineering log, evaluation, scoring and self-checks - what transfers?
- New skill modes or bot kinds following from Rupert, judged against the five existing modes - which earn a mode vs extend vs recipe?
- Attack own findings: re-open cited lines both sides, drop what already exists or is planned, rank the rest?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- Opening routes.ts/coordinator.ts gave exhaustive-route and sender mechanics in code, cross-checked against our roster/chain and prior exclusion. (iteration 1)
- Threshold engine states and sustain/cooldown are explicit in code and map cleanly to watch bots; own-baseline and no-baseline are named types, not README claims. (iteration 2)
- Miner schema and investigator follow-up prompts are explicit contracts in code, easily mapped to file records. (iteration 3)
- auth/key-age/credential-age are pure functions with explicit policies; easy to map to vault index fields. (iteration 4)
- Comparing headers showed ours already exceeds Rupert on gateway/spend/cache, narrowing real gaps to planning and step pinning. (iteration 5)
- Judge plan/quality/notability are small pure modules with explicit skip and baseline rules. (iteration 6)
- Registry makes mode test mechanical: backendKind plus toolSurface, not topic novelty. (iteration 7)
- Reopening lines caught one real overstatement (secrets age) and confirmed headline mechanics; plan search prevented re-recommending spend window. (iteration 8)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- README alone would have overstated joining; code shows registry is admin-key HTTP, which does not transfer directly. (iteration 1)
- Gatekeeper interrupt search missed; documented as missing dependency rather than describing it from README. (iteration 2)
- Summaries/brief-delivery Firestore flow adds little beyond queue cooldown; focused queue.ts instead. (iteration 3)
- Egress beyond redirect/trustedEndpoint not evidenced in searched files; kept narrow. (iteration 4)
- Model-policy.ts forced-tool compat is provider-specific plumbing; not a cost feature for CLI bots. (iteration 5)
- Lens/aperture scoring transport is heavy; kept to rubric+hash+skip ideas. (iteration 6)
- Counting Rupert agent kinds (Life/PM/Home/Otto) as modes would mislead; they are recipes/personalities on one runtime there too. (iteration 7)
- Exhaustive 007/014 duplicate audit would exceed budget; scoped rg plus code headers used. (iteration 8)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### 015-open-items path in prompt is 015-bots-open-items on disk; searched 002/005 and noted naming, no duplicate watch/hypothesis build found there. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: 015-open-items path in prompt is 015-bots-open-items on disk; searched 002/005 and noted naming, no duplicate watch/hypothesis build found there.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: 015-open-items path in prompt is 015-bots-open-items on disk; searched 002/005 and noted naming, no duplicate watch/hypothesis build found there.

### Always-on judging every step: cost + draft noise (planJudges skip rule is the fix) -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Always-on judging every step: cost + draft noise (planJudges skip rule is the fix)
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Always-on judging every step: cost + draft noise (planJudges skip rule is the fix)

### Always-on Life mode: resident service conflicts fixed rules -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Always-on Life mode: resident service conflicts fixed rules
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Always-on Life mode: resident service conflicts fixed rules

### approved-scripts.json was empty {} in this copy; no finding drawn from it. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: approved-scripts.json was empty {} in this copy; no finding drawn from it.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: approved-scripts.json was empty {} in this copy; no finding drawn from it.

### Brief-delivery Firestore specifics do not transfer; file outbox analogue in finding 4 is the transferable part. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Brief-delivery Firestore specifics do not transfer; file outbox analogue in finding 4 is the transferable part.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Brief-delivery Firestore specifics do not transfer; file outbox analogue in finding 4 is the transferable part.

### Budget-alert GChat webhook form does not transfer (channel choice is operator config here); threshold-percentage idea already covered by spend window notice. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Budget-alert GChat webhook form does not transfer (channel choice is operator config here); threshold-percentage idea already covered by spend window notice.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Budget-alert GChat webhook form does not transfer (channel choice is operator config here); threshold-percentage idea already covered by spend window notice.

### Chatty per-poll alerts: sustain+cooldown explicitly prevents this -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Chatty per-poll alerts: sustain+cooldown explicitly prevents this
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Chatty per-poll alerts: sustain+cooldown explicitly prevents this

### Copying injection wrapper: already have stronger local labels -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Copying injection wrapper: already have stronger local labels
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Copying injection wrapper: already have stronger local labels

### Engineering log as named Rupert module: not found by rg in life/src *.ts/*.md this pass; treated as prompt phrase for run-record why-lines, not evidenced module. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Engineering log as named Rupert module: not found by rg in life/src *.ts/*.md this pass; treated as prompt phrase for run-record why-lines, not evidenced module.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Engineering log as named Rupert module: not found by rg in life/src *.ts/*.md this pass; treated as prompt phrase for run-record why-lines, not evidenced module.

### Fixed universal thresholds for all bots: own-baseline beats it and avoids guessed cutoffs -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Fixed universal thresholds for all bots: own-baseline beats it and avoids guessed cutoffs
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Fixed universal thresholds for all bots: own-baseline beats it and avoids guessed cutoffs

### Free-text brief as memory: loses refutation/prediction/expiry -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Free-text brief as memory: loses refutation/prediction/expiry
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Free-text brief as memory: loses refutation/prediction/expiry

### Gatekeeper interruptThreshold search in life/src returned no .ts hits in this pass; treat speak-quiet decision as threshold+cooldown+fatigue, not a separate gatekeeper module here. Recorded, not inferred further. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Gatekeeper interruptThreshold search in life/src returned no .ts hits in this pass; treat speak-quiet decision as threshold+cooldown+fatigue, not a separate gatekeeper module here. Recorded, not inferred further.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Gatekeeper interruptThreshold search in life/src returned no .ts hits in this pass; treat speak-quiet decision as threshold+cooldown+fatigue, not a separate gatekeeper module here. Recorded, not inferred further.

### Generic pub/sub bus: no current bot need earns it; typed route table is smaller -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Generic pub/sub bus: no current bot need earns it; typed route table is smaller
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Generic pub/sub bus: no current bot need earns it; typed route table is smaller

### Hardcoded model price tables from Rupert: ours run-cost table is the local truth -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Hardcoded model price tables from Rupert: ours run-cost table is the local truth
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Hardcoded model price tables from Rupert: ours run-cost table is the local truth

### Iter4 age-data absence claim: corrected, vault index has last-changed -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Iter4 age-data absence claim: corrected, vault index has last-changed
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Iter4 age-data absence claim: corrected, vault index has last-changed

### Mode proliferation by topic rejected; revisit triggers recorded per candidate (distinct backend, own allowlist, own worker lifecycle). -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Mode proliferation by topic rejected; revisit triggers recorded per candidate (distinct backend, own allowlist, own worker lifecycle).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Mode proliferation by topic rejected; revisit triggers recorded per candidate (distinct backend, own allowlist, own worker lifecycle).

### New watch/research/exchange/eval modes now: same bots-cli backend and copied toolSurface, branding without lifecycle gain -- BLOCKED (iteration 7, 1 attempts)
- What was tried: New watch/research/exchange/eval modes now: same bots-cli backend and copied toolSurface, branding without lifecycle gain
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: New watch/research/exchange/eval modes now: same bots-cli backend and copied toolSurface, branding without lifecycle gain

### Replacing loopback gateway with lens client: ours stronger on key custody and caps -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Replacing loopback gateway with lens client: ours stronger on key custody and caps
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Replacing loopback gateway with lens client: ours stronger on key custody and caps

### Sealed exchange, judge-always-on, new modes: dropped to later/no per iters1-7 verdicts -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Sealed exchange, judge-always-on, new modes: dropped to later/no per iters1-7 verdicts
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Sealed exchange, judge-always-on, new modes: dropped to later/no per iters1-7 verdicts

### Secret Manager/Firebase credential store: conflicts fixed rules, vault stays -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Secret Manager/Firebase credential store: conflicts fixed rules, vault stays
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Secret Manager/Firebase credential store: conflicts fixed rules, vault stays

### Separate engineering-log store: duplicates run records/events -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Separate engineering-log store: duplicates run records/events
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Separate engineering-log store: duplicates run records/events

### SSE full crypto copy now: deferred until concrete sealed credential flow; not a dead end for route/sender ideas. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: SSE full crypto copy now: deferred until concrete sealed credential flow; not a dead end for route/sender ideas.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: SSE full crypto copy now: deferred until concrete sealed credential flow; not a dead end for route/sender ideas.

### Unrestricted miner python: posture risk, recipe-only instead -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Unrestricted miner python: posture risk, recipe-only instead
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Unrestricted miner python: posture risk, recipe-only instead

### Webhook/Firebase transport: conflicts fixed rules, file queue suffices locally -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Webhook/Firebase transport: conflicts fixed rules, file queue suffices locally
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Webhook/Firebase transport: conflicts fixed rules, file queue suffices locally

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Generic pub/sub bus: no current bot need earns it; typed route table is smaller (iteration 1)
- SSE full crypto copy now: deferred until concrete sealed credential flow; not a dead end for route/sender ideas. (iteration 1)
- Webhook/Firebase transport: conflicts fixed rules, file queue suffices locally (iteration 1)
- Chatty per-poll alerts: sustain+cooldown explicitly prevents this (iteration 2)
- Fixed universal thresholds for all bots: own-baseline beats it and avoids guessed cutoffs (iteration 2)
- Gatekeeper interruptThreshold search in life/src returned no .ts hits in this pass; treat speak-quiet decision as threshold+cooldown+fatigue, not a separate gatekeeper module here. Recorded, not inferred further. (iteration 2)
- Brief-delivery Firestore specifics do not transfer; file outbox analogue in finding 4 is the transferable part. (iteration 3)
- Free-text brief as memory: loses refutation/prediction/expiry (iteration 3)
- Unrestricted miner python: posture risk, recipe-only instead (iteration 3)
- approved-scripts.json was empty {} in this copy; no finding drawn from it. (iteration 4)
- Copying injection wrapper: already have stronger local labels (iteration 4)
- Secret Manager/Firebase credential store: conflicts fixed rules, vault stays (iteration 4)
- Budget-alert GChat webhook form does not transfer (channel choice is operator config here); threshold-percentage idea already covered by spend window notice. (iteration 5)
- Hardcoded model price tables from Rupert: ours run-cost table is the local truth (iteration 5)
- Replacing loopback gateway with lens client: ours stronger on key custody and caps (iteration 5)
- Always-on judging every step: cost + draft noise (planJudges skip rule is the fix) (iteration 6)
- Engineering log as named Rupert module: not found by rg in life/src *.ts/*.md this pass; treated as prompt phrase for run-record why-lines, not evidenced module. (iteration 6)
- Separate engineering-log store: duplicates run records/events (iteration 6)
- Always-on Life mode: resident service conflicts fixed rules (iteration 7)
- Mode proliferation by topic rejected; revisit triggers recorded per candidate (distinct backend, own allowlist, own worker lifecycle). (iteration 7)
- New watch/research/exchange/eval modes now: same bots-cli backend and copied toolSurface, branding without lifecycle gain (iteration 7)
- 015-open-items path in prompt is 015-bots-open-items on disk; searched 002/005 and noted naming, no duplicate watch/hypothesis build found there. (iteration 8)
- Iter4 age-data absence claim: corrected, vault index has last-changed (iteration 8)
- Sealed exchange, judge-always-on, new modes: dropped to later/no per iters1-7 verdicts (iteration 8)

<!-- /ANCHOR:ruled-out-directions -->

---

<!-- ANCHOR:divergence-frontier -->
## 10A. SATURATED DIRECTIONS AND DIVERGENCE FRONTIER
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergence-frontier -->

---

<!-- ANCHOR:sources-already-read -->
## 10B. SOURCES ALREADY READ
- .skilled/skills/system-skilled-bots/backend/lib/chain.ts (iterations 1)
- .skilled/skills/system-skilled-bots/backend/lib/channel-link.ts (iterations 1)
- .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts (iterations 4)
- .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts (iterations 7)
- .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts (iterations 2, 6)
- .skilled/skills/system-skilled-bots/backend/lib/gateway.ts (iterations 5)
- .skilled/skills/system-skilled-bots/backend/lib/memory.ts (iterations 3)
- .skilled/skills/system-skilled-bots/backend/lib/routine-state.ts (iterations 2)
- .skilled/skills/system-skilled-bots/backend/lib/run-cost.ts (iterations 5)
- .skilled/skills/system-skilled-bots/backend/lib/secrets.ts (iterations 4, 8)
- .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts (iterations 5, 8)
- .skilled/skills/system-skilled-bots/backend/lib/status.ts (iterations 2)
- .skilled/skills/system-skilled-bots/mode-registry.json (iterations 7, 8)
- specs/system-skilled-bots/002-openbot-parity-research/004-reference-evidence-research/research/findings-registry.json (iterations 1)
- specs/system-skilled-bots/005-bots-refinement-research (rg duplicate search) (iterations 8)
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/auth.ts (iterations 4)
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts (iterations 1, 8)
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/credential-age.ts (iterations 4)
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/key-age.ts (iterations 4)
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/registry.ts (iterations 1)
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/routes.ts (iterations 1)
- specs/system-skilled-bots/context/Rupert/agents/exchange/sdk/sse/sse.ts (iterations 1)
- specs/system-skilled-bots/context/Rupert/agents/life/src/brain/notability.ts (iterations 6)
- specs/system-skilled-bots/context/Rupert/agents/life/src/brain/queue.ts (iterations 3)
- specs/system-skilled-bots/context/Rupert/agents/life/src/chat/extensions.ts (iterations 4)
- specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts (iterations 6, 8)
- specs/system-skilled-bots/context/Rupert/agents/life/src/judges/quality.ts (iterations 6)
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts (iterations 5, 8)
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/day-load.ts (iterations 2)
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/investigate.ts (iterations 3)
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/leads.ts (iterations 2)
- specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts (iterations 3)
- specs/system-skilled-bots/context/Rupert/agents/life/src/platform/lens-call.ts (iterations 5)
- specs/system-skilled-bots/context/Rupert/agents/life/src/platform/providers.ts (iterations 4)
- specs/system-skilled-bots/context/Rupert/agents/life/src/platform/strict-tools.ts (iterations 4)
- specs/system-skilled-bots/context/Rupert/agents/life/src/signals/registry.ts (iterations 2)
- specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts (iterations 2, 7, 8)

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
- f-iter001-001 (iteration 1, weak): .skilled/skills/system-skilled-bots/backend/lib/chain.ts:5-9, specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/routes.ts:5-14
- f-iter001-002 (iteration 1, weak): .skilled/skills/system-skilled-bots/backend/lib/channel-link.ts:6-10, specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-84
- f-iter001-003 (iteration 1, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/registry.ts:26-28
- f-iter001-004 (iteration 1, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/sdk/sse/sse.ts:7-12
- f-iter001-005 (iteration 1, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/routes.ts:11-14
- f-iter001-006 (iteration 1, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/types.ts:24-24
- f-iter002-001 (iteration 2, weak): .skilled/skills/system-skilled-bots/backend/lib/routine-state.ts:480-488, specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-52
- f-iter002-002 (iteration 2, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/signals/registry.ts:39-44
- f-iter002-003 (iteration 2, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/miner/day-load.ts:9-10
- f-iter002-005 (iteration 2, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/signals/registry.ts:36-40
- f-iter003-001 (iteration 3, weak): .skilled/skills/system-skilled-bots/backend/lib/memory.ts:34-38, specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-20
- f-iter003-004 (iteration 3, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/brain/queue.ts:38-42
- f-iter004-001 (iteration 4, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/auth.ts:12-16
- f-iter004-002 (iteration 4, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/key-age.ts:13-16
- f-iter004-003 (iteration 4, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/credential-age.ts:28-33
- f-iter004-004 (iteration 4, weak): .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts:694-695
- f-iter004-006 (iteration 4, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/chat/extensions.ts:44-49
- f-iter004-007 (iteration 4, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/platform/providers.ts:200-200
- f-iter005-001 (iteration 5, weak): .skilled/skills/system-skilled-bots/backend/lib/gateway.ts:5-12
- f-iter005-002 (iteration 5, weak): .skilled/skills/system-skilled-bots/backend/lib/spend-window.ts:5-10
- f-iter005-003 (iteration 5, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:52-58
- f-iter005-004 (iteration 5, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/platform/lens-call.ts:10-16
- f-iter005-005 (iteration 5, weak): .skilled/skills/system-skilled-bots/backend/lib/run-cost.ts:348-350
- f-iter005-006 (iteration 5, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/platform/providers.ts:193-200
- f-iter006-001 (iteration 6, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:12-16
- f-iter006-002 (iteration 6, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:1-3
- f-iter006-004 (iteration 6, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/brain/notability.ts:28-33
- f-iter006-005 (iteration 6, weak): .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:750-754
- f-iter007-001 (iteration 7, weak): .skilled/skills/system-skilled-bots/mode-registry.json:63-66
- f-iter007-002 (iteration 7, weak): .skilled/skills/system-skilled-bots/mode-registry.json:43-46
- f-iter007-003 (iteration 7, weak): .skilled/skills/system-skilled-bots/mode-registry.json:9-9
- f-iter007-004 (iteration 7, weak): .skilled/skills/system-skilled-bots/mode-registry.json:83-86
- f-iter007-005 (iteration 7, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/brain/queue.ts:41-46
- f-iter007-006 (iteration 7, weak): .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts:187-189
- f-iter008-001 (iteration 8, weak): .skilled/skills/system-skilled-bots/backend/lib/secrets.ts:5-7
- f-iter008-002 (iteration 8, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/signals/threshold.ts:47-50
- f-iter008-003 (iteration 8, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/miner/miner.ts:17-19
- f-iter008-004 (iteration 8, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-82
- f-iter008-005 (iteration 8, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/miner/budget.ts:53-57
- f-iter008-006 (iteration 8, weak): specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/key-age.ts:13-15
- f-iter008-007 (iteration 8, weak): specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:1-2
- f-iter008-008 (iteration 8, weak): .skilled/skills/system-skilled-bots/mode-registry.json:9-9

<!-- /ANCHOR:confirmed-claims -->

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
[None yet]

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
Synthesis only: compile ranked take/adapt/later/no list with corrected secrets scope and no new modes now.

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
[Populated during initialization from the continuity ladder and ripgrep recipes, if any prior work exists]

### Bounded Context Snapshot

Populate during initialization when the target is codebase-scoped. Keep this pointer-based and small:

- Source pointers: paths, symbols, or resource-map entries relevant to the topic.
- Reuse candidates: existing utilities, patterns, docs, or agents worth extending.
- Integration points: files or contracts the research is likely to touch.
- Constraints and risks: scope limits, stale graph or memory gaps, and known non-goals.

Do not inline full source bodies. Do not dispatch the retired standalone context loop. Use `@context` for one-shot retrieval, and use this snapshot only to seed the research loop.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: [from config]
- Convergence threshold: [from config]
- Per-iteration budget: [from config.maxToolCallsPerIteration] tool calls, [from config.executor.timeoutSeconds] seconds
- Progressive synthesis: true (default)
- research/research.md ownership: workflow-owned canonical synthesis output
- Lifecycle branches: `new`, `resume`, `restart`, `completed-continue` through `--extend=N` and `--extend-minutes=M` (live)
- Deferred lifecycle branch: `fork` (not runtime-wired)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: `{spec_folder}/research/inbox.jsonl`
- Question conflict owner: reducer registry; `question_conflict` events surface inbox/registry disagreements for operator decision
- Canonical pause sentinel: `research/.deep-research-pause`
- Capability matrix: `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json`
- Capability matrix doc: `.skilled/skills/system-deep-loop/deep-research/references/guides/capability-matrix.md`
- Capability resolver: `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs`
- Current generation: [from config.lineage.generation]
- Started: [timestamp]
