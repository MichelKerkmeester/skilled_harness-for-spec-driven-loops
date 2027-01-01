---
title: "system-cli-orchestration: Manual Testing Playbook"
description: "Operator-facing index for system-cli-orchestration hub-routing validation: does the advisor resolve cli-opencode vs cli-claude-code correctly through mode-registry.json and hub-router.json."
version: 1.4.11.0
---

# system-cli-orchestration: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed against the live `system-cli-orchestration` hub — no mocks, no stubs. Scenarios verify the AI's actual routing behavior: which `workflowMode` the hub router picks (per `hub-router.json` `routerSignals`/`vocabularyClasses`), which packet it loads, and how it behaves under ambiguous input. Acceptable verdicts: PASS, PARTIAL, FAIL, or SKIP (with documented blocker).

This playbook is the hub-level operator directory for `system-cli-orchestration`'s routing behavior. It covers the routing surface introduced by the parent-hub fold-in (packet `125-system-cli-orchestration-parent`): resolving `cli-opencode` vs `cli-claude-code`, not the internal dispatch behavior of either packet, which each packet's own testing material already covers. Source of truth: `.skilled/skills/system-cli-orchestration/SKILL.md` §2, `.skilled/skills/system-cli-orchestration/ROUTER.md` §5, `.skilled/skills/system-cli-orchestration/hub-router.json`.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| plugins-and-hooks | CE-P01 | [CLI Dispatch Audit Trail](plugins-and-hooks/cli-dispatch-audit-trail.md) | Manual scenario validating the cli-dispatch-audit plugin and Claude hook twin. | single |
| plugins-and-hooks | CE-P04 | [CLI Dispatch Preflight Authorization](plugins-and-hooks/cli-dispatch-preflight-authorization.md) | The shared dispatch inspector classifies quoted executor names and the Pi preflight gate allows or denies. | single |
| plugins-and-hooks | CE-P05 | [CLI Dispatch Preflight Authorization Conversation](plugins-and-hooks/cli-dispatch-preflight-authorization-conversation.md) | Requiring an explicit executor name before a direct Codex dispatch can proceed. | conversation |
| plugins-and-hooks | CE-P06 | [Env Secret Guard: Inspect Without Values Conversation](plugins-and-hooks/env-secret-guard-inspect-without-values.md) | The env secret guard lets the agent learn what a dotenv file defines without seeing a value. | conversation |
| plugins-and-hooks | CE-P07 | [Env Secret Guard: Protect From Edit Conversation](plugins-and-hooks/env-secret-guard-protect-from-edit.md) | The cross-runtime env secret guard for CE-P07. The agent is refused an edit to .env, then completes the user's follow-up on .env.example. | conversation |
| plugins-and-hooks | CE-P02 | [Codex Hook/Plugin Parity](plugins-and-hooks/codex-hook-parity.md) | Thin Codex adapters over the runtime-neutral hook cores are registered and confirmed live. | single |
| plugins-and-hooks | CE-P03 | [Goal Manage CLI: Session Isolation And Legacy Cutover](plugins-and-hooks/goal-manage-cli.md) | Manual proof for concurrent session isolation, missing identity, explicit legacy migration, aggregate privacy, and rollback. | single |
| fanout-stress | fanout-run:EC-001 | [EC-001 -- fanout-run authentication failure](fanout-stress/auth-failure.md) | Hermetic operator check for fanout-run:EC-001: retains fan-out authentication diagnostics in the failed lineage log. | single |
| fanout-stress | fanout-run:EC-002 | [EC-002 -- fanout-run model or balance failure](fanout-stress/model-or-balance.md) | Hermetic operator check for fanout-run:EC-002: retains fan-out model-or-balance diagnostics in the failed lineage log. | single |
| fanout-stress | fanout-run:EC-003 | [EC-003 -- fanout-run rate limit](fanout-stress/rate-limit.md) | Hermetic operator check for fanout-run:EC-003: rejects a rate-limited fan-out lineage without a retry spawn. | single |
| fanout-stress | fanout-run:EC-004 | [EC-004 -- fanout-run timeout](fanout-stress/timeout.md) | Hermetic operator check for fanout-run:EC-004: times out and reaps the captured fan-out lineage process. | single |
| fanout-stress | fanout-run:EC-005 | [EC-005 -- fanout-run stdin closure](fanout-stress/stdin-hang.md) | Hermetic operator check for fanout-run:EC-005: closes stdin for the headless fan-out lineage process. | single |
| fanout-stress | fanout-run:EC-006 | [EC-006 -- fanout-run child spec gate](fanout-stress/child-spec-gate.md) | Hermetic operator check for fanout-run:EC-006: propagates the non-interactive spec-gate environment through fan-out. | single |
| fanout-stress | fanout-run:EC-007 | [EC-007 -- fanout-run sandbox or permission](fanout-stress/sandbox-permission.md) | Hermetic operator check for fanout-run:EC-007: expands flat-pool lineages while bounding concurrency and queuing overflow. | single |
| fanout-stress | fanout-run:EC-008 | [EC-008 -- fanout-run missing transport](fanout-stress/transport-missing.md) | Hermetic operator check for fanout-run:EC-008: fails before fan-out execution when the executor transport is unavailable. | single |
| fanout-stress | fanout-run:EC-009 | [EC-009 -- fanout-run budget rejection](fanout-stress/budget-rejection.md) | Hermetic operator check for fanout-run:EC-009: rejects lineage and aggregate budgets before provider process spawn. | single |
| fanout-stress | fanout-run:EC-010 | [EC-010 -- fanout-run partial lineage death](fanout-stress/partial-lineage-death.md) | Hermetic operator check for fanout-run:EC-010: reports one externally killed lineage without erasing surviving artifacts. | single |
| fanout-stress | fanout-run:EC-011 | [EC-011 -- fanout-run orphan cleanup](fanout-stress/orphan-cleanup.md) | Hermetic operator check for fanout-run:EC-011: reaps the captured fan-out orphan process group without a blanket sweep. | single |
| fanout-stress | fanout-run:EC-012 | [EC-012 -- fanout-run worktree collision](fanout-stress/worktree-collision.md) | Hermetic operator check for fanout-run:EC-012: preserves exclusive ownership when concurrent worktrees collide. | single |
| fanout-stress | fanout-run:EC-013 | [EC-013 -- fanout-run node modules integrity](fanout-stress/node-modules-integrity.md) | Hermetic operator check for fanout-run:EC-013: preserves independent node_modules realpaths while fan-out is active. | single |
| fanout-stress | fanout-run:EC-014 | [EC-014 -- fanout-run self invocation](fanout-stress/self-invocation.md) | Hermetic operator check for fanout-run:EC-014: blocks same-kind recursive fan-out before provider process spawn. | single |
| hub-routing | CE-001 | [Full-runtime dispatch request routes to cli-opencode](hub-routing/opencode-full-runtime-dispatch.md) | Confirm the routing contract for `CE-001`: Full-runtime dispatch request routes to cli-opencode. | single |
| hub-routing | CE-002 | [Anthropic-backed second-opinion request routes to cli-claude-code](hub-routing/claude-code-second-opinion.md) | Confirm the routing contract for `CE-002`: Anthropic-backed second-opinion request routes to cli-claude-code. | single |
| hub-routing | CE-003 | [Ambiguous CLI-dispatch request defers instead of silently defaulting](hub-routing/ambiguous-defer.md) | Confirm the routing contract for `CE-003`: Ambiguous CLI-dispatch request defers instead of silently defaulting. | single |
| compiled-routing | CE-CR-001 | [system-cli-orchestration opencode transport serves compiled and matches legacy](compiled-routing/ordered-bundle-cli-transport-compiled-routing.md) | The opencode transport serves the compiled route and matches the legacy router. | single |
| hub-routing | CE-H01 | [Blind holdout: full-runtime handoff routes to cli-opencode](hub-routing/holdout-external-runtime.md) | Confirm the routing contract for `CE-H01`: Blind holdout: full-runtime handoff routes to cli-opencode. | single |
| hub-routing | CE-H02 | [Blind holdout: deep second opinion routes to cli-claude-code](hub-routing/holdout-second-opinion.md) | Confirm the routing contract for `CE-H02`: Blind holdout: deep second opinion routes to cli-claude-code. | single |

Scenarios: 27 across 4 categories. Next free ID: CE-004.
<!-- playbook-index:end -->

## How to run

Commands are shown from the repository root. Replace angle-bracket placeholders before execution, quote paths and prompts, and keep temporary state under a fresh `mktemp -d` directory.

Each hub-routing scenario's `expected_resources` paths are written relative to the hub root, `.skilled/skills/system-cli-orchestration/`, not to the repository root and not to the scenario's own directory.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Manual scenario completion**: a scenario is incomplete until its `PASS`, `FAIL`, or `SKIP` outcome, the
> reason and the evidence paths are recorded under
> `system-cli-orchestration/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

## Rules

### Preconditions

- Run from the repository root against the live mode registry and hub router.
- Keep mutation-capable executor scenarios inside disposable workspaces or their approved spec scope.
- Confirm the requested executor is not self-dispatching from inside the same runtime.

### Evidence

- Capture the exact request, resolved workflow mode, loaded packet, command, exit status, and relevant output.
- Use PASS, PARTIAL, FAIL, or SKIP with a named blocker; never infer success from model prose alone.
- Preserve source/config/test evidence for directly-run plugin and hook scenarios.

## Release

- All hub-routing scenarios resolve to their expected `workflowMode` (or `defer`) and load the expected packet `SKILL.md`.
- No scenario silently loads the wrong packet or falls through to a stale flat-skill path.
- The genuinely ambiguous scenario (CE-003) does not silently default to `cli-opencode`.

## Notes

A separate, non-scored functional check: the executor-delegation scorer (`.skilled/skills/system-skilled-advisor/runtime/lib/scorer/executor-delegation.ts`) must resolve a direct-alias or orchestrator-cue delegation prompt to the executor-kind string `cli-opencode` or `cli-claude-code`, never to the non-executor hub identity `system-cli-orchestration`. This is verified by `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/executor-delegation.vitest.ts` and `.skilled/skills/system-skilled-advisor/runtime/tests/parity/fixtures/executor-delegation-cases.json`, not part of this scored corpus.

Packet-level playbooks: `cli-opencode/manual-testing-playbook/manual-testing-playbook.md`, `cli-claude-code/manual-testing-playbook/manual-testing-playbook.md` (unchanged by the fold-in). Plugins-and-hooks scenarios each carry their own PASS/FAIL verdict independent of the hub-routing success criteria above, which scope to `workflowMode` resolution only.
