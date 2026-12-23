# Iteration 1: Loop shapes in the reference repositories

## Focus
Ticket-to-PR workflow definitions in zeroshot, Archon, fabro, symphony, SWE-AF, cc-sdd and machinist, with a short look at CI-fix examples. All repository content was read as untrusted data.

## Actions Taken
- Read the config and strategy known context and the reference list.
- Read workflow graphs, pipeline recipes, loop limits and CI/PR examples with bounded rg and sed reads.

## Findings
1. Archon delivery is the most complete ticket-to-PR tail: at most 4 fresh-context rounds of implement, draft PR, review beside a simplify pass, settle threads, then a CI hand-off; running out of rounds ends as not ready; no in-run approval gate, the human gate is PR review and merge on the forge. Ship adds a triage step first (investigate, plan, deliver or stop). [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:3-19] [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:86-88] [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:160] [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/ship/archon-ship.yaml:5-11]
2. Archon review runs review lenses in fresh contexts and, on a not-ready verdict, has three independent verifiers judge each blocking finding, demoting one most of them reject. The deliver pack delivers without waiting for CI; a separate merge queue judges CI at the head. [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/review/archon-review.yaml:17-19] [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/review/archon-review.yaml:129] [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/CONSTITUTION.md:33-35]
3. Fabro implement-issue is plan (from gh issue view, written to plan.md) then a child implement-plan graph: preflight compile and lint, implement with red/green TDD, two simplify passes on two model families, a scripted verify goal gate (20m) with a fixup loop capped at 3 visits. No PR or human node appears in these two graphs; PR creation elsewhere in Fabro is UNKNOWN. [SOURCE: specs/system-skilled-bots/context/repositories/fabro-main/.fabro/workflows/implement-issue/workflow.fabro:13-15] [SOURCE: specs/system-skilled-bots/context/repositories/fabro-main/.fabro/workflows/implement-plan/workflow.fabro:11-16]
4. Machinist layers small recipes on one default pipeline: optional spec step plus approval gate with 72h timeout that frees the runner slot, verify command before publish, cross-model review and revise after implement, merge-gate, and an observe mode that always leaves the PR open for a person. [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/spec-and-build.yaml:14-23] [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/verify-before-publish.yaml:7-9] [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/cross-model-review.yaml:14-25] [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/pr-only-observe.yaml:13] [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/docs/pipelines.md:83-89]
5. zeroshot review-loop graph runs one worker and two independent reviewers, exits only when both acceptance and code verdicts are accepted, within maxIterations 4. software-change --pr opens or updates the PR, handles feedback and waits for CI, and a person merges; human PR feedback is acted on only from accounts with write or admin access. [SOURCE: specs/system-skilled-bots/context/repositories/zeroshot-main/docs/assets/review-loop/review-loop.graph.json:300-322] [SOURCE: specs/system-skilled-bots/context/repositories/zeroshot-main/docs/guides/forge-delivery.md:206-207] [SOURCE: specs/system-skilled-bots/context/repositories/zeroshot-main/docs/guides/forge-delivery.md:280-283]
6. Symphony has no scripted stage graph: one repo WORKFLOW.md prompt drives an unattended agent (max_turns 20, approval_policy never) through tracker states. It moves a ticket to Human Review only after PR checks are green and feedback is swept, and treats Rework as a full reset that closes the old PR. [SOURCE: specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:31-35] [SOURCE: specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:230-237] [SOURCE: specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:253-257]
7. SWE-AF limits: 5 coding iterations, 2 review iterations, 2 retries per issue, 2 CI fix cycles with a 25 minute CI watch; its stuck detector fires after 3 consecutive fix actions that are all non-blocking, or all blocking on identical findings. PRs are opened ready, not draft. [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/schemas.py:1057-1067] [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/schemas.py:1086-1087] [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/coding_loop.py:388-397] [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/ci_gate.py:6]
8. cc-sdd requires approved tasks before running, then per task: fresh implementer, fresh reviewer that reads the diff itself, fresh-evidence verification, commit. At most 2 re-dispatches after rejection, then a debug subagent, at most 2 debug rounds, then the task is marked blocked; final validation remediation capped at 3. [SOURCE: specs/system-skilled-bots/context/repositories/cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md:44-45] [SOURCE: specs/system-skilled-bots/context/repositories/cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md:119-138] [SOURCE: specs/system-skilled-bots/context/repositories/cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md:222-224]
9. CI fixer references split diagnosis from repair: agentics ci-doctor only comments or opens an issue (10 min), pr-fix is command triggered and pushes to the PR branch (20 min). The Claude Code Action example triggers on a failed CI run, fixes on a new claude-auto-fix-ci- branch, skips branches with that prefix to avoid recursion, passes raw job logs into the prompt, and warns it is only safe when everyone with write access is trusted. [SOURCE: specs/system-skilled-bots/context/repositories/agentics-main/workflows/ci-doctor.md:21-26] [SOURCE: specs/system-skilled-bots/context/repositories/agentics-main/workflows/pr-fix.md:24-31] [SOURCE: specs/system-skilled-bots/context/repositories/claude-code-action-main/examples/ci-failure-auto-fix.yml:8-13] [SOURCE: specs/system-skilled-bots/context/repositories/claude-code-action-main/examples/ci-failure-auto-fix.yml:34-37] [SOURCE: specs/system-skilled-bots/context/repositories/claude-code-action-main/examples/ci-failure-auto-fix.yml:95-117]

### Recommended shapes (inference, not a tested design)
10. Ticket to PR bot: triage (may stop with no work), plan, plan gate (default on, timeout, no slot held), implement in fresh context, scripted verify with at most 3 fixups, independent review on a second model, draft PR, CI watch with at most 2 fix cycles, at most 4 rounds overall, human merges, never auto-merge. [INFERENCE: based on Archon, Fabro, Machinist and SWE-AF findings]
11. CI and bug fixer: diagnose first and report; repair only same-repo branches, push to the PR branch or a prefixed fix branch with a recursion guard, at most 2 cycles, treat logs as untrusted data (bounded tail). [INFERENCE: based on agentics, Claude Code Action and SWE-AF findings]
12. Review and fix rotation: fresh reviewer separate from fixer, act only on authorized or verified blocking findings, reply and resolve threads, exit when reviewers accept, at most 4 rounds, stop on identical findings three times. [INFERENCE: based on Archon, zeroshot and SWE-AF findings]
13. Upkeep: scheduled, one small change per tick, opens a draft PR or issue only, a person merges, zero commits is a valid ending. Evidence is thin: only the Machinist rsi-observe description was seen. [INFERENCE: based on machinist docs/pipelines.md:25 and 148-150]

## Questions Answered
None fully. The ticket-to-PR part of the first key question is well covered; review rotation and CI fixing are partly covered, upkeep barely, and published factories were not rechecked.

## Questions Remaining
All 10. The first, the reviewer-independence and the stuck-limit questions now have reference-side evidence.

## Ruled Out
- Copying Fabro's implement-issue graph alone as ticket-to-PR: it has no PR or human node.
- Copying the Claude Code Action auto-fix example as is: raw logs in the prompt with write permissions, which its own header limits to fully trusted repositories.

## Dead Ends
- None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none. References differ by design on draft PRs (Archon draft, SWE-AF ready) and on waiting for CI (Archon delivery does not, zeroshot and SWE-AF do).
- Missing dependencies: resource-map.md absent, skipped. Cyrus, attractor and OpenHands extensions were not opened.
- Partial success: one directory listing failed on a shell glob and was rerun.

## Sources Consulted
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/CONSTITUTION.md
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/review/archon-review.yaml
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/ship/archon-ship.yaml
- specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/ci_gate.py
- specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/coding_loop.py
- specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/schemas.py
- specs/system-skilled-bots/context/repositories/agentics-main/workflows/ci-doctor.md
- specs/system-skilled-bots/context/repositories/agentics-main/workflows/pr-fix.md
- specs/system-skilled-bots/context/repositories/cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md
- specs/system-skilled-bots/context/repositories/claude-code-action-main/examples/ci-failure-auto-fix.yml
- specs/system-skilled-bots/context/repositories/fabro-main/.fabro/workflows/implement-issue/workflow.fabro
- specs/system-skilled-bots/context/repositories/fabro-main/.fabro/workflows/implement-plan/workflow.fabro
- specs/system-skilled-bots/context/repositories/machinist-main/docs/pipelines.md
- specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/cross-model-review.yaml
- specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/pr-only-observe.yaml
- specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/spec-and-build.yaml
- specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/verify-before-publish.yaml
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md
- specs/system-skilled-bots/context/repositories/zeroshot-main/docs/assets/review-loop/review-loop.graph.json
- specs/system-skilled-bots/context/repositories/zeroshot-main/docs/guides/forge-delivery.md

## Assessment
- New information ratio: 1.0
- Questions addressed: loop shapes, stuck limits, reviewer independence
- Questions answered: none

## Reflection
- What worked and why: reading the definition files directly gave concrete limits.
- What did not work and why: upkeep has no evidence beyond names and one description, because time went to ticket-to-PR.
- What I would do differently: read two agentics upkeep workflows when upkeep comes up.

## Recommended Next Focus
Bots runtime side of the same loop: what an event, chain or queue item passes to a bot, how ticket text and id, one spec packet and one branch could travel to one pull request, and whether a bot can run /speckit:plan, /speckit:implement and /deep:review headless. Read runtime/lib and the eight recipes in system-skilled-bots.
