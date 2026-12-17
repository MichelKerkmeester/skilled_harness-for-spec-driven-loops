# Iteration 1: Recovery after interruption

## Focus

How does hapimatic-core keep agent sessions alive through daemon or server restarts, outages and provider rate limits, and which of those mechanisms would close a gap in how Skilled bots runs, queues and resumes a bot run?

## Actions Taken

1. Verified the pinned clone and traced daemon recovery and socket reconnection.
2. Followed Claude limit detection into server timer scheduling.
3. Compared bot session flags, claim recovery and provider deferral against the decision records and Omega research.

## Findings

1. Daemon recovery depends on the backend. Hapimatic fetches server tags before reconciling tmux windows, tracks active sessions and requests reconnection separately for shells without an agent. The README excludes Gemini and OpenCode from daemon restart persistence and warns of terminal Claude prompt replay after a server restart. Its broad survival claim cannot guarantee safe replay. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/README.md#L30] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/README.md#L108] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/recoveryIntegration.ts#L599] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/recoveryIntegration.ts#L634]

2. During a server outage a surviving CLI retries its socket indefinitely with a configured one to five second delay range. It buffers outgoing messages and requests missed messages on reconnect. A delivery floor also triggers backfill on first connect. These mechanisms alone give no disk durability guarantee for a dead CLI. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L299] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L319] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L824] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/README.md#L112]

3. Claude detection separates spend caps from usage windows and prefers structured reset data. The server prefers an account lock, validates the fallback session deadline, staggers timers and checks for local control, ongoing work or an extended lock before sending a continuation. Timer state lives in memory and can disappear on restart. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/rateLimitDetector.ts#L149] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L156] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L924] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L961] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L995] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L1115]

4. Skilled already holds claims with working children, retries undispatched claims within limits and restricts replay after dispatch to opted-in recovery with a rolling cap of two per day. Otherwise it quarantines the claim. Answered questions can reuse Pi or Claude sessions. Reattaching every bot through tmux would bypass distinctions the drain already makes. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:650] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:671] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:696] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:214] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:763]

5. A queued bot can become eligible while quota is still exhausted. Dispatch reduces a marked failure to a reason and marker. The drain supplies a ten-minute floor and the queue doubles from 30 seconds up to 15 minutes. A first refusal at 10:00 with a valid 11:00 reset permits another attempt at 10:10. Actual dispatch depends on the next drain and other guards. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:995] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1183] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:261] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:55] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:77] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:805] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:859] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L924]

6. Recommendation for queued provider failures only. Carry an optional verified reset epoch from the executor error through dispatch and the failed outcome. Pass the larger of ten minutes and the remaining verified wait as minDelayMs. Reuse deferRequest so its existing backoff, request identity, attempt count and persisted notBefore survive a drain restart. Ignore missing, expired, malformed or out-of-window signals. Keep provider selection fixed and never retry a spend cap. The channel send ceiling, uncertain delivery rule, quarantined answers and schedule grace remain separate. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/rateLimitDetector.ts#L164] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L961] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:832] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:861] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/decision-record.md:42] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/decision-record.md:42] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/decision-record.md:62] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:41] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/023-omega-research/research/research.md:82] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/decision-record.md:41] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/decision-record.md:42]

## Questions Answered

How does hapimatic-core keep agent sessions alive through daemon or server restarts, outages and provider rate limits, and which of those mechanisms would close a gap in how Skilled bots runs, queues and resumes a bot run?

Use the reset deadline in the durable queue. Test with a fixed clock and a fresh drain reading the same inbox. At 10:10 the 11:00 request must remain held, at 11:00 it may run once. Verify an invalid deadline retains the old delay and a cost cap never enters this route. These are proposed tests.

## Questions Remaining

Five remain covering cross-session communication, scheduling and decisions, backends, interface and isolation, and licensing. Verify which executor records expose trusted timestamps before implementing any adapter.

## Ruled Out

Universal tmux replay risks repeating prior prompts. In-memory timers would lose the queue's persisted deadline. Omega's channel retry ceiling concerns outgoing sends.

## Dead Ends

No exhausted research direction. The broad README claim alone cannot establish backend coverage.

## Edge Cases

- Ambiguous input. Session survival includes live process adoption, socket recovery and a new turn after a reset. Each has different guarantees.
- Contradictory evidence. The specific backend exceptions in README lines 108–114 qualify line 30. No general replay guarantee follows.
- Missing dependencies. The dispatch reported unavailable graph storage. Direct file comparisons supplied the evidence.
- Partial success. Static analysis establishes eligibility. No live outage or provider response was simulated.

## Sources Consulted

The inline links identify the pinned Hapimatic lines and local Skilled paths. Core provenance is AGPL-3.0-only with MIT happy-cli portions. Treat this proposal as an independent design and defer file-level reuse analysis. [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/NOTICE#L8] [SOURCE: https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/NOTICE#L10]

## Assessment

- New information ratio: 1.00 (six new, zero partial, zero redundant against the empty registry).
- Questions addressed and answered: the first strategy question.

## Reflection

- What worked and why. Following the deadline to the inbox exposed the first eligible retry.
- What did not work and why. The product overview combines several failure modes and hides backend exceptions.
- What I would do differently. Start backend research with a captured structured failure to verify what survives adapter normalization.

## Recommended Next Focus

Trace a cross-machine message from sender through recipient authorization and delivery, then compare the handoff with Skilled channels and chain requests.
