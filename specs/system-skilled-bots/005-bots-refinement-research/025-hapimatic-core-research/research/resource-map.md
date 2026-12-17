---
title: "Resource Map — What can system-skilled-bots take from SolidPD/hapimatic-core (public repo, read-only clone at /private/var/folders/3c/zfqcqsts0kn19cgblj82gqhm0000gn/T/hapimatic-src/hapimatic-core, commit dea4b466f670e2bb331ac9f84fa4b2609753d592) to improve Skilled bots? Hapimatic runs many AI coding agent sessions at once across machines, with session persistence through restarts and rate limits, a cross-session message bus, a scheduler, notifications, a decisions inbox, one web app on every device, and Claude Code/Codex/Gemini/OpenCode backends. Compare its code with .skilled/skills/system-skilled-bots/ (SKILL.md, ARCHITECTURE.md, USER-GUIDE.md, runtime/lib, runtime/bots-tui) and with the prior research and decisions in specs/system-skilled-bots/005-bots-refinement-research/ (especially 023-omega-research/research/research.md and the decision-record.md files in 021, 022 and 024), so nothing already built, decided against or researched is recommended again. A recommendation needs a concrete failure or gap in Skilled bots, path:line evidence in both repos, why the current bots design misses it, the smallest change that takes the idea over, and a check against the decision records; anything less is an observation. Note the hapimatic-core license (AGPL-3.0-only core, MIT happy-cli parts) and whether code may be copied or only ideas taken."
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 45
- **By category**: READMEs=0, Documents=0, Commands=0, Agents=0, Skills=25, Specs=20, Scripts=0, Tests=0, Config=0, Meta=0
- **Missing on disk**: 0
- **Scope**: research convergence output for 025-hapimatic-core-research
- **Generated**: 2026-12-17T05:51:42.778Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/ARCHITECTURE.md | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/selection.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/chain.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/posture.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/status.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Cited | OK | Citations=3; Iterations=3 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-skilled-bots/005-bots-refinement-research/002-tui-ux-followup/research/research.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/011-open-work-loop/scratch/stage1-assessment.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/decision-record.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/decision-record.md | Cited | OK | Citations=5; Iterations=5 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture/implementation-summary.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md | Cited | OK | Citations=5; Iterations=5 |
| specs/system-skilled-bots/005-bots-refinement-research/023-omega-research/research/research.md | Cited | OK | Citations=5; Iterations=5 |
| specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/acceptance-criteria.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/plan.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/spec.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window/tasks.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/decision-record.md | Cited | OK | Citations=5; Iterations=5 |
| specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-001.jsonl | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-002.jsonl | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-003.jsonl | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-004.jsonl | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/deltas/iter-005.jsonl | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/025-hapimatic-core-research/research/iterations/iteration-002.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/decision-record.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/research/lineages/b-commands-opencode/iterations/iteration-001.md | Cited | OK | Citations=1; Iterations=1 |

---
