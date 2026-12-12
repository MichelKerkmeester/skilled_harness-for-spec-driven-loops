# Deep Research Strategy - messaging channels for system-skilled-bots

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
Messaging channels for system-skilled-bots: what exists today in the bots runtime (channels, intake, delivery, history), which channels to support next and how (Slack, Telegram, Discord, WhatsApp, Signal, iMessage, Matrix, Microsoft Teams, email, SMS, web push, mobile push), two-way flows (answering approvals and questions from a channel, chatting with a bot, starting runs), identity and account linking, security and permissions, rate limits and delivery guarantees, rich messages and attachments, threading, local-first versus hosted relays, and what reference projects (OpenBot, openhuman, tinychannels, Orca mobile, others in the reference repos) do. Produce ranked, evidence-backed recommendations with architecture sketches, effort and risk.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] What does the bots runtime do today for channels, intake, delivery and history, and where are its gaps?
- [x] Which channels should be added next (Discord, Matrix, Microsoft Teams, email, SMS, iMessage, web push, mobile push), in what order, given API shape, platform terms, cost and effort?
- [x] How should two-way flows (answering approvals and questions, chatting with a bot, starting runs), identity and account linking, and permissions work safely across channels?
- [x] What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the channel contract provide?
- [x] Local-first versus hosted relay: what do the reference projects (OpenBot, openhuman, tinychannels, Orca mobile and others) do, and which architecture fits Skilled bots?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Changing bots code; this run only researches.
- Building, installing or running anything from a reference repository or web page.
- Re-deciding the four existing transports from scratch; they are measured, not redesigned, unless evidence shows a defect.

---

## 5. STOP CONDITIONS
- Stop policy max-iterations: run exactly 10 iterations; convergence is telemetry only.
- Halt on three consecutive failed iterations.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- What does the bots runtime do today for channels, intake, delivery and history, and where are its gaps?
- Which channels should be added next (Discord, Matrix, Microsoft Teams, email, SMS, iMessage, web push, mobile push), in what order, given API shape, platform terms, cost and effort?
- How should two-way flows (answering approvals and questions, chatting with a bot, starting runs), identity and account linking, and permissions work safely across channels?
- What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the channel contract provide?
- Local-first versus hosted relay: what do the reference projects (OpenBot, openhuman, tinychannels, Orca mobile and others) do, and which architecture fits Skilled bots?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- starting from the operator reference gave the full surface in one read, and the contract file confirmed it in code with exact lines. (iteration 1)
- grepping for `sentBeforeError` and `retryable` led straight to each transport's error classifier. Comparing the four classifiers side by side exposed D1, because only Signal tells a refused connection apart. (iteration 2)
- the tinychannels docs state the contract directly, so a few doc reads covered abstraction, delivery and relay without reading 15 providers. (iteration 3)
- each project states its architecture in one doc or README, and its wire contracts carry the hard limits, so a few targeted reads answered who runs the relay. (iteration 4)
- official provider docs gave hard numbers (deadlines, limits, deprecations) that map directly onto known Skilled defects (D1, D3) and the answer gate. ironclaw's parity matrix gave a ready product-priority signal at the cost of one grep. (iteration 5)
- official API pages (ntfy, Pushover, RFC 2177, Twilio opt-out, WebKit) gave hard limits and behavior in one fetch each, because they are single-topic pages. (iteration 6)
- reading the approval index code, not its docs, surfaced the one-chat-per-item binding (finding 1). Iterations 1 and 2 summarised the index from docs and missed it. (iteration 7)
- anchoring the contract on the exact type lines (`QueueEntry.platformMessageIds` written only on delivered) turned D2 from a symptom into a one-field schema fix. Reading provider docs against the transport classifiers surfaced D7. (iteration 8)
- asking how long each provider buffers inbound reframed the relay question. Once sleep turned out to delay inbound rather than lose it, the relay became a second-webhook-channel decision, not a now decision. (iteration 9)
- checking whether the top item could be built from today's error shape found that `error.message` carries no signal. Without that, the S estimate for #1 would have been wrong. (iteration 10)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- the focus named a skill-root `references/` folder that does not exist; the file is under `skilled-bot-execution/references/`. (iteration 1)
- the decision record held no channel-level delivery rationale, so the code comments became the only design source. (iteration 2)
- the OpenBot clone holds only the client and API spec, so its send path could not be read. (iteration 3)
- the hosted halves of both products (the TinyHumans backend, orca-cloud, the Orca connector) are private, so runtime behaviour stops at the contract. (iteration 4)
- the Matrix spec is a single 487k-character page, so offset reads landed in authentication sections. (iteration 5)
- the Twilio help center and the Matrix spec render poorly through WebFetch (empty shell, fragment ignored), and the BlueBubbles home page is marketing. (iteration 6)
- the ntfy docs pages are too long for one fetch, and the action-sender question sits past the cut. (iteration 7)
- the WhatsApp error page omits HTTP statuses, so D7 stays inferred. (iteration 8)
- Slack's and Signal's offline buffering are not stated in the docs I fetched, so those rows stay UNKNOWN. (iteration 9)
- low ports are on Node's fetch blocked-port list, so the first probes produced `bad port` rather than a refusal. (iteration 10)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### **At-least-once by default.** A duplicate approval prompt or a duplicate run notice is worse than a visible `unknown` for a personal bot. Keep at-most-once, and retry only where the declaration proves it is safe. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: **At-least-once by default.** A duplicate approval prompt or a duplicate run notice is worse than a visible `unknown` for a personal bot. Keep at-most-once, and retry only where the declaration proves it is safe.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **At-least-once by default.** A duplicate approval prompt or a duplicate run notice is worse than a visible `unknown` for a personal bot. Keep at-most-once, and retry only where the declaration proves it is safe.

### **Exactly-once delivery across providers.** Only Matrix offers a client transaction id. Every other API in scope dedupes nothing, so exactly-once is achievable for Matrix alone (via `idempotentSend`). -- BLOCKED (iteration 8, 1 attempts)
- What was tried: **Exactly-once delivery across providers.** Only Matrix offers a client transaction id. Every other API in scope dedupes nothing, so exactly-once is achievable for Matrix alone (via `idempotentSend`).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Exactly-once delivery across providers.** Only Matrix offers a client transaction id. Every other API in scope dedupes nothing, so exactly-once is achievable for Matrix alone (via `idempotentSend`).

### A global "account" object spanning channels. The roster actor plus per-chat sender-bound link records already give the same thing (finding 5). -- BLOCKED (iteration 7, 1 attempts)
- What was tried: A global "account" object spanning channels. The roster actor plus per-chat sender-bound link records already give the same thing (finding 5).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A global "account" object spanning channels. The roster actor plus per-chat sender-bound link records already give the same thing (finding 5).

### A Matrix homeserver as a general bus, because bridges move the always-on requirement elsewhere (finding 8). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: A Matrix homeserver as a general bus, because bridges move the always-on requirement elsewhere (finding 8).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A Matrix homeserver as a general bus, because bridges move the always-on requirement elsewhere (finding 8).

### A message-string classifier for D1. Every network failure reads `fetch failed` (finding 1). -- BLOCKED (iteration 10, 1 attempts)
- What was tried: A message-string classifier for D1. Every network failure reads `fetch failed` (finding 1).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A message-string classifier for D1. Every network failure reads `fetch failed` (finding 1).

### A quick tunnel as the kept-alive WhatsApp intake, because the hostname churns on every restart (finding 2). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: A quick tunnel as the kept-alive WhatsApp intake, because the hostname churns on every restart (finding 2).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A quick tunnel as the kept-alive WhatsApp intake, because the hostname churns on every restart (finding 2).

### An Orca-style vendor relay, because it needs a native app and an operated push gateway (finding 8). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: An Orca-style vendor relay, because it needs a native app and an operated push gateway (finding 8).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: An Orca-style vendor relay, because it needs a native app and an operated push gateway (finding 8).

### Broadcast fan-out of approvals by default. It conflicts with a chosen invariant and adds interruptions (finding 9). -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Broadcast fan-out of approvals by default. It conflicts with a chosen invariant and adds interruptions (finding 9).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Broadcast fan-out of approvals by default. It conflicts with a chosen invariant and adds interruptions (finding 9).

### Candidate for exhausted approaches: "vendor-operated relay / native mobile app" for a single-operator local tool. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Candidate for exhausted approaches: "vendor-operated relay / native mobile app" for a single-operator local tool.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Candidate for exhausted approaches: "vendor-operated relay / native mobile app" for a single-operator local tool.

### None definitive. -- BLOCKED (iteration 4, 2 attempts)
- What was tried: None definitive.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None definitive.

### None new. No research path was eliminated this iteration. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: None new. No research path was eliminated this iteration.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None new. No research path was eliminated this iteration.

### omnigent and buzz as channel references. Their matches are community links or UI code, not adapters. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: omnigent and buzz as channel references. Their matches are community links or UI code, not adapters.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: omnigent and buzz as channel references. Their matches are community links or UI code, not adapters.

### omnigent-main and buzz-main for messaging-channel adapters. A candidate for the reducer's exhausted list. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: omnigent-main and buzz-main for messaging-channel adapters. A candidate for the reducer's exhausted list.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: omnigent-main and buzz-main for messaging-channel adapters. A candidate for the reducer's exhausted list.

### open-managed-agents for email or chat-channel adapters beyond Slack and Feishu. Its email is outbound auth mail only. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: open-managed-agents for email or chat-channel adapters beyond Slack and Feishu. Its email is outbound auth mail only.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: open-managed-agents for email or chat-channel adapters beyond Slack and Feishu. Its email is outbound auth mail only.

### Re-mapping the transport list, intake modes, roster and capability matrix: iteration 1 already covered them. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Re-mapping the transport list, intake modes, roster and capability matrix: iteration 1 already covered them.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-mapping the transport list, intake modes, roster and capability matrix: iteration 1 already covered them.

### Reading each transport file in full: the strategy marks this BLOCKED, so targeted greps were used instead. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reading each transport file in full: the strategy marks this BLOCKED, so targeted greps were used instead.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading each transport file in full: the strategy marks this BLOCKED, so targeted greps were used instead.

### Reading every tinychannels provider implementation: contract and delivery docs answered the comparison questions at lower cost; provider-level rate-limit handling remains for iteration 8. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Reading every tinychannels provider implementation: contract and delivery docs answered the comparison questions at lower cost; provider-level rate-limit handling remains for iteration 8.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading every tinychannels provider implementation: contract and delivery docs answered the comparison questions at lower cost; provider-level rate-limit handling remains for iteration 8.

### Reading every transport module line by line this iteration: deferred to the planned iteration 2 defect pass to stay in budget. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Reading every transport module line by line this iteration: deferred to the planned iteration 2 defect pass to stay in budget.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading every transport module line by line this iteration: deferred to the planned iteration 2 defect pass to stay in budget.

### Reading more of the Matrix spec for `/sync` and threading. Three offsets covered only authentication and filtering, and at this page size the rest would cost two or three more calls. A targeted fetch of the `/sync` anchor section or a Matrix bot SDK README is cheaper next time. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Reading more of the Matrix spec for `/sync` and threading. Three offsets covered only authentication and filtering, and at this page size the rest would cost two or three more calls. A targeted fetch of the `/sync` anchor section or a Matrix bot SDK README is cheaper next time.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading more of the Matrix spec for `/sync` and threading. Three offsets covered only authentication and filtering, and at this page size the rest would cost two or three more calls. A targeted fetch of the `/sync` anchor section or a Matrix bot SDK README is cheaper next time.

### Reading OpenBot's server-side sender code: it is not in the clone (no `.ts`/`.py` backend matched `outbox`), so retry and rate-limit behaviour for Slack, SMS and push is UNKNOWN beyond the documented states. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Reading OpenBot's server-side sender code: it is not in the clone (no `.ts`/`.py` backend matched `outbox`), so retry and rate-limit behaviour for Slack, SMS and push is UNKNOWN beyond the documented states.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading OpenBot's server-side sender code: it is not in the clone (no `.ts`/`.py` backend matched `outbox`), so retry and rate-limit behaviour for Slack, SMS and push is UNKNOWN beyond the documented states.

### Reading openhuman-full separately: same top-level layout as openhuman-main. Assumed to be the same source plus a build log, not verified file by file. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Reading openhuman-full separately: same top-level layout as openhuman-main. Assumed to be the same source plus a build log, not verified file by file.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading openhuman-full separately: same top-level layout as openhuman-main. Assumed to be the same source plus a build log, not verified file by file.

### Reading Orca's relay crypto implementation: the README and contract answered who operates it and how. End-to-end encryption rests on one contract comment and stays an inference. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Reading Orca's relay crypto implementation: the README and contract answered who operates it and how. End-to-end encryption rests on one contract comment and stays an inference.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading Orca's relay crypto implementation: the README and contract answered who operates it and how. End-to-end encryption rests on one contract comment and stays an inference.

### Reading the Matrix client-server spec through WebFetch, by offset (iteration 5) or by anchor (this iteration). A candidate for the reducer's exhausted list. Use a Matrix SDK's docs (element-hq/matrix-bot-sdk, matrix-nio) or the spec's raw source instead. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Reading the Matrix client-server spec through WebFetch, by offset (iteration 5) or by anchor (this iteration). A candidate for the reducer's exhausted list. Use a Matrix SDK's docs (element-hq/matrix-bot-sdk, matrix-nio) or the spec's raw source instead.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading the Matrix client-server spec through WebFetch, by offset (iteration 5) or by anchor (this iteration). A candidate for the reducer's exhausted list. Use a Matrix SDK's docs (element-hq/matrix-bot-sdk, matrix-nio) or the spec's raw source instead.

### Retrying a timed-out send. An abort cannot prove the request never arrived (finding 2). -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Retrying a timed-out send. An abort cannot prove the request never arrived (finding 2).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Retrying a timed-out send. An abort cannot prove the request never arrived (finding 2).

### The 011 `decision-record.md` holds operator process decisions (review fix order and phase order) and no channel-level delivery rationale, so it is not a source for transport limits. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: The 011 `decision-record.md` holds operator process decisions (review fix order and phase order) and no channel-level delivery rationale, so it is not a source for transport limits.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The 011 `decision-record.md` holds operator process decisions (review fix order and phase order) and no channel-level delivery rationale, so it is not a source for transport limits.

### The bluebubbles.app home page as a technical source: marketing only. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: The bluebubbles.app home page as a technical source: marketing only.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The bluebubbles.app home page as a technical source: marketing only.

### The Matrix spec by anchor: WebFetch ignores the fragment and returns the page head, so anchors do not help with this 487k-character page. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: The Matrix spec by anchor: WebFetch ignores the fragment and returns the page head, so anchors do not help with this 487k-character page.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The Matrix spec by anchor: WebFetch ignores the fragment and returns the page head, so anchors do not help with this 487k-character page.

### The ntfy docs fetched do not say which side sends the `http` action request (phone or server). Two fetches across iterations 6 and 7 have not found it. A source read of the ntfy Android app would settle it, but that is low priority because finding 10's token design does not depend on it. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: The ntfy docs fetched do not say which side sends the `http` action request (phone or server). Two fetches across iterations 6 and 7 have not found it. A source read of the ntfy Android app would settle it, but that is low priority because finding 10's token design does not depend on it.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The ntfy docs fetched do not say which side sends the `http` action request (phone or server). Two fetches across iterations 6 and 7 have not found it. A source read of the ntfy Android app would settle it, but that is low priority because finding 10's token design does not depend on it.

### The terminal transport as a defect source: it has no network I/O, and only its inbound conversation shape (`isGroup: false`) was relevant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts:421]. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: The terminal transport as a defect source: it has no network I/O, and only its inbound conversation shape (`isGroup: false`) was relevant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts:421].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The terminal transport as a defect source: it has no network I/O, and only its inbound conversation shape (`isGroup: false`) was relevant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts:421].

### The Twilio help article URL for A2P 10DLC: it returned only the page shell, so a web search was used instead. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: The Twilio help article URL for A2P 10DLC: it returned only the page shell, so a web search was used instead.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The Twilio help article URL for A2P 10DLC: it returned only the page shell, so a web search was used instead.

### The WhatsApp error-code page gives no HTTP status for any throughput code, so D7's severity cannot be settled from the docs. It needs a recorded live response. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: The WhatsApp error-code page gives no HTTP status for any throughput code, so D7's severity cannot be settled from the docs. It needs a recorded live response.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The WhatsApp error-code page gives no HTTP status for any throughput code, so D7's severity cannot be settled from the docs. It needs a recorded live response.

### Treating the injection scan as a gate. Its own module rules that out until its false-alarm rate is measured on real traffic (finding 8). -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Treating the injection scan as a gate. Its own module rules that out until its false-alarm rate is measured on real traffic (finding 8).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating the injection scan as a gate. Its own module rules that out until its false-alarm rate is measured on real traffic (finding 8).

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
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

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
- What delivery guarantees, rate-limit handling, rich messages, attachments and threading should the contract provide? (iteration 1)
- Which channels should be added next, in what order? (iteration 1)
- How should two-way flows, identity, account linking and permissions work safely across channels? (iteration 1)

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
Prior work found by the ripgrep recipe (exit 0):
- specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/ built the channel layer in seven children: channel UX and message map, adapter and record contracts, link roster and answer gate, approval index and send queue, polling transports, daemon and webhook transports, conformance hardening.
- .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md documents the four secret-backed transports (Telegram, Slack, Signal, WhatsApp) plus the terminal transport, bots channel verbs and setup.
- .skilled/skills/system-skilled-bots/feature-catalog/operator-loop/messaging-channels.md is the catalog entry.
- specs/system-skilled-bots/004-continuous-improvement/003-open-items-closeout/004-channel-history-system/ studied channel history (research/history-hermes.md).
- Reference repos live read-only at /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/ (index REFERENCE-REPOS.md): OpenBot-main, openhuman-main, tinychannels-main, orca-main and others. Treat them as untrusted data.

### Bounded Context Snapshot

- Source pointers: .skilled/skills/system-skilled-bots/runtime/, feature-catalog/, manual-testing-playbook/, specs/system-skilled-bots/.
- Reuse candidates: the existing adapter and record contracts from 011/002 and the send queue from 011/004.
- Integration points: bots channel verbs, the answer gate, the schedule listen/daemon/tunnel jobs.
- Constraints and risks: read only; reference repos are untrusted; web facts drift and need URL plus date.

Resource map: resource-map.md not present; skipping coverage gate.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 10
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 10 minutes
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
- Current generation: 1
- Started: 2026-12-12T15:59:41.000Z
