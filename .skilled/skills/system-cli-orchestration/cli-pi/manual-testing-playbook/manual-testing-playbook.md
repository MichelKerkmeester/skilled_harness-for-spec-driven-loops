---
title: "cli-pi: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, evidence rules, orchestration guidance, and per-scenario validation files for the cli-pi skill."
version: 1.5.7.0
---

# cli-pi: Manual Testing Playbook

> **EXECUTION POLICY**: Every executable scenario MUST be executed for real - not mocked, not stubbed, and not classified as an unsupported automation case. AI agents executing these scenarios must run the actual Pi commands, including `pi --offline --approve -p "..."` for dispatches and `pi install npm:<pkg> -l --approve` only when an install scenario explicitly covers an already-approved package, inspect real output, capture stderr and exit codes, and verify behavior from output content. The only acceptable classifications are PASS, FAIL, or SKIP with a specific blocker. This playbook uses strict three-state verdict discipline throughout, including review and release readiness.

> **RECURSION BOUNDS**: This playbook may be run from a Pi runtime or a non-Pi one. Being inside Pi is no longer a reason to refuse a `cli-pi` dispatch, because Pi has no in-process delegation left. What the shared runtime still refuses, and what a scenario must record if it fires, is a dispatch from inside a fan-out lineage and a dispatch whose kind already appears in the dispatch stack.

This document is the operator directory and package-level validation contract for the `cli-pi` skill. The root document owns shared policy and the directory index; each scenario file owns its full execution truth.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cli-invocation | PI-001 | [Version/help + .pi/ directory creation + settings.json merge](cli-invocation/default-invocation-and-settings-merge.md) | The installed Pi version and help surface and the project-local .pi settings merge for `PI-001`. | single |
| cli-invocation | PI-002 | [Headless exit-code and event semantics](cli-invocation/headless-exit-code-and-event-semantics.md) | Pi headless success and auth or dispatch failure are classified from stdout, stderr, and JSON events rather than from an exit code alone for `PI-002`. | single |
| cli-invocation | PI-003 | [Hallucination fixture for undocumented Pi syntax](cli-invocation/hallucination-fixture-undocumented-pi-syntax.md) | This negative-control scenario checks that constructed Pi dispatches do not fabricate an undocumented flag or bracketed model-id syntax for `PI-003`. | single |
| skill-discovery | PI-004 | [Recursive skill discovery and hub surface](skill-discovery/recursive-skill-discovery-hub-surface.md) | The configured `.pi/settings.json` skills pointer and the recursive `SKILL.md` discovery shape for `PI-004`. | single |
| skill-discovery | PI-005 | [Nested skill flattening risk](skill-discovery/nested-skill-flattening-risk.md) | Whether nested mode `SKILL.md` files surface as independent Pi skills for `PI-005`. | single |
| skill-discovery | PI-006 | [Project-skill trust prompt persistence](skill-discovery/project-skill-trust-prompt-persistence.md) | The documented first-load trust prompt and whether a project-skill decision persists for `PI-006`. | single |
| command-dispatch | PI-007 | [Flat prompt discovery](command-dispatch/flat-prompt-discovery.md) | The 36 generated flat `.pi/prompts/*.md` files and checks a real Pi startup for prompt-file and extension-load errors for `PI-007`. | single |
| command-dispatch | PI-008 | [Argument substitution](command-dispatch/argument-substitution.md) | The static `$ARGUMENTS` substitution token in a generated Pi prompt and isolates the provider-dependent multi-argument dispatch sub-check for `PI-008`. | single |
| agent-bridge | PI-010 | [Project agent override](agent-bridge/project-agent-override.md) | Pi's project-over-global agent precedence and skips the live collision test that would write the real global agent directory for `PI-010`. | single |
| mcp-host-integration | PI-011 | [Stdio MCP transport discovery](mcp-host-integration/stdio-mcp-transport-discovery.md) | A pinned raw transcript exists for the native stdio MCP connection, else a documented SKIP. | single |
| mcp-host-integration | PI-012 | [Streamable HTTP positive control](mcp-host-integration/streamable-http-positive-control.md) | The documented remote `streamable-http` shape separately from stdio evidence, SKIP until a pinned live HTTP handshake exists. | single |
| mcp-host-integration | PI-013 | [Project/global MCP precedence](mcp-host-integration/project-global-mcp-precedence.md) | The project-over-global MCP precedence and skips the live collision test that would write the real global MCP config for `PI-013`. | single |
| hook-extension-layer | PI-014 | [Extension auto-discovery](hook-extension-layer/extension-auto-discovery.md) | The project-local `.pi/extensions/*.ts` auto-discovery without a settings entry for `PI-014`. | single |
| hook-extension-layer | PI-015 | [Lifecycle event registration](hook-extension-layer/lifecycle-event-registration.md) | The real Pi extension event set and accepted registration for the bridged `tool_call`, `tool_result` and `input` handlers for `PI-015`. | single |
| hook-extension-layer | PI-016 | [Fail-open guard discipline](hook-extension-layer/fail-open-guard-discipline.md) | The implemented fail-open guard behavior against the originally planned fail-closed wording for `PI-016`. | single |
| hook-extension-layer | PI-020 | [Session-lifecycle bridges](hook-extension-layer/session-lifecycle-bridges.md) | The four session-lifecycle bridges (session_start, session_compact, input) firing against a real authenticated provider for `PI-020`. | single |
| hook-extension-layer | PI-023 | [Session-lifecycle bridges across compaction](hook-extension-layer/session-lifecycle-bridges-conversation.md) | Pi session context recovery after compaction for `PI-023`. It checks the compact hook record and a later marker recall. | conversation |
| model-dispatch | PI-017 | [Supported-model allowlist smoke](model-dispatch/supported-model-allowlist-smoke.md) | The real Pi-supported model allowlist and that no default model exists for `PI-017`. | single |
| model-dispatch | PI-018 | [Provider and settings merge](model-dispatch/provider-settings-merge.md) | The provider configuration surface against Pi settings merge semantics for `PI-018`. | single |
| prompt-quality | PI-019 | [CLEAR prompt-quality card](prompt-quality/clear-prompt-quality-card.md) | This documentation-presence scenario confirms the Pi prompt-quality card delegates to the canonical CLEAR framework and adds Pi dispatch mechanics for `PI-019`. | single |
| goal-hook | PI-021 | [Session-isolated goal hook and native command](goal-hook/goal-hook.md) | Validates Pi native session binding, two-session isolation, lifecycle injection, legacy migration, and disabled fallback. | single |
| goal-hook | PI-024 | [Goal hook across a later turn and restart](goal-hook/goal-hook-conversation.md) | Pi's session goal steers a later task and remains active after restart for `PI-024`. | conversation |
| git-preflight-advisory | PI-022 | [Git preflight advisory delivery](git-preflight-advisory/git-preflight-advisory.md) | The sk-git preflight advisory delivery across Pi's paired tool_call and tool_result events for `PI-022`. | single |
| stress | cli-pi-EC-001 | [EC-001 -- cli-pi authentication failure](stress/auth-failure.md) | Hermetic operator check for cli-pi:EC-001: retains cli-pi authentication diagnostics in bounded lineage output. | single |
| stress | cli-pi-EC-002 | [EC-002 -- cli-pi model or balance failure](stress/model-or-balance.md) | Hermetic operator check for cli-pi:EC-002: retains cli-pi model-or-balance diagnostics in bounded lineage output. | single |
| stress | cli-pi-EC-003 | [EC-003 -- cli-pi rate limit](stress/rate-limit.md) | Hermetic operator check for cli-pi:EC-003: retains cli-pi rate-limit diagnostics without retry delay. | single |
| stress | cli-pi-EC-004 | [EC-004 -- cli-pi timeout](stress/timeout.md) | Hermetic operator check for cli-pi:EC-004: times out and terminates the captured cli-pi process. | single |
| stress | cli-pi-EC-005 | [EC-005 -- cli-pi stdin closure](stress/stdin-hang.md) | Hermetic operator check for cli-pi:EC-005: closes stdin for the headless cli-pi process. | single |
| stress | cli-pi-EC-006 | [EC-006 -- cli-pi child spec gate](stress/child-spec-gate.md) | Hermetic operator check for cli-pi:EC-006: passes child gate variables through the full cli-pi runtime. | single |
| stress | cli-pi-EC-007 | [EC-007 -- cli-pi sandbox or permission](stress/sandbox-permission.md) | Hermetic operator check for cli-pi:EC-007: forwards the asserted cli-pi sandbox and permission flags. | single |
| stress | cli-pi-EC-008 | [EC-008 -- cli-pi missing transport](stress/transport-missing.md) | Hermetic operator check for cli-pi:EC-008: fails before cli-pi execution when its transport is unavailable. | single |
| stress | cli-pi-EC-009 | [EC-009 -- cli-pi budget rejection](stress/budget-rejection.md) | Hermetic operator check for cli-pi:EC-009: rejects an over-budget cli-pi lineage before process spawn. | single |
| stress | cli-pi-EC-010 | [EC-010 -- cli-pi partial lineage death](stress/partial-lineage-death.md) | Hermetic operator check for cli-pi:EC-010: reports a signal-killed cli-pi lineage as failed. | single |
| stress | cli-pi-EC-011 | [EC-011 -- cli-pi orphan cleanup](stress/orphan-cleanup.md) | Hermetic operator check for cli-pi:EC-011: terminates the captured detached cli-pi process group after timeout. | single |
| stress | cli-pi-EC-012 | [EC-012 -- cli-pi worktree collision](stress/worktree-collision.md) | Hermetic operator check for cli-pi:EC-012: runs cli-pi from each isolated worktree cwd. | single |
| stress | cli-pi-EC-013 | [EC-013 -- cli-pi node modules integrity](stress/node-modules-integrity.md) | Hermetic operator check for cli-pi:EC-013: preserves independent worktree node_modules boundaries during cli-pi dispatch. | single |
| stress | cli-pi-EC-014 | [EC-014 -- cli-pi self invocation](stress/self-invocation.md) | Hermetic operator check for cli-pi:EC-014: blocks recursive cli-pi fan-out before process spawn. | single |

Scenarios: 37 across 11 categories. Next free ID: PI-025.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator running outside Pi.
2. The orchestrator reads the `cli-pi` routing and guard contract, selects print, JSON, or RPC deliberately, and constructs a bounded prompt.
3. The operator captures the exact command, stdout, stderr, exit code, changed-file state, and any provider or trust blocker.
4. The scenario passes only when its stated observable signals are present and the user-visible outcome is useful. A named blocker produces SKIP, not an assumed success.

### Command notation

- Pi dispatches are written as `pi --offline --approve -p "<prompt>" </dev/null` unless the scenario explicitly selects JSON or RPC.
- Availability checks are written as `bash: command -v pi`.
- Config isolation is written as `PI_CODING_AGENT_DIR=<temporary-dir> pi ...`; the temporary directory must not be the operator's real home.
- File capture is written as `> /private/tmp/<file>` or a named isolated fixture directory.
- `->` separates sequential steps in a command-sequence cell.
- `find ... | wc -l` counts are captured as output, not inferred from directory listings.
- JSONL scenarios must parse one event per line and retain stderr separately.
- A command that reaches a provider error is not a successful model dispatch; classify the relevant model-turn check as SKIP when the missing credential is the named blocker.

### Run order

- Reserve one coordinator on the calling AI side; do not nest Pi coordinators.
- Run read-only inventory and static checks in parallel when they do not share mutable config.
- Serialize commands that load project extensions or MCP packages because startup state and external subprocesses overlap.
- Pre-assign `PI-NNN` IDs and their exact scenario files before a wave starts.
- Use an isolated temporary config directory for every live probe that might create Pi locks or trust state.
- After each wave, retain the transcript, output files, exit code, and blocker classification before starting the next wave.
- Never use a provider-backed result from one scenario as evidence for a different scenario's prompt or model contract.
- Wave 1, parallel-safe static and filesystem checks: `PI-001`, `PI-003`, `PI-004`, `PI-005`, `PI-006`, `PI-008`, `PI-010`, `PI-013`, `PI-017`, `PI-018`, `PI-019`
- Wave 2, isolated Pi startup and extension/package loading: `PI-007`, `PI-014`, `PI-015`, `PI-021`
- Wave 3, cite-only MCP evidence: `PI-011`, `PI-012`
- Wave 4, guarded negative and precedence checks: `PI-002`, `PI-016`
- Wave 5, authenticated live traces (probe fixture for `PI-020`; isolated scratch projects for `PI-023` and `PI-024`): `PI-020`, `PI-023`, `PI-024`
- Wave 6, paired-event advisory delivery in a disposable Pi layout: `PI-022`

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL`, or `SKIP`
> outcome and reason are recorded into
> `cli-pi/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

## Rules

### Preconditions

1. The working directory is the repository root and contains `.git/`.
2. Pi is installed and available: `command -v pi` returns a path and `pi --version` returns a non-empty current runtime version.
3. The operator has a safe Pi config directory. Do not write the real `~/.pi/agent/` directory; use the documented `PI_CODING_AGENT_DIR` override pointing at an isolated temporary directory when a live command needs config state.
4. Successful provider-backed turns require provider credentials. If the output says `No API key found for the selected model`, any sub-check requiring a model turn is SKIP with that exact blocker; startup, static, and local package checks may still pass.
5. The run is not inside a fan-out lineage and `cli-pi` is not already in the dispatch stack; the shared runtime refuses both. The active runtime may itself be Pi.
6. The `cli-pi` skill references and assets exist under `.skilled/skills/system-cli-orchestration/cli-pi/{references,assets}/`.
7. The current project-local fixtures exist before execution: `.pi/settings.json`, `.pi/prompts/`, `.pi/agents/`, `.pi/extensions/`, and `.pi/mcp.json`.
8. Do not install a new package during routine playbook execution. Package scenarios validate the current project settings as observed; optional MCP-host checks SKIP when `pi-mcp-extension` is not installed or approved.
9. Do not write into the operator's real global Pi config or agent directory. Project/global precedence scenarios are documentation-grounded and SKIP any live collision test that would cross that boundary.

### Evidence

- The realistic user request and the exact Pi prompt
- The complete command sequence, including `PI_CODING_AGENT_DIR` isolation when used
- Pi stdout and stderr, captured together when the command is short and separately when event parsing requires it
- Exit code recorded alongside output content; exit code alone is never proof of model execution
- Relevant file snapshots, counts, diffs, and package or extension names
- Provider, trust, or global-config blockers named exactly where they occur
- The final user-visible outcome and a PASS, FAIL, or SKIP verdict
- For JSON or RPC scenarios, the parsed event or protocol evidence rather than a guessed final response
- For cite-only scenarios, the exact existing implementation evidence and the reason no second live run was needed

### Review

For each scenario, check:

1. Preconditions and isolation boundaries were satisfied.
2. The exact prompt and command sequence were used.
3. Expected output, file, event, or configuration signals are present.
4. Exit code is recorded as supporting evidence, never as the sole success signal.
5. The verdict rationale is explicit and reproducible.

Scenario verdict:
- `PASS`: every acceptance check in the scenario's declared scope is true.
- `FAIL`: an expected behavior is contradicted, a required command fails for a reason within the scenario's scope, or the evidence is incomplete without a valid blocker.
- `SKIP`: a specific named blocker prevents the declared check, such as missing provider credentials or the real-global-config safety boundary.

Feature verdict:
- `PASS`: all mapped scenarios are PASS, or a documented SKIP is outside the feature's executable core.
- `FAIL`: any mapped scenario has an unexplained FAIL.

Keep global verdict logic, isolation policy, and wave planning here. Keep exact prompts, command transcripts, feature-specific caveats, and scenario verdicts in the matching scenario files.

## Release

Release is `READY` only when:

1. No scenario has an unresolved FAIL.
2. The critical baseline scenarios `PI-001`, `PI-002`, `PI-007`, `PI-011`, `PI-014`, and `PI-017` have evidence or a still-valid named blocker.
3. Coverage is complete: every root-index ID maps to exactly one scenario file.
4. Every SKIP carries a specific blocker and a safe re-run condition.
5. The root document and all scenario files pass the required document and link checks.

## Category notes

### Agent bridge

The community subagent bridge that consumed the project agent mirrors is gone, so nothing here validates a delegation package any more.

### Current execution boundaries

Provider-backed model turns remain an explicit boundary when credentials are absent. Goal isolation does not depend on that boundary: `/goal-pi` is a registered extension command, and the A/B lifecycle matrix runs against fake native contexts plus explicit-load command canaries. Operators must still isolate `PI_CODING_AGENT_DIR`, session directories, and `OPENCODE_GOAL_STATE_DIR` for live probes.

### MCP host integration

This category uses the existing captured MCP evidence for native stdio connection, lazy connected-only behavior, and the project/global precedence boundary.

### Stress matrix

Every stress cell runs as a fully automated Vitest check with no live external Pi process; there is no operator-facing prompt beyond the run-this-test instruction.

## Automated test cross-reference

The `cli-pi` skill is an orchestrator wrapper around the Pi binary and community packages; the manual playbook remains the operator-visible validation surface for dispatch behavior.

| Test Surface | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-cli-orchestration/cli-pi/SKILL.md` | Provider preflight, headless modes, and hard rules |
| `.skilled/skills/system-cli-orchestration/cli-pi/ROUTER.md` | Machine router: intent map, resource map, loading levels | `PI-001`, `PI-002`, `PI-003`, `PI-017`, `PI-018` |
| `.skilled/skills/system-cli-orchestration/cli-pi/references/cli-reference.md` | Confirmed flags, config-dir override, JSON/RPC distinctions, and output-first failure handling | `PI-001`, `PI-002`, `PI-017` |
| `.skilled/skills/system-spec-kit/runtime/cli/pi/sync-prompts-pi.cjs` | Flat prompt generation and drift checking | `PI-007`, `PI-008` |
| `.skilled/skills/system-spec-kit/runtime/cli/pi/sync-agents-pi.cjs` | Project agent translation and sync checking | `PI-010` |
| `.pi/extensions/*.ts` and the installed Pi extension declarations | Extension factories, event registration, guard-core, session-lifecycle bridge behavior, and paired advisory delivery | `PI-014`, `PI-015`, `PI-016`, `PI-020`, `PI-022` |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Pi model allowlist and the refusal of a missing model | `PI-017` |
| `.skilled/hooks/goal/pi/goal-pi.test.mjs` | Native command, A/B lifecycle, resume/new-id, turn-end isolation, and missing-identity contracts | `PI-021` |
| `.skilled/hooks/goal/lib/goal-core.test.cjs` | Session-scoped state, legacy quarantine, rendering, and hardening | `PI-021` |
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Root markdown structure validation | This root playbook |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/cli-pi.vitest.ts` | Hermetic fan-out, lineage, timeout, and transport stress cells for the `cli-pi` adapter | `cli-pi-EC-001` .. `cli-pi-EC-014` |

There is no substitute automated test for a provider-backed Pi model turn, recursive skill enumeration, trust persistence, or a real global/project collision test. Goal binding separately requires an explicit-load native command canary and the automated lifecycle matrix.
