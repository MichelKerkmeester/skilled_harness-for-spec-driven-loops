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
What can system-skilled-bots take from SolidPD/hapimatic-core (public repo, read-only clone at /private/var/folders/3c/zfqcqsts0kn19cgblj82gqhm0000gn/T/hapimatic-src/hapimatic-core, commit dea4b466f670e2bb331ac9f84fa4b2609753d592) to improve Skilled bots? Hapimatic runs many AI coding agent sessions at once across machines, with session persistence through restarts and rate limits, a cross-session message bus, a scheduler, notifications, a decisions inbox, one web app on every device, and Claude Code/Codex/Gemini/OpenCode backends. Compare its code with .skilled/skills/system-skilled-bots/ (SKILL.md, ARCHITECTURE.md, USER-GUIDE.md, runtime/lib, runtime/bots-tui) and with the prior research and decisions in specs/system-skilled-bots/005-bots-refinement-research/ (especially 023-omega-research/research/research.md and the decision-record.md files in 021, 022 and 024), so nothing already built, decided against or researched is recommended again. A recommendation needs a concrete failure or gap in Skilled bots, path:line evidence in both repos, why the current bots design misses it, the smallest change that takes the idea over, and a check against the decision records; anything less is an observation. Note the hapimatic-core license (AGPL-3.0-only core, MIT happy-cli parts) and whether code may be copied or only ideas taken.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] How does hapimatic-core keep agent sessions alive through daemon or server restarts, outages and provider rate limits, and which of those mechanisms would close a gap in how Skilled bots runs, queues and resumes a bot run?
- [x] How does hapimatic-core let one session read, message or start another session across machines, and does Skilled bots lack an equivalent for bot-to-bot or bot-to-operator hand-off that the 021 channels build does not already cover?
- [x] How do hapimatic-core's scheduler, notifications and decisions inbox work, and what do they do that Skilled bots' schedule mode, answer flow and approval ladder do not, after excluding what 021, 022 and 024 already build or rejected?
- [x] How does hapimatic-core drive Claude Code, Codex, Gemini CLI and OpenCode as backends (spawn, transcript capture, permission prompts, model and account selection), and what can Skilled bots' dispatch and executor layer take from that?
- [x] What do hapimatic-core's web app, session list, transcript search and per-session code isolation (its own copy of the code per task) offer that the bots TUI, bots status mode and bots run isolation lack?
- [x] What does the AGPL-3.0-only license of hapimatic-core (with MIT happy-cli parts under cli/) allow Skilled to copy, and which recommendations must therefore be taken as ideas only?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- No code changes to Skilled bots or to hapimatic-core; this run only reads and recommends.
- No re-recommending what the 020, 021, 022 or 024 builds already ship or plan, or what their decision records rejected.
- No evaluation of hapimatic's paid add-ons (Issue Workflow, Project Manager, Hardware Bench, hosted VM); they are not in the repository.
- No copying of AGPL code into Skilled; code-level reuse is judged only for the MIT-licensed parts.

---

## 5. STOP CONDITIONS
- Codex reports a usage, credit or rate limit on dispatch: stop cleanly, do not retry around it and do not switch executor, then synthesize from the iterations already landed.
- Every key question is answered with path:line evidence in both repositories.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- How does hapimatic-core keep agent sessions alive through daemon or server restarts, outages and provider rate limits, and which of those mechanisms would close a gap in how Skilled bots runs, queues and resumes a bot run?
- How does hapimatic-core let one session read, message or start another session across machines, and does Skilled bots lack an equivalent for bot-to-bot or bot-to-operator hand-off that the 021 channels build does not already cover?
- How do hapimatic-core's scheduler, notifications and decisions inbox work, and what do they do that Skilled bots' schedule mode, answer flow and approval ladder do not, after excluding what 021, 022 and 024 already build or rejected?
- How does hapimatic-core drive Claude Code, Codex, Gemini CLI and OpenCode as backends (spawn, transcript capture, permission prompts, model and account selection), and what can Skilled bots' dispatch and executor layer take from that?
- What do hapimatic-core's web app, session list, transcript search and per-session code isolation (its own copy of the code per task) offer that the bots TUI, bots status mode and bots run isolation lack?
- What does the AGPL-3.0-only license of hapimatic-core (with MIT happy-cli parts under cli/) allow Skilled to copy, and which recommendations must therefore be taken as ideas only?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
[None yet]

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
[None yet]

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### Broadcasting prompts to every chat -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Broadcasting prompts to every chat
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Broadcasting prompts to every chat

### Replacing catch_up with a uniform missed-fire cutoff -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Replacing catch_up with a uniform missed-fire cutoff
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Replacing catch_up with a uniform missed-fire cutoff

### Treating a deadline as a standing grant -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Treating a deadline as a standing grant
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating a deadline as a standing grant

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Broadcasting prompts to every chat (iteration 3)
- Replacing catch_up with a uniform missed-fire cutoff (iteration 3)
- Treating a deadline as a standing grant (iteration 3)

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
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts (iterations 4)
- .skilled/skills/system-skilled-bots/ARCHITECTURE.md (iterations 2, 3, 5)
- .skilled/skills/system-skilled-bots/USER-GUIDE.md (iterations 2, 3, 5)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs (iterations 5)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs (iterations 3)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/selection.rs (iterations 5)
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts (iterations 2, 3)
- .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts (iterations 3)
- .skilled/skills/system-skilled-bots/runtime/lib/chain.ts (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts (iterations 2, 3)
- .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts (iterations 5)
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts (iterations 1, 4)
- .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts (iterations 5)
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts (iterations 3)
- .skilled/skills/system-skilled-bots/runtime/lib/posture.ts (iterations 4)
- .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts (iterations 1, 2)
- .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts (iterations 1, 2)
- .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts (iterations 4)
- .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts (iterations 3, 4, 7)
- .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts (iterations 3)
- .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/status.ts (iterations 5)
- .skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts (iterations 4)
- LICENSE (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/LICENSE#L148 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/LICENSE#L186-L241 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/LICENSE#L543-L549 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/NOTICE#L7-L20 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/NOTICE#L8 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/README.md#L108 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/README.md#L112 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/README.md#L255 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/README.md#L30 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/THIRD-PARTY-NOTICES.md#L11 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/NOTICE#L4-L30 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/NOTICE#L57-L70 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/package.json#L6 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/backends/acp/AcpSdkBackend.ts#L329 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/backends/acp/AcpStdioTransport.ts#L129 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/permissionAdapter.ts#L174 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/permissionAdapter.ts#L34 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/opencode.ts#L42 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/opencodeConfig.ts#L105 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/opencodeConfig.ts#L114 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/runAgentSession.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/runAgentSession.ts#L187 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/runAgentSession.ts#L223 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/runAgentSession.ts#L400 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/runAgentSession.ts#L406 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/agent/runners/runAgentSession.ts#L413 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L299 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L319 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L465 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/api/apiSession.ts#L824 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemote.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemote.ts#L368 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemote.ts#L387 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemote.ts#L459 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemote.ts#L61 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemote.ts#L621 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemoteLauncher.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/claudeRemoteLauncher.ts#L1380 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/sdk/query.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/sdk/query.ts#L1306 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/hapiOrchestrationTools.ts#L188 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/hapiOrchestrationTools.ts#L201 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/hapiOrchestrationTools.ts#L229 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/hapiOrchestrationTools.ts#L290 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/rateLimitDetector.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/rateLimitDetector.ts#L149 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/rateLimitDetector.ts#L164 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/startHappyServer.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/startHappyServer.ts#L540 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/claude/utils/startHappyServer.ts#L560 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/commands/claude.ts#L126 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/commands/opencode.ts#L42 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/recoveryIntegration.ts#L599 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/recoveryIntegration.ts#L634 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawner.ts#L2716 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawner.ts#L2730 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawner.ts#L2783 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawner.ts#L2791 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawner.ts#L2823 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawner.ts#L575 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawner.ts#L593 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawner.ts#L655 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/sessionSpawnerHelpers.ts#L465 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/worktree.ts#L2261 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/worktree.ts#L3417 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/worktree.ts#L3431 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/worktree.ts#L3790 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/daemon/worktree.ts#L4007 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/appServer/codexAppServerClient.ts#L206 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/codexRemoteLauncher.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/codexRemoteLauncher.ts#L526 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/codexRemoteLauncher.ts#L600 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/codexRemoteLauncher.ts#L730 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/codexRemoteLauncher.ts#L744 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/codexTransport.ts#L131 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/utils/codexStartConfig.ts#L75 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/codex/utils/codexStartConfig.ts#L80 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-codex/command.ts#L74 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-gemini/geminiCommand.ts#L49 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/cli/src/extensions/agent-gemini/registerAgent.ts#L62 (iterations 4)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/package.json#L6 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/notifications-telegram/callbacks.ts#L76 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/notifications-telegram/callbacks.ts#L82 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/notifications-telegram/callbacks.ts#L88 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/schedulerService.ts#L167 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/schedulerService.ts#L369 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/schedulerService.ts#L385 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/schedulerService.ts#L399 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/schedulerService.ts#L414 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/schedulerService.ts#L909 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/schedulerService.ts#L923 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/taskExecutor.ts#L472 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/taskExecutor.ts#L493 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/taskExecutor.ts#L499 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/taskExecutor.ts#L595 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/taskExecutor.ts#L879 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/taskExecutor.ts#L899 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/extensions/scheduler/scheduler/types.ts#L189 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/notifications/notificationHub.ts#L165 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/notifications/notificationHub.ts#L189 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/notifications/notificationHub.ts#L209 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/notifications/notificationHub.ts#L325 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L1115 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L156 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L924 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L961 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/autoRecoveryService.ts#L995 (iterations 1)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/transcriptIndexer.ts#L34 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/services/transcriptIndexer.ts#L838 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/notifications.ts#L110 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/notifications.ts#L115 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/pinDeadlineRules.ts#L60 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/sessions.ts#L436 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/telemetryRetention.ts#L14 (iterations 7)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/telemetryStore.ts#L132 (iterations 7)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/telemetryStore.ts#L486 (iterations 7)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/transcriptIndexMigrations.ts#L103 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/transcriptIndexStore.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/store/transcriptIndexStore.ts#L413 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/messageService.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/messageService.ts#L348 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/messageService.ts#L357 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/messageService.ts#L548 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinPromptMirror.ts#L236 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L1141 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L1147 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L1155 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L1166 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L137 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L145 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L154 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L558 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L590 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L715 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L723 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/pinSubmission.ts#L874 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/rpcGateway.ts#L289 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/sessionCache.ts#L1064 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/syncEngine.ts#L1630 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/sync/syncEngine.ts#L4878 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/telemetry/executor.ts#L194-L221 (iterations 7)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/telemetry/executor.ts#L211-L216 (iterations 7)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/agentEscalation.ts#L501 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/capabilityCall.ts#L557 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/capabilityCall.ts#L563 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L256 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L266 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L280 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L319 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L336 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L344 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L364 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L375 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L380 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L399 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/sessionData.ts#L402 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/federation/shared.ts#L262 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/machines.ts#L405 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/machines.ts#L445 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/machines.ts#L867 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/messages.ts#L1 (iterations 6)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/messages.ts#L156 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/messages.ts#L228 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/messages.ts#L305 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/messages.ts#L310 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/messages.ts#L338 (iterations 2)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/sessions.ts#L221 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/server/src/web/routes/transcripts.ts#L493 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/shared/src/pins.ts#L379 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/web/src/api/client.ts#L1762 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/web/src/components/pins/LaneBox.tsx#L72 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/web/src/components/pins/PinsSubmitDialog.tsx#L428 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/web/src/components/pins/ReservedPinParts.tsx#L98 (iterations 3)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/web/src/hooks/queries/useSessions.ts#L61 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/web/src/lib/sessionSearchFilterSort.ts#L117 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/web/src/router.tsx#L340 (iterations 5)
- https://github.com/SolidPD/hapimatic-core/blob/dea4b466f670e2bb331ac9f84fa4b2609753d592/web/src/routes/settings/transcripts.tsx#L119 (iterations 5)
- https://opensource.org/license/mit (iterations 6)
- https://spdx.org/licenses/AGPL-3.0-only.html (iterations 6)
- https://www.copyright.gov/help/faq/faq-protect.html (iterations 6)
- specs/system-skilled-bots/005-bots-refinement-research/002-tui-ux-followup/research/research.md (iterations 5)
- specs/system-skilled-bots/005-bots-refinement-research/011-open-work-loop/scratch/stage1-assessment.md (iterations 2)
- specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/decision-record.md (iterations 1, 2)
- specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/decision-record.md (iterations 1, 2, 3, 4, 5)
- specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture/implementation-summary.md (iterations 4)
- specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md (iterations 1, 2, 3, 4, 5)
- specs/system-skilled-bots/005-bots-refinement-research/023-omega-research/research/research.md (iterations 1, 3, 4, 5, 7)
- specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/acceptance-criteria.md (iterations 7)
- specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/plan.md (iterations 7)
- specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/spec.md (iterations 7)
- specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/tasks.md (iterations 7)
- specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/decision-record.md (iterations 1, 3, 4, 5, 7)
- specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-001.jsonl (iterations 6)
- specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-002.jsonl (iterations 6)
- specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-003.jsonl (iterations 6)
- specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-004.jsonl (iterations 6)
- specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-005.jsonl (iterations 6)
- specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/iterations/iteration-002.md (iterations 6)
- specs/system-skilled-bots/005-bots-refinement-research/decision-record.md (iterations 1)
- specs/system-skilled-bots/005-bots-refinement-research/research/lineages/b-commands-opencode/iterations/iteration-001.md (iterations 2)

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
- f-iter002-004 (iteration 2, weak): .skilled/skills/system-skilled-bots/ARCHITECTURE.md:842-842, .skilled/skills/system-skilled-bots/USER-GUIDE.md:1925-1925, .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:588-588, .skilled/skills/system-skilled-bots/runtime/lib/chain.ts:280-280, .skilled/skills/system-skilled-bots/runtime/lib/chain.ts:287-287, .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1353-1353, .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1535-1535, .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:562-562, specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/decision-record.md:40-40, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/decision-record.md:56-56, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/decision-record.md:61-61, specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:39-39, specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md:42-42
- f-iter002-005 (iteration 2, weak): .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:296-296, .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:566-566, .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:568-568, .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:818-818, .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:821-821, .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:224-224, .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:233-233, specs/system-skilled-bots/005-bots-refinement-research/011-open-work-loop/scratch/stage1-assessment.md:55-55, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/decision-record.md:42-42, specs/system-skilled-bots/005-bots-refinement-research/research/lineages/b-commands-opencode/iterations/iteration-001.md:17-17

<!-- /ANCHOR:confirmed-claims -->

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
[None yet]

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
- Subject clone (read-only, outside the Skilled tree): `/private/var/folders/3c/zfqcqsts0kn19cgblj82gqhm0000gn/T/hapimatic-src/hapimatic-core`. Top-level folders: `cli/` (MIT happy-cli derived, see `cli/NOTICE`), `server/`, `shared/`, `web/`, `infrastructure/cloud-vm/`, `docs/`. License: `LICENSE` is AGPL-3.0; `NOTICE` says the core is a modified version of tiann/hapi (AGPL-3.0-only) and the cli package carries MIT happy-cli code.
- Skilled bots: `.skilled/skills/system-skilled-bots/` with `SKILL.md`, `ARCHITECTURE.md`, `USER-GUIDE.md`, `WORK-IN-PROGRESS.md`, `runtime/lib/*.ts` (dispatch, channel-*, approval-ladder, answer, conversation, cron-translator, event-intake and more) and `runtime/bots-tui/`.
- Prior research and decisions to check against: `specs/system-skilled-bots/005-bots-refinement-research/023-omega-research/research/research.md`; `021-messaging-channels-build/decision-record.md`; `022-cloud-hosting-build/decision-record.md`; `024-omega-recs-build/decision-record.md`; and the parent `decision-record.md`. Also 016 (Skilled integration), 017 (messaging channels) and 018 (cloud hosting) research children.

### Bounded Context Snapshot

Populate during initialization when the target is codebase-scoped. Keep this pointer-based and small:

- Source pointers: paths, symbols, or resource-map entries relevant to the topic.
- Reuse candidates: existing utilities, patterns, docs, or agents worth extending.
- Integration points: files or contracts the research is likely to touch.
- Constraints and risks: scope limits, stale graph or memory gaps, and known non-goals.

Do not inline full source bodies. Do not dispatch the retired standalone context loop. Use `@context` for one-shot retrieval, and use this snapshot only to seed the research loop.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 50 (a ceiling only; the operator asked to run until codex reports a usage limit)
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
- Started: 2026-12-17T05:27:37Z
