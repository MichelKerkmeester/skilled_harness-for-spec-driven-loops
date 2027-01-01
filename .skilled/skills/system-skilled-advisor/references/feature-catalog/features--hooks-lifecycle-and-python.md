---
title: "Skill Advisor: HOOKS LIFECYCLE AND PYTHON"
description: "Feature catalog for HOOKS AND PLUGIN, LIFECYCLE ROUTING and PYTHON COMPAT."
version: 1.0.7.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "claude hook"
  - "claude user-prompt-submit"
  - "hookSpecificOutput claude"
  - "claude advisor hook"
  - "pi prompt advisor"
  - "pi prompt advisor extension"
  - "pi advisor extension"
  - "SPECKIT_PI_ADVISOR_DEBUG"
  - "opencode plugin"
  - "plugin bridge"
  - "system-skilled-advisor plugin"
  - "skill advisor plugin"
  - "goal opencode plugin"
  - "/goal command"
  - "opencode_goal"
  - "active goal injection"
  - "OPENCODE_GOAL_AUTONOMY"
  - "Weak Follow-Up Route-Receipt Guard"
  - "weak follow-up route receipt"
  - "session route receipt"
  - "confidence-floored follow-up"
  - "age haircut"
  - "derived age decay"
  - "age weighted derived"
  - "lifecycle age"
  - "archive handling"
  - "z_archive skills"
  - "z_future skills"
  - "indexed but not routed"
  - "python cli shim"
  - "skill_advisor.py"
  - "compat shim advisor"
  - "native first shim"
  - "python regression suite"
  - "regression dataset"
  - "skill_advisor_regression.py"
  - "p0 regression dataset"
  - "python bench runner"
  - "skill_advisor_bench.py"
  - "advisor latency bench"
  - "cache-hit uncached p95"
---

# Skill Advisor: HOOKS LIFECYCLE AND PYTHON

**HOOKS AND PLUGIN**

| Feature | File |
| --- | --- |
| Claude Code `user-prompt-submit` hook | [Claude Code user-prompt-submit Hook](#claude-code-user-prompt-submit-hook) |
| Pi prompt advisor extension | [Pi Prompt Advisor Extension](#pi-prompt-advisor-extension) |
| OpenCode plugin | [OpenCode Plugin](#opencode-plugin) |
| Goal OpenCode plugin (`/goal`, `opencode_goal`, `opencode_goal_status`) | [Goal OpenCode Plugin](#goal-opencode-plugin) |
| Weak follow-up route-receipt guard | [Weak Follow-Up Route-Receipt Guard](#weak-follow-up-route-receipt-guard) |

**LIFECYCLE ROUTING**

| Feature | File |
| --- | --- |
| Derived-lane-only age haircut | [Derived-Lane-Only Age Haircut](#derived-lane-only-age-haircut) |
| Archive and future skills indexed but not routed | [Archive and Future Skills Indexed But Not Routed](#archive-and-future-skills-indexed-but-not-routed) |

**PYTHON COMPAT**

| Feature | File |
| --- | --- |
| Python CLI shim (`skill_advisor.py`) | [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy) |
| Python regression dataset | [Python Regression Dataset](#python-regression-dataset) |
| Python bench runner (`skill_advisor_bench.py`) | [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy) |

## Claude Code user-prompt-submit Hook

Claude Code adapter that emits hookSpecificOutput.additionalContext from the native advisor at prompt time.

Surface skill recommendations in Claude Code sessions at prompt time, without blocking the prompt when the advisor is degraded.

### How It Works

#### Core Behavior

`hooks/claude/user-prompt-submit.ts` reads the prompt from stdin, calls the native advisor and returns a JSON envelope with `hookSpecificOutput.additionalContext`. The hook honors `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED=1` and fails open on any daemon-level failure. Freshness vocabulary is `live / stale / absent / unavailable`. Status vocabulary is `ok / skipped / degraded / fail_open`.

Before any CLI spawn the hook runs the casual-prompt gate. `/help`, short acknowledgements and prompts below the length threshold return `skipped` without spawning the CLI. The CLI request sends `includeCompiledRoute: true`, because the advisor derives a recommendation's slash command from the compiled route. It also sends `compiledRouteTopOnly: true`, so only the top pick gets a route lookup and only the top pick can carry a command. The hook keeps the `command` field on each recommendation and reads nothing from the route itself.

#### Fallback And Repeats

When no brief is available the hook emits a fallback that opens with one status line and then the directives block. The status line takes one of three forms. For an outage the line is `Advisor: outage (<label>); route by hand: node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"<request>"}' --format json` and the label is `absent`, `degraded` or `fail_open`. When no skill matched the line is `Advisor: no skill matched.` When the prompt gate skips the prompt the line is `Advisor: prompt skipped.` The `/doctor:setup` hint appears on no-match and outage lines when prompts use set up, set-up or setup wording, install or reinstall wording including installation and installer, configure or configuration wording or `check` followed within three words by environment, env, config, hooks, tools, tooling, toolchain or skilled. The no-match line ends with ` For setup or health checks, run /doctor:setup.` The outage line places `for setup or health checks, run /doctor:setup;` before `route by hand`, so the command stays last.

Directive-lifecycle dedup treats that fallback like a brief. In a known, confirmed session the first no-route turn gets the whole text and later turns get the status line alone. Unknown sessions, the dedup kill switch and thrown errors still get the whole text.

On an unhandled crash, the hook emits the timeout fallback, or the skipped fallback for an already skipped prompt, unless the prompt string is missing, the prompt holds nothing but host-written blocks or fallback delivery fails, in which case it returns `{}`.

#### Timeouts

`SPECKIT_CLAUDE_HOOK_TIMEOUT_MS` bounds the native advisor subprocess and the remaining CLI fallback window. The CLI budget for the hook defaults to 2500 ms. The Claude shim in system-spec-kit sets it for the hook it spawns to the operator's value capped at 2200 ms. A value that is unset or does not parse to a positive integer becomes 2200 ms. The shim kills the hook at 2500 ms, so the cap leaves the hook time to print its fallback before the kill.

#### Diagnostics

Hook diagnostics are prompt-safe rollups handled by `lib/metrics.ts`. The `spec_kit.<group>.<metric_name>` instrumentation namespace emits only when `SPECKIT_METRICS_ENABLED=true`. Default off is no emission and is byte-identical to the pre-instrumentation surface.

Each record carries `runtime`, taken from `SPECKIT_RUNTIME` when it names a known runtime and `claude` otherwise. Records carry optional `emittedBytes` and `directivesSuppressed`. The hook writes a health record to the diagnostics sink on every prompt and adds the skill label and the error text there only when `SKILL_ADVISOR_DEBUG` is set. A record whose answer came from the CLI's local scorer carries `degraded: true`. Raw prompts never appear in diagnostics. Before exiting, the hook waits up to 100 ms for pending diagnostic writes.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Implementation | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/metrics.ts` | Library | `SPECKIT_METRICS_ENABLED` emission gate |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Library | fallback status line and directives block |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `Playbook scenario [CL-001](../../manual-testing-playbook/cli-hooks-and-plugin/claude-user-prompt-submit.md).` | Manual playbook | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/runtime-parity.vitest.ts` | Automated test | parity across hooks |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/claude-user-prompt-submit-hook.vitest.ts` | Automated test | prompt gate, fallback status lines, repeats, runtime and bytes, diagnostic flush |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/route-receipt.vitest.ts` | Automated test | weak follow-up route-receipt guard and storage |
| `.skilled/skills/system-spec-kit/runtime/tests/user-prompt-submit-shim.vitest.ts` | Automated test | shim child budget |

### Related

- [Stable compat/index.ts Entrypoint](features--cli-surface.md#stable-compatindexts-entrypoint).

## Pi Prompt Advisor Extension

Pi extension that calls the compiled Claude user-prompt-submit hook in-process and appends the advisor context to each user prompt under a deadline.

A Pi extension that surfaces the skill advisor's brief at prompt time in-process, without spawning the advisor as a subprocess.

`hooks/pi/prompt-advisor.ts` is the real file that the `.pi/extensions/prompt-advisor.ts` entry file imports. Pi awaits input handlers before agent processing, so the extension calls the shared advisor lifecycle module directly and appends the returned context below the user's prompt text.

### How It Works

The extension registers a Pi `input` handler that calls `handleClaudeUserPromptSubmit` from the compiled Claude `user-prompt-submit` hook with `runtime: 'pi'`. The handler loads that hook with dynamic `import()` from `ADVISOR_HOOK_MODULE`. The specifier is relative to the skill's `hooks/pi/` folder, where Pi loads the adapter. It points at the compiled hook in `runtime/dist/`. A failed load falls to the handler's catch, which marks the advisor as failed and adds no advisor context.

The in-process call races a timer set to the advisor budget plus `PI_ADVISOR_DEADLINE_MARGIN_MS` (300 ms). The budget is `SPECKIT_CLAUDE_HOOK_TIMEOUT_MS` or 2500 ms when that variable holds no number. A call that hangs past the deadline delivers `renderAdvisorFallbackDirective()` output instead of the advisor context. The deadline path passes the shared `SETUP_WORDING` check to the fallback renderer, so matching prompts show the same `/doctor:setup` hint.

With `SPECKIT_PI_ADVISOR_DEBUG` set to `1` or `true`, the handler classifies the turn in an `[advisor-debug]` line. A fallback brief is labeled `fallback(outage)`, `fallback(no-match)`, `fallback(skipped)` or `fallback(headless)` and a routed brief is labeled `head(<freshness>)`. Diagnostics carry the runtime label `pi`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` | Implementation | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/prompt-advisor.vitest.ts` | Automated test | dist specifier resolution, deadline, debug labels |

### Related

- [Claude Code user-prompt-submit Hook](#claude-code-user-prompt-submit-hook).

## OpenCode Plugin

OpenCode plugin that wires the advisor into OpenCode by spawning the advisor CLI.

Give OpenCode a first-class plugin that surfaces advisor output at prompt time while delegating scoring to the advisor CLI.

### How It Works

#### Core Behavior

`.opencode/plugins/system-skilled-advisor.js` exports the plugin. It spawns `.skilled/bin/skill-advisor.cjs` for each advisor call, bounded at a 64 KiB stdin request, a 256 KiB stdout cap and a 2 KiB brief cap. The request carries at most the first 10,000 prompt characters, the most `advisor_recommend` accepts. A budget too small for any prompt spawns nothing. Cache TTL is 5 minutes. The live threshold pair is `confidenceThreshold: 0.8` and `uncertaintyThreshold: 0.35`. The CLI call times out after 2500 ms with SIGKILL escalation. Opt-out via `SYSTEM_SKILL_ADVISOR_DISABLED=1`, the canonical kill switch, or `enabled: false` in plugin config. The `SYSTEM_SKILLED_ADVISOR_*`, `SYSTEM_SKILL_ADVISOR_HOOK_DISABLED`, `SYSTEM_SKILL_ADVISOR_PLUGIN_DISABLED`, `SPECKIT_SKILL_ADVISOR_*` and `MK_SKILL_ADVISOR_*` forms are aliases, and any of them disables the whole advisor hook and plugin. The plugin renders through the shared `renderAdvisorBrief` contract loaded from the compiled package instead of pinning private handler paths. A degraded CLI answer, returned when the daemon is unreachable, is labeled `route: "cli-local-scorer"` and otherwise renders like any other recommendation.

#### Fallback Directive

When the CLI returns no brief, the plugin renders `renderPluginFallbackDirective`, which mirrors the hook's rule and text, the `/doctor:setup` hint included. The plugin keeps its own copy of the setup-wording check, because it cannot import the TypeScript hook, and a parity test holds that copy equal to the hook's. The output is one status line above the directives block. The status line is `Advisor: outage (<label>); route by hand: node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"<request>"}' --format json`, `Advisor: no skill matched.` or `Advisor: prompt skipped.` A missing prompt renders the `prompt skipped` line and an unexpected error renders the outage line.

#### Freshness Labels

The plugin's CLI parser keeps only `live` and `stale` freshness, so a missing skill graph reads `outage (fail_open)` in the plugin where the hook shows `outage (absent)`. Both are the outage case with the same command.

#### Transform Dedup

Directive-lifecycle dedup reduces a repeated block to its status line in a known, confirmed session, the same as the hook. With the opt-in `deduplicateTransforms` option on, the plugin hashes the full advisor block for same-message transform dedup before lifecycle reduction runs. Reduction runs only for a block that will be delivered, so the plugin suppresses a repeated transform for the same message.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.opencode/plugins/system-skilled-advisor.js` | Implementation | Plugin entry: spawns the advisor CLI, caches results and renders the prompt-safe brief |
| `.skilled/bin/skill-advisor.cjs` | Script | CLI front door the plugin spawns for every advisor call |
| `.skilled/skills/system-skilled-advisor/runtime/dist/runtime/lib/render.js` | Compiled library | Shared `renderAdvisorBrief` implementation the plugin loads |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Library | Hook-side fallback rule the plugin mirrors (parity is tested in the plugin vitest suite under Validation And Tests) |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.opencode/plugins/tests/system-skilled-advisor.test.cjs` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/system-skilled-advisor-plugin.vitest.ts` | Automated test | Validation reference |
| `Playbook scenario [CL-005](../../manual-testing-playbook/cli-hooks-and-plugin/opencode-plugin-bridge.md).` | Manual playbook | Source reference |

### Related

- [Stable compat/index.ts Entrypoint](features--cli-surface.md#stable-compatindexts-entrypoint).
- [Claude Code user-prompt-submit Hook](#claude-code-user-prompt-submit-hook).
- [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy).

## Goal OpenCode Plugin

OpenCode plugin and /goal command for passive session-goal injection, per-session state, supervisor verification and guarded continuation.

The `/goal` OpenCode plugin binds a session to a packet `goal.md` (or holds a text objective) and injects a compact active-goal block into the system context, rendered from the packet file on every turn, so long-running work stays oriented toward the same completion condition.

This entry lives with the Skill Advisor hook/plugin documentation because it uses the same OpenCode plugin surface: command markdown stays state-free, plugin tools own state mutation, and runtime hooks add bounded context without exposing raw state files to slash commands.

### How It Works

#### State Store And Command Router

`.opencode/plugins/opencode-goal.js` stores one JSON goal record per OpenCode session under `.skilled/skills/.state/goal/` by default, keyed by a sanitized session id. Writes go through an in-process mutation queue and atomic temp-file rename. `.opencode/commands/goal-opencode.md` is a thin router: empty arguments and `show` call `opencode_goal_status`, while `bind <packet-path>`, `unbind`, `resent`, `log <item> | <state> | <evidence>`, `packet <packet-path>`, `set`, `set --budget N`, bare text, `history`, `doctor`, `health`, `clear`, `complete`, `pause` and `resume` call `opencode_goal`. The packet projections come from `.skilled/hooks/goal/lib/goal-slice.cjs`, shared with the runtime-neutral goal core.

#### Passive Injection

The plugin registers `experimental.chat.system.transform`. When a session has an active goal, it appends a bounded `[active_goal:<goal-id>]` block containing status, objective, the bound packet's completion criteria one per line, last verifier result, usage counters and a directive to continue toward the objective; when bound to a packet the objective and prompt are projected from the packet's `goal.md` with the frontmatter stripped, and a `[goal_resend_pending]` line follows while the operator copy is behind the file. Objective and evidence text are sanitized before storage or injection.

#### Tools And Lifecycle

The plugin exposes two OpenCode tools: `opencode_goal` for mutation/read-only command verbs and `opencode_goal_status` for readback with the exact injection preview. Goal state supports `active`, `paused`, `blocked`, `usage_limited`, `budget_limited` and `complete`; `/goal resume` reactivates `paused`, `usage_limited` and `budget_limited` (an older version wrote the last status, nothing sets it now); the runtime-neutral core resumes `paused` only, because the other states exist on this plugin alone. Idle events run supervisor verification; `met` marks the goal complete, `blocked` marks it blocked, and ambiguous or missing evidence keeps it active while incrementing iterations. Injected verifiers keep precedence. Without an injected verifier, `OPENCODE_GOAL_VERIFIER=heuristic` uses the deterministic fail-closed default; `OPENCODE_GOAL_VERIFIER=llm` opts into `ctx.client.session.promptAsync`. Status output includes `verifier_source` with `injected`, `default-heuristic`, or `default-llm` provenance after a verifier run.

#### Archive And Cleanup

Goal state does not accumulate unboundedly. `session.deleted` archives the session's state file then prunes the archive past a configurable retention window; `/goal history` lists archived records read-only; `/goal doctor` and `/goal health` report active/archive counts, log sizes, last sweep time and orphan candidates; a throttled sweep on `session.created` archives orphaned active-state files past their own age threshold. Retention windows and the sweep interval are env-configurable (`OPENCODE_GOAL_STATE_ARCHIVE_RETENTION_DAYS`, `OPENCODE_GOAL_STATE_ACTIVE_RETENTION_DAYS`, `OPENCODE_GOAL_STATE_SWEEP_INTERVAL_MS`).

#### Guarded Continuation

Continuation is default-off. `OPENCODE_GOAL_AUTONOMY=smoke` logs that a continuation would fire without calling the runtime, and `OPENCODE_GOAL_AUTONOMY=active` may call `ctx.client.session.promptAsync` only after all gates pass: plugin enabled, real session id, active unsuppressed goal, no in-flight continuation, no pending permission or question, idle runtime status and cooldown elapsed. Only a 1500 ms cooldown paces continuation. No token budget, turn count or elapsed time stops it, and status output includes `provider_retry_after_ms`.

Live verification: the plugin is registered and driven end-to-end in a real OpenCode session. A `opencode serve` run lists `opencode_goal` and `opencode_goal_status` in the session tool set, and a live model turn calls `opencode_goal` and persists per-session state. Earlier the tools failed to surface because the file carried multiple named exports — OpenCode treats every export of a plugin module as its own plugin, so the helper exports broke whole-file loading; the module now exports only its `default` plugin (the test surface hangs off `MkGoalPlugin.__test`), matching the sibling plugins. Coverage: unit suite + tool-path test (real `ToolContext` persist/read/clear) + the live serve smoke. Active continuation remains opt-in (default-off) by design.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.opencode/plugins/opencode-goal.js` | OpenCode plugin | State store, passive injection, tools, supervisor verification and guarded continuation |
| `.opencode/commands/goal-opencode.md` | Slash command | Thin command router for `opencode_goal` and `opencode_goal_status` |
| `.skilled/hooks/goal/lib/goal-slice.cjs` | Shared module | Packet `goal.md` projections the plugin renders from |
| `.skilled/skills/.state/goal/` | State directory | Default per-session JSON state location |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.opencode/plugins/tests/opencode-goal-state.test.cjs` | Automated test | State persistence, generated prompt fields, injection, caps, sanitization, redaction, and status output. |
| `.opencode/plugins/tests/opencode-goal-export-contract.test.cjs` | Automated test | Export surface contract and full test helper key list |
| `.opencode/plugins/tests/opencode-goal-render-parity.test.cjs` | Automated test | Cross-implementation injection label parity and brief cache key sensitivity |
| `.opencode/plugins/tests/speckit-goal-offer-contract.test.cjs` | Automated test | Speckit goal-offer presentation and router contract. |
| `.opencode/plugins/tests/opencode-goal-capabilities.test.cjs` | Automated test | History, doctor/health, resume, token budget display, retired cap env vars, provider-limit detection and retry-after recovery |
| `.opencode/plugins/tests/opencode-goal-tool-path.test.cjs` | Automated test | Real tool execute path and ToolContext session resolution |
| `.opencode/plugins/tests/opencode-goal-supervisor.test.cjs` | Automated test | Supervisor verdict mapping, injected precedence, default verifier safety matrix, LLM verifier mode and provenance |
| `.opencode/plugins/tests/opencode-goal-continuation.test.cjs` | Automated test | Default-off autonomy gates, smoke mode, active promptAsync dispatch and caps |
| `.opencode/plugins/tests/opencode-goal-lifecycle.test.cjs` | Automated test | Usage accounting, lifecycle suppression and goals that keep running past the token budget |
| `manual-testing-playbook/cli-hooks-and-plugin/goal-opencode-plugin.md` | Manual playbook | Operator scenario for `/goal` command and plugin behavior |

### Related

- [OpenCode Plugin](#opencode-plugin)
- [Daemon-backed skill-advisor CLI](features--cli-surface.md#daemon-backed-skill-advisor-cli)

## Weak Follow-Up Route-Receipt Guard

Suppresses a confidence-floored route on a weak follow-up when it conflicts with a current session route receipt.

The shared prompt handler holds back a confidence-floored route when a weak follow-up points to a different skill than the session's current route receipt. Claude runs the handler directly. The Vibe and Pi adapters run each turn through its compiled copy, so the guard reads the same receipt store on every runtime that passes a session id.

### How It Works

When receipt tracking is enabled and the session clock is available, the handler records a receipt for a brief with a recommendation not marked confidence-floored and a non-degraded result. The receipt stores the routed skill and the session lifecycle clock. It also stores the transcript size.

On a later turn, the handler suppresses a recommendation only when it is a floored work-intent route to a different skill and the prompt points back to earlier work. The saved receipt must still match the session clock, and a transcript smaller than the recorded size leaves the turn to deliver normally. A missing receipt or storage error also leaves the turn to deliver.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/lib/route-receipt.ts` | Shared | Stores session route receipts and decides when a weak follow-up is suppressed. |
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Handler | The shared prompt handler. Checks follow-ups against receipts and prepares eligible receipt writes. |
| `.skilled/skills/system-skilled-advisor/hooks/vibe/prompt-advisor.mjs` | Adapter | Runs Vibe turns through the handler with its receipts held until the brief is delivered. |
| `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` | Adapter | Runs Pi turns through the handler. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/route-receipt.vitest.ts` | Automated test | Guard decisions, lifecycle changes, transcript shrink and receipt storage. |

### Related

- [Claude Code user-prompt-submit Hook](#claude-code-user-prompt-submit-hook).
- [Pi Prompt Advisor Extension](#pi-prompt-advisor-extension).

## Derived-Lane-Only Age Haircut

Age-based decay applied strictly to the derived lane so aging evidence does not dominate fresh explicit or lexical signals.

Keep routing sensitive to currency without discounting author-declared signals. Older skills should see their auto-generated (derived) evidence softened, but their explicit declarations (`intent_signals`, trigger phrases) remain authoritative.

### How It Works

`lib/lifecycle/age-haircut.ts` ages the derived lane by the author time in the skill's `graph-metadata.json`, `derived.generated_at`, with a half-life of 90 days and a floor of 0.1. A skill without that time is not aged. The `explicit_author`, `lexical` and `graph_causal` lanes are untouched. The haircut shows up as a gap between `rawScore` and `weightedScore` in lane attribution for the derived lane.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/age-haircut.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/derived.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | derived-lane decay application |
| `Playbook scenario [LC-001](../../manual-testing-playbook/lifecycle-routing/age-haircut.md).` | Manual playbook | Source reference |

### Related

- [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion).
- [Lane Contribution Attribution](features--scorer-fusion.md#lane-contribution-attribution).

## Archive and Future Skills Indexed But Not Routed

z_archive/ and z-future/ skills are visible to inspection tools but excluded from live routing.

Preserve historical and staged skills for inspection (audits, history, pre-activation preview) without letting them surface in live routing recommendations.

### How It Works

`lib/lifecycle/archive-handling.ts` classifies skills under `z_archive/` and `z-future/` as indexed-but-not-routed. They appear in inspection surfaces (graph status, catalog, playbook cross-references) but are excluded from:

1. `advisor_recommend` recommendations.
2. Lane fusion scoring inputs.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/archive-handling.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | archived-skill exclusion |
| `Playbook scenario [LC-003](../../manual-testing-playbook/lifecycle-routing/archive-handling.md).` | Manual playbook | Source reference |

### Related

- [Derived-Lane-Only Age Haircut](#derived-lane-only-age-haircut).

## Python CLI Shim (skill_advisor.py)

Native-first Python CLI shim that delegates to the native advisor, falls back to the local scorer and exposes --stdin, --force-native, --force-local, --threshold controls.

Keep pre-Phase-027 Python consumers working while moving routing to the native advisor. The shim probes the native daemon first, translates native output into the legacy JSON-array shape and falls back to the local Python scorer when native routing is unavailable or explicitly bypassed.

### How It Works

`scripts/skill_advisor.py` is the CLI surface. `scripts/skill_advisor_runtime.py` implements the local Python scorer used by `--force-local` and the fallback path. Control flags:

| Flag / env | Effect |
| --- | --- |
| `--stdin` | Read one prompt from stdin instead of argv. |
| `--force-native` | Require native advisor. Exit with error if unavailable. |
| `--force-local` | Bypass native and use local Python scorer. |
| `--threshold <value>` | Override dual-threshold confidence cutoff (default 0.8). |
| `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED=1` | Disable advisor invocation entirely. |
| `SPECKIT_SKILL_ADVISOR_FORCE_LOCAL=1` | Env-level force-local toggle for plugin/script diagnostics. |

The local scorer keeps a deep-loop command row, `/deep:research`, `/deep:review` or `/doctor:deep-loop`, only when the prompt types that command. For that row it reads no loop ask, refusal, question or stuck-run complaint, because the row is an `ask` the reader can decline and the native advisor reads that wording when it is available. A doc path such as `/deep:review.md` is not a typed command, so it keeps no row. The CLI drops the `typed` mark such a row carries when the prompt only mentions or refuses the command, so the degraded brief never prints a refused command as the reader's own choice.

A skill named in plain words follows the same plain refusals as the native scorer. `_mask_refused_mentions()` blanks "skip the deep review" before any boost reads the prompt, with copies of the lists and patterns in `lib/scorer/refused-mentions.ts`. A refusal phrased another way, such as "stop the deep review", and one with anything but plain orders beside it score as before in both. [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion) lists what counts. `python-ts-constant-parity.vitest.ts` fails when a copy differs, and `python-ts-parity.vitest.ts` checks that both scorers blank the same words and holds the six refusal rows of `command-prompts.jsonl`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Script | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_runtime.py` | Script | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/compat/daemon-probe.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/shim.vitest.ts` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/daemon-probe.vitest.ts` | Automated test | Validation reference |
| `.skilled/skills/system-skilled-advisor/runtime/tests/python/` | Automated test | Python unit test |
| `Playbook scenarios [PC-001](../../manual-testing-playbook/python-compat/stdin-mode.md), [PC-002](../../manual-testing-playbook/python-compat/force-native-force-local.md), [PC-003](../../manual-testing-playbook/python-compat/threshold-flag.md) and [CP-001..CP-004](../../manual-testing-playbook/compat-and-disable).` | Manual playbook | Source reference |

### Related

- [Python Regression Dataset](#python-regression-dataset).
- [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy).
- [Stable compat/index.ts Entrypoint](features--cli-surface.md#stable-compatindexts-entrypoint).

## Python Regression Dataset

skill_advisor_regression.py harness that runs the P0 regression dataset and reports pass/fail totals.

Guarantee the Python compatibility surface does not regress on hand-curated P0 cases that have been stable since pre-027.

### How It Works

`scripts/skill_advisor_regression.py` reads the JSONL dataset at `scripts/fixtures/skill-advisor-regression-cases.jsonl` and exercises the Python scorer against each case. The current baseline is the checked-in cases passing with zero regressions under the ADR-007 parity rules. Exit code is 0 only when every case passes.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_regression.py` | Script | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/fixtures/skill-advisor-regression-cases.jsonl` | Script | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/parity/` | Automated test | Python/TS parity harness consuming the same corpus |
| `Playbook scenario [PC-004](../../manual-testing-playbook/python-compat/regression-suite.md).` | Manual playbook | Source reference |

### Related

- [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy).
- [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy).
- [advisor_validate Command](features--cli-surface.md#advisor_validate-command).

## Python Bench Runner (skill_advisor_bench.py)

Performance bench runner that measures shim and native latency against the documented envelope (cache-hit p95 <= 50 ms, uncached p95 <= 60 ms).

Keep latency visible from the Python surface so routing performance regressions are caught quickly without needing a TypeScript test harness.

### How It Works

`scripts/skill_advisor_bench.py` drives the bench measurements. The design envelope is `cache-hit p95 <= 50 ms` and `uncached p95 <= 60 ms`, design ceilings rather than enforceable CI gates, since p95 timing varies with sandbox load. Current stable-workstation measurements are 6.989 ms (cache-hit p95) and 11.45 ms (uncached p95), well within the envelope. Daemon-side idle measurements are 0.031% CPU and 5.516 MB RSS. The CI wrapper at `runtime/stress-test/skill-advisor/python-bench-runner-stress.vitest.ts` verifies the subprocess surface and JSON envelope shape. Tightened p95 gating belongs in a stable benchmark environment, not the stress suite.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_bench.py` | Script | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/bench/` | Implementation | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `Playbook scenario [PC-005](../../manual-testing-playbook/python-compat/bench-runner.md).` | Manual playbook | Source reference |

### Related

- [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy).
- [Python Regression Dataset](#python-regression-dataset).
- [advisor_validate Command](features--cli-surface.md#advisor_validate-command).
