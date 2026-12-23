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
- Topic: How to build a first version of a software factory from system-skilled-bots: ready-made loop bots (ticket to pull request, CI and bug fixer, review and fix rotation, upkeep) that use system-spec-kit, sk-code and the other Skilled skills, are easy to fit to a user repo through one profile, carry their own human gates and are easy to extend with new bots
- Started: 2026-12-22T05:24:59.282Z
- Status: COMPLETE
- Iteration: 10 of 10
- Session ID: 2026-12-22T05:24:59.282Z
- Parent Session: 2026-12-22T05:24:59.282Z
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: maxIterationsReached

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Loop shapes in the cloned reference repositories, ticket to pull request first | - | 1.00 | 13 | complete |
| 2 | Bots runtime side of a ticket to pull request loop: event, chain, queue item, worktree, branch and pull request | - | 0.85 | 10 | complete |
| 3 | Headless fit of Skilled workflows in one bot run and the carrier for each factory bot | - | 0.81 | 13 | complete |
| 4 | Reviewer independence and stuck-loop limits, and the loop shape of each bot | - | 0.78 | 9 | complete |
| 5 | The repo profile: contents, location, reading, detection and validation | - | 0.82 | 15 | complete |
| 6 | Untrusted input, permissions, sandbox and secrets per factory bot | - | 0.85 | 13 | complete |
| 7 | The per-bot gate: stops, definition field and the path of a stop and its answer | - | 0.80 | 18 | complete |
| 8 | ClickUp trigger end to end and one tracker interface for ClickUp and GitHub issues | - | 0.80 | 13 | complete |
| 9 | Extension path for a fifth factory bot and cloud agents as a second stage | extension-cloud | 0.80 | 11 | complete |
| 10 | Settle the design: write posture, four bot loops, rulings, runtime changes and build phases | - | 0.45 | 6 | complete |

- iterationsCompleted: 10
- keyFindings: 181
- openQuestions: 1
- resolvedQuestions: 9

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 9/10
- [x] Which loop shapes do the reference repositories and published factories use for ticket to pull request, CI and bug fixing, review and fix rotation, and upkeep, and which steps, checks and stop rules should each Skilled bot copy?
- [x] What should one repo profile hold (test commands, base branch, spec track, tracker, gates, model and budget), where should it live and how should a bot read it, compared with how the reference projects do repo setup?
- [x] What does the bots runtime do today when an event, a chain or a queue item starts a bot, and what must change so a ticket's text and id, one spec packet and one branch travel through every step to one pull request?
- [x] How should ticket text, issue comments and CI logs be handled as untrusted input, and which permissions, sandbox and secret rules must each factory bot have?
- [x] How do the reference projects keep the reviewer independent of the builder, and what review step, model split and evidence rule should the factory bots use so an agent does not approve its own work or its own tests?
- [x] Which stuck-loop limits (CI rounds, retries, time, spend, no-progress detection, duplicate pull request guards) do working factories use, and which exist in the bots runtime or need adding?
- [x] How should a per-bot gate setting work (which stops, how a person answers from ClickUp, GitHub or the bots inbox, how the run resumes with its context), given what the bots inbox and answer flow do today?
- [x] What does a ClickUp trigger need end to end (webhook, signature, task fetch, status changes, comments, retries, polling fallback), and how should one tracker interface cover ClickUp and GitHub issues?
- [x] How should users make more factory bots (recipes, templates, a create command, shared step blocks, a validation gate), and when and how should cloud agents such as Claude cloud scheduled tasks, the GitHub Action or Copilot take over a stage as a second step?
- [ ] Can a bot run a Skilled workflow such as /speckit:plan, /speckit:implement, /deep:review or a /deep:loop graph headless inside its time and sandbox limits, and which building block should carry a multi-step factory loop? [legacy-import]

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 1
- [ ] Can a bot run a Skilled workflow such as /speckit:plan, /speckit:implement, /deep:review or a /deep:loop graph headless inside its time and sandbox limits, and which building block should carry a multi-step factory loop?

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: █▇▆▆▆▅▅▅▆▆▆▆▆▅▅▅▅▅▃▁
- score sparkline: █▇▆▆▆▅▅▅▆▆▆▆▆▅▅▅▅▅▃▁
- Last 3 ratios: 0.80 -> 0.80 -> 0.45
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.45
- coverageBySources: {"code":90,"code.claude.com":1,"developer.clickup.com":2,"docs.github.com":2,"other":100}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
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
Synthesis, then the Phase 0 probe.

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
