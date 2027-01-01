---
title: "runtime/: EXECUTOR AND PROMPTS"
description: "Feature catalog for EXECUTOR and PROMPT RENDERING."
version: 1.4.11.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "executor config"
  - "executor-config.ts"
  - "configure executor"
  - "permission-mode normalization"
  - "deep-loop dispatch configuration"
  - "executor audit"
  - "executor-audit.ts"
  - "audit executor"
  - "recursion guard"
  - "dispatch-failure emission"
  - "dispatch env grant"
  - "fallback router"
  - "fallback-router.ts"
  - "route fallback"
  - "quota pool fallback"
  - "fail-fast model routing"
  - "fallback-router typed reroute"
  - "fallback-router-typed-reroute"
  - "fallback-router typed reroute runtime"
  - "executor fallback-router typed reroute"
  - "research claude config dir"
  - "claude-config-dir research"
  - "--claude-config-dir"
  - "research cli-claude-code config dir"
  - "landed iteration redispatch"
  - "redispatch once"
  - "executor_missing redispatch"
  - "findings_not_enumerated redispatch"
  - "prompt pack"
  - "prompt-pack.ts"
  - "render prompt"
  - "template token extraction"
  - "prompt placeholder variables"
  - "research prompt pack contract"
  - "research.md allowed write"
  - "Recommended Next Focus heading"
  - "research prompt pack"
---

# runtime/: EXECUTOR AND PROMPTS

**EXECUTOR**

These entries cover executor configuration, provenance audit, recursion guards, model fallback decisions and the shared secret-redaction table for deep-loop dispatch.

**PROMPT RENDERING**

These entries cover prompt-pack template rendering, placeholder validation before iteration dispatch, and the research prompt pack contract.

## Executor config

Parses and normalizes per-iteration executor configuration for native and CLI-backed deep-loop dispatch.

This feature belongs to the executor group and is catalogued as F001 in the `runtime/` inventory.

### How It Works

Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization.

A `cli-opencode` or `cli-pi` config without a model is refused with `<kind> needs a model`. Both kinds front many providers, so a default would choose the account that pays. The single-iteration dispatcher reports the same refusal as a usage error with exit 64.

`EXECUTOR_ADAPTER_CAPABILITIES` sits beside `EXECUTOR_KIND_FLAG_SUPPORT` and records, for each executor kind, its binary, prompt channel (argv, stdin or a prompt file), log format, effort surface, sandbox surface, question surface and resume. The question surface says what switches a kind's question tool off: a deny flag on the command, a permission key in its inline config, a native headless mode that never mounts the tool, a deny hook, a tool the kind does not ship, or none at all. `cli-claude-code` records `deny-flag` and passes `--disallowedTools AskUserQuestion`, `cli-opencode` records `permission-config` and denies the `question` permission in the inline config it writes under `workspace-write`, `cli-mistral-vibe` records `native-headless`, `cli-pi` records `absent` and every other kind records `none`. Resume is artifact resume for every kind: no builder passes a model-session resume flag. The schema also carries an optional `contextBudget {compactAtTokens, toolOutputBytes, skipProjectContext}` block, universal across kinds the way `governor` is and absent from `EXECUTOR_KIND_FLAG_SUPPORT` on purpose. Each kind's `contextBudgetSurfaces` record lists the channels its controls ride: `flag` for codex and pi, `env` and `flag` for claude (the inline Bash output cap is the `bashOutputMaxChars` setting passed with `--settings`), `env` and `inline-config` for opencode (the output cap merges into `OPENCODE_CONFIG_CONTENT`), `config-file` for vibe, `inherited` for native. Per kind: codex maps all three controls (`model_auto_compact_token_limit`, `tool_output_token_limit` at four bytes per token, `project_doc_max_bytes=0`); claude maps all three (`CLAUDE_CODE_AUTO_COMPACT_WINDOW`, with the 100000 window floor and `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` for a lower threshold, `bashOutputMaxChars`, `CLAUDE_CODE_DISABLE_CLAUDE_MDS`); opencode maps the output cap and project context and reports compaction as not supported, because it compacts at the model window minus a buffer (its project-context skip sets `OPENCODE_DISABLE_PROJECT_CONFIG=1` and `OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1` and returns `keepProjectPlugins`, and the caller then builds a per-run folder with `buildOpencodePluginConfigDir` that links the global config and every global and project plugin once, points `OPENCODE_CONFIG_DIR` at it and removes it when the process exits, so the repository's guard plugins still load); pi maps project context only; vibe maps all three (`auto_compact_threshold`, `[tools.bash] max_output_bytes`, `include_project_context = false`). The config templates turn a default budget on (`compactAtTokens` 160000, `toolOutputBytes` 16000, `skipProjectContext` null), and `--context-budget=off` on `/deep:research` or `/deep:review` writes null. With no flag, setup copies the stdout of `context-budget.cjs resolve-default --template <config>`, which reads `DEEP_LOOP_CONTEXT_BUDGET` (a JSON object or `off`) from the environment, then from `.skilled/hooks/hook-flags.env`, then the template, and exits 2 naming the variable on a malformed value. `/doctor:env` lists the variable and can save it to `hook-flags.env` as the repo default. `/deep:loop` items never take a budget, because the AI dispatches them directly. The fan-out runner and the single-iteration dispatcher both translate the budget through `runtime/scripts/lib/context-budget.cjs`: fan-out lineages carry it on the lineage config, and a root `contextBudget` on the fan-out config reaches every lineage entry that names none of its own, and `dispatch-iteration.cjs` takes it as one `--context-budget` JSON flag that both workflow YAMLs render from `config.executor.contextBudget`, threading it into the same shared builder. A control a kind cannot honor is reported on stderr as not supported, never guessed, and a null budget leaves every built command byte-identical. A table-driven conformance test (`tests/unit/executor-adapter-capabilities.vitest.ts`) checks each CLI kind's record against its fan-out command builder (binary, prompt channel, log format, resume, effort and sandbox surface), every kind's question surface against the record vocabulary and against the deny its builder emits, and the claude and codex records against the single-iteration dispatcher, so a builder that drifts from its record fails the test. The codex dispatcher case is skipped when the suite itself runs inside a codex session.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/executor-config.ts` | Runtime | Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization. |
| `scripts/lib/context-budget.cjs` | Runtime | Per-kind context budget translation, config-file writer, not-supported reporting, the per-run OpenCode plugin config folder (`buildOpencodePluginConfigDir`) and the `resolve-default` repo-default resolver for `DEEP_LOOP_CONTEXT_BUDGET`. |
| `scripts/dispatch-iteration.cjs` | Runtime | Single-iteration dispatch; takes the budget as one JSON flag and threads it into the shared command builder. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/executor-config.vitest.ts` | Automated test | Primary regression coverage for Executor config. |
| `tests/unit/executor-adapter-capabilities.vitest.ts` | Automated test | Conformance of each kind's capability record to the builders. |
| `tests/unit/context-budget.vitest.ts` | Automated test | Budget translation goldens, adapter wiring, fingerprint invariance, failover budget and handoff. |
| `tests/unit/dispatch-iteration.vitest.ts` | Automated test | Dispatch flag contract, per-kind golden argv and env, null-budget byte-identical cases. |

### Related

- Primary sources: `lib/deep-loop/executor-config.ts`, `tests/unit/executor-config.vitest.ts`
- [Executor audit](#executor-audit)

## Executor audit

Records executor provenance and guards recursive external-CLI dispatch inside iteration state logs.

This feature belongs to the executor group and is catalogued as F002 in the `runtime/` inventory.

### How It Works

Recursion guard, executor audit record writing, dispatch-failure emission, the dispatch environment grant record, and audited command spawning.

The recursion guard refuses a CLI dispatch before spawn, with exit 3 and a `recursion-guard-<layer>` reason. It checks five layers in order. The lineage layer fires inside a fan-out lineage and the stack layer when the kind already sits in `SPECKIT_CLI_DISPATCH_STACK`. The ancestry layer fires when the kind's binary is in the process ancestry, and the env layer when the kind's session variable is set, such as `CLAUDE_CODE_SESSION_ID`. The lockfile layer fires on a dispatch lockfile in the kind's state path.

An operator can run a dispatch from their own CLI session on purpose by setting `SPECKIT_ALLOW_HOST_SESSION_EXECUTOR=1`. Only the exact value `1` turns it on. It skips the ancestry check and the session-variable check, the two that detect the host session. The lineage, stack and lockfile layers still refuse. When the switch lets a dispatch through that would otherwise have been refused, the runner prints one stderr line naming the skipped layers. The executor record on that dispatch's receipts and failure rows then carries them as `recursionGuardRelaxed`, for example `["ancestry","env"]`. The child env filter drops the variable, so a nested dispatch never inherits it.

The synchronous runner sends the child's stdout to a file, never to a memory buffer, so a long stream-json run cannot fail with `ENOBUFS`. A caller names the file with `stdoutLogPath`; without one the runner uses a temporary file and removes it. The checks that follow, `onStdout`, `completionCheck`, the unavailable-marker scan and the opt-in model check, read the whole file up to 20 MB and its last 20 MB past that, cut at a line boundary. The terminal echo copies the file in chunks. The 10 MB `maxBuffer` now bounds stderr only. `dispatch-iteration.cjs` points the file at `iterations/iteration-NNN.out` and masks it with the fan-out lineage-log redactor after the run.

The asynchronous runner, `runAuditedExecutorCommandAsync`, gives a caller what the synchronous runner gives. The child writes stdout to the file named by `stdoutLogPath`, or to a temporary file the run removes, and the `onStdout` and `onStderr` sinks receive both streams. The caller's `dispatchEnv` keys pass the same gate, so a key outside it throws before any receipt, and the run is judged the same way: the echo switch, the `completionCheck`, the unavailable-marker scan and the opt-in model check. Stderr is held whole and handed over when the child settles, inside the same 10 MB cap, so a caller can redact it before any of it reaches the terminal.

A caller may also name `envGrant`, the credential keys this dispatch may hand the child. The narrowing runs inside the one environment build that the receipt's grant fact and the spawn both read, so the receipt never describes keys the child did not receive. A credential-shaped key the list omits is dropped and every other key stays, so PATH and the caller's own markers still let the child run and find its work. A listed key that the kind filter would drop, and that the caller could not set on the dispatch either, is refused before the INTENT receipt: one stderr line names the key and the filter, and the runner returns exit 64, the status a rejected flag gets. Both runners refuse there, so no receipt records a dispatch whose environment the runner would not allow.

The receipt carries that grant as `envGrant`, the sorted credential key names the child received and one grant id. `describeDispatchEnvGrant` keys the id by HMAC-SHA256 over the kind and each granted key with its value, under the process's run secret, so only the names and that one id reach disk, with no credential value and no per-key digest beside them, and the id cannot be reproduced outside the process that wrote the receipt. INTENT and COMPLETION carry the same fact.

`buildReceiptFacts` masks the facts it assembles with `redactJsonStrings` before `buildReceiptRecord` signs them, so a credential shape inside `command`, `args`, `cwd` or an executor string is replaced by `[redacted:<class>]`. The mask runs before the signature, so the mac covers the bytes a reader sees, and it runs for both phases, so the binding over `command`, `args`, `cwd`, `executor` and `iteration` still compares equal. A consumer that compares a receipt's `args` with the argv it passed therefore sees `[redacted:github-token]` where a token stood, never the bytes it passed.

The runner also owns the child's process group. On POSIX the child starts detached in a group of its own, so at the bound the runner sends SIGTERM to the group and then SIGKILL after `timeoutGraceMs`, 250 ms unless the caller names another grace. The group signal stands even when the leader is already gone, because a child of the leader can ignore SIGTERM and outlive it. The grace timer keeps the caller's process alive until it fires, so a caller that returns and has nothing left to do still sends that SIGKILL before it exits. Windows has no group, so the signal goes to the child alone.

A caller may also pass `abortSignal`, an `AbortSignal`. When it fires, the runner ends the child's group the same way, SIGTERM then SIGKILL after the grace, without marking the run as timed out, so the caller records why it stopped the child. The bot runner uses it for `bots stop` and for a run that writes no output for its stall bound. The listener is removed when the child settles.

The event loop stays free while the child works, which is the reason for the asynchronous form: a lease heartbeat lands during a long run. The headless bot dispatch awaits this runner with a 5 second kill grace, `DISPATCH_KILL_GRACE_MS`, so a run that hits its bound ends every process its executor started. The deep-loop iteration dispatch still calls the synchronous runner.

Two failures stay with the caller rather than ending its process. A child that exits without reading its whole prompt closes the stdin pipe under the write, and the EPIPE that follows is dropped, because the child's exit status already records the outcome. An error thrown while the run is wrapped up, such as a sink that throws or a stdout file that cannot be read, rejects the returned promise, so the caller can close its record.

A provider outage row carries an optional `resetAt` epoch-ms value beside `executorUnavailable` and `matchedMarker` when the executor states a reset time, read from a structured `resetsAt` or `resets_at` field on a JSON error or result event or a strict same-day prose `try again at` or `resets at` time. When the prose names more than one time, the first one still ahead is used. Missing, past or unparseable times leave the field off the row.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/executor-audit.ts` | Runtime | Recursion guard, executor audit record writing, dispatch-failure emission, the dispatch environment grant record, and audited command spawning. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/executor-audit.vitest.ts` | Automated test | Primary regression coverage for Executor audit. |
| `tests/executor-audit-receipts.test.ts` | Unit | Receipt facts carry the env grant and the masked args, with the held value absent from disk. |
| `tests/unit/executor-audit-async-parity.vitest.ts` | Unit | Async runner parity with the synchronous runner. |
| `tests/unit/executor-audit-abort.vitest.ts` | Unit | An aborted dispatch ends the child's process group without a timeout mark. |
| `tests/unit/executor-audit-process-group.vitest.ts` | Unit | Async process-group audit coverage. |
| `tests/unit/executor-audit-provider-reset.vitest.ts` | Unit | Provider reset-time extraction, optional `resetAt` on failure rows for both runners, and ledger schema and projection compatibility. |
| `tests/unit/dispatch-failure.vitest.ts` | Unit | Dispatch-failure event coverage. |

### Related

- Primary sources: `lib/deep-loop/executor-audit.ts`, `tests/unit/executor-audit.vitest.ts`
- [Executor config](#executor-config)
- [Fallback router](#fallback-router)

## Fallback router

Chooses whether a failed model should fall back to a configured target or fail fast.

This feature belongs to the executor group and is catalogued as F003 in the `runtime/` inventory.

### How It Works

The router looks a failed model up in a registry and returns either a fallback target in a separate quota pool or a fail-fast reason. It refuses a target in the same pool, a target the caller did not approve, a cycle and a chain longer than one hop.

One runtime caller uses it today: the fan-out runner, when a lineage stops on a `quota` failure. The registry comes from the fan-out config's `quotaPools` list, built by `scripts/lib/quota-pool-registry.cjs`. Each pool is one account with one credential source, an environment key (`credentialEnv`) or an OpenCode data home (`dataHome`, passed to the child as `XDG_DATA_HOME`). A rerouted lineage keeps its model, moves to the fallback pool, holds only that pool's credential and writes a `quota_reroute` ledger row naming both pools and the grant id. It reroutes once. With no second pool it fails with the router's `no separate-pool fallback configured` reason.

A config that names no `quotaPools` key takes the operator's default pools file, `$HOME/.local/share/opencode-pools/quota-pools.json`, and the runner names that file on stderr when it loads pools from it. `DEEP_LOOP_QUOTA_POOLS_FILE` names another file, and an empty value turns the default off. A config's own `quotaPools`, an empty list included, always wins over the file. A data-home pool covers `cli-opencode` lineages, because a data home switches an OpenCode client's account and other kinds reach the same model ids with their own keys. A data home counts as logged in when its `opencode/opencode.db` holds a credential row, which is where OpenCode 2 keeps a login, or when it holds an older `opencode/auth.json`. A pool also covers `cli-pi` lineages when its data home holds a `pi-agent/auth.json` with that account's key, because pi reads its provider keys from its agent folder and ignores an env key. A pi child on that account runs with `PI_CODING_AGENT_DIR` set to that folder, whose other entries link to the operator's `~/.pi/agent`. Vibe is not a pool kind: `vibeHome` is refused by the registry, and on macOS every `cli-mistral-vibe` lineage and single Vibe dispatch keeps its own fresh `VIBE_HOME` with the repository config and rendered hooks, runs with no token-store switch and no `MISTRAL_API_KEY`, and reads the shared macOS Keychain sign-in `ai.mistral.vibe.oidc`. Vibe serializes refreshes across processes with a lock keyed to the OS user and keychain slot, not to `VIBE_HOME`, so concurrent runs share one sign-in safely and no token file is copied in or out. On Linux a lineage with a sign-in file shares the operator's `~/.vibe` and keeps its config and hooks in `.vibe/` of its own folder. A missing sign-in fails closed with a message ending `sign in with vibe --setup`. A Vibe refusal is read from the attempt's own `export.json`, so a usage-limit code or a 402 budget body counts as a `quota` failure, and a usage limit ends the run with a clear message instead of rotating to another account.

Exhaustion is remembered per account. A `quota` failure marks the lineage's account in `$HOME/.local/share/opencode-pools/exhausted.json` until the reset the provider stated, else for six hours, and writes a `quota_account_exhausted` ledger row. A new lineage then starts on the first pool whose account is not marked, or on the first pool when every account is marked, and a reroute never targets a marked account. `DEEP_LOOP_QUOTA_STATE_FILE` names another file, and an empty value keeps the marks in memory.

A single dispatch reaches the same pools through `scripts/quota-failover-run.cjs`. It takes `opencode`, `pi` or `vibe` and then the CLI's own arguments. For `opencode` and `pi` it runs the call on the first pool for the named model whose account is not marked. When every account is marked, the one whose hold ends first gets a single try, because a mark can be stale. On a usage-limit failure it marks that account and retries on the next pool. It strips `OPENCODE_API_KEY` and adds `--standalone` for an OpenCode data-home pool. A model no pool declares runs unchanged. The `vibe` form does not read the pools: it runs in the caller's disposable `VIBE_HOME` with no token-store switch, reads the shared keychain sign-in and ends on a usage limit without rotation. It does not call the router, and no other failure class reroutes.

The failover helper reads an optional context budget from the `DEEP_LOOP_CONTEXT_BUDGET` environment variable (one JSON object), or from `.skilled/hooks/hook-flags.env` when the environment has no value, and applies it per executor kind in each attempt, reporting a control the kind cannot honor on stderr. The `/deep:loop` workflow tells the AI to launch its OpenCode, Pi and Vibe items through this helper. No runtime code path hands a dispatch off to it: the deep-loop single-iteration dispatcher (`scripts/dispatch-iteration.cjs`) builds and spawns the executor command itself and applies the budget directly through the shared command builder, and the workflow YAMLs invoke it directly. The env channel is therefore the interface for those loop items and for the operator-copied single-dispatch commands the cli-* docs document: a caller that wraps a call in `quota-failover-run.cjs` sets `DEEP_LOOP_CONTEXT_BUDGET` to the budget JSON so failover keeps the budget, and a missing or malformed value means no budget, never a guessed one. The budget reaches every path the helper runs: each pooled attempt, a call whose model has no pool (an OpenCode call gains `--standalone` so its private server reads the budget environment), and a Vibe call, whose budget is written into the config file of the call's own disposable home. An OpenCode output cap merges into the inherited `OPENCODE_CONFIG_CONTENT`, and an inherited value that is not a JSON object stops the call with exit 2 rather than being overwritten. A handoff file is written under `quota-handoffs/` beside the state file, named per process and time, so two calls that share a state file never read each other's state.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/fallback-router.ts` | Runtime | Model registry lookup, fallback target selection, disabled fallback, and fail-fast reasons. |
| `scripts/lib/quota-pool-registry.cjs` | Runtime | Builds the registry from `quotaPools`, grants each pool's credential and applies a reroute. |
| `scripts/fanout-run.cjs` | Runtime | Calls the registry on a `quota` failure, marks the account, narrows the child env and writes the `quota_reroute` row. |
| `scripts/lib/quota-account-state.cjs` | Runtime | Shared exhausted-account marks and the reset or default hold each mark keeps. |
| `scripts/quota-failover-run.cjs` | Runtime | Runs one OpenCode or pi call on the first account with quota left and retries on the next. Runs one Vibe call on the shared keychain sign-in and ends a usage limit without rotation. |
| `scripts/lib/vibe-account-home.cjs` | Runtime | Checks the shared macOS Keychain sign-in entry, finds the sign-in file off macOS, builds the Vibe child env with no token-store switches or `MISTRAL_API_KEY` and reads a Vibe export error. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fallback-router.vitest.ts` | Automated test | Primary regression coverage for Fallback router. |
| `tests/unit/quota-pool-registry.vitest.ts` | Automated test | Registry build, grants, one-hop reroute and malformed pool lists. |
| `tests/unit/fanout-run.vitest.ts` | Automated test | End-to-end reroute through the runner with a stub executor. |
| `tests/unit/quota-account-state.vitest.ts` | Automated test | Shared marks, holds and the reset pi prints. |
| `tests/unit/quota-failover-run.vitest.ts` | Automated test | Single-dispatch failover with stub `opencode` and `pi` binaries, and Vibe shared keychain sign-in, no token env or copy, missing sign-in and usage-limit end cases. |
| `tests/unit/vibe-account-home.vitest.ts` | Automated test | Keychain presence probe, sign-in file off macOS, missing sign-in error and token-store-free child env. |

### Related

- Primary sources: `lib/deep-loop/fallback-router.ts`, `tests/unit/fallback-router.vitest.ts`
- [Executor audit](#executor-audit)

## Fallback-router typed reroute

Adds typed fallback-route metadata, route trace fields, and startup graph validation for executor fallback routing.

This feature belongs to the executor group and is catalogued as F042 in the `runtime/` inventory.

### How It Works

Fallback routes can declare success and failure targets, every decision can carry `routeGroupId` and `hopIndex`, and `validateFallbackGraph()` checks missing targets, cycles, scope widening, and hop limits before dispatch.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/fallback-router.ts` | Runtime | typed fallback-router reroute + graph preflight. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fallback-router.vitest.ts` | Automated test | Primary regression coverage for Fallback-router typed reroute. |

### Related

- Primary sources: `lib/deep-loop/fallback-router.ts`, `tests/unit/fallback-router.vitest.ts`
- [executor](#executor-config) — Executor category

## Research Claude config dir

**Research Claude config dir (--claude-config-dir)**

A deep-research iteration on cli-claude-code runs Claude under the configured config dir, and the executor audit records that dir.

A deep-research run on the `cli-claude-code` executor runs Claude under a configured config dir, the same way review does. The flag is optional for research, and an empty value means no config dir is set. Review still requires the flag on `cli-claude-code`, and every other executor refuses it.

### How It Works

#### Flag Validation

`runtime/scripts/dispatch-iteration.cjs` validates `--claude-config-dir` for both loop types. A review run on `cli-claude-code` without the flag fails with `missing required flag '--claude-config-dir'`. A research run accepts the flag. Any executor other than `cli-claude-code` refuses it with `flag '--claude-config-dir' is only valid with --executor cli-claude-code`.

#### Command Forwarding

The `if_cli_claude_code` branch of `.skilled/commands/deep/assets/deep-research.yaml` forwards the configured dir to the dispatch command with a render hint. A contract test pins that branch in both command YAMLs, so a one-sided edit fails the suite.

#### Audit Record

The executor audit row for a research iteration carries the configured dir, so an operator can read which Claude config an iteration used from the audit alone.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Script | Validates the flag per loop type and passes the dir into the Claude run. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Command workflow | The `if_cli_claude_code` branch forwards the configured dir. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Shared | Reads `executor.configDir` into the audit row. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` | Vitest | Flag refusal and acceptance cases for research and review. |
| `.skilled/skills/system-deep-loop/runtime/tests/executor-audit-cli-branch-receipts.test.ts` | Vitest | Research twin of the claude-code branch receipt; the audit row carries the configured dir. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-branch-contract.vitest.ts` | Vitest | Pins the `if_cli_claude_code` branch in both command YAMLs. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/executor/research-claude-config-dir.md` | Manual playbook | DLR-064: research on `cli-claude-code` runs under the configured Claude config dir. |

### Related

- [Executor config](#executor-config) - Executor configuration
- [Fallback router](#fallback-router) - Fallback routing

## Landed iteration is not redispatched

**Landed iteration is not redispatched (redispatch_once)**

A research or review iteration that already landed is not dispatched a second time when its verify check fails with executor_missing, findings_not_enumerated or ledger_backing_missing.

When the mechanical leaf check fails, the workflow may re-run the iteration dispatch once. For three failure reasons the iteration has already landed: the narrative, state record and delta all exist, and a second leaf would refuse to overwrite them. For those reasons the workflow does not redispatch the iteration.

### How It Works

#### Redispatch Filter

The `redispatch_once` step in `.skilled/commands/deep/assets/deep-research.yaml` and `deep-review.yaml` re-runs `step_dispatch_iteration` once for the same iteration number, then re-runs the check. It skips that redispatch when the failure reason is `executor_missing`, `findings_not_enumerated` or `ledger_backing_missing`.

#### Outcome When Skipped

The iteration is treated as still failing, with no second dispatch. If the check still fails, the iteration is recorded as error and the loop continues. The workflow never dispatches a given iteration more than once.

#### Verify Step Note

The verify step's `command_note` names the skipped reasons, so the written workflow and the redispatch filter agree.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-research.yaml` | Command workflow | The `redispatch_once` reason filter and the verify step's `command_note`. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | The same reason filter for review iterations. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/verify-iteration.vitest.ts` | Vitest | Reason-table case and a YAML-reading assertion on both command files. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts` | Vitest | Landed-plus-error-row fixture for research. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | Landed-plus-error-row fixture for review. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/executor/landed-iteration-skips-redispatch.md` | Manual playbook | DLR-063: a landed iteration is not dispatched a second time. |

### Related

- [Executor audit](#executor-audit)
- [Fallback router](#fallback-router) - Fallback routing

## Prompt pack

Renders prompt-pack templates with checked placeholder variables.

This feature belongs to the prompt rendering group and is catalogued as F004 in the `runtime/` inventory.

### How It Works

#### Token Substitution

Template token extraction, strict variable names, missing-token failures, and render output.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

#### Byte Budget

`renderPromptPack` takes an optional third `options` argument; when `options.budget` is a `PromptBudget`, the renderer measures the bytes between the named section heading and the next `## ` heading. At or under `maxSectionBytes`, and for every caller that passes no budget, the render is byte-identical to plain substitution.

Over the budget, `applyPromptBudget` drops whole lines from the end of one `cutOrder` variable at a time, in cut order. A line that starts with a `mustKeep` marker is never dropped, and a variable outside `cutOrder` is never touched. It stops when the section with its report line fits or nothing cuttable is left. The section then ends with one visible `[prompt budget] <section> <before> -> <after> bytes, budget <maxSectionBytes>, cut <n> lines from <variables>` line, which adds `, over whole-prompt budget <maxPromptBytes>` when the whole prompt is still over.

#### Exported Surface

`renderPromptPack`, the pure `applyPromptBudget(template, variables, budget)`, the `PromptPackVariables`, `PromptBudget` and `PromptPackRenderOptions` types, `PromptPackError`, and `validatePromptPackTemplate` for present, missing and extra variables.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/prompt-pack.ts` | Runtime | Template token extraction, strict variable names, missing-token failures, render output, and the optional section byte budget. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/prompt-pack.vitest.ts` | Automated test | Primary regression coverage for Prompt pack, including the byte-budget cut, must-keep and report-line cases. |

### Related

- Primary sources: `lib/deep-loop/prompt-pack.ts`, `tests/unit/prompt-pack.vitest.ts`

## Research prompt pack contract

The research prompt pack lists a conditional allowed write for the run's research/research.md and names the Recommended Next Focus heading the reducer parses.

The research prompt pack is the rendered per-iteration instruction set for research runs. It matches the research agent definition on two points: a conditional allowed write for the run's `research/research.md`, and the `Recommended Next Focus` heading that the reducer parses to choose the next focus. A third contract point ties the pack to the strategy the reducer writes: one CONSTRAINTS line sends the leaf to the strategy's `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` sections before it reads a source again or re-proves a claim.

### How It Works

#### Conditional research.md Write

The pack's allowed-write list carries the run's `research/research.md` as one conditional entry, worded relative to the `iterations/` directory. The pack renders the entry the same way the agent definition states the rule.

#### Recommended Next Focus Heading

The pack names the `Recommended Next Focus` heading, the heading the reducer reads from the latest leaf when it derives the next focus. The heading is part of the contract the reducer depends on.

#### Sources And Claims Constraint

One CONSTRAINTS line tells the leaf to check `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` in the strategy file before it re-reads a source or re-proves a claim, and to skip work an earlier iteration already covered unless the current focus needs a different part of it. The reducer writes both sections, so the line stops the leaf repeating a read or a confirmation the run already holds.

#### Read And Log Rules And Reducer Summary

Two more CONSTRAINTS lines bound what an iteration reads. The read and log rules tell the leaf to find with `rg -n` first, read at most 80 lines around a hit with `sed -n`, never read a file of more than 300 lines whole, not reread a file it already read unless it edited it or needs a range it has not seen, send test and gate output to a log file, print the failure count, then `tail -40` the log. The reducer summary rule tells the leaf to read the reducer's summary in the strategy and dashboard files plus the last 50 rows of the state log (`tail -n 50`) instead of the whole log, keeping open questions verbatim and consulting, never editing, the strategy's reducer-built SOURCES ALREADY READ section. The review pack carries the same two lines with the machine-owned FILES UNDER REVIEW table in that place, since review has no sources list, and the fan-out CLI output contract in `runtime/scripts/fanout-run.cjs` repeats them for detached executors, so native agents and CLI leaves read under the same budget.

#### Rendering

`runtime/lib/deep-loop/prompt-pack.ts` renders the pack by token substitution and throws on a missing variable. The research `render_prompt_pack` step in `.skilled/commands/deep/assets/deep-research.yaml` passes an `options.budget` for the `## STATE` section. Under the budget the render is byte-identical to a render with no budget. Over it, the renderer drops whole lines from the end of the `last_3_summaries`, `carried_forward_open_questions` and `state_summary` variables in that order, never a line that starts with a must-keep marker, and ends the section with one `[prompt budget]` line that names the byte change, the line count and the cut variables, adding the whole-prompt note when the whole render is still over its own budget. That line is the record of the trimmed content and the only trace a cut leaves in the prompt file. The conditional entry is carried in the template text, so the command YAMLs need no new render variable.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` | Template | Carries the conditional allowed-write entry for `research.md`, the sources-and-claims constraint line, and the read-and-log and reducer-summary constraint lines. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts` | Shared | Renders the pack by token substitution and trims the budgeted `## STATE` section. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Command workflow | The `render_prompt_pack` step's `budget` block, passed to the renderer as `options.budget`. |
| `.skilled/agents/deep-research.md` | Agent contract | The rule the rendered pack must match. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/prompt-pack.vitest.ts` | Vitest | Rendered-pack case for the research write entry, the agent and pack lockstep case, and the prompt budget cases. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/prompt-rendering/research-prompt-pack-contract.md` | Manual playbook | DLR-060: the conditional research.md write path and the Recommended Next Focus heading. |

### Related

- [Prompt pack](#prompt-pack) - Prompt pack rendering
