# Iteration 1: Exchange: sender checks, routing, agent-to-agent questions and joining

## Focus
Muse area 1. What Rupert Exchange does in code (routes.ts exhaustive dispatch, senderAllowed, coordinator auth/scope, admin registerAgent, sealed secret exchange) versus what Skilled Bots have today (operator roster for chat actors, request queue, declared chain, prior explicit exclusion of bot-to-bot handoff). Smallest file-based adaptation under state root, no Firebase, no open port, no posture escalation.

## Actions Taken
Read routes.ts, coordinator.ts (auth, scope, sender check), registry.ts (admin register), sse.ts (sealed kinds). Searched our channel-link roster and chain, and prior 002/005 plans for bot-to-bot exclusion.

## Findings

1. Take (adapted, file-based): exhaustive route table where adding a message type without a route is a compile error, and unrouted types are rejected and alerted never silently accepted [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/routes.ts:5-14] Rupert: Record<CommandType,Route> exhaustive; null route rejected+alerted. Ours today: request queue/chain exist [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/chain.ts:5-9] but no typed inter-bot message-type registry; prior plan excluded bot-to-bot handoff [SOURCE: specs/system-skilled-bots/002-openbot-parity-research/004-reference-evidence-research/research/findings-registry.json:5313]. Gain: a new bot message type cannot be accepted and dropped silently. Smallest build: backend/lib/bot-exchange.ts route table (type -> {to, from?, local?}) + state-root exchange/ folder files, extends execution mode, no new mode. Effort M. Risk: scope creep into generic bus. Verdict: take. Idea only, no code copy.
2. Take: single-sender routes refused 403 when sender is not the named from agent, after key auth and scope check [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-87] Rupert: senderAllowed(route, agentId) plus commands:write scope and raiseUnhandled wrong_sender. Ours: chat actor trust is roster based [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-link.ts:6-12] for humans, not bot-to-bot senders. Gain: PM-only or Life-only message types cannot be forged by another bot. Smallest build: in bot-exchange.ts, sender = authenticated local bot id from run identity (not payload), check route.from, write refusal to activity log. Extends execution mode. Effort S. Risk: trusting caller-supplied from field. Verdict: take. Idea only.
3. Adapt: admin-only agent registration (x-admin-key, hashed api key stored, heartbeat updates lastHeartbeat) becomes local join file under state root [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/registry.ts:26-28] Rupert registerAgent requires SWARM_ADMIN_KEY, stores apiKeyHash. Ours: bots are installed locally via installer/BOT.md, no exchange join verb (absent by rg for inter-bot join in backend/lib beyond roster). Gain: explicit join step for a bot allowed to send/receive exchange types, revocable. Smallest build: bots exchange join/list/revoke verbs writing state-root/exchange/agents.json with botId, allowed types, enabled flag; terminal/operator only, no network port. Extends status+execution, no new mode. Effort M. Risk: registry drifting from installed bots; source of truth stays BOT.md install. Verdict: adapt. Idea only.
4. Later/adapt narrowly: sealed secret exchange (Ed25519 signed, X25519 sealed, kind-fixed shapes, slot/once, ttl, maxPerDay) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/sdk/sse/sse.ts:7-15] Rupert SSE: exchange cannot read sealed secret, each agent verifies pinned keys. Ours fixed rule: secrets never reach a screen or model, state is files; bots already have secrets store (inferred from ARCHITECTURE load list) but no bot-to-bot sealed slot. Gain: pass a credential reference to a peer bot without putting plaintext in queue/log/lens. Smallest build: only if a concrete bot-to-bot credential flow appears; reuse existing secrets store with per-kind (sender,recipient,ttl,once) table, do not copy SSE crypto. Extends execution, no new mode. Effort L. Risk: new crypto, key pinning, replay. Verdict: later. If copying SSE code, Apache-2.0 notice required; prefer idea only.
5. No (operator choice named): always-on webhook forwarding to registered agent URLs and Firebase routing [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/routes.ts:12] Rupert forwards {to} to registered webhook. Ours fixed rules: no open port, no Firebase, state files under state root, bots run via operator CLI tools. Gain of webhook form is none under fixed rules; file queue drained by existing request-drain gives same delivery locally. Smallest build: none. Verdict: no. Good idea turned down because transport conflicts with fixed rules and Mac/server CLI model.
6. Take with guard from prior plan: agent-to-agent clarification/question types only under same grants and caps, never target bot posture [SOURCE: specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/types.ts:24] Rupert CLARIFICATION_NEEDED is PM to Life typed route. Ours prior finding: plan excludes bot-to-bot handoff and cites same-grants-and-caps rule to prevent posture escalation [SOURCE: specs/system-skilled-bots/002-openbot-parity-research/004-reference-evidence-research/research/findings-registry.json:5313]. Gain: Bot A can ask Bot B a typed question without escalating. Smallest build: exchange QUESTION type delivered as queued request to B under A grants/caps + B approval policy, answer file returned to A inbox; recipe BOT.md may declare it. Extends execution. Effort M. Risk: loop/question storms; cap depth and count. Verdict: take (guarded). Idea only.

## Ruled Out
- Webhook/Firebase transport: conflicts fixed rules, file queue suffices locally
- Generic pub/sub bus: no current bot need earns it; typed route table is smaller

## Dead Ends
- SSE full crypto copy now: deferred until concrete sealed credential flow; not a dead end for route/sender ideas.

## Edge Cases
- Ambiguous input: none
- Contradictory evidence: Prior 002 exclusion of bot-to-bot vs operator now allowing new capabilities: resolved narrowly as same-grants question/route exchange, not posture-escalating handoff. Recorded in finding 6.
- Missing dependencies: none; Rupert folder searched with rg --no-ignore by shell path listing
- Partial success: none

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/routes.ts:5-14
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/coordinator.ts:79-87
- specs/system-skilled-bots/context/Rupert/agents/exchange/functions/src/registry.ts:26-28
- specs/system-skilled-bots/context/Rupert/agents/exchange/sdk/sse/sse.ts:7-15
- .skilled/skills/system-skilled-bots/backend/lib/channel-link.ts:6-12
- .skilled/skills/system-skilled-bots/backend/lib/chain.ts:5-9
- specs/system-skilled-bots/002-openbot-parity-research/004-reference-evidence-research/research/findings-registry.json:5313

## Assessment
- New information ratio: 0.83
- Questions addressed: Exchange: sender checks, routing, agent-to-agent questions and joining - what transfers to Skilled Bots smallest?
- Questions answered: Exchange: sender checks, routing, agent-to-agent questions and joining - what transfers to Skilled Bots smallest?

## Reflection
- What worked and why: Opening routes.ts/coordinator.ts gave exhaustive-route and sender mechanics in code, cross-checked against our roster/chain and prior exclusion.
- What did not work and why: README alone would have overstated joining; code shows registry is admin-key HTTP, which does not transfer directly.
- What I would do differently: Next iterations separate transport (reject) from routing/sender ideas (take/adapt).

## Recommended Next Focus
Iteration 2: Life signals, anomaly detection, baselines, speak-or-stay-quiet deciding in agents/life/src/signals, miner and platform.
