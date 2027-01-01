---
title: "mcp-tooling: Manual Testing Playbook"
description: "Operator-facing index for mcp-tooling hub-routing validation across five modes: two workflow bridges, three read-only design transports, four blind holdouts, and the generic-tool ownership boundaries."
version: 1.2.8.0
---

# mcp-tooling: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed against the live `mcp-tooling` routing contract — no mocks or stubs. Scenarios verify the hub's actual `workflowMode` decision, packet-qualified resources, and ambiguous-input behavior. Acceptable verdicts are `PASS`, `FAIL`, or `SKIP`; every `SKIP` must name the specific runtime, credential, authorization, disposable-target, or compiled-serving blocker.

This is the hub-level operator directory for five modes: two workflow bridges (`mcp-click-up` and `mcp-notion`) and three read-only design transports (`mcp-figma`, `mcp-refero`, and `mcp-mobbin`). It validates hub-level mode resolution only; each packet owns its internal behavior tests. The source of truth for routing is `.skilled/skills/mcp-tooling/hub-router.json`, `.skilled/skills/mcp-tooling/mode-registry.json`, and the root `ROUTER.md` surface map.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| hub-routing | MT-002 | [ClickUp task request routes to mcp-click-up](hub-routing/clickup-task-management.md) | Confirm the routing contract for `MT-002`: ClickUp task request routes to mcp-click-up. | single |
| hub-routing | MT-003 | [Figma render/export request routes to the mcp-figma transport](hub-routing/figma-transport.md) | Confirm the routing contract for `MT-003`: Figma render/export request routes to the mcp-figma transport. | single |
| hub-routing | MT-004 | [Genuinely ambiguous tool request defers rather than silently defaulting](hub-routing/ambiguous-defer.md) | Confirm the routing contract for `MT-004`: Genuinely ambiguous tool request defers rather than silently defaulting. | single |
| hub-routing | MT-008 | [Design-reference search routes to mcp-refero](hub-routing/refero-design-reference.md) | Confirm the routing contract for `MT-008`: Design-reference search routes to mcp-refero. | single |
| hub-routing | MT-009 | [App design research routes to mcp-mobbin](hub-routing/mobbin-app-research.md) | Confirm the routing contract for `MT-009`: App design research routes to mcp-mobbin. | single |
| hub-routing | MT-011 | [Notion database request routes to mcp-notion](hub-routing/notion-workspace-data.md) | Confirm the routing contract for `MT-011`: Notion database request routes to mcp-notion. | single |
| hub-routing | MT-H02 | [Blind holdout: design-token extraction routes to mcp-figma](hub-routing/holdout-design-tokens.md) | Confirm the routing contract for `MT-H02`: Blind holdout: design-token extraction routes to mcp-figma. | single |
| hub-routing | MT-H03 | [Blind holdout: task tracking routes to mcp-click-up](hub-routing/holdout-task-tracking.md) | Confirm the routing contract for `MT-H03`: Blind holdout: task tracking routes to mcp-click-up. | single |
| hub-routing | MT-H05 | [Blind holdout: shipped-product UI reference search routes to mcp-refero](hub-routing/holdout-web-design-reference.md) | Confirm the routing contract for `MT-H05`: Blind holdout: shipped-product UI reference search routes to mcp-refero. | single |
| hub-routing | MT-H06 | [Blind holdout: mobile app pattern research routes to mcp-mobbin](hub-routing/holdout-mobile-pattern-research.md) | Confirm the routing contract for `MT-H06`: Blind holdout: mobile app pattern research routes to mcp-mobbin. | single |

Scenarios: 10 across 1 categories. Next free ID: MT-012.
<!-- playbook-index:end -->

## How to run

Scored scenarios live as per-file YAML-frontmatter gold under `hub-routing/`. The hub routes an MCP tool-bridge request to one advisor identity, then resolves a `workflowMode` through the stage-one router. The root `ROUTER.md` maps that mode to the exact packet-local leaves. A scored route must not inherit the fallback `defaultResource` set.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/mcp-tooling/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Success criteria

- All 10 scenarios resolve to their expected `workflowMode` or to `defer` for MT-004 and assemble exactly the expected packet-qualified resources.
- No scenario silently loads the wrong packet, a stale flat-skill path, or the fallback resource set on a scored route.
- MT-004 remains a zero-signal defer: no mode scores, no packet resources are assembled, and the fallback resources are only a defer-time suggestion.
- Blind holdout coverage is 4/5. The missing `mcp-notion` holdout is explicitly reported rather than inferred as coverage.
- Positive and negative alias replays cover the surviving five modes, including a generic Git worktree prompt, generic Chrome/CDP wording, and generic agentic-browser wording, none of which may be captured by the wrong packet.
- If compiled routing is unavailable or its activation manifest is stale, the run records the legacy decision and exact cause code. It does not claim compiled parity.

### Evidence and reporting

For each executed scenario, record the prompt, router command, selected `workflowMode`, expected and observed leaf pairs, command output, exit status, verdict, and any redaction or blocker check. Store current runs under a dated `manual-testing-playbook/z_benchmark/reports/<run-label>/` directory. The existing `manual-testing-playbook/z_benchmark/` Lane C reports are frozen historical evidence for an older hub and cannot serve as current hub validation.

Packet-level playbooks remain authoritative for provider behavior, credentials, mutation gates, browser state, and recovery.

### Ownership boundaries

- **Browser work:** Chrome DevTools and Aside scenarios left this hub with their packets. The `mcp-browser-use` hub owns them, and this hub holds no browser signal.
