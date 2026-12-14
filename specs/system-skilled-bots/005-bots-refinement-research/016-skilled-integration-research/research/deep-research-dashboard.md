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
- Topic: How to improve system-skilled-bots across every facet of its logic and its integration into Skilled: the bot definition format and checker, the runtime (runs, scheduling, cron and listeners, daemon, queue and drain), inbox, approvals and standing grants, memory and skill proposals, chat and channels plumbing, the terminal screen, the CLI, the /bots:* commands and doctor, advisor routing, hooks, spec-kit and goal integration, how other Skilled skills (sk-code, sk-git, deep-loop, cli-external-orchestration) can use bots and be used by them, reliability, security, observability and tests. Produce ranked, evidence-backed improvement recommendations with effort and risk.
- Started: 2026-12-12T16:00:03Z
- Status: COMPLETE
- Iteration: 10 of 10
- Session ID: 2026-12-12T16:00:03Z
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
| 1 | Q1 - Bot definition format and authoring: BOT.md schema, checker, /doctor:bots, /bots:create, template and recipes | definition | 0.91 | 11 | complete |
| 2 | Q2 (part A) - Runtime execution and scheduling: run path, leases, timeouts, retries, slot accounting, launchd/systemd jobs | runtime | 0.88 | 8 | complete |
| 3 | Q2 (part B) - Request queue, drain, inbox, approvals and standing grants | runtime | 0.89 | 9 | complete |
| 4 | Q3 (part A) - Memory and skill proposals, chat and channels plumbing | memory-channels | 0.88 | 8 | complete |
| 5 | Q3 (part B) - Terminal screen (runtime/bots-tui Rust), the bots CLI (scripts/bots.cjs and its verbs), and the /bots:* command set (create, run, schedule, status) with /doctor:bots | usability | 0.89 | 9 | complete |
| 6 | Q4 (part A) - Integration with Skilled infrastructure: advisor routing, hooks, spec-kit and goals; Q1 close-out (recipe-instantiate and workflow-file checks) | integration | 0.83 | 9 | complete |
| 7 | Q4 (part B) - Bots and other Skilled skills: how sk-code, sk-git, system-deep-loop and cli-external-orchestration could use bots and how bots could use them | integration | 0.88 | 8 | complete |
| 8 | Q5 (part A) - Reliability and security across the whole skill: secrets and token storage, permission/sandbox model of bot runs, prompt-injection exposure, approval bypass paths, failure recovery, data retention; plus Q2 close-out on kept-alive job restarts | security | 0.88 | 8 | complete |
| 9 | Q5 (part B) - Observability and tests: run logs, activity feeds, status output, metrics, tracing, doctor checks; test suite and playbook coverage vs findings; executor sandbox read/network UNKNOWN; reference-repo ideas | observability | 0.81 | 8 | complete |
| 10 | Cross-cut ranking and verification: reopen cited code for the strongest recommendations, merge duplicates, rank into fix waves with tests | - | 0.35 | 18 | insight |

- iterationsCompleted: 10
- keyFindings: 101
- openQuestions: 0
- resolvedQuestions: 5

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 5/5
- [x] Q1. What should improve in the bot definition format (BOT.md), its checker and /doctor:bots, and in the create flow, so bots are easier to author correctly and harder to misconfigure?
- [x] Q2. What should improve in the runtime core: runs, scheduling, cron and listeners, the daemon, the request queue and drain, inbox, approvals and standing grants, for reliability and safety?
- [x] Q3. What should improve in memory and skill proposals, chat and channels plumbing, the terminal screen and the CLI, for usability and correctness?
- [x] Q4. How should bots integrate better with Skilled: advisor routing, hooks, spec-kit and goals, and the skills sk-code, sk-git, deep-loop and cli-external-orchestration, both as a consumer and as a provider?
- [x] Q5. Where are the reliability, security, observability and test-coverage gaps, and which ideas from the reference repositories are worth adopting?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ██████████▇▇▇███▇▆▄▁
- score sparkline: ██████████▇▇▇███▇▆▄▁
- Last 3 ratios: 0.88 -> 0.81 -> 0.35
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.35
- coverageBySources: {"code":79,"git-scm.com":1,"other":71}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- Alias collisions are already covered: alias-equals-own-id, alias-equals-other-id and duplicate alias all fail [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:399-410]. (iteration 1)
- Emdash's `runtimes/automations/api/schemas.ts` holds no automation-definition schema worth comparing. Do not revisit it for Q1. (iteration 1)
- Emdash's automation API schemas (zod) cover run and deploy API payloads, not an authored definition file, so they add nothing beyond the "schema-driven" idea already in finding 3. (iteration 1)
- The checker importing runtime predicates instead of restating them is already done [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:317-330]. No drift risk to report there. (iteration 1)
- `rg misfire|catch_up|overlap_policy` across four reference repos gave no cron misfire precedent. Do not repeat it for scheduling. (iteration 2)
- DST and time-zone slot errors: already covered by the slot-lister DST test suite (finding 7). (iteration 2)
- Overlapping runs of the same bot: prevented by the lease, and orphaned children hold the bot until they end. (iteration 2)
- Searching reference repos for misfire, overlap or coalesce policies: trueforge, ironclaw and hermes-muse had no scheduler misfire policy. Only background-agents had a relevant pattern. (iteration 2)
- An apparent contradiction in ARCHITECTURE.md (line 124 says "refused in every form", line 651 says list and revoke manage grants). Line 124 describes the bar inside a bot run [SOURCE: .skilled/bin/bots.cjs:2266-2278], so it is not a real conflict. (iteration 3)
- Grant expiry tampering: `readLiveGrant` rejects grants dated in the future, grants that last more than 24 hours and grants for the wrong bot or kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:441-465]. No gap. (iteration 3)
- None. Every direction yielded evidence. (iteration 3)
- `rg pairing|allowlist|dmPolicy` across tinychannels and OpenBot found only pairing lockouts, which bots already has. Do not repeat it for sender gating. (iteration 4)
- At-least-once chat delivery: the queue is at most once by design, the same conclusion iteration 3 reached for request delivery. (iteration 4)
- Memory search: with 60 entries and `remember --list` [SOURCE: .skilled/bin/bots.cjs:115], a search verb would add little. (iteration 4)
- Pairing-code brute force: already bounded by per-chat lockouts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:236-240]. (iteration 4)
- None new. (iteration 5)
- Re-checking delivery idempotency and needs-you retention in the runtime: iterations 3 and 4 covered them. This pass only checked the screen for pruning. (iteration 5)
- Reference repos for "did you mean" CLI patterns: the grep hits in turnstone and cmux were unrelated (console and VM code). (iteration 5)
- None this iteration. (iteration 6)
- Searching hooks under `.skilled/hooks/` for bots wiring: only the README matches. The real bots hook seam is the git post-commit hook under `.skilled/scripts/git-hooks/`. (iteration 6)
- Treating finding 3 as a scorer defect: the evidence points at bridge vocabulary, not at lane weights. (iteration 6)
- A `cli-external-orchestration` skill folder: it does not exist under that name in this checkout. Use `system-cli-orchestration`. (iteration 7)
- Running git to observe rebase hook behaviour: forbidden by the run constraints ("Do not touch git"). (iteration 7)
- Searching the sk-code, sk-git, system-deep-loop and CLI hub SKILL.md files for any bots consumer contract: none exists. The only cross-references are infrastructure (the sk-git worktree provision list and the remote-branch allowlist, and deep-loop's authority-flip type list and graph metadata). (iteration 7)
- No reference repository offered a crash-loop detector beyond backoff. Only turnstone's documented cooldown was relevant. (iteration 8)
- Re-checking grant scope breadth, approval drift on a manual run, runner signal handling and retry budgets: iterations 2 and 3 cover them. (iteration 8)
- Vault storage format (hex encoding, index lock): read and confirmed sound, nothing to recommend. (iteration 8)
- Grepping for test files named after each lib module overstates the gaps, because many modules (request-drain, the channel adapters) are tested through behaviour-named files. Use the behaviour grep instead. (iteration 9)
- Metrics or OpenTelemetry exporters for bots: bots is a local CLI whose only correlation field is the run id in the result ledger [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/result-ledger.ts:214]. The reference hits for otel or langfuse are hosted-service examples. Low fit. (iteration 9)
- Rereading every iteration in full. `research.md` already summarises iterations 1 to 6, 8 and 9, so only iterations 3 and 7 were read in detail. (iteration 10)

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
