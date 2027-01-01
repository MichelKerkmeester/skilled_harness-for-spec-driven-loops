---
title: "Skill Advisor: Hooks lifecycle and Python"
description: "Feature catalog for hooks and plugin, lifecycle routing and Python compat."
version: 1.0.10.0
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

# Skill Advisor: Hooks lifecycle and Python

[All features](feature-catalog.md) · [Claude Code user-prompt-submit Hook](#claude-code-user-prompt-submit-hook) · [Pi Prompt Advisor Extension](#pi-prompt-advisor-extension) · [OpenCode Plugin](#opencode-plugin) · [Goal OpenCode Plugin](#goal-opencode-plugin) · [Weak Follow-Up Route-Receipt Guard](#weak-follow-up-route-receipt-guard) · [Derived-Lane-Only Age Haircut](#derived-lane-only-age-haircut) · [Archive and Future Skills Indexed But Not Routed](#archive-and-future-skills-indexed-but-not-routed) · [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy) · [Python Regression Dataset](#python-regression-dataset) · [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy)

---

## Claude Code user-prompt-submit Hook

See skill recommendations inside Claude Code when you send a prompt. The hook answers at prompt time and stays out of the way when the advisor is degraded.

### How it works

#### Core behavior

- `hooks/claude/user-prompt-submit.ts` reads the prompt from stdin, calls the native advisor and returns a JSON envelope with `hookSpecificOutput.additionalContext`.
- The hook honors `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED=1` and fails open on any daemon-level failure.
- Freshness vocabulary is `live / stale / absent / unavailable`. Status vocabulary is `ok / skipped / degraded / fail_open`.
- Before any CLI spawn the hook runs the casual-prompt gate. `/help`, short acknowledgements and prompts below the length threshold return `skipped` without spawning the CLI.
- The CLI request sends `includeCompiledRoute: true`, because the advisor derives a recommendation's slash command from the compiled route. It also sends `compiledRouteTopOnly: true`, so only the top pick gets a route lookup and only the top pick can carry a command.
- The hook keeps the `command` field on each recommendation and reads nothing from the route itself.

#### Fallback and repeats

- When no brief is available the hook emits a fallback that opens with one status line and then the directives block. The status line takes one of three forms.
- For an outage the line is `Advisor: outage (<label>); route by hand: node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"<request>"}' --format json` and the label is `absent`, `degraded` or `fail_open`.
- When no skill matched the line is `Advisor: no skill matched.` When the prompt gate skips the prompt the line is `Advisor: prompt skipped.`
- The `/doctor:setup` hint appears on no-match and outage lines when prompts use set up, set-up or setup wording, install or reinstall wording including installation and installer, or configure or configuration wording.
- The hint also appears when `check` is followed within three words by environment, env, config, hooks, tools, tooling, toolchain or skilled.
- The no-match line ends with ` For setup or health checks, run /doctor:setup.` The outage line places `for setup or health checks, run /doctor:setup;` before `route by hand`, so the command stays last.
- Directive-lifecycle dedup treats that fallback like a brief. In a known, confirmed session the first no-route turn gets the whole text and later turns get the status line alone.
- Unknown sessions, the dedup kill switch and thrown errors still get the whole text.

#### Timeouts

- `SPECKIT_CLAUDE_HOOK_TIMEOUT_MS` bounds the native advisor subprocess and the remaining CLI fallback window. The CLI budget for the hook defaults to 2500 ms.
- The Claude shim in system-spec-kit sets it for the hook it spawns to the operator's value capped at 2200 ms. A value that is unset or does not parse to a positive integer becomes 2200 ms.
- The shim kills the hook at 2500 ms, so the cap leaves the hook time to print its fallback before the kill.

#### Diagnostics

- Hook diagnostics are prompt-safe rollups handled by `lib/metrics.ts`. The `spec_kit.<group>.<metric_name>` instrumentation namespace emits only when `SPECKIT_METRICS_ENABLED=true`. Default off is no emission and is byte-identical to the pre-instrumentation surface.
- Each record carries `runtime`, taken from `SPECKIT_RUNTIME` when it names a known runtime and `claude` otherwise. Records carry optional `emittedBytes` and `directivesSuppressed`.
- The hook writes a health record to the diagnostics sink on every prompt and adds the skill label and the error text there only when `SKILL_ADVISOR_DEBUG` is set.
- A record whose answer came from the CLI's local scorer carries `degraded: true`. Before exiting, the hook waits up to 100 ms for pending diagnostic writes.

### Limits

- On an unhandled crash the hook emits the timeout fallback, or the skipped fallback for an already skipped prompt. It returns `{}` instead when the prompt string is missing, the prompt holds nothing but host-written blocks or fallback delivery fails.
- Raw prompts never appear in diagnostics.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Code | Reads the prompt, calls the native advisor and returns the JSON envelope |
| `.skilled/skills/system-skilled-advisor/runtime/lib/metrics.ts` | Code | `SPECKIT_METRICS_ENABLED` emission gate for the diagnostics rollups |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Code | Fallback status line and directives block |
| `manual-testing-playbook/cli-hooks-and-plugin/claude-user-prompt-submit.md` | Playbook | Scenario CL-001 validates that the adapter returns the envelope and fails open |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/runtime-parity.vitest.ts` | Test | Parity across hooks |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/claude-user-prompt-submit-hook.vitest.ts` | Test | Prompt gate, fallback status lines, repeats, runtime and bytes, diagnostic flush |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/route-receipt.vitest.ts` | Test | Weak follow-up route-receipt guard and storage |
| `.skilled/skills/system-spec-kit/runtime/tests/user-prompt-submit-shim.vitest.ts` | Test | Shim child budget |

### Related

- [Stable compat/index.ts Entrypoint](features--cli-surface.md#stable-compatindexts-entrypoint).

---

## Pi Prompt Advisor Extension

Read the advisor brief in Pi while you type. The extension runs in process, appends the brief below your prompt text and never spawns the advisor as a subprocess.

### How it works

- `hooks/pi/prompt-advisor.ts` is the real file that the `.pi/extensions/prompt-advisor.ts` entry file imports. Pi awaits input handlers before agent processing, so the extension calls the shared advisor lifecycle module directly and appends the returned context below the user's prompt text.
- The extension registers a Pi `input` handler that calls `handleClaudeUserPromptSubmit` from the compiled Claude `user-prompt-submit` hook with `runtime: 'pi'`.
- The handler loads that hook with dynamic `import()` from `ADVISOR_HOOK_MODULE`. The specifier is relative to the skill's `hooks/pi/` folder, where Pi loads the adapter, and points at the compiled hook in `runtime/dist/`.
- The in-process call races a timer set to the advisor budget plus `PI_ADVISOR_DEADLINE_MARGIN_MS` (300 ms). The budget is `SPECKIT_CLAUDE_HOOK_TIMEOUT_MS` or 2500 ms when that variable holds no number.
- A call that hangs past the deadline delivers `renderAdvisorFallbackDirective()` output instead of the advisor context. The deadline path passes the shared `SETUP_WORDING` check to the fallback renderer, so matching prompts show the same `/doctor:setup` hint.
- With `SPECKIT_PI_ADVISOR_DEBUG` set to `1` or `true`, the handler classifies the turn in an `[advisor-debug]` line. A fallback brief is labeled `fallback(outage)`, `fallback(no-match)`, `fallback(skipped)` or `fallback(headless)` and a routed brief is labeled `head(<freshness>)`. Diagnostics carry the runtime label `pi`.

### Limits

- A failed load falls to the handler's catch, which marks the advisor as failed and adds no advisor context.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` | Code | Pi input handler that calls the shared Claude hook in process |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/prompt-advisor.vitest.ts` | Test | Dist specifier resolution, deadline, debug labels |

### Related

- [Claude Code user-prompt-submit Hook](#claude-code-user-prompt-submit-hook).

---

## OpenCode Plugin

Get advisor recommendations in OpenCode at prompt time. The plugin spawns the advisor CLI for each call and renders the brief into the conversation.

### How it works

#### Core behavior

- `.opencode/plugins/system-skilled-advisor.js` exports the plugin. It spawns `.skilled/bin/skill-advisor.cjs` for each advisor call, bounded at a 64 KiB stdin request, a 256 KiB stdout cap and a 2 KiB brief cap.
- The request carries at most the first 10,000 prompt characters, the most `advisor_recommend` accepts. Cache TTL is 5 minutes.
- The live threshold pair is `confidenceThreshold: 0.8` and `uncertaintyThreshold: 0.35`. The CLI call times out after 2500 ms with SIGKILL escalation.
- Opt-out via `SYSTEM_SKILL_ADVISOR_DISABLED=1`, the canonical kill switch or `enabled: false` in plugin config. The `SYSTEM_SKILLED_ADVISOR_*`, `SYSTEM_SKILL_ADVISOR_HOOK_DISABLED`, `SYSTEM_SKILL_ADVISOR_PLUGIN_DISABLED`, `SPECKIT_SKILL_ADVISOR_*` and `MK_SKILL_ADVISOR_*` forms are aliases, and any of them disables the whole advisor hook and plugin.
- The plugin renders through the shared `renderAdvisorBrief` contract loaded from the compiled package instead of pinning private handler paths. A degraded CLI answer, returned when the daemon is unreachable, is labeled `route: "cli-local-scorer"` and otherwise renders like any other recommendation.

#### Fallback directive

- When the CLI returns no brief, the plugin renders `renderPluginFallbackDirective`, which mirrors the hook's rule and text, the `/doctor:setup` hint included.
- The plugin keeps its own copy of the setup-wording check, because it cannot import the TypeScript hook, and a parity test holds that copy equal to the hook's.
- The output is one status line above the directives block. The status line is `Advisor: outage (<label>); route by hand: node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"<request>"}' --format json`, `Advisor: no skill matched.` or `Advisor: prompt skipped.`
- A missing prompt renders the `prompt skipped` line and an unexpected error renders the outage line.

#### Transform dedup

- Directive-lifecycle dedup reduces a repeated block to its status line in a known, confirmed session, the same as the hook.
- With the opt-in `deduplicateTransforms` option on, the plugin hashes the full advisor block for same-message transform dedup before lifecycle reduction runs.
- Reduction runs only for a block that will be delivered, so the plugin suppresses a repeated transform for the same message.

### Limits

- A budget too small for any prompt spawns nothing.
- The plugin's CLI parser keeps only `live` and `stale` freshness, so a missing skill graph reads `outage (fail_open)` in the plugin where the hook shows `outage (absent)`. Both are the outage case with the same command.

### Source

| File | Type | Role |
|---|---|---|
| `.opencode/plugins/system-skilled-advisor.js` | Code | Plugin entry: spawns the advisor CLI, caches results and renders the prompt-safe brief |
| `.skilled/bin/skill-advisor.cjs` | Code | CLI front door the plugin spawns for every advisor call |
| `.skilled/skills/system-skilled-advisor/runtime/dist/runtime/lib/render.js` | Code | Shared `renderAdvisorBrief` implementation the plugin loads |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Code | Hook-side fallback rule the plugin mirrors, with parity tested in the plugin vitest suite |
| `.opencode/plugins/tests/system-skilled-advisor.test.cjs` | Test | Cache freshness, bounded subprocess behavior, lifecycle races and cross-runtime directive parity |
| `.skilled/skills/system-skilled-advisor/runtime/tests/system-skilled-advisor-plugin.vitest.ts` | Test | Plugin behavior with a mocked advisor CLI bridge |
| `manual-testing-playbook/cli-hooks-and-plugin/opencode-plugin-bridge.md` | Playbook | Scenario CL-005 validates the plugin path that spawns the advisor CLI and falls back when needed |

### Related

- [Stable compat/index.ts Entrypoint](features--cli-surface.md#stable-compatindexts-entrypoint).
- [Claude Code user-prompt-submit Hook](#claude-code-user-prompt-submit-hook).
- [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy).

---

## Goal OpenCode Plugin

Bind an OpenCode session to a packet goal or a text objective with `/goal`. The plugin injects a compact active-goal block into the system context on every turn, rendered from the packet file, so long-running work stays oriented toward the same completion condition.

This entry lives with the Skill Advisor hook and plugin documentation because it uses the same OpenCode plugin surface: command markdown stays state-free, plugin tools own state mutation, and runtime hooks add bounded context without exposing raw state files to slash commands.

### How it works

#### State store and command router

- `.opencode/plugins/opencode-goal.js` stores one JSON goal record per OpenCode session under `.skilled/skills/.state/goal/` by default, keyed by a sanitized session id. Writes go through an in-process mutation queue and atomic temp-file rename.
- `.opencode/commands/goal-opencode.md` is a thin router. Empty arguments and `show` call `opencode_goal_status`, while `bind <packet-path>`, `unbind`, `resent`, `log <item> | <state> | <evidence>`, `packet <packet-path>`, `set`, `set --budget N`, bare text, `history`, `doctor`, `health`, `clear`, `complete`, `pause` and `resume` call `opencode_goal`.
- The packet projections come from `.skilled/hooks/goal/lib/goal-slice.cjs`, shared with the runtime-neutral goal core.

#### Passive injection

- The plugin registers `experimental.chat.system.transform`. When a session has an active goal, it appends a bounded `[active_goal:<goal-id>]` block containing status, objective, the bound packet's completion criteria one per line, last verifier result, usage counters and a directive to continue toward the objective.
- When bound to a packet the objective and prompt are projected from the packet's `goal.md` with the frontmatter stripped, and a `[goal_resend_pending]` line follows while the operator copy is behind the file.
- Objective and evidence text are sanitized before storage or injection.

#### Tools and lifecycle

- The plugin exposes two OpenCode tools: `opencode_goal` for mutation and read-only command verbs and `opencode_goal_status` for readback with the exact injection preview.
- Goal state supports `active`, `paused`, `blocked`, `usage_limited`, `budget_limited` and `complete`.
- `/goal resume` reactivates `paused`, `usage_limited` and `budget_limited` (an older version wrote the last status, nothing sets it now). The runtime-neutral core resumes `paused` only, because the other states exist on this plugin alone.
- Idle events run supervisor verification. `met` marks the goal complete, `blocked` marks it blocked, and ambiguous or missing evidence keeps it active while incrementing iterations. Injected verifiers keep precedence.
- Without an injected verifier, `OPENCODE_GOAL_VERIFIER=heuristic` uses the deterministic fail-closed default and `OPENCODE_GOAL_VERIFIER=llm` opts into `ctx.client.session.promptAsync`. Status output includes `verifier_source` with `injected`, `default-heuristic` or `default-llm` provenance after a verifier run.

#### Archive and cleanup

- Goal state does not accumulate unboundedly. `session.deleted` archives the session's state file then prunes the archive past a configurable retention window.
- `/goal history` lists archived records read-only. `/goal doctor` and `/goal health` report active/archive counts, log sizes, last sweep time and orphan candidates.
- A throttled sweep on `session.created` archives orphaned active-state files past their own age threshold. Retention windows and the sweep interval are env-configurable (`OPENCODE_GOAL_STATE_ARCHIVE_RETENTION_DAYS`, `OPENCODE_GOAL_STATE_ACTIVE_RETENTION_DAYS`, `OPENCODE_GOAL_STATE_SWEEP_INTERVAL_MS`).

#### Guarded continuation

- Continuation is default-off. `OPENCODE_GOAL_AUTONOMY=smoke` logs that a continuation would fire without calling the runtime.
- `OPENCODE_GOAL_AUTONOMY=active` may call `ctx.client.session.promptAsync` only after all gates pass: plugin enabled, real session id, active unsuppressed goal, no in-flight continuation, no pending permission or question, idle runtime status and cooldown elapsed.
- Only a 1500 ms cooldown paces continuation. No token budget, turn count or elapsed time stops it, and status output includes `provider_retry_after_ms`.

#### Live verification

- The plugin is registered and driven end-to-end in a real OpenCode session. A `opencode serve` run lists `opencode_goal` and `opencode_goal_status` in the session tool set, and a live model turn calls `opencode_goal` and persists per-session state.
- Earlier the tools failed to surface because the file carried multiple named exports. OpenCode treats every export of a plugin module as its own plugin, so the helper exports broke whole-file loading.
- The module now exports only its `default` plugin, with the test surface hanging off `MkGoalPlugin.__test`, matching the sibling plugins. Coverage is the unit suite, a tool-path test with a real `ToolContext` persist/read/clear and the live serve smoke. Active continuation remains opt-in, default-off by design.

### Source

| File | Type | Role |
|---|---|---|
| `.opencode/plugins/opencode-goal.js` | Code | State store, passive injection, tools, supervisor verification and guarded continuation |
| `.opencode/commands/goal-opencode.md` | Document | Thin command router for `opencode_goal` and `opencode_goal_status` |
| `.skilled/hooks/goal/lib/goal-slice.cjs` | Code | Packet `goal.md` projections the plugin renders from |
| `.skilled/skills/.state/goal/` | Code | Default per-session JSON state location |
| `.opencode/plugins/tests/opencode-goal-state.test.cjs` | Test | State persistence, generated prompt fields, injection, caps, sanitization, redaction and status output |
| `.opencode/plugins/tests/opencode-goal-export-contract.test.cjs` | Test | Export surface contract and full test helper key list |
| `.opencode/plugins/tests/opencode-goal-render-parity.test.cjs` | Test | Cross-implementation injection label parity and brief cache key sensitivity |
| `.opencode/plugins/tests/speckit-goal-offer-contract.test.cjs` | Test | Speckit goal-offer presentation and router contract |
| `.opencode/plugins/tests/opencode-goal-capabilities.test.cjs` | Test | History, doctor/health, resume, token budget display, retired cap env vars, provider-limit detection and retry-after recovery |
| `.opencode/plugins/tests/opencode-goal-tool-path.test.cjs` | Test | Real tool execute path and ToolContext session resolution |
| `.opencode/plugins/tests/opencode-goal-supervisor.test.cjs` | Test | Supervisor verdict mapping, injected precedence, default verifier safety matrix, LLM verifier mode and provenance |
| `.opencode/plugins/tests/opencode-goal-continuation.test.cjs` | Test | Default-off autonomy gates, smoke mode, active promptAsync dispatch and caps |
| `.opencode/plugins/tests/opencode-goal-lifecycle.test.cjs` | Test | Usage accounting, lifecycle suppression and goals that keep running past the token budget |
| `manual-testing-playbook/cli-hooks-and-plugin/goal-opencode-plugin.md` | Playbook | Operator scenario for `/goal` command and plugin behavior |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/cli-hooks-and-plugin/goal-opencode-plugin-conversation.md` | Playbook | Scenario that names this feature |

### Related

- [OpenCode Plugin](#opencode-plugin)
- [Daemon-backed skill-advisor CLI](features--cli-surface.md#daemon-backed-skill-advisor-cli)

---

## Weak Follow-Up Route-Receipt Guard

Stop a weak follow-up from steering the session onto a different skill. The shared prompt handler holds back a confidence-floored route that conflicts with the session's current route receipt.

Claude runs the handler directly. The Vibe and Pi adapters run each turn through its compiled copy, so the guard reads the same receipt store on every runtime that passes a session id.

### How it works

- When receipt tracking is enabled and the session clock is available, the handler records a receipt for a brief with a recommendation not marked confidence-floored and a non-degraded result. The receipt stores the routed skill and the session lifecycle clock. It also stores the transcript size.
- On a later turn, the handler suppresses a recommendation only when it is a floored work-intent route to a different skill and the prompt points back to earlier work.
- The saved receipt must still match the session clock, and a transcript smaller than the recorded size leaves the turn to deliver normally. A missing receipt or storage error also leaves the turn to deliver.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/lib/route-receipt.ts` | Code | Stores session route receipts and decides when a weak follow-up is suppressed |
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Code | The shared prompt handler. Checks follow-ups against receipts and prepares eligible receipt writes |
| `.skilled/skills/system-skilled-advisor/hooks/vibe/prompt-advisor.mjs` | Code | Runs Vibe turns through the handler with its receipts held until the brief is delivered |
| `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` | Code | Runs Pi turns through the handler |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/route-receipt.vitest.ts` | Test | Guard decisions, lifecycle changes, transcript shrink and receipt storage |
| `.skilled/skills/system-skilled-advisor/manual-testing-playbook/cli-hooks-and-plugin/weak-follow-up-route-receipt-guard.md` | Playbook | Scenario that names this feature |

### Related

- [Claude Code user-prompt-submit Hook](#claude-code-user-prompt-submit-hook).
- [Pi Prompt Advisor Extension](#pi-prompt-advisor-extension).

---

## Derived-Lane-Only Age Haircut

Keep routing sensitive to currency without discounting author-declared signals. Older skills see their auto-generated derived evidence softened, while explicit declarations such as `intent_signals` and trigger phrases stay authoritative.

### How it works

- `lib/lifecycle/age-haircut.ts` ages the derived lane by the author time in the skill's `graph-metadata.json`, `derived.generated_at`, with a half-life of 90 days and a floor of 0.1.
- The haircut shows up as a gap between `rawScore` and `weightedScore` in lane attribution for the derived lane.

### Limits

- A skill without that time is not aged.
- The `explicit_author`, `lexical` and `graph_causal` lanes are untouched.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/age-haircut.ts` | Code | Applies the age decay to the derived lane |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/derived.ts` | Code | Derived lane scorer that consumes the aged evidence |
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Test | Derived-lane decay application |
| `manual-testing-playbook/lifecycle-routing/age-haircut.md` | Playbook | Scenario LC-001 validates that decay applies only to the derived lane |

### Related

- [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion).
- [Lane Contribution Attribution](features--scorer-fusion.md#lane-contribution-attribution).

---

## Archive and Future Skills Indexed But Not Routed

Keep historical and staged skills available for inspection without letting them surface in live routing. Audits, history and pre-activation preview still see them.

### How it works

- `lib/lifecycle/archive-handling.ts` classifies skills under `z_archive/` and `z-future/` as indexed-but-not-routed.
- They appear in inspection surfaces (graph status, catalog, playbook cross-references) but are excluded from:
  1. `advisor_recommend` recommendations.
  2. Lane fusion scoring inputs.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/lifecycle/archive-handling.ts` | Code | Classifies z_archive and z-future skills as indexed but not routed |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Code | Skill projection that applies the archive classification |
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Test | Archived-skill exclusion |
| `manual-testing-playbook/lifecycle-routing/archive-handling.md` | Playbook | Scenario LC-003 validates that archived skills stay visible but out of routing |

### Related

- [Derived-Lane-Only Age Haircut](#derived-lane-only-age-haircut).

---

## Python CLI Shim (skill_advisor.py)

Keep pre-Phase-027 Python consumers working while routing moves to the native advisor. The shim probes the native daemon first, translates native output into the legacy JSON-array shape and falls back to the local Python scorer when native routing is unavailable or explicitly bypassed.

### How it works

- `scripts/skill_advisor.py` is the CLI surface. `scripts/skill_advisor_runtime.py` implements the local Python scorer used by `--force-local` and the fallback path.

Control flags:

| Flag / env | Effect |
| --- | --- |
| `--stdin` | Read one prompt from stdin instead of argv. |
| `--force-native` | Require native advisor. Exit with error if unavailable. |
| `--force-local` | Bypass native and use local Python scorer. |
| `--threshold <value>` | Override dual-threshold confidence cutoff (default 0.8). |
| `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED=1` | Disable advisor invocation entirely. |
| `SPECKIT_SKILL_ADVISOR_FORCE_LOCAL=1` | Env-level force-local toggle for plugin/script diagnostics. |

- The local scorer keeps a deep-loop command row, `/deep:research`, `/deep:review` or `/doctor:deep-loop`, only when the prompt types that command. For that row it reads no loop ask, refusal, question or stuck-run complaint, because the row is an `ask` the reader can decline and the native advisor reads that wording when it is available.
- The CLI drops the `typed` mark such a row carries when the prompt only mentions or refuses the command, so the degraded brief never prints a refused command as the reader's own choice.
- A skill named in plain words follows the same plain refusals as the native scorer. `_mask_refused_mentions()` blanks "skip the deep review" before any boost reads the prompt, with copies of the lists and patterns in `lib/scorer/refused-mentions.ts`.
- [Analytical Lane Fusion](features--scorer-fusion.md#analytical-lane-fusion) lists what counts. `python-ts-constant-parity.vitest.ts` fails when a copy differs, and `python-ts-parity.vitest.ts` checks that both scorers blank the same words and holds the six refusal rows of `command-prompts.jsonl`.

### Limits

- A doc path such as `/deep:review.md` is not a typed command, so it keeps no row.
- A refusal phrased another way, such as "stop the deep review", and one with anything but plain orders beside it score as before in both.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Code | CLI surface that probes native first and translates the output |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_runtime.py` | Code | Local Python scorer behind the force-local flag and the fallback path |
| `.skilled/skills/system-skilled-advisor/runtime/lib/compat/daemon-probe.ts` | Code | Daemon probe that reports native advisor availability |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/shim.vitest.ts` | Test | Shim CLI subprocess tests: native route, local fallback, stdin mode, disable flag |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compat/daemon-probe.vitest.ts` | Test | Probe freshness states: live and stale available, absent and unavailable not |
| `.skilled/skills/system-skilled-advisor/runtime/tests/python/test_skill_advisor.py` | Test | Unit tests for the shim, bench and regression scripts |
| `manual-testing-playbook/python-compat/stdin-mode.md` | Playbook | Scenario PC-001 validates stdin mode and the legacy JSON-array shape |
| `manual-testing-playbook/python-compat/force-native-force-local.md` | Playbook | Scenario PC-002 validates the force-native and force-local toggles |
| `manual-testing-playbook/python-compat/threshold-flag.md` | Playbook | Scenario PC-003 validates the threshold confidence cutoff |
| `manual-testing-playbook/compat-and-disable/python-shim-stdin.md` | Playbook | Scenario CP-001 validates the pre-027 shim stdin regression path |
| `manual-testing-playbook/compat-and-disable/force-local-force-native.md` | Playbook | Scenario CP-002 validates the shim native and local routing controls |
| `manual-testing-playbook/compat-and-disable/global-disable-flag.md` | Playbook | Scenario CP-003 validates the shared disable flag on the shim |
| `manual-testing-playbook/compat-and-disable/daemon-absent-fallback.md` | Playbook | Scenario CP-004 validates local fallback when the daemon is absent |

### Related

- [Python Regression Dataset](#python-regression-dataset).
- [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy).
- [Stable compat/index.ts Entrypoint](features--cli-surface.md#stable-compatindexts-entrypoint).

---

## Python Regression Dataset

Guard the Python compatibility surface against regressions on hand-curated P0 cases that have been stable since pre-027.

### How it works

- `scripts/skill_advisor_regression.py` reads the JSONL dataset at `scripts/fixtures/skill-advisor-regression-cases.jsonl` and exercises the Python scorer against each case.
- The current baseline is the checked-in cases passing with zero regressions under the ADR-007 parity rules. Exit code is 0 only when every case passes.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_regression.py` | Code | Regression harness that runs the dataset against the Python scorer |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/fixtures/skill-advisor-regression-cases.jsonl` | Fixture | Hand-curated P0 regression cases |
| `.skilled/skills/system-skilled-advisor/runtime/tests/parity/holdout-independent.vitest.ts` | Test | Loads the same regression corpus and audits which scoring surfaces consume it |
| `manual-testing-playbook/python-compat/regression-suite.md` | Playbook | Scenario PC-004 runs the harness and checks the pass and fail totals |

### Related

- [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy).
- [Python Bench Runner (skill_advisor_bench.py)](#python-bench-runner-skill_advisor_benchpy).
- [advisor_validate Command](features--cli-surface.md#advisor_validate-command).

---

## Python Bench Runner (skill_advisor_bench.py)

Keep latency visible from the Python surface so routing performance regressions are caught quickly, without needing a TypeScript test harness.

### How it works

- `scripts/skill_advisor_bench.py` drives the bench measurements. The design envelope is `cache-hit p95 <= 50 ms` and `uncached p95 <= 60 ms`.
- Current stable-workstation measurements are 6.989 ms (cache-hit p95) and 11.45 ms (uncached p95), well within the envelope. Daemon-side idle measurements are 0.031% CPU and 5.516 MB RSS.
- The CI wrapper at `runtime/stress-test/skill-advisor/python-bench-runner-stress.vitest.ts` verifies the subprocess surface and JSON envelope shape.

### Limits

- The envelope values are design ceilings rather than enforceable CI gates, since p95 timing varies with sandbox load.
- Tightened p95 gating belongs in a stable benchmark environment, not the stress suite.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor_bench.py` | Code | Bench harness that measures shim and native latency |
| `.skilled/skills/system-skilled-advisor/runtime/bench/` | Code | Bench harnesses and baseline files beside the Python runner |
| `manual-testing-playbook/python-compat/bench-runner.md` | Playbook | Scenario PC-005 runs the bench and checks latency against the envelope |

### Related

- [Python CLI Shim (skill_advisor.py)](#python-cli-shim-skill_advisorpy).
- [Python Regression Dataset](#python-regression-dataset).
- [advisor_validate Command](features--cli-surface.md#advisor_validate-command).
