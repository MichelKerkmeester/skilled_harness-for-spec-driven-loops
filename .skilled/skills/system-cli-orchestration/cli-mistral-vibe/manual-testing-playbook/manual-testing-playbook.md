---
title: "cli-mistral-vibe: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, evidence rules, orchestration guidance and per-scenario validation files for the cli-mistral-vibe skill."
version: 1.0.21.0
---

# cli-mistral-vibe: Manual Testing Playbook

> **EXECUTION POLICY**: Live Vibe scenarios use the real `vibe` binary and never a mock. The CLI adapter stress matrix runs checked-in Vitest cells against shims and fixtures; those cells do not start `vibe` or contact a provider. A scenario that already holds a saved capture cites and records that basis. The only allowed verdicts are `PASS`, `FAIL` and `SKIP`. A `SKIP` names a specific blocker and a re-run condition.

> **RECURSION BOUNDS**: A Vibe dispatch is refused inside a Vibe child, by the self-invocation refusal in [SKILL.md](../SKILL.md), which reads `VIBE_SESSION=1`, and inside a fan-out lineage. The fan-out scenario needs a runtime that carries the `cli-mistral-vibe` executor kind. The executor kind is experimental, and a lineage runs with `--auto-approve` and without confinement; the runner renders the repository's guard hooks into its home.

This document is the operator directory and package-level validation contract for the `cli-mistral-vibe` skill. The root document owns shared policy and the directory index. Each scenario file owns one scenario's full execution truth.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cli-invocation | VIB-CLI-001 | [First-turn print-mode run](cli-invocation/first-turn-print-mode.md) | A keyed Vibe print-mode turn on the deepseek-flash alias finishes and writes an export.json outcome record with exit_code 0 and outcome finished. | single |
| model-dispatch | VIB-MOD-001 | [Keyed roster alias dispatch](model-dispatch/keyed-roster-alias-dispatch.md) | A keyed Vibe lineage on the deepseek-flash alias resolves the roster row, finishes, and records exit_code 0 with outcome finished. | single |
| hard-rules | VIB-HR-001 | [Dispatch rule-check suite](hard-rules/dispatch-rule-check-suite.md) | The dispatch rule-check suite passes and that every Vibe hard rule refuses its own violation through the shared evaluator. | single |
| hard-rules | VIB-HR-002 | [Hard-rule sidecar integrity](hard-rules/hard-rule-sidecar-integrity.md) | The Vibe hard-rule sidecar parses and still carries the eight fail-closed rule ids at error severity. | single |
| guards | VIB-GRD-001 | [Repo-guards spec-gate suite](guards/spec-gate-suite.md) | The Vibe repo-guards spec-gate suite denies an interactive write until the spec-folder question is answered and never denies a child dispatch. | single |
| mirrors | VIB-MIR-001 | [Sync generator checks](mirrors/sync-generator-checks.md) | The three generated .vibe mirrors report in sync through their --check mode without writing to the tree. | single |
| goal-hook | VIB-GOAL-001 | [Goal hook suite](goal-hook/goal-hook-suite.md) | The Vibe goal-hook suite passes for a bound packet, no packet and malformed input, and that the hook fails open. | single |
| goal-hook | VIB-GOAL-002 | [First-turn goal injection](goal-hook/first-turn-goal-injection.md) | The single session_start hook is registered and that a bound first turn received the packet's goal slice in the session journal. | single |
| fanout | VIB-FAN-001 | [CLI adapter stress cells](fanout/adapter-stress-cells.md) | cli-mistral-vibe adapter stress cells pass the hermetic manifest, command, timeout, stdin, gate and export contracts, skipping only the live probe. | single |
| hub-routing | VIB-ROUTE-001 | [Front-door compiled decision](hub-routing/front-door-compiled-decision.md) | The compiled-routing front door serves the cli-mistral-vibe decision for a Vibe prompt only if the snapshot identity matches the activation manifest. | single |
| hub-routing | VIB-ROUTE-002 | [Compiled decision and router row](hub-routing/compiled-decision-and-router-row.md) | The compiled engine and the hub router both name cli-mistral-vibe for the prompt 'delegate to vibe'. | single |
| hook-scenarios | VIB-HK-001 | [Spec gate classify opens the gate for an unbound write request](hook-scenarios/spec-gate-classify.md) | The Vibe spec-gate-classify pre_agent hook records an open gate state file for an operator request that would mutate a file with no bound spec packet. | conversation |
| hook-scenarios | VIB-HK-002 | [Strict spec gate refuses the first write while the gate is open](hook-scenarios/spec-gate-deny.md) | The Vibe spec-gate strict pre_tool hook refuses the first write of a session whose gate was opened by the classify pass. | conversation |
| hook-scenarios | VIB-HK-003 | [Turn-start advisor adds the skill advisor brief once](hook-scenarios/turn-start-advisor.md) | The Vibe turn-start pre_agent hook injects the skill advisor brief on the first turn and delivers nothing for an identical repeat message. | conversation |
| hook-scenarios | VIB-HK-004 | [Turn-start delivers the turn-end completion advisory once](hook-scenarios/turn-start-completion-advisory.md) | A Vibe turn that ends on a completion claim records an advisory file at turn end and that the next turn start injects it once and consumes it. | conversation |
| hook-scenarios | VIB-HK-005 | [Turn start raises the save nudge for a captured answer](hook-scenarios/turn-start-save-nudge.md) | The Vibe turn-start composer raises the decision-capture save nudge once, at the turn start after an operator answer is captured. | conversation |
| hook-scenarios | VIB-HK-006 | [Turn start re-injects the goal slice after a compaction](hook-scenarios/turn-start-compaction-reinjection.md) | The Vibe turn-start compaction part re-injects the bound packet's goal slice at the first turn start after a manual compaction. | conversation |
| hook-scenarios | VIB-HK-007 | [A mid-turn compaction re-injects at the next tool call](hook-scenarios/compaction-post-tool.md) | The Vibe compaction-post-tool binding re-injects the compaction context at the tool call that follows an automatic compaction inside one turn. | conversation |
| hook-scenarios | VIB-HK-008 | [Turn end sends a prose option menu back once](hook-scenarios/turn-end-ask-surface.md) | The Vibe turn-end composer sends a reply that closes on a prose option menu back through one ask-surface retry naming ask_user_question. | conversation |
| hook-scenarios | VIB-HK-009 | [Turn-end leaves a completion advisory and never blocks](hook-scenarios/turn-end-completion.md) | A Vibe turn that ends on a completion claim with no recorded evidence leaves one pending advisory and still ends on a post_agent accept. | conversation |
| hook-scenarios | VIB-HK-010 | [Env secret guard refuses a dotenv read](hook-scenarios/env-secret-guard.md) | The Vibe env-secret-guard pre_tool hook refuses a request to read the project's dotenv file. | conversation |
| hook-scenarios | VIB-HK-011 | [Dispatch preflight refuses a dispatch that breaks a hard rule](hook-scenarios/dispatch-preflight.md) | The Vibe dispatch-preflight pre_tool hook refuses a shell dispatch whose command text breaks a cli-mistral-vibe hard rule. | conversation |
| hook-scenarios | VIB-HK-012 | [Overlay guard refuses a write an overlay owns](hook-scenarios/overlay-guard.md) | The Vibe overlay-guard hook refuses writes to files a vendored overlay owns, names the overlay file to edit instead, and leaves the live file intact. | conversation |
| hook-scenarios | VIB-HK-013 | [MCP route guard refuses a native call with a Code Mode manual](hook-scenarios/mcp-route-guard.md) | The Vibe mcp-route-guard pre_tool hook refuses a native MCP call whose family has a Code Mode manual registered. | conversation |
| hook-scenarios | VIB-HK-014 | [Git message gate refuses a bad commit message](hook-scenarios/git-message-gate.md) | The Vibe git-message-gate pre_tool hook refuses a commit whose message breaks the sk-git template. | conversation |
| hook-scenarios | VIB-HK-015 | [Deep-loop guard refuses a dispatch whose mode disagrees with the registry](hook-scenarios/deep-loop-guard.md) | The Vibe deep-loop-guard pre_tool hook refuses an agents_spawn whose prompt declares a workflow mode the mode registry does not give the target agent. | conversation |
| hook-scenarios | VIB-HK-016 | [Post-edit quality returns a comment-hygiene finding in the tool result](hook-scenarios/post-edit-quality.md) | The Vibe post-edit-quality post_tool hook appends the comment-hygiene finding for an edited source file to the tool result the model reads. | conversation |
| hook-scenarios | VIB-HK-017 | [Dist freshness warns when an edit leaves a watched package's build behind](hook-scenarios/dist-freshness-edit.md) | The dist-freshness-edit post_tool hook appends a STALE DIST WARNING when an edit lands in a watched package source with an older build entry. | conversation |
| hook-scenarios | VIB-HK-018 | [Dist freshness warns when a spec validation command trusts a stale build](hook-scenarios/dist-freshness-shell.md) | The dist-freshness-shell post_tool hook appends a STALE DIST WARNING to a bash result when a spec validation finds watched builds stale. | conversation |
| hook-scenarios | VIB-HK-020 | [An answered question becomes one decision record](hook-scenarios/decision-capture-ask.md) | The Vibe decision-capture post_tool hook turns one answered ask_user_question call into one queue record keyed on the tool call id. | conversation |
| hook-scenarios | VIB-HK-021 | [Session cleanup writes its log line when the session closes](hook-scenarios/session-cleanup-end.md) | Closing a Vibe session runs the session-cleanup-end session_end hook, which writes the cleanup script's log line. | conversation |
| hook-scenarios | VIB-HK-022 | [Rendered home hooks bind every repository hook](hook-scenarios/render-home-hooks.md) | A Vibe session started from a rendered home hooks file binds every entry of the repository's .vibe/hooks.toml. | conversation |
| hook-scenarios | VIB-HK-023 | [A request that needs a repository skill loads it from the .vibe/skills mirror](hook-scenarios/skills-mirror.md) | A Vibe session loads a repository skill from the .vibe/skills mirror installed in the disposable home's skills directory. | conversation |
| hook-scenarios | VIB-HK-024 | [A request that needs a repository agent spawns it from the .vibe/agents mirror](hook-scenarios/agents-mirror.md) | A Vibe session spawns a repository subagent from the .vibe/agents mirror installed in the disposable home's agents directory. | conversation |
| hook-scenarios | VIB-HK-025 | [A mirrored prompt from .vibe/prompts runs by name](hook-scenarios/prompts-mirror.md) | A mirrored prompt from .vibe/prompts runs by name as a live Vibe session's system prompt and that the session acts on its content. | conversation |
| hook-scenarios | VIB-HK-026 | [The manual relaunch tier hands off and a fresh session claims it](hook-scenarios/relaunch-manual-tier.md) | A sender prepares a handoff note, the operator ends the session, and a fresh Vibe session started from the printed claim seed claims the note. | conversation |
| hook-scenarios | VIB-HK-027 | [The automatic relaunch tier nudges, ends and relaunches a Vibe session](hook-scenarios/relaunch-automatic-tier.md) | A session past its threshold writes a handoff note, the turn end arms the record, the killer ends Vibe and the wrapper relaunches on the claim seed. | conversation |
| hook-scenarios | VIB-HK-028 | [The model loads the skill the turn-start advisor brief names](hook-scenarios/turn-start-advisor-uptake.md) | A Vibe session acts on the skill advisor brief: a request naming no skill gets a brief naming one, and the model loads the skill with its skill tool. | conversation |
| hook-scenarios | VIB-HK-029 | [A background shell command meets the same guards as a foreground one](hook-scenarios/process-start-shell-guard.md) | A command the model starts through Vibe's background process tool reaches the shell guards as a shell call: env-secret-guard refuses a dotenv read. | conversation |
| hook-scenarios | VIB-HK-030 | [A command typed into a running background shell meets the shell guards](hook-scenarios/process-write-shell-guard.md) | Text typed into a background shell with Vibe's process write tool reaches shell guards as a command: env-secret-guard refuses a dotenv read. | conversation |
| stress | cli-mistral-vibe-EC-001 | [EC-001 -- cli-mistral-vibe authentication failure](stress/auth-failure.md) | Hermetic operator check for cli-mistral-vibe:EC-001: retains cli-mistral-vibe authentication diagnostics in bounded lineage output. | single |
| stress | cli-mistral-vibe-EC-002 | [EC-002 -- cli-mistral-vibe model or balance failure](stress/model-or-balance.md) | Hermetic operator check for cli-mistral-vibe:EC-002: retains cli-mistral-vibe model-or-balance diagnostics in bounded lineage output. | single |
| stress | cli-mistral-vibe-EC-003 | [EC-003 -- cli-mistral-vibe rate limit](stress/rate-limit.md) | Hermetic operator check for cli-mistral-vibe:EC-003: retains cli-mistral-vibe rate-limit diagnostics without retry delay. | single |
| stress | cli-mistral-vibe-EC-004 | [EC-004 -- cli-mistral-vibe timeout](stress/timeout.md) | Hermetic operator check for cli-mistral-vibe:EC-004: times out and terminates the captured cli-mistral-vibe process. | single |
| stress | cli-mistral-vibe-EC-005 | [EC-005 -- cli-mistral-vibe stdin hang](stress/stdin-hang.md) | Hermetic operator check for cli-mistral-vibe:EC-005: closes stdin for the headless cli-mistral-vibe process. | single |
| stress | cli-mistral-vibe-EC-006 | [EC-006 -- cli-mistral-vibe child spec gate](stress/child-spec-gate.md) | Hermetic operator check for cli-mistral-vibe:EC-006: passes child gate variables through the full cli-mistral-vibe runtime. | single |
| stress | cli-mistral-vibe-EC-007 | [EC-007 -- cli-mistral-vibe sandbox permission](stress/sandbox-permission.md) | Hermetic operator check for cli-mistral-vibe:EC-007: forwards the asserted cli-mistral-vibe sandbox and permission flags. | single |
| stress | cli-mistral-vibe-EC-008 | [EC-008 -- cli-mistral-vibe missing transport](stress/transport-missing.md) | Hermetic operator check for cli-mistral-vibe:EC-008: fails before cli-mistral-vibe execution when its transport is unavailable. | single |
| stress | cli-mistral-vibe-EC-009 | [EC-009 -- cli-mistral-vibe budget rejection](stress/budget-rejection.md) | Hermetic operator check for cli-mistral-vibe:EC-009: rejects an over-budget cli-mistral-vibe lineage before process spawn. | single |
| stress | cli-mistral-vibe-EC-010 | [EC-010 -- cli-mistral-vibe partial lineage death](stress/partial-lineage-death.md) | Hermetic operator check for cli-mistral-vibe:EC-010: reports a signal-killed cli-mistral-vibe lineage as failed. | single |
| stress | cli-mistral-vibe-EC-011 | [EC-011 -- cli-mistral-vibe orphan cleanup](stress/orphan-cleanup.md) | Hermetic operator check for cli-mistral-vibe:EC-011: terminates the captured detached cli-mistral-vibe process group after timeout. | single |
| stress | cli-mistral-vibe-EC-012 | [EC-012 -- cli-mistral-vibe worktree collision](stress/worktree-collision.md) | Hermetic operator check for cli-mistral-vibe:EC-012: runs cli-mistral-vibe from each isolated worktree cwd. | single |
| stress | cli-mistral-vibe-EC-013 | [EC-013 -- cli-mistral-vibe node modules integrity](stress/node-modules-integrity.md) | Hermetic operator check for cli-mistral-vibe:EC-013: preserves independent worktree node_modules boundaries during cli-mistral-vibe dispatch. | single |
| stress | cli-mistral-vibe-EC-014 | [EC-014 -- cli-mistral-vibe self invocation](stress/self-invocation.md) | Hermetic operator check for cli-mistral-vibe:EC-014: blocks recursive cli-mistral-vibe fan-out before process spawn. | single |

Scenarios: 54 across 10 categories. Next free ID: CLI-001.
<!-- playbook-index:end -->

## How to run

1. A realistic user request reaches an orchestrator that has decided to use Mistral Vibe for one bounded task.
2. The orchestrator reads the dispatch shape, picks one roster alias, composes the prompt with the persona inlined and keeps the run outside the checkout.
3. The operator captures the exact command, the scratch folder, the disposable home, stdout, stderr and the exit code separately.
4. The scenario passes only when its stated signals appear and the user-visible outcome is useful. A named blocker produces `SKIP`, never an assumed success.

Command notation: A Vibe dispatch is written as `vibe -p TEXT ... </dev/null`. Config isolation is written as `VIBE_HOME="$RUN_DIR/.vibe-home" vibe ...`. Shell checks are written as `bash: <command>`. Runtime requests are written as `agent: <instruction>`. `->` separates sequential steps. `export.json` is read as one object. The verdict is the pair `exit_code` plus `outcome`. An exit code is supporting evidence. It never replaces the `export.json` pair.

### Run order

Reserve one coordinator on the calling side and do not nest Vibe coordinators. Run static, mirror and guard-suite checks in parallel when they share no mutable state. Live Vibe commands may run concurrently: each run gets its own fresh `VIBE_HOME`. Pre-assign scenario IDs and their exact files before a wave starts. Use a fresh scratch folder and a fresh `VIBE_HOME` for every live Vibe command. Retain the transcript, `export.json`, stderr and exit code after every wave.

Wave 1, static suites: `VIB-HR-001`, `VIB-HR-002`, `VIB-GRD-001`, `VIB-MIR-001`, `VIB-GOAL-001`, `VIB-FAN-001`. Wave 2, cite-only keyed evidence: `VIB-CLI-001`, `VIB-MOD-001`, `VIB-GOAL-002`. Wave 3, routing: `VIB-ROUTE-001`, `VIB-ROUTE-002`. Wave 4, live hook conversations: `VIB-HK-001` to `VIB-HK-030`, one runner process at a time.

## Rules

### Preconditions

1. The working directory is the repository root and contains `.git/`.
2. For any live Vibe step, `command -v vibe` returns a path and `vibe --version </dev/null` reports `vibe 3.2.4` or a later 3.2 patch.
3. Every live Vibe command runs from a scratch folder created by `mktemp -d`, never from the repository root.
4. Every live Vibe command sets `VIBE_HOME` to a disposable folder inside that scratch folder, on the same command line as the run.
5. The dispatch copies `$REPO/.vibe/config.toml` into that home before the run, so the roster row and `allowed_models` are present.
6. The shared macOS Keychain sign-in entry `ai.mistral.vibe.oidc` exists for the current OS user and is checked with `security find-generic-password -s ai.mistral.vibe.oidc` without printing the secret. Vibe runs keep a fresh `VIBE_HOME` and leave `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING`, `VIBE_CLI_OIDC_ENABLED` and `MISTRAL_API_KEY` unset. No token file is copied and no token value appears in a prompt, a command line or a file in the checkout. Concurrent runs share the one keychain sign-in safely.
7. The operator does not start Vibe from inside a Vibe child or a fan-out lineage.
8. A cite-only scenario names a recorded evidence path that exists on disk, and the operator reads the field from that file before citing it.
9. No scenario is destructive. Every live command runs in a scratch folder, and the only writes it may make stay inside that folder.

### Evidence

- The realistic user request and the exact Vibe prompt.
- The complete command sequence, including the scratch folder and the `VIBE_HOME` path.
- Vibe stdout, stderr and the exit code, kept in separate files.
- The `out/export.json` pair `exit_code` and `outcome`, with `stop_reason` and `error` when the run did not finish.
- `config.active_model` and the row it points at, so the alias is read from the record rather than inferred.
- For generator and test runs, the printed counts and the exit code.
- The cited evidence path when a scenario reads a saved capture instead of launching Vibe.
- The final user-visible outcome and a `PASS`, `FAIL` or `SKIP` verdict with a reason.

### Review

For each scenario, check: preconditions and isolation boundaries were satisfied; the exact prompt and command sequence were used; expected output, file, config or test signals are present; the exit code is recorded as supporting evidence, never as the sole success signal; the verdict rationale is explicit and reproducible. Never use a cited capture as evidence for a behavior it did not exercise, and never use a lineage result as evidence for the hard-rule-checked dispatch shape. A result recorded before the home hooks were rendered is not evidence that a guard or the goal slice ran. For hook scenarios, each turn's check reads a journal record or a file the hook wrote, never the reply text alone, because a Vibe deny leaves the session at exit 0. The gate must deny an unanswered interactive write and must never deny a child dispatch.

`PASS`: every acceptance check in the scenario's declared scope is true. `FAIL`: an expected behavior is contradicted, a required command fails for a reason inside the scenario's scope, or the evidence is incomplete without a valid blocker. `SKIP`: a specific named blocker prevents the declared check.

Feature verdict rules: `PASS` when all mapped scenarios are `PASS`, or a documented `SKIP` sits outside the feature's executable core. `FAIL` when any mapped scenario has an unexplained `FAIL`. `SKIP` when every mapped scenario is blocked by a named blocker.

Keep global verdict logic, isolation policy and wave planning here. Keep exact prompts, command transcripts, feature-specific caveats and scenario verdicts in the matching scenario files.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome, its reason and its evidence path are saved into `system-cli-orchestration/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. The mode carries no `manual-testing-playbook/z_benchmark/` of its own, so its runs land in the hub's report tree through `--reports`, and a run never edits the scenario files. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook --reports .skilled/skills/system-cli-orchestration/manual-testing-playbook/z_benchmark/reports --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`. The verdicts first recorded in the scenario files are in the `2026-11-14--` and `2026-11-15--manual-testing-playbook--recorded-results` run folders there.

## Release

A release passes only when: no scenario has an unresolved `FAIL`; the print-mode scenario `VIB-CLI-001`, the keyed alias scenario `VIB-MOD-001`, the hard-rule suite `VIB-HR-001` and the spec-gate suite `VIB-GRD-001` have evidence; the mirror suite `VIB-MIR-001`, the goal suite `VIB-GOAL-001`, the adapter stress file `VIB-FAN-001` and both routing scenarios `VIB-ROUTE-001` and `VIB-ROUTE-002` pass on the current tree; all operator IDs and all stress IDs map to exactly one scenario file; the root document and every scenario file pass the required document checks.

## Current execution boundaries

The print-mode contract is observed. The recorded first turn finished on `deepseek-flash` with `exit_code` `0` and `outcome` `finished`, and the same record carries the alias row with `thinking` `max`. That run passed `--prompt-file`, trusted the checkout root and ran from the root on purpose so the project hook would load, so it does not prove the scratch-cwd isolation; the hard-rule suite checks that shape statically.

The keyed lineage also finished on `deepseek-flash` with `exit_code` `0`, `outcome` `finished` and `steps` `50`. A lineage runs with `--auto-approve`, without confinement and without the repository's guard hooks, so its result applies to the lineage route and not to the hard-rule-checked dispatch shape. That run predates the rendered home hooks, so its journal holds no repository hook record. A later keyed scratch-cwd run with the rendered home file loaded the guards and the goal slice, and a child write went through.

The three generated mirrors are in sync at 11 agent profiles, 56 skill links and 45 prompt stubs. The dispatch rule-check suite passes 60 tests, the spec-gate suite passes 3, the goal-hook suite passes 3, and the adapter stress file passes 22 with the live probe skipped. The goal hook is registered once, and the recorded journal carries the packet's slice in a block tagged `vibe.hookContext: true`.

The routing front door serves the compiled decision for the `system-cli-orchestration` hub: `delegate to vibe` routes to `cli-mistral-vibe`, the activation manifest and the snapshot share policy hash `b3aa22f3...` at generation `5`, and the legacy hub router carries both the mode row and the keyword as the fallback.

The live verdict for each hook scenario, with the date, commit and model of the run, is kept in the verdict table at `specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/022-vibe-hook-playbook-and-live-scenarios/scratch/verdicts.md`. Each run's `result.json` records the model as `vibe_model`, read from the session's own metadata. A verdict holds only for the code it ran on, so rerun a scenario after any change to the hook it judges.

## Automated test cross-reference

| Test Surface | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | The eight Vibe hard rules, the documented dispatch line and the enforcement guards | `VIB-HR-001` |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/hard-rules.json` | The eight rule ids, messages and severities | `VIB-HR-002` |
| `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs` | The interactive deny and the two child exemptions | `VIB-GRD-001` |
| `.skilled/skills/system-spec-kit/runtime/cli/vibe/sync-agents-vibe.cjs` | Generated agent profiles, `--check` drift mode | `VIB-MIR-001` |
| `.skilled/skills/system-spec-kit/runtime/cli/vibe/sync-skills-vibe.cjs` | Generated skill links, `--check` drift mode | `VIB-MIR-001` |
| `.skilled/skills/system-spec-kit/runtime/cli/vibe/sync-prompts-vibe.cjs` | Generated prompt stubs, `--check` drift mode | `VIB-MIR-001` |
| `.skilled/hooks/goal/vibe/goal-vibe.test.mjs` | The bound, no-packet and malformed-input cases | `VIB-GOAL-001` |
| `.skilled/hooks/session-lifecycle/vibe/session-start.mjs` | The one `session_start` entry and its composed context | `VIB-GOAL-002` |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/cli-mistral-vibe.vitest.ts` | Fourteen manifest-indexed adapter cells plus the command and export contracts | `VIB-FAN-001`, `EC-001` to `EC-014` |
| `.skilled/bin/compiled-route.cjs` and `.skilled/bin/lib/compiled-routing/` | The front door, the serving gate and the compiled decision | `VIB-ROUTE-001`, `VIB-ROUTE-002` |
| `.skilled/skills/system-cli-orchestration/hub-router.json` and `mode-registry.json` | The legacy mode row, the keyword class and the mode registration | `VIB-ROUTE-002` |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md` | Dispatch shape, hard rules and success criteria | All scenarios |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs` | The `vibe` conversation adapter: launch, resume, compact, exit and the question box | `VIB-HK-001` to `VIB-HK-030` |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/sync-agents-vibe.test.mjs` | Generated agent profiles, including the subagent type Vibe needs to spawn one | `VIB-HK-024` |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | Five-section scenario contract, verdicts, index bijection | This root playbook |

No automated test covers a live keyed model turn or a live research lineage. Those stay manual or cited, and the recorded captures carry that part of the verdict.
