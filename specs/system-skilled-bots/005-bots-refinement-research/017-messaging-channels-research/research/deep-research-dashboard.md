---
title: Deep Research Dashboard
description: Auto-generated reducer view over the research packet.
---

# Deep Research Dashboard - Session Overview

Auto-generated from JSONL state log, iteration files, findings registry, and strategy state. Never manually edited.

<!-- ANCHOR:overview -->
## 1. OVERVIEW

Reducer-generated observability surface for the active research packet.

<!-- /ANCHOR:overview -->
<!-- ANCHOR:status -->
## 2. STATUS
- Topic: Messaging channels for system-skilled-bots: what exists today in the bots runtime (channels, intake, delivery, history), which channels to support next and how (Slack, Telegram, Discord, WhatsApp, Signal, iMessage, Matrix, Microsoft Teams, email, SMS, web push, mobile push), two-way flows (answering approvals and questions from a channel, chatting with a bot, starting runs), identity and account linking, security and permissions, rate limits and delivery guarantees, rich messages and attachments, threading, local-first versus hosted relays, and what reference projects (OpenBot, openhuman, tinychannels, Orca mobile, others in the reference repos) do. Produce ranked, evidence-backed recommendations with architecture sketches, effort and risk.
- Started: 2026-12-12T15:59:41.000Z
- Status: COMPLETE
- Iteration: 10 of 10
- Session ID: 2026-12-12T15:59:41.000Z
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: maxIterationsReached

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Map the current bots runtime channel surface end to end and list gaps | current-surface | 0.86 | 14 | complete |
| 2 | Gaps, defects and limits in the five existing transports: delivery failure handling, retries, ordering, rate limits, rich messages, attachments, threading, groups, retention | transport-defects | 0.89 | 14 | complete |
| 3 | Iteration 3 of 10: reference repositories OpenBot-main and tinychannels-main: channels, adapter abstraction, inbound routing, identity, approvals, delivery, rich messages, relay model, compared to Skilled bots | reference-architectures | 0.93 | 14 | complete |
| 4 | Iteration 4 of 10: reference repositories openhuman and orca-main (Orca mobile relay, push gateway, connector): relays, pairing, push, E2E, phone approvals, channel identity | reference-architectures | 0.92 | 14 | complete |
| 5 | Iteration 5 of 10: candidate channels Discord, Matrix and Microsoft Teams: API shape, inbound without a public URL, approvals, limits, cost, fit; plus ironclaw, open-managed-agents, omnigent, buzz channel code | channels | 0.87 | 15 | complete |
| 6 | Iteration 6 of 10: candidate channels email, SMS, iMessage, web push and mobile push (ntfy, Pushover, APNs/FCM): API shape, two-way ability, cost, terms, local-first fit, effort; plus Matrix sync/thread/reaction gaps | channels | 0.84 | 15 | complete |
| 7 | Iteration 7 of 10: two-way flows and identity: answering approvals and questions from a channel, chatting with a bot, starting runs from a channel; identity and account linking across channels; security and permissions; how the current answer gate and roster handle these and what must change for new channels | security | 0.79 | 12 | complete |
| 8 | Iteration 8 of 10: delivery guarantees and the channel contract: at-least-once versus exactly-once, idempotency, queue design, retry and 429, dead letters, ordering, size, rich degradation, attachments, threading, retention; capability-declaration contract v2 | - | 0.75 | 13 | complete |
| 9 | Iteration 9 of 10: local-first versus hosted relay architecture: pure local, cloudflared tunnel, outbound self-hosted relay, Matrix bus, Orca-style mobile relay; relay decision for webhook-only channels; Slack fallback text and section cap | architecture | 0.79 | 12 | complete |
| 10 | Iteration 10 of 10: synthesis pass: rank recommendations for which channels and contract changes to build next, each with an architecture sketch, effort (S/M/L with rationale), risk, evidence citations, and dependencies; challenge the top three against counter-evidence; list what stays UNKNOWN and what would settle it. | synthesis | 0.65 | 10 | complete |

- iterationsCompleted: 10
- keyFindings: 161
- openQuestions: 0
- resolvedQuestions: 5

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 5/5
- [x] What does the bots runtime do today for channels, intake, delivery and history, and where are its gaps?
- [x] Which channels should be added next (Discord, Matrix, Microsoft Teams, email, SMS, iMessage, web push, mobile push), in what order, given API shape, platform terms, cost and effort?
- [x] How should two-way flows (answering approvals and questions, chatting with a bot, starting runs), identity and account linking, and permissions work safely across channels?
- [x] What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the channel contract provide?
- [x] Local-first versus hosted relay: what do the reference projects (OpenBot, openhuman, tinychannels, Orca mobile and others) do, and which architecture fits Skilled bots?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ▆▇▇▇███▇▇▆▆▅▅▄▄▄▄▄▃▁
- score sparkline: ▆▇▇▇███▇▇▆▆▅▅▄▄▄▄▄▃▁
- Last 3 ratios: 0.75 -> 0.79 -> 0.65
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.65
- coverageBySources: {"bluebubbles.app":2,"code":54,"core.telegram.org":3,"datatracker.ietf.org":2,"developers.cloudflare.com":2,"developers.facebook.com":3,"docs.bluebubbles.app":2,"docs.discord.com":6,"docs.ntfy.sh":5,"docs.slack.dev":3,"github.com":2,"help.gohighlevel.com":1,"learn.microsoft.com":4,"other":64,"pushover.net":2,"spec.matrix.org":4,"support.twilio.com":2,"turt2live.github.io":2,"web.dev":2,"webkit.org":2,"www.rfc-editor.org":2,"www.twilio.com":3}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- Reading every transport module line by line this iteration: deferred to the planned iteration 2 defect pass to stay in budget. (iteration 1)
- Re-mapping the transport list, intake modes, roster and capability matrix: iteration 1 already covered them. (iteration 2)
- Reading each transport file in full: the strategy marks this BLOCKED, so targeted greps were used instead. (iteration 2)
- The 011 `decision-record.md` holds operator process decisions (review fix order and phase order) and no channel-level delivery rationale, so it is not a source for transport limits. (iteration 2)
- The terminal transport as a defect source: it has no network I/O, and only its inbound conversation shape (`isGroup: false`) was relevant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts:421]. (iteration 2)
- None definitive. (iteration 3)
- Reading every tinychannels provider implementation: contract and delivery docs answered the comparison questions at lower cost; provider-level rate-limit handling remains for iteration 8. (iteration 3)
- Reading OpenBot's server-side sender code: it is not in the clone (no `.ts`/`.py` backend matched `outbox`), so retry and rate-limit behaviour for Slack, SMS and push is UNKNOWN beyond the documented states. (iteration 3)
- Reading openhuman-full separately: same top-level layout as openhuman-main. Assumed to be the same source plus a build log, not verified file by file. (iteration 4)
- Reading Orca's relay crypto implementation: the README and contract answered who operates it and how. End-to-end encryption rests on one contract comment and stays an inference. (iteration 4)
- omnigent and buzz as channel references. Their matches are community links or UI code, not adapters. (iteration 5)
- omnigent-main and buzz-main for messaging-channel adapters. A candidate for the reducer's exhausted list. (iteration 5)
- open-managed-agents for email or chat-channel adapters beyond Slack and Feishu. Its email is outbound auth mail only. (iteration 5)
- Reading more of the Matrix spec for `/sync` and threading. Three offsets covered only authentication and filtering, and at this page size the rest would cost two or three more calls. A targeted fetch of the `/sync` anchor section or a Matrix bot SDK README is cheaper next time. (iteration 5)
- Reading the Matrix client-server spec through WebFetch, by offset (iteration 5) or by anchor (this iteration). A candidate for the reducer's exhausted list. Use a Matrix SDK's docs (element-hq/matrix-bot-sdk, matrix-nio) or the spec's raw source instead. (iteration 6)
- The bluebubbles.app home page as a technical source: marketing only. (iteration 6)
- The Matrix spec by anchor: WebFetch ignores the fragment and returns the page head, so anchors do not help with this 487k-character page. (iteration 6)
- The Twilio help article URL for A2P 10DLC: it returned only the page shell, so a web search was used instead. (iteration 6)
- A global "account" object spanning channels. The roster actor plus per-chat sender-bound link records already give the same thing (finding 5). (iteration 7)
- The ntfy docs fetched do not say which side sends the `http` action request (phone or server). Two fetches across iterations 6 and 7 have not found it. A source read of the ntfy Android app would settle it, but that is low priority because finding 10's token design does not depend on it. (iteration 7)
- Treating the injection scan as a gate. Its own module rules that out until its false-alarm rate is measured on real traffic (finding 8). (iteration 7)
- **At-least-once by default.** A duplicate approval prompt or a duplicate run notice is worse than a visible `unknown` for a personal bot. Keep at-most-once, and retry only where the declaration proves it is safe. (iteration 8)
- **Exactly-once delivery across providers.** Only Matrix offers a client transaction id. Every other API in scope dedupes nothing, so exactly-once is achievable for Matrix alone (via `idempotentSend`). (iteration 8)
- The WhatsApp error-code page gives no HTTP status for any throughput code, so D7's severity cannot be settled from the docs. It needs a recorded live response. (iteration 8)
- A Matrix homeserver as a general bus, because bridges move the always-on requirement elsewhere (finding 8). (iteration 9)
- A quick tunnel as the kept-alive WhatsApp intake, because the hostname churns on every restart (finding 2). (iteration 9)
- An Orca-style vendor relay, because it needs a native app and an operated push gateway (finding 8). (iteration 9)
- Candidate for exhausted approaches: "vendor-operated relay / native mobile app" for a single-operator local tool. (iteration 9)
- A message-string classifier for D1. Every network failure reads `fetch failed` (finding 1). (iteration 10)
- Broadcast fan-out of approvals by default. It conflicts with a chosen invariant and adds interruptions (finding 9). (iteration 10)
- None new. No research path was eliminated this iteration. (iteration 10)
- Retrying a timed-out send. An abort cannot prove the request never arrived (finding 2). (iteration 10)

<!-- /ANCHOR:dead-ends -->
<!-- ANCHOR:divergent-pivots -->
## 6A. DIVERGENT PIVOTS
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergent-pivots -->
<!-- ANCHOR:next-focus -->
## 7. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->
<!-- ANCHOR:active-risks -->
## 8. ACTIVE RISKS
- None active beyond normal research uncertainty.

<!-- /ANCHOR:active-risks -->
<!-- ANCHOR:blocked-stops -->
## 9. BLOCKED STOPS
No blocked-stop events recorded.

<!-- /ANCHOR:blocked-stops -->
<!-- ANCHOR:graph-convergence -->
## 10. GRAPH CONVERGENCE
- graphConvergenceScore: 0.00
- graphDecision: [Not recorded]
- graphBlockers: none recorded

<!-- /ANCHOR:graph-convergence -->
