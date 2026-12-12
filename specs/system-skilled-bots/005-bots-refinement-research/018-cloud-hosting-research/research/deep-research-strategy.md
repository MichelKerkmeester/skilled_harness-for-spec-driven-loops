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
version: 1.14.3.0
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
How system-skilled-bots could be hosted in the cloud so it works the same way as hosted agent products such as the operator's term 'Claude duet' (verify what this refers to; Anthropic's cloud-run Claude Code agents and scheduled or background tasks), OpenAI Codex cloud tasks and bots, Devin, Cursor background agents, GitHub Copilot coding agent and similar: architecture options (managed sandboxes, containers, VMs, serverless, durable workflows), how bots, schedules, listeners and the inbox run remotely, repository checkout and git push, secrets and credentials, executor CLIs and model access in the cloud, cost, isolation and security, approvals from phone and messaging channels, keeping local and cloud in sync with Skilled, multi-user and team use, and what reference projects (background-agents/Open Inspect, useagent, open-managed-agents, omnigent, trueforge, and others in the reference repos) do. Produce ranked, evidence-backed recommendations with an architecture sketch, phased rollout, effort and risk.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Q1: What do the hosted agent products (Claude Code on the web / cloud and scheduled tasks, the operator's term 'Claude duet', OpenAI Codex cloud, Devin, Cursor background agents, GitHub Copilot coding agent) actually do architecturally: sandbox type, repo checkout, git push and PR flow, secrets, triggers and approvals?
- [x] Q2: Which parts of system-skilled-bots (bots, schedules, listeners, daemon, tunnel, intake, inbox, drain, executor dispatch, state root) assume a local machine, and what would each need to run remotely?
- [x] Q3: What architecture options fit (managed sandboxes, containers, VMs, serverless, durable workflows), and how do the reference repos (Open Inspect/background-agents, useagent, open-managed-agents, omnigent, trueforge and others) implement control plane, sandbox, triggers and recovery?
- [x] Q4: How should secrets, credentials, executor CLIs and model access, cost, isolation and security work in a cloud deployment?
- [ ] Q5: How do approvals from phone and messaging channels, local-cloud sync with Skilled, and multi-user or team use work, and what is the ranked recommendation with architecture sketch, phased rollout, effort and risk?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Implementing or deploying anything; this is read-only research.
- Installing, building or running code from reference repositories or the web.
- Editing system-skilled-bots code or the 005 parent packet docs.

---

## 5. STOP CONDITIONS
- Stop policy is max-iterations: run exactly 10 iterations; convergence is telemetry only.
- Stop early only on three consecutive failed iterations or the duration budget.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Q1: What do the hosted agent products (Claude Code on the web / cloud and scheduled tasks, the operator's term 'Claude duet', OpenAI Codex cloud, Devin, Cursor background agents, GitHub Copilot coding agent) actually do architecturally: sandbox type, repo checkout, git push and PR flow, secrets, triggers and approvals?
- Q2: Which parts of system-skilled-bots (bots, schedules, listeners, daemon, tunnel, intake, inbox, drain, executor dispatch, state root) assume a local machine, and what would each need to run remotely?
- Q3: What architecture options fit (managed sandboxes, containers, VMs, serverless, durable workflows), and how do the reference repos (Open Inspect/background-agents, useagent, open-managed-agents, omnigent, trueforge and others) implement control plane, sandbox, triggers and recovery?
- Q4: How should secrets, credentials, executor CLIs and model access, cost, isolation and security work in a cloud deployment?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- going to official docs pages per product, and following redirects, gave quotable facts. Grepping the large persisted Claude docs pages for specific terms kept the extraction cheap. (iteration 1)
- ARCHITECTURE.md carries file:line evidence for each subsystem, so grep-then-verify on a few modules covered the whole map inside budget. (iteration 2)
- the repos' own architecture and secrets docs are precise and line-addressable, so a grep for lifecycle and credential terms found the load-bearing passages without reading the code. (iteration 3)
- reading each repo's own architecture doc first (UseAgent ARCHITECTURE.md, Omnigent deploy README) gave control plane, recovery and secrets in one pass, because those docs cite their own code. (iteration 4)
- the vendors' own auth pages give the precedence order and the CI guidance in one read, and grepping the repo's cli skills showed at once that the skills' subscription-only policy is the real blocker. (iteration 5)
- reading the module headers of approval.ts and state-root.ts gave the design intent directly, which answered the sync rule without inference chains. (iteration 7)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- Devin's intro page is marketing-level, so the architecture facts needed the repo-setup page. Copilot's concepts page leaves branch naming and secrets to subpages. (iteration 1)
- there was no single "platform assumptions" list. Keychain use is split between the bots vault and the deep-loop executor allowlist, and only reading `executor-audit.ts` surfaced the auth problem. (iteration 2)
- the OpenMA overview is in Chinese, and its scheduler surface is housekeeping-only, so its trigger story needed package-level reads. (iteration 3)
- the README-level scan of six secondary repos yields only feature lists; it cannot confirm architecture. (iteration 4)
- the Gemini doc path had moved (404), and the guessed URL was not checked against an index first. (iteration 5)
- the GitHub Mobile overview page is too general to settle approve or merge. (iteration 7)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### **Remote Control as the bots approval channel while a credential gateway is in use.** The two are incompatible (finding 10). -- BLOCKED (iteration 6, 1 attempts)
- What was tried: **Remote Control as the bots approval channel while a credential gateway is in use.** The two are incompatible (finding 10).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Remote Control as the bots approval channel while a credential gateway is in use.** The two are incompatible (finding 10).

### **Signed button payloads as the main defence.** The index already resolves server-side and pins channel and conversation, so signing the `approval-v1` string adds little (finding 13). -- BLOCKED (iteration 6, 1 attempts)
- What was tried: **Signed button payloads as the main defence.** The index already resolves server-side and pins channel and conversation, so signing the `approval-v1` string adds little (finding 13).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Signed button payloads as the main defence.** The index already resolves server-side and pins channel and conversation, so signing the `approval-v1` string adds little (finding 13).

### **Telegram webhooks on the single-VM path.** They add ingress and a secret header for no gain over long-poll, and they disable `getUpdates` (finding 8). -- BLOCKED (iteration 6, 1 attempts)
- What was tried: **Telegram webhooks on the single-VM path.** They add ingress and a secret header for no gain over long-poll, and they disable `getUpdates` (finding 8).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: **Telegram webhooks on the single-VM path.** They add ingress and a secret header for no gain over long-poll, and they disable `getUpdates` (finding 8).

### `cost*.json` files: the only hits belong to an unrelated advisor embedder packet, with no bot-run cost data. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: `cost*.json` files: the only hits belong to an unrelated advisor embedder packet, with no bot-run cost data.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `cost*.json` files: the only hits belong to an unrelated advisor embedder packet, with no bot-run cost data.

### A content grep with `--include=*.md` failed under zsh globbing in one scan; it was rerun with quoting. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: A content grep with `--include=*.md` failed under zsh globbing in one scan; it was rerun with quoting.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A content grep with `--include=*.md` failed under zsh globbing in one scan; it was rerun with quoting.

### Fine-grained PATs for the push/PR leg (iteration 4 finding 12, now backed by the App-token scoping in finding 9). -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Fine-grained PATs for the push/PR leg (iteration 4 finding 12, now backed by the App-token scoping in finding 9).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Fine-grained PATs for the push/PR leg (iteration 4 finding 12, now backed by the App-token scoping in finding 9).

### Gemini CLI auth doc at github.com/google-gemini/gemini-cli/.../authentication.md: 404. No cli-gemini skill exists here, so Gemini is low priority. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Gemini CLI auth doc at github.com/google-gemini/gemini-cli/.../authentication.md: 404. No cli-gemini skill exists here, so Gemini is low priority.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Gemini CLI auth doc at github.com/google-gemini/gemini-cli/.../authentication.md: 404. No cli-gemini skill exists here, so Gemini is low priority.

### GitHub Actions as the bots host or listener runtime: dropped and delayed schedules, no persistent state root, no long-lived listeners (finding 9). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: GitHub Actions as the bots host or listener runtime: dropped and delayed schedules, no persistent state root, no long-lived listeners (finding 9).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: GitHub Actions as the bots host or listener runtime: dropped and delayed schedules, no persistent state root, no long-lived listeners (finding 9).

### GitHub mobile PR review was not fetched this iteration (budget). It is not a dead end, only deferred. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: GitHub mobile PR review was not fetched this iteration (budget). It is not a dead end, only deferred.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: GitHub mobile PR review was not fetched this iteration (budget). It is not a dead end, only deferred.

### Hosted products as a full replacement for self-hosted bots: no per-item chat approvals, per-account ownership, and no multi-executor routes (finding 8). They stay as a Phase 0 option for PR-producing bots. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Hosted products as a full replacement for self-hosted bots: no per-item chat approvals, per-account ownership, and no multi-executor routes (finding 8). They stay as a Phase 0 option for PR-producing bots.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Hosted products as a full replacement for self-hosted bots: no per-item chat approvals, per-account ownership, and no multi-executor routes (finding 8). They stay as a Phase 0 option for PR-producing bots.

### Looking for an existing push or PR step in the bots runtime: none exists. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Looking for an existing push or PR step in the bots runtime: none exists.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for an existing push or PR step in the bots runtime: none exists.

### Looking for model names in bot definitions: the repo has no top-level `bots/*/BOT.md`, and the model is per bot (`executor.model`) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:836]. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Looking for model names in bot definitions: the repo has no top-level `bots/*/BOT.md`, and the model is per bot (`executor.model`) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:836].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for model names in bot definitions: the repo has no top-level `bots/*/BOT.md`, and the model is per bot (`executor.model`) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:836].

### No Copilot docs page fetched names the agent's branch prefix. Stop searching for it; it does not change the architecture. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: No Copilot docs page fetched names the agent's branch prefix. Stop searching for it; it does not change the architecture.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: No Copilot docs page fetched names the agent's branch prefix. Stop searching for it; it does not change the architecture.

### No new approaches were ruled out this iteration. The earlier ones are restated in Findings 2: GitHub Actions as the host, a durable workflow engine now, serverless as required, and hosted products as a full replacement. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: No new approaches were ruled out this iteration. The earlier ones are restated in Findings 2: GitHub Actions as the host, a durable workflow engine now, serverless as required, and hosted products as a full replacement.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: No new approaches were ruled out this iteration. The earlier ones are restated in Findings 2: GitHub Actions as the host, a durable workflow engine now, serverless as required, and hosted products as a full replacement.

### None definitive. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: None definitive.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None definitive.

### None new. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: None new.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None new.

### None this iteration. -- BLOCKED (iteration 3, 2 attempts)
- What was tried: None this iteration.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None this iteration.

### Open Inspect provider-specific docs (Modal, E2B, Boat): the lifecycle families in finding 2 cover the decision, and per-provider detail belongs to Q4 cost work. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Open Inspect provider-specific docs (Modal, E2B, Boat): the lifecycle families in finding 2 cover the decision, and per-provider detail belongs to Q4 cost work.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Open Inspect provider-specific docs (Modal, E2B, Boat): the lifecycle families in finding 2 cover the decision, and per-provider detail belongs to Q4 cost work.

### OpenMatter and the pydantic-ai `durable_exec` internals were not read past listings; the durable-workflow option (F) is ruled lower on fit, not on a full read. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: OpenMatter and the pydantic-ai `durable_exec` internals were not read past listings; the durable-workflow option (F) is ruled lower on fit, not on a full read.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: OpenMatter and the pydantic-ai `durable_exec` internals were not read past listings; the durable-workflow option (F) is ruled lower on fit, not on a full read.

### Proxying a Claude subscription OAuth token through a shared gateway: the Consumer Terms forbid sharing account credentials and making an account available to others, and the Agent SDK note forbids third parties offering claude.ai login. [SOURCE: https://www.anthropic.com/legal/consumer-terms] -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Proxying a Claude subscription OAuth token through a shared gateway: the Consumer Terms forbid sharing account credentials and making an account available to others, and the Agent SDK note forbids third parties offering claude.ai login. [SOURCE: https://www.anthropic.com/legal/consumer-terms]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Proxying a Claude subscription OAuth token through a shared gateway: the Consumer Terms forbid sharing account credentials and making an account available to others, and the Agent SDK note forbids third parties offering claude.ai login. [SOURCE: https://www.anthropic.com/legal/consumer-terms]

### Putting host ownership or approvals into `bots/config.json` or git: a run with checkout write access can edit them [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:41]. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Putting host ownership or approvals into `bots/config.json` or git: a run with checkout write access can edit them [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:41].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Putting host ownership or approvals into `bots/config.json` or git: a run with checkout write access can edit them [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:41].

### Relying on the old developers.openai.com and cursor.com doc URLs: both now 308-redirect elsewhere. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Relying on the old developers.openai.com and cursor.com doc URLs: both now 308-redirect elsewhere.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Relying on the old developers.openai.com and cursor.com doc URLs: both now 308-redirect elsewhere.

### Serverless as the primary bots host: long-poll listeners and multi-minute executor CLI runs do not fit request-scoped compute (inference from Q2 findings and Omnigent's split of a Cloudflare serverless deploy target from its hosts). -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Serverless as the primary bots host: long-poll listeners and multi-minute executor CLI runs do not fit request-scoped compute (inference from Q2 findings and Omnigent's split of a Cloudflare serverless deploy target from its hosts).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Serverless as the primary bots host: long-poll listeners and multi-minute executor CLI runs do not fit request-scoped compute (inference from Q2 findings and Omnigent's split of a Cloudflare serverless deploy target from its hosts).

### Serverless ingress as a required component: optional webhook buffering only (finding 11). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Serverless ingress as a required component: optional webhook buffering only (finding 11).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Serverless ingress as a required component: optional webhook buffering only (finding 11).

### Syncing the user state root between hosts (rsync, Syncthing, a shared volume): it would copy approvals, secrets and channel links across trust boundaries and still not fix pid-based leases [INFERENCE: findings 3 and 5]. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Syncing the user state root between hosts (rsync, Syncthing, a shared volume): it would copy approvals, secrets and channel links across trust boundaries and still not fix pid-based leases [INFERENCE: findings 3 and 5].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Syncing the user state root between hosts (rsync, Syncthing, a shared volume): it would copy approvals, secrets and channel links across trust boundaries and still not fix pid-based leases [INFERENCE: findings 3 and 5].

### The Devin intro page does not cover PR flow, schedules or approvals; next time go straight to integration or API subpages. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: The Devin intro page does not cover PR flow, schedules or approvals; next time go straight to integration or API subpages.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The Devin intro page does not cover PR flow, schedules or approvals; next time go straight to integration or API subpages.

### The Devin scheduled-sessions page has no PR content. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: The Devin scheduled-sessions page has no PR content.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The Devin scheduled-sessions page has no PR content.

### The GitHub Mobile docs page carries no feature-level detail for Actions or reviews. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: The GitHub Mobile docs page carries no feature-level detail for Actions or reviews.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The GitHub Mobile docs page carries no feature-level detail for Actions or reviews.

### The rest of the OpenMA Chinese overview beyond §5: its architecture and credential sections were sufficient for Q3. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: The rest of the OpenMA Chinese overview beyond §5: its architecture and credential sections were sufficient for Q3.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The rest of the OpenMA Chinese overview beyond §5: its architecture and credential sections were sufficient for Q3.

### Treating "Claude duet" as a mishearing only: it is a real product (finding 1). The mishearing reading (Claude Code cloud or scheduled tasks) is kept as the code-execution analog, not discarded. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Treating "Claude duet" as a mishearing only: it is a real product (finding 1). The mishearing reading (Claude Code cloud or scheduled tasks) is kept as the code-execution analog, not discarded.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating "Claude duet" as a mishearing only: it is a real product (finding 1). The mishearing reading (Claude Code cloud or scheduled tasks) is kept as the code-execution analog, not discarded.

### Treating systemd support as hypothetical: the Linux seams and unit renderer are built and tagged `[built: other-recommendations]`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:295] -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Treating systemd support as hypothetical: the Linux seams and unit renderer are built and tagged `[built: other-recommendations]`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:295]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating systemd support as hypothetical: the Linux seams and unit renderer are built and tagged `[built: other-recommendations]`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:295]

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Relying on the old developers.openai.com and cursor.com doc URLs: both now 308-redirect elsewhere. (iteration 1)
- The Devin intro page does not cover PR flow, schedules or approvals; next time go straight to integration or API subpages. (iteration 1)
- Treating "Claude duet" as a mishearing only: it is a real product (finding 1). The mishearing reading (Claude Code cloud or scheduled tasks) is kept as the code-execution analog, not discarded. (iteration 1)
- Looking for an existing push or PR step in the bots runtime: none exists. (iteration 2)
- None this iteration. (iteration 2)
- Treating systemd support as hypothetical: the Linux seams and unit renderer are built and tagged `[built: other-recommendations]`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:295] (iteration 2)
- Open Inspect provider-specific docs (Modal, E2B, Boat): the lifecycle families in finding 2 cover the decision, and per-provider detail belongs to Q4 cost work. (iteration 3)
- The rest of the OpenMA Chinese overview beyond §5: its architecture and credential sections were sufficient for Q3. (iteration 3)
- A content grep with `--include=*.md` failed under zsh globbing in one scan; it was rerun with quoting. (iteration 4)
- OpenMatter and the pydantic-ai `durable_exec` internals were not read past listings; the durable-workflow option (F) is ruled lower on fit, not on a full read. (iteration 4)
- Serverless as the primary bots host: long-poll listeners and multi-minute executor CLI runs do not fit request-scoped compute (inference from Q2 findings and Omnigent's split of a Cloudflare serverless deploy target from its hosts). (iteration 4)
- Fine-grained PATs for the push/PR leg (iteration 4 finding 12, now backed by the App-token scoping in finding 9). (iteration 5)
- Gemini CLI auth doc at github.com/google-gemini/gemini-cli/.../authentication.md: 404. No cli-gemini skill exists here, so Gemini is low priority. (iteration 5)
- Proxying a Claude subscription OAuth token through a shared gateway: the Consumer Terms forbid sharing account credentials and making an account available to others, and the Agent SDK note forbids third parties offering claude.ai login. [SOURCE: https://www.anthropic.com/legal/consumer-terms] (iteration 5)
- **Remote Control as the bots approval channel while a credential gateway is in use.** The two are incompatible (finding 10). (iteration 6)
- **Signed button payloads as the main defence.** The index already resolves server-side and pins channel and conversation, so signing the `approval-v1` string adds little (finding 13). (iteration 6)
- **Telegram webhooks on the single-VM path.** They add ingress and a secret header for no gain over long-poll, and they disable `getUpdates` (finding 8). (iteration 6)
- GitHub mobile PR review was not fetched this iteration (budget). It is not a dead end, only deferred. (iteration 6)
- None definitive. (iteration 7)
- Putting host ownership or approvals into `bots/config.json` or git: a run with checkout write access can edit them [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:41]. (iteration 7)
- Syncing the user state root between hosts (rsync, Syncthing, a shared volume): it would copy approvals, secrets and channel links across trust boundaries and still not fix pid-based leases [INFERENCE: findings 3 and 5]. (iteration 7)
- `cost*.json` files: the only hits belong to an unrelated advisor embedder packet, with no bot-run cost data. (iteration 8)
- Looking for model names in bot definitions: the repo has no top-level `bots/*/BOT.md`, and the model is per bot (`executor.model`) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:836]. (iteration 8)
- The Devin scheduled-sessions page has no PR content. (iteration 8)
- The GitHub Mobile docs page carries no feature-level detail for Actions or reviews. (iteration 8)
- GitHub Actions as the bots host or listener runtime: dropped and delayed schedules, no persistent state root, no long-lived listeners (finding 9). (iteration 9)
- Hosted products as a full replacement for self-hosted bots: no per-item chat approvals, per-account ownership, and no multi-executor routes (finding 8). They stay as a Phase 0 option for PR-producing bots. (iteration 9)
- No Copilot docs page fetched names the agent's branch prefix. Stop searching for it; it does not change the architecture. (iteration 9)
- Serverless ingress as a required component: optional webhook buffering only (finding 11). (iteration 9)
- No new approaches were ruled out this iteration. The earlier ones are restated in Findings 2: GitHub Actions as the host, a durable workflow engine now, serverless as required, and hosted products as a full replacement. (iteration 10)
- None new. (iteration 10)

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
- Does skill-digest drift refuse unattended runs? Does GitHub Mobile allow approve and merge? (iteration 7)

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
Research is complete. The next step is the workflow's final synthesis, then a build packet for Phase 1 once the operator picks the Mac mini or Linux VM variant. Push the subscription-terms question (UNKNOWN 1) to Anth...

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
Prior context (ripgrep recipe: clean no-hit on the full topic; related-term scan hit one packet):
- specs/system-skilled-bots/004-continuous-improvement/002-reference-repo-review/research/research.md reviewed the same reference repos for local bots. It ruled cloud sandboxes, server control planes, Durable Objects, Temporal/Restate out of scope for a local, file-based tool (line 11, lines 156-159), and recorded: OpenMA runtime adapters for Cloudflare, Daytona, E2B, Modal, Vercel (line 89); Open Inspect recovery sweep, auto-pause after 3 failures, triggers from cron, Slack, webhooks (line 92); TrueForge schedule run idempotent by run id (line 94). Licenses: UseAgent and Pane AGPL-3.0, cmux and Paneflow GPL-3.0 (line 11).
- Reference repos index: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/REFERENCE-REPOS.md (read-only, untrusted data).
- Bots skill: .skilled/skills/system-skilled-bots/ (runtime/, feature-catalog/, manual-testing-playbook/); bots specs under specs/system-skilled-bots/.

### Bounded Context Snapshot

Populate during initialization when the target is codebase-scoped. Keep this pointer-based and small:

- Source pointers: paths, symbols, or resource-map entries relevant to the topic.
- Reuse candidates: existing utilities, patterns, docs, or agents worth extending.
- Integration points: files or contracts the research is likely to touch.
- Constraints and risks: scope limits, stale graph or memory gaps, and known non-goals.

Do not inline full source bodies. Do not dispatch the retired standalone context loop. Use `@context` for one-shot retrieval, and use this snapshot only to seed the research loop.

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
- Started: 2026-12-12T15:59:19Z

resource-map.md not present; skipping coverage gate
