---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 1.6.7.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "warm-only hook fallback"
  - "cli fallback hooks"
  - "transport-down fail-open"
  - "opencode plugin cli bridge"
  - "debug-delegation scaffold generator"
  - "scaffold-debug-delegation.sh"
  - "generate debug-delegation"
  - "debug handoff document"
  - "failure trail scaffold"
  - "lane residue gate and cleanup"
  - "sweep-lane-residue.mjs"
  - "lane residue check"
  - "retired embedding route residue"
  - "lane cleanup"
  - "heavy-run queue"
  - "heavy-run status"
  - "one test suite at a time on this machine"
  - "machine-wide test lock"
  - "orphan mcp sweeper and launchagent template"
  - "orphan-mcp-sweeper.sh"
  - "sweep stale mcp processes"
  - "claude session cleanup"
  - "launchagent mcp template"
  - "sweep temp path orphans"
  - "orphan temp process cleanup"
  - "sweep swift test helpers"
  - "swift test helper orphan"
  - "swiftpm-testing-helper left running"
  - "orphan sweep stop-hook activation"
  - "session-cleanup no session pid branch"
  - "orphan-only MCP sweeper delegation"
  - "SPECKIT_STOP_HOOK_ORPHAN_SWEEP"
  - "stop hook reap ownerless daemon"
  - "setup native module health"
  - "native module rebuild"
  - "check-native-modules"
  - "node abi marker"
  - "check-prerequisites"
  - "daemon-backed skill-advisor CLI surface"
  - "skill-advisor cli"
  - "advisor_recommend warm-only cli"
  - "trusted mutation gate"
---

# Spec Kit: TOOLING AND SCRIPTS

## CLI hook fallbacks and plugin bridges

The Claude prompt hook gates casual prompts first, the CLI it calls owns daemon startup with a bounded cold start and a degraded local answer and the hook fails open without blocking the prompt.

A CLI nobody's runtime calls does not close the transport-down incident class, so every 028 CLI workstream shipped paired runtime integrations. Prompt-time hooks for Claude Code and OpenCode gained a shared CLI fallback helper per system: the hook runs the casual-prompt gate first and passes the rest to a CLI that owns daemon startup. For `advisor_recommend`, the CLI caps its daemon wait at 5 seconds only when the initial probe fails for a reason other than timeout. A timeout means a daemon accepted the connection and stayed silent, so the CLI waits for the caller's full timeout instead. If the daemon stays unavailable, the CLI falls back to its local Python scorer with a degraded answer. The hook fails open rather than blocking the prompt when its own budget ends first or the CLI fails.

OpenCode gained a plugin route with a CLI fallback in `system-skilled-advisor` that leaves the primary bridge path untouched. The bridge uses CLI/IPC transport only — zero in-process database imports, so the dual-writer hazard that forced the earlier revert cannot return.

The `spec-memory` and `code-index` halves of this integration were removed with their servers. `system-skilled-advisor` is the only system still behind this contract, and it is the one that powers Gate 2.

### How It Works

#### CLI fallback helpers per system

`skill-advisor-cli-fallback.ts` (system-skilled-advisor hooks) runs the CLI with `--no-warm-only --timeout-ms` (warm calls measured 117-198 ms) because the CLI is the only component that starts the daemon. It caps the `advisor_recommend` daemon wait at 5 seconds only when the initial probe fails for a reason other than timeout. A timeout means the daemon accepted the connection but stayed silent, so the CLI sets the daemon wait to the caller's full `timeoutMs`. By default, Claude passes its 2.5-second hook budget as `timeoutMs` and kills the CLI subprocess at that limit. When a silent-daemon probe consumes the budget, the CLI cannot reach its degraded local-scorer answer and the hook emits `Advisor: outage (fail_open)`.

#### Hook wiring

The Claude `user-prompt-submit.ts` advisor hook uses the skill-advisor helper and runs the casual-prompt gate first. `/help`, short acknowledgements such as `hello` and prompts below the length threshold return `skipped` with the status line `Advisor: prompt skipped.` and never reach the CLI. If the hook's own budget ends first or the CLI fails the hook fails open: it exits 0 and emits `Advisor: outage (fail_open); route by hand: node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"<request>"}' --format json` above the directives block. It never blocks the prompt. The one-shot native bridge (measured 824.8 ms) stays banned from the prompt path.

#### Allowlists and guidance

The Claude allowlist lives in local-only settings by decision, and `AGENTS.md` carries the transport-down fallback and maintenance-tool policy guidance.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/lib/skill-advisor-cli-fallback.ts` | Hook helper | Shared skill-advisor CLI fallback |
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Hook adapter | Claude advisor hook with CLI fallback |
| `.opencode/plugins/system-skilled-advisor.js` | OpenCode plugin | Advisor plugin with CLI fallback routing |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-advisor-cli-dual-client.vitest.ts` | Automated test | Dual-client MCP + CLI coverage for the advisor daemon |

## Debug-delegation scaffold generator

`scaffold-debug-delegation.sh` generates a structured `debug-delegation.md` from a failure trail, versions filenames on collision, and never auto-dispatches `@debug`.

scaffold-debug-delegation.sh generates a structured debug-delegation.md from a failure trail, versions filenames on collision, and never auto-dispatches @debug so the operator keeps explicit control of escalation.

The script is the structured-handoff half of the failure-threshold offer flow. After three or more task failures during `/speckit:implement` or `/speckit:complete`, the workflow YAML surfaces a y/n/skip prompt asking the operator whether they want a pre-filled debug handoff document. On opt-in, the operator runs the scaffold script, which writes a `debug-delegation.md` into the spec folder with a known schema. The operator then dispatches the Task tool to @debug themselves, using the scaffold as the structured handoff payload. The workflow never invokes @debug autonomously.

### How It Works

#### Core Behavior

The generator lives at `.skilled/skills/system-spec-kit/runtime/cli/spec/scaffold-debug-delegation.sh`. It accepts `--spec-folder`, `--task-id`, `--error-category`, `--error-message`, `--affected-files`, `--hypothesis`, and `--errors-json`, populates a five-section markdown body, and writes the file into the named spec folder.

The output file always carries five numbered H2 headings: `PROBLEM SUMMARY`, `ATTEMPTED FIXES`, `CONTEXT FOR SPECIALIST`, `RECOMMENDED NEXT STEPS`, and `HANDOFF CHECKLIST`. Each attempt row in `--errors-json` produces a corresponding approach/result entry under ATTEMPTED FIXES. The frontmatter includes a `_memory.continuity` block with `packet_pointer` set to the spec folder relative path and `last_updated_by: "scaffold-debug-delegation.sh"` so continuity reads can locate the handoff.

#### Edge Cases & Caveats

Filename versioning is collision-driven, not timestamp-driven. The first invocation produces `debug-delegation.md`. A second invocation in the same spec folder produces `debug-delegation-002.md`, the third produces `debug-delegation-003.md`, and so on. The original file is never overwritten so prior handoffs remain reviewable.

#### Async & Safety

The two workflow YAMLs that drive the offer flow are `speckit-implement.yaml` and `speckit-complete.yaml`. Each contains a `debug_delegation` or `debug_escalation` block whose action is to prompt the operator with `y / continue manually / skip` and never to call the Task tool with `subagent_type: "debug"`. Together with the bash-only scaffold script, this preserves the user-invoked-only contract for @debug while still giving repeat-failure flows a clean handoff path.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/scaffold-debug-delegation.sh` | Script | Generates the five-section debug-delegation markdown from failure-trail flags and JSON attempt rows, with collision-driven file versioning |
| `.skilled/commands/speckit/assets/speckit-implement.yaml` | Workflow asset | Carries the debug_delegation block that prompts the operator with y / continue manually / skip after the failure threshold |
| `.skilled/commands/speckit/assets/speckit-complete.yaml` | Workflow asset | Carries the debug_escalation block that prompts the operator without autonomous @debug dispatch |
| `.skilled/agents/debug.md` | Agent | Defines the Debug Context Handoff schema that the scaffold script writes against |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/debug-delegation-scaffold-generator.md` | Manual playbook | Playbook scenario DBG-SCAF-001 covering scaffold generation, versioned filenames, schema parity with the debug agent, and absence of autonomous routing |

### Related

- [Spec folder literal naming: AI-derived slugs](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-folder-literal-naming-ai-derived-slugs)

## Lane residue gate and cleanup

**Lane Residue Gate and Cleanup (sweep-lane-residue.mjs)**

sweep-lane-residue.mjs answers with an exit code whether anything of the skill advisor's retired embedding route is left, in the tracked repository or on this machine, and its apply mode removes what this checkout owns.

`sweep-lane-residue.mjs` answers with an exit code whether anything of the skill advisor's retired embedding route is left, in the tracked repository or on this machine, and its apply mode removes what this checkout owns.

Two callers depend on it. The blocking `lane-residue` job in `.github/workflows/advisory-checks.yml` runs its repo mode on every pull request and on pushes to `main` and `skilled/**`, and `/doctor:update apply` runs its machine and apply modes as the lane cleanup step after the advisor rebuild prompt. A machine with nothing left answers exit `0` and is not changed.

### How It Works

#### Repo Mode

`repo` lists every tracked file outside `specs/` that names the retired route: by content under two vocabularies, one of code identifiers and one of prose wording, by a lane word in its path, or as a tracked symlink into an embeddings folder. A file named by an exact-path row in `fixtures/lane-residue-allowlist.json` is reported without failing. A row exempts the whole file, so lane text added to an allowlisted file later is not caught. The loader refuses a folder or glob row, so a remnant that later lands beside an allowlisted file still fails. The trigger index and its three sidecar outputs always carry spec history, so they are read by structure instead, and each of their entries is live only when the path it stands for lies outside `specs/` and on no allowlist row. Any live hit exits `1`.

#### Machine and Apply Modes

`machine` reports what the route left on this machine: compiled output, installed model modules, vector objects in the advisor database and its backup copies, the model server process and its socket folder, the model cache inside each package folder, the pulled shared model, lane keys in dotenv files, and the first three of those checks again for every linked worktree. Its `askFirst` list holds the question apply would ask, so a caller without a terminal can ask it instead.

`apply` runs the same checks, deletes what this checkout owns without asking and asks before deleting the pulled shared model, on a terminal or through this run's own `--shared-model delete|keep` answer. It then reruns the checks and exits on that second result. Every delete is a fixed name under a resolved root, refused when it is a symlink or resolves outside that root, and a checkout that still holds a lane source gets no change. Exit `0` means nothing is left, `1` means remnants remain, and `2` means an invocation error or, in machine and apply mode, a check that could not run while nothing was found.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/sweep-lane-residue.mjs` | Script | Repo, machine and apply modes. |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/fixtures/lane-residue-allowlist.json` | Shared | Exact-path allowlist, one reason per row. |
| `.github/workflows/advisory-checks.yml` | Script | Blocking `lane-residue` job that runs repo mode. |
| `.skilled/commands/doctor/assets/doctor-update-apply.yaml` | Script | The `/doctor:update apply` step that runs machine and apply mode. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/sweep-lane-residue.vitest.ts` | Vitest | Vocabulary, allowlist, repo, machine and apply behavior. |
| `.skilled/commands/doctor/scripts/tests/lane-residue-gate.test.cjs` | Node test | Repo mode passes on this checkout and fails on a planted term. |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-update-apply.md` | Manual playbook | The cleanup report inside an update apply run. |

### Related

- [Markdown link integrity guard](feature-catalog-tooling-and-scripts-code-guards.md#markdown-link-integrity-guard) - another repository-wide guard that fails on what a deletion left behind
- [Orphan MCP sweeper and LaunchAgent template](#orphan-mcp-sweeper-and-launchagent-template) - operator cleanup for stale helper processes

## Heavy-run queue

Runs one test suite, build, benchmark or render at a time on a machine, in order of arrival across every session and repository.

Several sessions on one machine used to start full test suites at the same moment. The machine slowed down and time-limited tests failed on good code. `.skilled/bin/heavy-run` puts those commands in one queue, so they run one after the other.

When to run a suite at all is a separate rule. [Test timing](../../sk-code/shared/references/universal/evidence-and-proof.md) owns it.

### How It Works

#### One Slot For The Machine

`heavy-run run -- <command>` joins the queue and waits for the slot. Every session and repository of one user shares that slot, because the state sits in `~/.local/share/heavy-run` or in `HEAVY_RUN_STATE`. The command runs at low CPU priority in its own process group, and `heavy-run` returns its exit code. While it waits, it names the running command once a minute.

A nested call starts directly, so a script may use `heavy-run` inside another run. A GitHub Actions job also starts directly.

#### Limits

A run stops after 45 minutes, counted from the moment the command starts, and exits 124. `--limit <minutes>` changes that. `--never-stop` protects an install: no limit, stop signal or later run ever signals its command.

When a `heavy-run` is killed, its command keeps its turn. The next run waits for it and stops it only past its own limit.

#### Queue Control

`status` shows the running command, the queue and a pause. `pause [minutes]` holds new runs back for 60 minutes by default, and `resume` ends the pause. A running command continues during a pause.

#### The Optional Guard

The `heavy-run-guard` hook refuses a shell command that starts a full suite or build outside the queue. It is off until `SYSTEM_HEAVY_RUN_GUARD_ENABLED` is set. A script file that starts a suite stays out of its reach.

#### Limits Of The Platform

The script needs Python 3 and the `fcntl` module, which exists on macOS and Linux only.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/bin/heavy-run` | Script | Holds the queue, the limits and the leftover handling |
| `.skilled/hooks/cli-dispatch/lib/heavy-run-required.mjs` | Hook library | Names the suite or build a command would start outside the queue |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/bin/tests/heavy-run.test.cjs` | Automated test | Covers the queue order, the limits, a killed wrapper, never-stop commands, pause and nesting |
| `.skilled/hooks/cli-dispatch/lib/heavy-run-required.test.mjs` | Automated test | Covers refused and allowed commands |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/heavy-run-queue.md` | Manual playbook | Scenario 498, two runs that take turns |

## Orphan MCP sweeper and LaunchAgent template

Dry-run-first operator runbook and scripts for stale MCP helper cleanup, temporary dispatch artifact cleanup, temporary-path orphan reaping, Swift test helper sweeping and session cleanup.

This feature turns manual orphan MCP cleanup into a documented operator workflow. It gives humans and AI agents one place to find the dry-run command, preservation rules, log behavior, and the boundary between repo-reviewed automation and system-level launchd activation.

### How It Works

#### Core Behavior

`.skilled/scripts/orphan-mcp-sweeper.sh` scans the live process table for four classes of leftover work: stale MCP helper classes, stale `/tmp` dispatch artifacts, temp-path orphans, and Swift test helper orphans. It supports `--dry-run`, `--verbose`, `--log-path`, `ORPHAN_AGE_MIN_SEC`, `ORPHAN_TMP_AGE_HOURS`, `ORPHAN_TEMP_PROCESS_AGE_HOURS`, `ORPHAN_TEST_HELPER_AGE_MIN`, and `ORPHAN_SWEEPER_LOG_MAX_BYTES`.

A temp-path orphan is a process whose parent is pid 1, owned by the current user, not a zombie, at least `ORPHAN_TEMP_PROCESS_AGE_HOURS` old (default 6), whose command line points into the user temp directory, `/tmp/claude-<uid>/` or `~/worktrees/*/.scratch-*`. Apps macOS launches from AppTranslocation never match, because a quarantined app running out of the temp directory is a real app. The sweeper re-checks that shape immediately before each signal, and holding a TCP listener does not preserve such a process, so a leftover fixture `http.server` is reaped like any other temp-path orphan.

A Swift test helper orphan is Xcode's `swiftpm-testing-helper` whose parent is pid 1, owned by the current user, not a zombie and at least `ORPHAN_TEST_HELPER_AGE_MIN` minutes old (default 30). It keeps running, often at a full core, when the `swift test` that started it is killed. A live run holds the helper as its child, so it never matches. The sweeper re-checks the shape before each signal and always logs the reason when it keeps such a helper.

Dry-run is the expected first operator path:

```bash
bash .skilled/scripts/orphan-mcp-sweeper.sh --dry-run --verbose --log-path /tmp/orphan-sweeper-review.log
```

The sweeper preserves Ollama, the descendants of live sessions across all four CLI runtimes the repo drives (claude, opencode, codex and pi), `/tmp/opencode-browser-use`, and cache-like paths. A temp-path orphan that still has a live session among its descendants is preserved with reason `drives-live-session`, so a detached fan-out driver script running from a scratch folder survives while the sessions it started are still working. `ORPHAN_AGE_MIN_SEC` (default 300) is now a floor for every candidate, reason `younger-than-age-min`, so a younger duplicate helper of a class is no longer swept just because a fresher sibling exists. It also preserves the shared skill-advisor launcher, which retires itself on its own 30-minute idle timeout, together with that launcher's advisor server while the launcher is its parent. A server whose launcher died stays sweepable. Active non-MCP TCP listeners are preserved for MCP helper classes only, because a listener held by a temp-path orphan belongs to the leftover. Real mode sends SIGTERM to selected PIDs, waits 5 seconds, then sends SIGKILL to survivors.

On macOS the sweeper builds the session tree from `pgrep -a`, because macOS `pgrep` otherwise hides its own ancestors and a sweep started inside a session, such as from the Stop hook, would reap that session's MCP helpers. The tree matches sessions of all four runtimes, so a pi session protects its helpers the same way a claude, opencode or codex session does. Linux omits the flag and reads the same process list.

#### Edge Cases & Caveats

`.skilled/scripts/session-cleanup.sh` is the session-scoped counterpart. It requires `CLAUDE_SESSION_PID` (no PPID fallback — under a shared terminal that ancestor is common to many sessions, and guessing it turned scoped cleanup into a cross-session kill), re-proves each candidate's ancestry against the session pid immediately before the kill, logs to `~/.local/share/claude-stop-hook.log` with `matched_by=`/`ancestor_ok=` fields, and only sends SIGTERM to matching MCP helpers. Without session identity it deliberately does nothing.

`.skilled/scripts/launchagents/com.skilled.orphan-sweep.plist` is a versioned LaunchAgent template. It is not copied to `~/Library/LaunchAgents` and is not loaded by default. LaunchAgent activation remains a separate operator-approved rollout step.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/scripts/orphan-mcp-sweeper.sh` | Operator script | Dry-run-first stale MCP process and `/tmp` artifact sweeper. |
| `.skilled/scripts/session-cleanup.sh` | Hook script | Session-scoped MCP descendant cleanup. |
| `.skilled/scripts/launchagents/com.skilled.orphan-sweep.plist` | LaunchAgent template | Optional 600-second scheduled sweeper template. |
| `.skilled/scripts/README.md` | Runbook | Human and AI wayfinding for the cleanup scripts. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/tests/orphan-sweeper-temp-path.vitest.ts` | Automated test | Temp-path classification matrix, the listener exception, the Darwin and Linux `pgrep` flag, and the advisor preserve rules |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/orphan-mcp-runtime-lifecycle-guardrails.md` | Manual playbook | Dry-run, preservation, plist lint, cleanup script syntax, and no-mutation checks. |
| `specs/system-speckit/memory-search-and-knowledge/001-graph-and-context-optimization/003-memory-and-causal-runtime/003-embedder-testing-and-architecture/009-memory-leak-remediation/022-orphan-mcp-leak-prevention/implementation-summary.md` | Manual playbook | Packet-level implementation and verification evidence. |

## Orphan sweep stop-hook activation

The Stop hook's session-cleanup script no-ops without `CLAUDE_SESSION_PID`, because guessing from PPID is refused as a cross-session-kill risk.

The Stop hook runs `session-cleanup.sh`, which cleans up a session's descendants from `CLAUDE_SESSION_PID`. The harness never sets that variable, and guessing the session pid from PPID is deliberately refused because a wrong guess could kill another live session. So in practice the no-session-pid branch did nothing, and orphaned MCP daemons from prior sessions could pile up.

This feature gives that no-session-pid branch a safe job. When enabled, it delegates to `orphan-mcp-sweeper.sh`, which reaps processes that have already reparented away from their original owner rather than guessing at session membership, so it can never touch a live session. The sweep covers stale MCP helper processes, stale dispatch artifacts left in the temp directory, temp-path orphans and Swift test helper orphans. A temp-path orphan is a process owned by the current user, parented by pid 1, not a zombie, at least `ORPHAN_TEMP_PROCESS_AGE_HOURS` old (6 by default), whose command line points into the user temp directory, `/tmp/claude-<uid>/` or a worktree scratch directory. A TCP listener does not preserve such a process, so a leftover fixture http server is a candidate too. The feature is off by default and supports a dry-run mode that logs candidate reaps without mutating, plus a live mode that actually reaps.

### How It Works

#### No-session-pid branch as the trigger

`session-cleanup.sh` reads `CLAUDE_SESSION_PID`. When it is absent, the script refuses to guess the session pid from PPID because that risks a cross-session kill, so it has no descendants to clean. That refusal branch is the safe entry point for the orphan sweep, which works on ownership rather than on a guessed session identity.

#### Mode-gated delegation

`SPECKIT_STOP_HOOK_ORPHAN_SWEEP` controls the branch and defaults to off, preserving the original no-op behavior. A dry-run mode logs candidate reaps without mutating anything, and a live mode performs the reap. When a non-off mode is set, the branch invokes the sweeper rather than returning early.

#### Orphan-only sweeper

The branch delegates to `orphan-mcp-sweeper.sh`, which reaps ownerless processes that have reparented away from their original owner. That class is wider than MCP daemons, because an opted-in live Stop-hook sweep also collects a leftover browser, http server or node fixture that has run from a temp or scratch root for six hours or more. It also collects a parentless Swift test helper of 30 minutes or older, which `ORPHAN_TEST_HELPER_AGE_MIN` sets. Because the sweeper never targets a process that still belongs to a live session, the delegation cannot kill an active sibling, which is the exact safety property the PPID-guess refusal was protecting. The shared skill-advisor launcher is always preserved, since it retires itself on its own idle timeout.

#### Test-overridable sweeper path

`SPECKIT_ORPHAN_SWEEPER_BIN` overrides the sweeper binary path, defaulting to the sibling `orphan-mcp-sweeper.sh` next to the hook script. Tests point it at a stub so they can assert the delegation and the mode gating without reaping real processes.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/scripts/session-cleanup.sh` | Script | Reads `CLAUDE_SESSION_PID`, refuses PPID guessing and in the no-session-pid branch delegates to the orphan sweeper based on `SPECKIT_STOP_HOOK_ORPHAN_SWEEP` (off / dry-run / live) with the path override `SPECKIT_ORPHAN_SWEEPER_BIN` |
| `.skilled/scripts/orphan-mcp-sweeper.sh` | Script | Reaps ownerless reparented processes (stale MCP helpers, temp-path orphans and Swift test helper orphans) and stale temp dispatch artifacts, supporting a dry-run mode that logs candidates without mutating |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/tests/launcher-stop-hook-orphan-sweep.vitest.ts` | Automated test | Unit-tests the default-off no-op, dry-run and live mode gating, delegation to the orphan-only sweeper and the test-override sweeper path |

### Related

- [Orphan MCP sweeper and LaunchAgent template](#orphan-mcp-sweeper-and-launchagent-template)

## Setup, native module health and prerequisite validation

**Setup, Native Module Health, and MCP Installation**

Spec-folder prerequisite validation, native module diagnostics and rebuild, and Node ABI marker recording.

This setup surface combines two neighboring but distinct responsibilities inside `runtime/cli/setup/`: prerequisite validation for spec-driven implementation workflows, and native-module health for the Spec Kit workspace.

Taken together, these scripts validate the active feature-folder shape, probe native Node module health, rebuild ABI-sensitive packages after runtime changes, and record a compatibility marker.

Both the installer and the MCP-registration half of this surface went with the memory server: there is no `install.sh`, no memory server to bootstrap, no `opencode.json` entry to write, and no daemon smoke test to run. Install the workspace with `npm install` and `npm run build` from the Spec Kit root, then run the health probe below.

### How It Works

The shipped behavior in this slice currently works as follows:

1. `check-prerequisites.sh` is the workflow-facing prerequisite gate for spec work. It resolves repo, branch, and feature paths through `common.sh`, supports JSON and path-only output, can require `tasks.md`, and can pass through to `spec/validate.sh` in normal, strict, or verbose validation modes.
2. Outside path-only mode, that same script hard-fails when the resolved feature directory is missing, when `plan.md` is absent, or when `--require-tasks` is used and `tasks.md` is absent. It also surfaces optional companion docs such as `research/research.md`, `checklists/`, `decisions/`, and `tasks.md` when requested.
3. `check-native-modules.sh` is the standalone diagnostic probe. It compares the current Node runtime against `.node-version-marker`, and reports Node and `MODULE_VERSION`. A module ABI that differs from the marker, or a missing marker, shows up as an explicit `[FAIL]` line and exit 1.
4. `rebuild-native-modules.sh` is the repair path for ABI drift. It runs `npm rebuild` in `shared/` when that workspace is installed and then calls `record-node-version.js` to rewrite `.node-version-marker` with the current Node version, module ABI, platform, architecture, and timestamp.
5. Running the probe is now a deliberate step rather than a tail-end of an installer. Run it after a Node upgrade, after switching Node versions, or when a native optional dependency load fails at runtime.

For post-rebuild verification, the authoritative check is that `validate.sh` runs and reports rule lines rather than exiting 3 on a stale compiled orchestrator. The daemon rebuild-and-restart protocol these scripts once pointed at described the memory server and was retired with it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/setup/check-prerequisites.sh` | Workflow guard | Resolves feature-folder paths, validates required spec documents, and optionally invokes spec validation |
| `.skilled/skills/system-spec-kit/runtime/cli/setup/check-native-modules.sh` | Diagnostic probe | Compares recorded versus active Node ABI details from `.node-version-marker` |
| `.skilled/skills/system-spec-kit/runtime/cli/setup/rebuild-native-modules.sh` | Repair script | Rebuilds ABI-sensitive modules and refreshes the Node-version marker |
| `.skilled/skills/system-spec-kit/runtime/cli/setup/record-node-version.js` | Marker writer | Persists the current Node/runtime compatibility snapshot into `.node-version-marker` |

### Related

- [Spec-folder detection and description metadata](feature-catalog-tooling-and-scripts-folders-and-tracks.md#spec-folder-detection-and-description-metadata)
- [Template composition system](feature-catalog-tooling-and-scripts-templates-and-frontmatter.md#template-composition-system)

## Daemon-backed skill-advisor CLI surface

Dual-stack CLI front door over the system-skilled-advisor daemon, with manifest-backed commands, warm-only fallback, and trusted mutation gating.

The skill-advisor daemon ships a CLI front door at `node .skilled/bin/skill-advisor.cjs` over the same daemon/IPC transport used by MCP.

The CLI supports Gate 2 recovery and diagnostics when the daemon is warm, while trusted mutations remain gated so prompt-time fallback cannot rebuild or mutate skill graph state by accident.

### How It Works

The shim performs socket and dist guardrails, then delegates to the TypeScript CLI entrypoint. The manifest describes advisor and skill-graph commands, including read paths such as `advisor_recommend` and maintenance paths that require trusted execution.

Hook and plugin integrations use `--warm-only` so no prompt-time cold spawn occurs. Unavailable daemon reads fail open, while mutation commands fail closed unless explicitly run through a trusted maintenance path.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/skill-advisor.cjs` | Script | Stable executable shim for the skill-advisor CLI |
| `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` | CLI entrypoint | IPC command execution, output rendering, and warm-only behavior |
| `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli-manifest.ts` | CLI manifest | Command definitions and trusted-mutation classification |
| `.opencode/plugins/system-skilled-advisor.js` | Plugin bridge | OpenCode bridge using warm CLI fallback |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-advisor-cli-parity.vitest.ts` | Automated test | CLI/MCP parity coverage |
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-advisor-cli-job-semantics.vitest.ts` | Automated test | Job and trusted mutation semantics |
| `.skilled/skills/system-skilled-advisor/runtime/tests/skill-advisor-cli-dual-client.vitest.ts` | Automated test | MCP and CLI concurrent client coverage |
| `.skilled/skills/system-skilled-advisor/references/feature-catalog-cli-surface-skill-advisor-cli.md` | Reference | Owning system-skilled-advisor feature entry |
