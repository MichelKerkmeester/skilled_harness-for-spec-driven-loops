---
title: Deep Research Strategy - Software factory loop bots
description: Session strategy for the ten-iteration software factory research run.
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
How to build a first version of a software factory from system-skilled-bots: ready-made loop bots (ticket to pull request, CI and bug fixer, review and fix rotation, upkeep) that use system-spec-kit, sk-code and the other Skilled skills, are easy to fit to a user repo through one profile, carry their own human gates and are easy to extend with new bots

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Which loop shapes do the reference repositories and published factories use for ticket to pull request, CI and bug fixing, review and fix rotation, and upkeep, and which steps, checks and stop rules should each Skilled bot copy?
- [x] What should one repo profile hold (test commands, base branch, spec track, tracker, gates, model and budget), where should it live and how should a bot read it, compared with how the reference projects do repo setup?
- [x] What does the bots runtime do today when an event, a chain or a queue item starts a bot, and what must change so a ticket's text and id, one spec packet and one branch travel through every step to one pull request?
- [ ] Can a bot run a Skilled workflow such as /speckit:plan, /speckit:implement, /deep:review or a /deep:loop graph headless inside its time and sandbox limits, and which building block should carry a multi-step factory loop?
- [x] How should ticket text, issue comments and CI logs be handled as untrusted input, and which permissions, sandbox and secret rules must each factory bot have?
- [x] How do the reference projects keep the reviewer independent of the builder, and what review step, model split and evidence rule should the factory bots use so an agent does not approve its own work or its own tests?
- [x] Which stuck-loop limits (CI rounds, retries, time, spend, no-progress detection, duplicate pull request guards) do working factories use, and which exist in the bots runtime or need adding?
- [x] How should a per-bot gate setting work (which stops, how a person answers from ClickUp, GitHub or the bots inbox, how the run resumes with its context), given what the bots inbox and answer flow do today?
- [x] What does a ClickUp trigger need end to end (webhook, signature, task fetch, status changes, comments, retries, polling fallback), and how should one tracker interface cover ClickUp and GitHub issues?
- [x] How should users make more factory bots (recipes, templates, a create command, shared step blocks, a validation gate), and when and how should cloud agents such as Claude cloud scheduled tasks, the GitHub Action or Copilot take over a stage as a second step?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Changing any bots, deep-loop or spec-kit code.
- Installing, building or running anything from a cloned repository.
- Merging pull requests without a person.
- Redesigning the bots terminal app.

---

## 5. STOP CONDITIONS
The operator asked for ten iterations, so the stop policy is max-iterations and convergence is telemetry only. The run also ends on three failed iterations in a row or on the 120 minute budget.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Which loop shapes do the reference repositories and published factories use for ticket to pull request, CI and bug fixing, review and fix rotation, and upkeep, and which steps, checks and stop rules should each Skilled bot copy?
- What should one repo profile hold (test commands, base branch, spec track, tracker, gates, model and budget), where should it live and how should a bot read it, compared with how the reference projects do repo setup?
- What does the bots runtime do today when an event, a chain or a queue item starts a bot, and what must change so a ticket's text and id, one spec packet and one branch travel through every step to one pull request?
- How should ticket text, issue comments and CI logs be handled as untrusted input, and which permissions, sandbox and secret rules must each factory bot have?
- How do the reference projects keep the reviewer independent of the builder, and what review step, model split and evidence rule should the factory bots use so an agent does not approve its own work or its own tests?
- Which stuck-loop limits (CI rounds, retries, time, spend, no-progress detection, duplicate pull request guards) do working factories use, and which exist in the bots runtime or need adding?
- How should a per-bot gate setting work (which stops, how a person answers from ClickUp, GitHub or the bots inbox, how the run resumes with its context), given what the bots inbox and answer flow do today?
- What does a ClickUp trigger need end to end (webhook, signature, task fetch, status changes, comments, retries, polling fallback), and how should one tracker interface cover ClickUp and GitHub issues?
- How should users make more factory bots (recipes, templates, a create command, shared step blocks, a validation gate), and when and how should cloud agents such as Claude cloud scheduled tasks, the GitHub Action or Copilot take over a stage as a second step?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- reading the definition files directly gave concrete limits. (iteration 1)
- following the prompt field from intake to buildBotPrompt exposed every place where ticket context is dropped. (iteration 2)
- following the executor kind from definition to argv showed that sandbox choice decides whether a bot can commit at all. (iteration 3)
- searching each limit by name in runtime/lib showed which are real code. (iteration 4)
- reading the approval digest beside the config reader settled where the file should live and exposed the checkout against worktree read gap. (iteration 5)
- reading the create workflow next to the gate script exposed what the command leaves out. (iteration 9)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- upkeep has no evidence beyond names and one description, because time went to ticket-to-PR. (iteration 1)
- a guessed runtime/scripts path cost one call. (iteration 2)
- searching summaries for live runs gave only statements that none was made. (iteration 3)
- large outputs were truncated and cost calls. (iteration 4)
- grepping the earlier delta for QUESTION ids with a fixed key order returned nothing. (iteration 5)
- keyword search of reference READMEs found little on override precedence. (iteration 9)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### A bot enqueueing its own next step with --prompt: enqueue is refused for child runs. [SOURCE: .skilled/bin/bots.cjs:515] -- BLOCKED (iteration 2, 1 attempts)
- What was tried: A bot enqueueing its own next step with --prompt: enqueue is refused for child runs. [SOURCE: .skilled/bin/bots.cjs:515]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A bot enqueueing its own next step with --prompt: enqueue is refused for child runs. [SOURCE: .skilled/bin/bots.cjs:515]

### A separate bots/profile file: needs a second reader and a new approval digest (inference). -- BLOCKED (iteration 5, 1 attempts)
- What was tried: A separate bots/profile file: needs a second reader and a new approval digest (inference).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A separate bots/profile file: needs a second reader and a new approval digest (inference).

### A workflow chain as the carrier for the first ticket to pull request bot: no payload, new branch per step, stalls after an answered gate. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: A workflow chain as the carrier for the first ticket to pull request bot: no payload, new branch per step, stalls after an answered gate.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A workflow chain as the carrier for the first ticket to pull request bot: no payload, new branch per step, stalls after an answered gate.

### Chain, routine continuation and loop graph as v1 carriers, for the reasons in the table. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Chain, routine continuation and loop graph as v1 carriers, for the reasons in the table.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Chain, routine continuation and loop graph as v1 carriers, for the reasons in the table.

### Copying Fabro's implement-issue graph alone as ticket-to-PR: it has no PR or human node. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Copying Fabro's implement-issue graph alone as ticket-to-PR: it has no PR or human node.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Copying Fabro's implement-issue graph alone as ticket-to-PR: it has no PR or human node.

### Copying the Claude Code Action auto-fix example as is: raw logs in the prompt with write permissions, which its own header limits to fully trusted repositories. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Copying the Claude Code Action auto-fix example as is: raw logs in the prompt with write permissions, which its own header limits to fully trusted repositories.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Copying the Claude Code Action auto-fix example as is: raw logs in the prompt with write permissions, which its own header limits to fully trusted repositories.

### In-run second model as an enforced gate: the builder controls it. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: In-run second model as an enforced gate: the builder controls it.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: In-run second model as an enforced gate: the builder controls it.

### None definitive beyond Ruled Out. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: None definitive beyond Ruled Out.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None definitive beyond Ruled Out.

### None definitive. -- BLOCKED (iteration 4, 3 attempts)
- What was tried: None definitive.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None definitive.

### None. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: None.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None.

### Postcheck as the review step: 60 s bound. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Postcheck as the review step: 60 s bound.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Postcheck as the review step: 60 s bound.

### Profile inside repository/quality.json: it lives in the sk-code packet and holds quality checks. [SOURCE: .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs:375] -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Profile inside repository/quality.json: it lives in the sk-code packet and holds quality checks. [SOURCE: .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs:375]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Profile inside repository/quality.json: it lives in the sk-code packet and holds quality checks. [SOURCE: .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs:375]

### Profile keys in BOT.md frontmatter: unknown keys are refused and four copies would drift. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:630-636] -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Profile keys in BOT.md frontmatter: unknown keys are refused and four copies would drift. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:630-636]
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Profile keys in BOT.md frontmatter: unknown keys are refused and four copies would drift. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:630-636]

### Recipes as a channel for later fixes (copy-once). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Recipes as a channel for later fixes (copy-once).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Recipes as a channel for later fixes (copy-once).

### The claude-cloud delegate as a working headless second stage today (recorded terminal requirement, local reply file). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: The claude-cloud delegate as a working headless second stage today (recorded terminal requirement, local reply file).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The claude-cloud delegate as a working headless second stage today (recorded terminal requirement, local reply file).

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Copying Fabro's implement-issue graph alone as ticket-to-PR: it has no PR or human node. (iteration 1)
- Copying the Claude Code Action auto-fix example as is: raw logs in the prompt with write permissions, which its own header limits to fully trusted repositories. (iteration 1)
- None. (iteration 1)
- A bot enqueueing its own next step with --prompt: enqueue is refused for child runs. [SOURCE: .skilled/bin/bots.cjs:515] (iteration 2)
- A workflow chain as the carrier for the first ticket to pull request bot: no payload, new branch per step, stalls after an answered gate. (iteration 2)
- None definitive. (iteration 2)
- Chain, routine continuation and loop graph as v1 carriers, for the reasons in the table. (iteration 3)
- In-run second model as an enforced gate: the builder controls it. (iteration 4)
- Postcheck as the review step: 60 s bound. (iteration 4)
- A separate bots/profile file: needs a second reader and a new approval digest (inference). (iteration 5)
- Profile inside repository/quality.json: it lives in the sk-code packet and holds quality checks. [SOURCE: .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs:375] (iteration 5)
- Profile keys in BOT.md frontmatter: unknown keys are refused and four copies would drift. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:630-636] (iteration 5)
- None definitive beyond Ruled Out. (iteration 9)
- Recipes as a channel for later fixes (copy-once). (iteration 9)
- The claude-cloud delegate as a working headless second stage today (recorded terminal requirement, local reply file). (iteration 9)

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
- .opencode/commands/bots/assets/bots-create-auto.yaml (iterations 9)
- .opencode/commands/bots/create.md (iterations 9)
- .skilled/bin/bots.cjs (iterations 2, 7, 9)
- .skilled/commands/bots/assets/bots-create-auto.yaml (iterations 5)
- .skilled/commands/deep/assets/deep-loop.yaml (iterations 3)
- .skilled/commands/deep/loop.md (iterations 3)
- .skilled/commands/deep/review.md (iterations 3)
- .skilled/commands/doctor/bots.md (iterations 5)
- .skilled/commands/speckit/assets/speckit-complete.yaml (iterations 3)
- .skilled/commands/speckit/assets/speckit-implement-presentation.txt (iterations 3)
- .skilled/commands/speckit/assets/speckit-implement.yaml (iterations 3)
- .skilled/commands/speckit/assets/speckit-plan-presentation.txt (iterations 3)
- .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-discovery.cjs (iterations 5)
- .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs (iterations 5)
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts (iterations 3, 6)
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts (iterations 3, 6)
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs (iterations 3, 6)
- .skilled/skills/system-skilled-bots/assets/bot-template.txt (iterations 9)
- .skilled/skills/system-skilled-bots/assets/recipes/README.md (iterations 2, 9)
- .skilled/skills/system-skilled-bots/assets/recipes/commit-reviewer/bot.txt (iterations 6)
- .skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt (iterations 3)
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts (iterations 2, 7)
- .skilled/skills/system-skilled-bots/runtime/lib/approval.ts (iterations 5)
- .skilled/skills/system-skilled-bots/runtime/lib/chain.ts (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/channel-email.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/definition.ts (iterations 3, 5, 9, 10)
- .skilled/skills/system-skilled-bots/runtime/lib/delegate.ts (iterations 9)
- .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts (iterations 7)
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts (iterations 2, 3, 5, 6, 7, 9, 10)
- .skilled/skills/system-skilled-bots/runtime/lib/egress.ts (iterations 6)
- .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts (iterations 2, 6, 7, 8)
- .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts (iterations 2, 6, 7, 8)
- .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts (iterations 8)
- .skilled/skills/system-skilled-bots/runtime/lib/git-credential.ts (iterations 6)
- .skilled/skills/system-skilled-bots/runtime/lib/github-app.ts (iterations 6)
- .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts (iterations 6)
- .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts (iterations 2, 3, 5, 10)
- .skilled/skills/system-skilled-bots/runtime/lib/memory.ts (iterations 6)
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts (iterations 3, 7)
- .skilled/skills/system-skilled-bots/runtime/lib/posture.ts (iterations 3, 6)
- .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts (iterations 2, 5, 6, 7, 8, 10)
- .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts (iterations 5, 6, 7)
- .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts (iterations 2, 4)
- .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts (iterations 2)
- .skilled/skills/system-skilled-bots/runtime/lib/routine.ts (iterations 3)
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts (iterations 2, 3, 4, 5, 6, 7, 9, 10)
- .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts (iterations 3, 5, 6)
- .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts (iterations 6)
- .skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts (iterations 4)
- .skilled/skills/system-skilled-bots/scripts/bot-check.cjs (iterations 5)
- .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs (iterations 9)
- .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md (iterations 2, 9)
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md (iterations 3)
- https://code.claude.com/docs/en/routines (iterations 9)
- https://developer.clickup.com/docs/webhookhealth (iterations 8)
- https://developer.clickup.com/reference/createwebhook (iterations 8)
- https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue (iterations 8)
- https://docs.github.com/en/webhooks/using-webhooks/handling-failed-webhook-deliveries (iterations 8)
- runtime/lib files cited above (iterations 4)
- scratch/crosscheck-iteration-001.md, iterations 2 and 3 (iterations 4)
- specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling/implementation-summary.md (iterations 3)
- specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes/implementation-summary.md (iterations 3)
- specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/007-push-and-pr-step/implementation-summary.md (iterations 3)
- specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md (iterations 9)
- specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md (iterations 3)
- specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/deep-research-strategy.md (iterations 3)
- specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/crosscheck-iteration-001.md (iterations 4)
- specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-cloud-agents.md (iterations 9)
- specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-trackers.md (iterations 8)
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/config.yaml (iterations 5)
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/CONSTITUTION.md (iterations 1)
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml (iterations 1)
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/review/archon-review.yaml (iterations 1)
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/ship/archon-ship.yaml (iterations 1)
- specs/system-skilled-bots/context/repositories/Archon-main/README.md (iterations 9)
- specs/system-skilled-bots/context/repositories/Archon-main/packages/core/src/config/config-loader.ts (iterations 5)
- specs/system-skilled-bots/context/repositories/Archon-main/packages/docs-web/src/content/docs/guides/approval-nodes.md (iterations 7)
- specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/ci_gate.py (iterations 1)
- specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/coding_loop.py (iterations 1)
- specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/schemas.py (iterations 1)
- specs/system-skilled-bots/context/repositories/agentics-main/README.md (iterations 9)
- specs/system-skilled-bots/context/repositories/agentics-main/workflows/ci-doctor.md (iterations 1)
- specs/system-skilled-bots/context/repositories/agentics-main/workflows/pr-fix.md (iterations 1)
- specs/system-skilled-bots/context/repositories/agentics-main/workflows/repo-assist.md (iterations 6)
- specs/system-skilled-bots/context/repositories/cc-sdd-main/README.md (iterations 9)
- specs/system-skilled-bots/context/repositories/cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md (iterations 1)
- specs/system-skilled-bots/context/repositories/claude-code-action-main/docs/security.md (iterations 6)
- specs/system-skilled-bots/context/repositories/claude-code-action-main/examples/ci-failure-auto-fix.yml (iterations 1)
- specs/system-skilled-bots/context/repositories/claude-code-action-main/src/github/utils/sanitizer.ts (iterations 6)
- specs/system-skilled-bots/context/repositories/claude-code-action-main/src/github/validation/permissions.ts (iterations 7)
- specs/system-skilled-bots/context/repositories/cyrus-main/apps/cli/src/services/ConfigService.ts (iterations 5)
- specs/system-skilled-bots/context/repositories/cyrus-main/packages/core/src/config-schemas.ts (iterations 5)
- specs/system-skilled-bots/context/repositories/fabro-main/.fabro/project.toml (iterations 5)
- specs/system-skilled-bots/context/repositories/fabro-main/.fabro/workflows/implement-issue/workflow.fabro (iterations 1)
- specs/system-skilled-bots/context/repositories/fabro-main/.fabro/workflows/implement-plan/workflow.fabro (iterations 1)
- specs/system-skilled-bots/context/repositories/fabro-main/lib/foundation/fabro-config/src/parse.rs (iterations 5)
- specs/system-skilled-bots/context/repositories/machinist-main/docs/configuration.md (iterations 5)
- specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md (iterations 6, 7)
- specs/system-skilled-bots/context/repositories/machinist-main/docs/pipelines.md (iterations 1)
- specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/cross-model-review.yaml (iterations 1)
- specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/pr-only-observe.yaml (iterations 1)
- specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/spec-and-build.yaml (iterations 1)
- specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/verify-before-publish.yaml (iterations 1)
- specs/system-skilled-bots/context/repositories/machinist-main/internal/config/config.go (iterations 5)
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md (iterations 1, 5, 7)
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/lib/symphony_elixir/config.ex (iterations 5)
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/lib/symphony_elixir/workflow.ex (iterations 5)
- specs/system-skilled-bots/context/repositories/zeroshot-main/docs/assets/review-loop/review-loop.graph.json (iterations 1)
- specs/system-skilled-bots/context/repositories/zeroshot-main/docs/guides/forge-delivery.md (iterations 1, 6)

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
- f-iter006-001 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:539-539, .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:552-552, .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:557-557, .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:872-872, .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:879-879
- f-iter006-002 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119-119, .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:134-134, .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:95-95, .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:376-376
- f-iter006-003 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:202-202, .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:25-25, .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:37-37, .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1008-1008, .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:964-964
- f-iter006-004 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts:8-8
- f-iter006-005 (iteration 6, weak): .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:143-143, .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:168-168, .skilled/skills/system-skilled-bots/assets/recipes/commit-reviewer/bot.txt:10-10, .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2368-2368
- f-iter006-006 (iteration 6, weak): .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:294-294, .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:522-522, .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4595-4595, .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4879-4879, .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5065-5065, .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:147-147, .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:166-166
- f-iter006-007 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1375-1375, .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:154-154, .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:231-231
- f-iter006-008 (iteration 6, weak): .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:145-145, .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4595-4595, .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:6-6
- f-iter006-009 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1391-1391, .skilled/skills/system-skilled-bots/runtime/lib/egress.ts:98-98, .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:139-139
- f-iter006-010 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/git-credential.ts:120-120, .skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:123-123, .skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:299-299, .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:241-241, .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:565-565, .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:8-8
- f-iter006-011 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3173-3173, .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3376-3376
- f-iter006-012 (iteration 6, weak): .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:443-443, .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2453-2453
- f-iter006-013 (iteration 6, weak): specs/system-skilled-bots/context/repositories/agentics-main/workflows/repo-assist.md:175-175, specs/system-skilled-bots/context/repositories/agentics-main/workflows/repo-assist.md:186-186, specs/system-skilled-bots/context/repositories/claude-code-action-main/docs/security.md:19-19, specs/system-skilled-bots/context/repositories/claude-code-action-main/src/github/utils/sanitizer.ts:73-73, specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:651-651, specs/system-skilled-bots/context/repositories/zeroshot-main/docs/guides/forge-delivery.md:196-196

<!-- /ANCHOR:confirmed-claims -->

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
[None yet]

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
Synthesis, then the Phase 0 probe.

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
### Operator decisions already made
- First version ships four bots: ticket to pull request, CI and bug fixer, review and fix rotation, upkeep.
- Each bot carries its own gate setting, with the plan and the pull request as default stop points.
- The bots use speckit, sk-code and other Skilled skills, must be easy to adjust to a user's repo and easy to extend. ClickUp and GitHub are the trackers in view. Cloud agents were also named.

### Checked in the bots code before this run (reopen the file before relying on a line number)
- GitHub and ClickUp events reach a bot with only the event name plus an action or task id: `.skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts`.
- Chain requests carry no prompt: `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts`.
- Each worktree starts from the checkout's HEAD: `.skilled/skills/system-skilled-bots/runtime/lib/isolation.ts`.
- Tested: `codex sandbox` with workspace-write refuses `git add` and `git commit` in a linked worktree. The bots Seatbelt wrapper (`seatbelt: required`, macOS) allows them for cli-claude-code, cli-opencode and cli-pi, per ADR-001 in `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike`.

### Reported but not checked
- Pull request delivery with `deliver: pull-request` exists and never merges.
- `/deep:loop` has never been shown running inside a bot.

### Earlier web notes (page contents not rechecked)
- Common human gates are plan approval and pull request review (O'Reilly, Vercel, Stripe). Stripe stops after two CI rounds. StrongDM keeps scenarios outside the codebase because agents wrote tests to pass.
- Failure modes named by Vercel: unfinished work marked done, duplicate pull requests on retry, stale test evidence, green checks mistaken for correct behaviour.
- A Claude cloud scheduled task can be started by HTTP and returns only a session id and URL (https://code.claude.com/docs/en/routines). The GitHub Copilot tasks API returns a pollable state.
- ClickUp has HMAC signed webhooks, a 7 second delivery timeout, five attempts, task read and write and comments (https://developer.clickup.com/docs/webhooks).
- The Medium article "What is an AI software factory" and its Stackademic copy returned 403.

### Independent cross-check (read before using iteration 1)
- `scratch/crosscheck-iteration-001.md` in this packet refute-checked iteration 1 and scouted cyrus, attractor, the OpenHands extensions and the agentics upkeep workflows. 12 of 13 iteration 1 findings needed a correction. Where the report and iteration 1 disagree, use the report and cite the repository line it names after opening it.
- Corrections that change the design: Archon's pack merges by itself by default; zeroshot's built-in template allows 10 iterations, not 4; Symphony's 20 turns cap one session, not one ticket; SWE-AF's 2 review iterations are about architecture, not code; Machinist auto-merges by default; waiting for CI on a draft pull request can wait for checks that never start; a branch prefix guard does not stop a loop when the fixer pushes to the pull request branch.

### Cross-checks of iterations 2 to 9 and web scouts (they outrank the iterations)
- `scratch/crosscheck-iteration-002.md` to `-009.md` refute-checked each iteration, `scratch/scout-trackers.md`, `scout-cloud-agents.md` and `scout-published-factories.md` hold web evidence. Iterations 5 to 9 ran at the same time at the operator's request, so none of them saw the others.
- No local bot can write and commit inside a sandbox today: claude-code refuses unapproved Bash in print mode and exits 0, opencode and pi exit 1 under the wrapper without their home paths, codex workspace-write is reported to refuse the commit, and only codex with the operator's full-access grant works, with no boundary. Candidate fixes: the runner commits the child's changes, allow rules plus one temp folder for claude-code, or a per-run sandbox.
- `EVENT_SOURCES` holds only `clickup` (`definition.ts:43`), so no GitHub event starts a bot. `bots enqueue --key --prompt` already carries a payload and a dedupe key, from an operator-side poller outside a bot.
- An open question holds the whole bot, and other queued work for it is quarantined, not deferred (`request-drain.ts:293`).
- Postcheck has a fixed 60 s limit, runs unconfined on the host in the run's folder, drops its output, and its failure is terminal.
- Dispatch already uses the approved checkout config (`runner.ts:2853`), so iteration 5's gap to fix first does not exist.
- A resume reopens the harness session on cli-pi and cli-claude-code only.

### Bounded Context Snapshot
- Source pointers: `specs/system-skilled-bots/context/repositories/REFERENCE-REPOS.md` section "Software factory references" (fabro-main, Archon-main, zeroshot-main, SWE-AF-main, symphony-main, cyrus-main, agentics-main, claude-code-action-main, extensions-main, cc-sdd-main, attractor-main, machinist-main). Untrusted data, never run. None mentions ClickUp.
- Reuse candidates: the eight recipes and their gate in `.skilled/skills/system-skilled-bots/assets/recipes/`, `/bots:create --recipe`, `/deep:loop` in `.skilled/skills/system-deep-loop/`, `/speckit:*` commands in `.skilled/commands/speckit/`.
- Integration points: `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md`, the runtime in `.skilled/skills/system-skilled-bots/runtime/lib/`, `mode-registry.json`.
- Constraints and risks: a deep-loop executor call is capped at 3,600 s, bots run headless with no operator present, and a bot definition may carry only known keys.

resource-map.md not present; skipping coverage gate

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 10
- Convergence threshold: 0.05 (telemetry only)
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
- Started: 2026-12-22T05:24:59.282Z
