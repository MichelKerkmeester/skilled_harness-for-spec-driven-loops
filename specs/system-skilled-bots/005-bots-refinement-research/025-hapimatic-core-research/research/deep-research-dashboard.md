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
- Topic: What can system-skilled-bots take from SolidPD/hapimatic-core (public repo, read-only clone at /private/var/folders/3c/zfqcqsts0kn19cgblj82gqhm0000gn/T/hapimatic-src/hapimatic-core, commit dea4b466f670e2bb331ac9f84fa4b2609753d592) to improve Skilled bots? Hapimatic runs many AI coding agent sessions at once across machines, with session persistence through restarts and rate limits, a cross-session message bus, a scheduler, notifications, a decisions inbox, one web app on every device, and Claude Code/Codex/Gemini/OpenCode backends. Compare its code with .skilled/skills/system-skilled-bots/ (SKILL.md, ARCHITECTURE.md, USER-GUIDE.md, runtime/lib, runtime/bots-tui) and with the prior research and decisions in specs/system-skilled-bots/005-bots-refinement-research/ (especially 023-omega-research/research/research.md and the decision-record.md files in 021, 022 and 024), so nothing already built, decided against or researched is recommended again. A recommendation needs a concrete failure or gap in Skilled bots, path:line evidence in both repos, why the current bots design misses it, the smallest change that takes the idea over, and a check against the decision records; anything less is an observation. Note the hapimatic-core license (AGPL-3.0-only core, MIT happy-cli parts) and whether code may be copied or only ideas taken.
- Started: 2026-12-17T05:27:37Z
- Status: COMPLETE
- Iteration: 7 of 50
- Session ID: 2026-12-17T05:27:37Z
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: error

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | How does hapimatic-core keep agent sessions alive through daemon or server restarts, outages and provider rate limits, and which of those mechanisms would close a gap in how Skilled bots runs, queues and resumes a bot run? | - | 1.00 | 6 | complete |
| 2 | Trace a cross-machine message from sender through recipient authorization and delivery, then compare the handoff with Skilled channels and chain requests. | - | 0.80 | 5 | complete |
| 3 | Trace a scheduled fire through notification, decision expiry and answer routing. Compare missed or duplicate decisions against Skilled schedule mode, channel escalation and standing grants. | - | 0.90 | 5 | complete |
| 4 | Trace Claude Code, Codex, Gemini CLI and OpenCode from backend selection through spawn, permission handling and transcript capture. Compare account and model selection with Skilled dispatch. | dispatch | 0.92 | 6 | complete |
| 5 | Trace the web session list and transcript search into storage. Compare task worktree creation and cleanup with Skilled status, TUI and isolation behavior. | - | 0.90 | 5 | complete |
| 6 | Check the root license, CLI exceptions and individual notices against the files behind each proposed idea. Distinguish independent implementation from copying. | - | 0.83 | 6 | complete |
| 7 | Widen scope to the least explored hapimatic-core area | telemetry retention and incomplete spend inputs | 0.90 | 5 | complete |

- iterationsCompleted: 7
- keyFindings: 38
- openQuestions: 0
- resolvedQuestions: 6

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 6/6
- [x] How does hapimatic-core keep agent sessions alive through daemon or server restarts, outages and provider rate limits, and which of those mechanisms would close a gap in how Skilled bots runs, queues and resumes a bot run?
- [x] How does hapimatic-core let one session read, message or start another session across machines, and does Skilled bots lack an equivalent for bot-to-bot or bot-to-operator hand-off that the 021 channels build does not already cover?
- [x] How do hapimatic-core's scheduler, notifications and decisions inbox work, and what do they do that Skilled bots' schedule mode, answer flow and approval ladder do not, after excluding what 021, 022 and 024 already build or rejected?
- [x] How does hapimatic-core drive Claude Code, Codex, Gemini CLI and OpenCode as backends (spawn, transcript capture, permission prompts, model and account selection), and what can Skilled bots' dispatch and executor layer take from that?
- [x] What do hapimatic-core's web app, session list, transcript search and per-session code isolation (its own copy of the code per task) offer that the bots TUI, bots status mode and bots run isolation lack?
- [x] What does the AGPL-3.0-only license of hapimatic-core (with MIT happy-cli parts under cli/) allow Skilled to copy, and which recommendations must therefore be taken as ideas only?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: █▆▄▁▂▃▄▅▅▅▅▅▅▄▃▃▂▃▄▅
- score sparkline: █▆▄▁▂▃▄▅▅▅▅▅▅▄▃▃▂▃▄▅
- Last 3 ratios: 0.90 -> 0.83 -> 0.90
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.90
- coverageBySources: {"code":59,"github.com":179,"opensource.org":1,"other":30,"spdx.org":1,"www.copyright.gov":1}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- Broadcasting prompts to every chat (iteration 3)
- Replacing catch_up with a uniform missed-fire cutoff (iteration 3)
- Treating a deadline as a standing grant (iteration 3)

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
