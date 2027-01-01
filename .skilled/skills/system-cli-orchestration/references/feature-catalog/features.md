---
title: "system-cli-orchestration: Features"
description: "What each feature of system-cli-orchestration does and which files hold it."
trigger_phrases:
  - "cli executor two-axis dispatch routing"
  - "compiled routing and legacy fallback"
  - "shared dispatch inspector and pi authorization gate"
  - "opencode version detection"
  - "mistral vibe dispatch mode"
importance_tier: "normal"
contextType: "general"
version: 1.7.28.0
---

# system-cli-orchestration: Features

[All features](feature-catalog.md) · [CLI Executor Two-Axis Dispatch Routing](#cli-executor-two-axis-dispatch-routing) · [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback) · [Shared Dispatch Inspector And Pi Authorization Gate](#shared-dispatch-inspector-and-pi-authorization-gate) · [OpenCode Version Detection](#opencode-version-detection) · [Mistral Vibe Dispatch Mode](#mistral-vibe-dispatch-mode)

---

## CLI Executor Two-Axis Dispatch Routing

Use this to see how the hub picks the CLI executor that runs a request. Two config files make the choice together.

### How it works

- `mode-registry.json` and `hub-router.json` jointly resolve a request to a single executor, an ordered bundle, or a deferred disambiguation across the hub's five modes.
- `system-cli-orchestration` is registry-driven: `mode-registry.json` lists all five modes in one `modes[]` array, and `hub-router.json` decides whether a request resolves to a single mode, an ordered bundle, or a deferred disambiguation.
- The five executor packets, `cli-opencode`, `cli-claude-code`, `cli-codex`, `cli-pi` and `cli-mistral-vibe`, are `packetKind: "workflow"`. Each one classifies dispatch intent, chooses or confirms a provider and conducts the dispatched session.
- Every workflow packet orchestrates a CLI binary whose dispatched writes land in this repository's own workspace (`mutatesWorkspace: true`). The five workflows are primary, independently-routable dispatch workflows rather than variants layered on a shared backend, and `tieBreak` lists all five, with no transport to order after them.
- Resolution reads `hub-router.json`, scores `routerSignals` and `vocabularyClasses`, applies `routerPolicy.tieBreak`, then reads `mode-registry.json` for each candidate's `packetKind`, `backendKind`, `toolSurface`, and `advisorRouting` before loading the selected packet(s).
- A request that names a DeepSeek model with a runtime goes to that runtime, so "use cli-opencode with deepseek-v4.1-flash" resolves to `cli-opencode`.
- The router resolves to `single` (one dominant executor signal routes to one mode), an `orderedBundle` (multiple explicitly requested executors route in tie-break order), or a `defer`.
- A `defer` means unclear or contradictory dispatch intent asks for disambiguation. The router does not silently default to `cli-opencode` on genuine ambiguity.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-cli-orchestration/ROUTER.md` | Document | §5 states the two-axis model, routing rule, and outcome set. |
| `.skilled/skills/system-cli-orchestration/mode-registry.json` | Config | Declarative registry for the five executor packets. It declares no extension, because every mode in this hub is a workflow that writes into this repository's workspace. |
| `.skilled/skills/system-cli-orchestration/hub-router.json` | Config | Router signals, vocabulary classes, and tie-break policy. |
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Test | Structural hub conformance, including the tool-surface-union invariant. |

### Related

- [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback): the opt-in compiled-routing layer that resolves ahead of this registry-driven routing when enabled.

---

## Compiled Routing And Legacy Fallback

Use this to understand the compiled routing fast path. It can resolve the mode before registry-driven routing runs, and one flag switches it off.

**Example:** `node .skilled/bin/compiled-route-status.cjs --hub system-cli-orchestration`

### How it works

- `system-cli-orchestration`'s `ROUTER.md` carries a default-on, flag-gated, additive directive that asks the compiled per-hub router contract to resolve the mode before falling through to the mode-registry-driven routing described in [CLI Executor Two-Axis Dispatch Routing](#cli-executor-two-axis-dispatch-routing).
- The directive is on by default for `system-cli-orchestration` (a member of the per-hub default-on cohort): the compiled front door resolves and `system-cli-orchestration` follows the returned decision directly. Because compiled routing is verified byte-identical to legacy on every recorded scenario (`compiledRouting.subVerdict: 'compiled-serving'`), this is a transparent implementation swap, not a behavior change. Setting `SPECKIT_COMPILED_ROUTING=0` is the explicit kill-switch: it forces `system-cli-orchestration` (and every eligible hub) back to legacy registry-driven routing.
- By default (and always when `SPECKIT_COMPILED_ROUTING=1`), the directive shells out to `node .skilled/bin/compiled-route.cjs --hub system-cli-orchestration --prompt-file <task-file>` (write the task there with your file tool, never a heredoc) before running the registry-driven routing above.
- The front door is a thin, promoted delegate: it resolves `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` and calls `resolveRoute(hubId, taskText)`, which authorizes a compiled decision only when BOTH the tri-state runtime flag permits it AND `system-cli-orchestration`'s promoted activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-cli-orchestration/manifest.json`) reports `servingAuthority: "compiled"`. Any other combination, or any error while resolving, prints the legacy sentinel and `system-cli-orchestration` routes unchanged.
- As of this writing, `system-cli-orchestration`'s promoted manifest already reports `servingAuthority: "compiled"` and `shadowOnly: false`, and `system-cli-orchestration` is a member of the per-hub default-on cohort, so with the flag unset, compiled routing serves by default.
- `SPECKIT_COMPILED_ROUTING=0`, `false`, or `off` forces legacy. Unrecognized nonempty values fail closed to legacy, and the activation manifest must still authorize compiled serving.
- `SPECKIT_COMPILED_ROUTING` is tri-state, parsed identically by the resolver and by the advisor-side consumption path. Both sides read one per-hub default-on cohort: `system-cli-orchestration` (like all seven eligible hubs) is now a member of the resolver's cohort, so `system-cli-orchestration`'s hub-routing directive resolves to compiled serving when the flag is unset.
- The advisor-side `compiledRoute` enrichment cohort, read in `system-skilled-advisor/runtime/lib/compiled-routing-flag.ts`, comes from the same hub registry as the resolver's, `.skilled/bin/lib/compiled-routing/hub-registry.json`.
- `1` force-enables compiled resolution wherever the manifest also authorizes it.
- `0`, `false`, or `off` is an explicit fleet-wide kill-switch that forces legacy regardless of manifest state. Any other value fails closed to legacy.
- `SPECKIT_COMPILED_ROUTING_DEBUG` gates optional stderr-only breadcrumbs for a fallback decision and never changes the served outcome.
- A served compiled decision returns one of four actions: `route` (use the returned `targets`), `clarify` or `defer` (disambiguate before proceeding), or `reject` (refuse), which the `system-cli-orchestration` directive follows directly.
- A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`. The same decision, when returned inside `advisor_recommend`, is additionally attached to that recommendation's `compiledRoute` field and threaded into brief rendering as `metadata.compiledRouteSummary`.
- See [the advisor_recommend command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) for the shared advisor-side consumption path.
- The status probe reports `system-cli-orchestration`'s current serving posture as one stable JSON record with a `causeCode`:
  - `compiled-serving` when the flag permits, the manifest authorizes, and the engine actually routes.
  - `flag-off` or `legacy-authority` when the manifest is ready but the flag or manifest authority withholds it (expected drift, not breakage).
  - `missing-manifest` when the status probe cannot load a valid promoted manifest.
  - `stale-manifest` when the compiled manifest no longer matches current policy.
  - `identity-mismatch` when the engine returns a different policy hash or generation than the manifest selected.
  - `engine-throw` when the engine throws while the flag and manifest authorize compiled serving (a genuine break, distinct from expected drift).
- See [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) for the `SPECKIT_COMPILED_ROUTING` flag-governance entry.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-cli-orchestration/ROUTER.md` | Document | Carries the default-on compiled-routing directive `system-cli-orchestration` follows. `SKILL.md` points at it. |
| `.skilled/bin/compiled-route.cjs` | Code | Promoted CLI front door the directive shells out to. |
| `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` | Code | Tri-state flag parsing and the manifest serving-authority gate. |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-cli-orchestration/manifest.json` | Config | `system-cli-orchestration`'s promoted activation manifest (serving authority, shadow status, selected policy). |
| `.skilled/bin/compiled-route-status.cjs` | Code | Per-hub serving-status probe with a drift-vs-break `causeCode`. |
| `.skilled/bin/compiled-routing-foundation.vitest.ts` | Test | Resolver, tri-state flag, and promoted-closure parity coverage. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compiled-routing-consumption.vitest.ts` | Test | Advisor-side attach/consume/invalidate coverage shared by every eligible hub. |

### Related

- [CLI Executor Two-Axis Dispatch Routing](#cli-executor-two-axis-dispatch-routing): the registry-driven routing this directive resolves ahead of.
- [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance): `SPECKIT_COMPILED_ROUTING` flag governance (phased defaults, eligibility, serving status, drift, kill-switch).
- [The advisor_recommend command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command): how `advisor_recommend` attaches or omits `compiledRoute`.

---

## Shared Dispatch Inspector And Pi Authorization Gate

Use this to see how a Bash command is judged before an external CLI dispatch runs. One shared inspector classifies the command for every runtime.

### How it works

- One runtime-neutral inspector classifies a Bash command as `direct`, `ambiguous` or `none`, and the Pi preflight gate turns that classification into an allow/deny authorization decision. Claude, Codex and Pi call the shared cores directly, and Mistral Vibe calls the same rule engine from its repo-guards preflight. It recognizes all five executors.
- The dispatch hooks share one runtime-neutral inspector that decides whether a Bash command is an external-CLI dispatch, and under Pi whether that dispatch is authorized. The inspector (`inspectDispatch` in `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs`) tokenizes a bounded command without evaluating it and returns exactly one classification:
  - `direct`: exactly one proven command-position executor (e.g. `pi -p x`, `codex exec -p x`, `opencode run x`, `opencode run x`).
  - `ambiguous`: an executor-shaped candidate that cannot be pinned to a single direct executor, such as a variable (`$CLI -p x`), an alias, a command substitution, an unknown wrapper, a variable prompt, or two dispatch segments.
  - `none`: no dispatch evidence.
- The OpenCode executor name is a version family rather than a fixed binary. `OPENCODE_EXECUTOR_RE` in the same module admits any `opencode<digits>` basename, and the `DISPATCH_SHAPES` row `\bopencode\d*\s+run\b` maps that shape to `cli-opencode`, so `opencode run x` is `direct cli-opencode` exactly as `opencode run x` is.
- The name decides only which packet owns the dispatch. Which OpenCode generation the run reaches is a separate question, answered by the rule checks from the binary's own `--version` output (see Version-Aware Rule Checks).
- A shell `-c` wrapper (`bash -c`, `sh -c`, `zsh -c` or `dash -c`) is not an unknown wrapper: the inspector classifies the quoted command it runs, so `bash -c 'pi -p task'` is `direct cli-pi`. A variable counts as an executor only in command position, so `mkdir -p "$DIR"` and `node -p "$EXPR"` are `none`.
- The same classification feeds two consumers: the observational audit trail (`matchDispatchShape` / `recordDispatch`, which records only `direct` dispatches) and the Pi authorization gate (`shouldDenyPiDispatch`). Claude, Codex and Pi call the shared cores directly. A separate rule engine evaluates a dispatch skill's hard rules against the same command before it is spawned.
- Quote-safe executor normalization: a quoted command-position token still names the binary the shell will run, so `"pi" -p x` invokes `pi` exactly as the bare form does. The inspector classifies such a quote-safe executor as `direct` by exact basename membership, identical to its unquoted twin, and also resolves quoted executors behind a transparent `env KEY=v` wrapper.
- Exact basename membership admits only a real executor name, so multi-word quoted prose (`"pi -p task"` as a single token) and a quoted token used as an argument (`echo "pi" -p "hi"`) correctly remain `none`.

#### Classification To Authorization

- `shouldDenyPiDispatch` maps the inspector's `kind` to an allow/deny decision for a Pi `bash` `tool_call`:
  - `none` → no-op (not a dispatch, so the preflight returns early).
  - `ambiguous` → deny, because the command does not prove one direct executor.
  - `direct` → deny unless the user's own request asks for the matching executor (or a `/deep:* --executor=cli-X` override authorizes it). The request can use the skill name (`cli-codex`), a multi-word natural name anywhere (`Claude Code`, `Mistral Vibe`, `cli claude code`, `use Claude Code`) or a one-word name right after an intent verb (`use codex`, `have claude review it`, `delegate it to pi`).
  - A name inside a path, or followed by a surface noun such as `hooks`, `adapter` or `extension`, never counts. Quoting, negation, retraction and the reset form apply to natural names the same way they apply to skill names.
- The gate reads the user's original request text (captured before sibling transforms and stripped of injected directives) so that an explicit, un-negated executor mention is what authorizes a dispatch, not the injected advisor or spec-gate content.

#### Cross-Runtime Scope

- The Claude and Codex dispatch hooks consume the same shared inspector for their preflight and post-tool audit adapters. The `DISPATCH_SHAPES` registry is the single source of truth shared between the audit and preflight twins, so they can never disagree about what counts as a dispatch. A classification change in the shared inspector is therefore a cross-runtime change by construction.

#### Version-Aware Rule Checks

- A second authorization surface evaluates hard rules against the composed command before it is spawned.
- `evaluate` in `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` reads the `hard-rules.json` sidecar beside a dispatch skill's `SKILL.md` through `readHardRules`, which fails open to an empty list on any read, parse, or shape error, and runs each declared check against the command text. The Claude, Codex and Pi preflight lints and the Mistral Vibe preflight adapter call this engine, so an ad-hoc dispatch is judged before the process starts.
- Rules are version-scoped. Each rule declares an `appliesTo` list of version families, and when the command invokes an OpenCode binary the engine resolves that binary's family through `.skilled/hooks/cli-dispatch/lib/opencode-version.mjs`. That resolver parses the first supported version token in the binary's `--version` output under a three-second probe timeout, maps major 2 to `v2` and anything else to `unknown`, and caches the answer by canonical path, size, and modification time. A rule whose `appliesTo` list excludes the resolved family is skipped.
- When the family stays `unknown`, every rule is applied, rules that cover every supported family keep their declared severity and version-specific rules are downgraded to `warn`, so a failed probe or an unrecognized install cannot block a dispatch over advice that may not apply. A check that throws is treated as passing, because a rule bug must never block the dispatch it observes.

#### Rules For Every Shell Command

- The same engine holds three rules that belong to no skill, so they apply to a command with no dispatch too.
- `process-env-dump.mjs` refuses a command that would print a process environment. `process-kill-pattern.mjs` refuses one that would kill processes by pattern or by a shared name. `heavy-run-required.mjs` refuses a full test suite or build that starts outside `.skilled/bin/heavy-run`. That third rule is off until `SYSTEM_HEAVY_RUN_GUARD_ENABLED` is set.
- Each verdict comes back as a `block` from a pseudo-skill, `heavy-run-guard` for the third. The Pi preflight calls the rules by name when a command holds no dispatch.
- The `cli-opencode` sidecar at `.skilled/skills/system-cli-orchestration/cli-opencode/hard-rules.json` carries four OpenCode rules, every one scoped to `v2`.
- `stdin-redirect-required` and `explicit-model-required` are blocking errors.
- `v2-slash-prompt-route` (warn) covers the case where `run` does not expand a slash-command prompt and the dispatch has to use the server API route instead.
- `share-requires-confirmation` (warn) covers `--share`, which is not a `run` flag.

The shared rule files:

| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Shared | Reads a skill's `hard-rules.json` sidecar and evaluates each declared rule against the composed command before it is spawned, filtering by the resolved OpenCode family and downgrading version-specific rules when the family is unknown. |
| `.skilled/hooks/cli-dispatch/lib/opencode-version.mjs` | Shared | Version resolver for the rule filter: parses a binary's `--version` output into `v2` or `unknown` under a bounded probe and caches by canonical path, size, and modification time. |
| `.skilled/hooks/cli-dispatch/lib/process-env-dump.mjs` | Shared | Names the form of a command that would print a process environment. |
| `.skilled/hooks/cli-dispatch/lib/process-kill-pattern.mjs` | Shared | Names the form of a command that would kill processes by pattern or shared name. |
| `.skilled/hooks/cli-dispatch/lib/heavy-run-required.mjs` | Shared | Names the full suite or build a command would start outside `heavy-run`. Off by default. |
| `.skilled/skills/system-cli-orchestration/cli-opencode/hard-rules.json` | Shared | The `cli-opencode` rule sidecar: rule id, check id, message, severity, and the `appliesTo` version list for each rule. |

Run the shared inspector suite (`npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs`) and the Pi preflight suite (`npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts`). All cases are expected to pass.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` | Code | `inspectDispatch` classification (`direct`/`ambiguous`/`none`), `directExecutor` quote-safe normalization and the `opencode<digits>` executor regex, `matchDispatchShape`, `recordDispatch`. |
| `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts` | Code | `shouldDenyPiDispatch` authorization gate and the `tool_call` deny path. |
| `.skilled/hooks/cli-dispatch/claude/dispatch-preflight-lint.mjs` | Code | Preflight twin consuming the shared inspector. |
| `.skilled/hooks/cli-dispatch/codex/dispatch-preflight-lint.mjs` | Code | Preflight twin consuming the shared inspector. |
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs` | Test | Inspector classification table, including the quote-safe executor rows and prose/argument controls, plus the OpenCode version-resolution rows and the `DISPATCH_SHAPES` registry test. |
| `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts` | Test | `shouldDenyPiDispatch` authorization contract and the `tool_call` gate. |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Test | Sidecar reading, the check-registry bijection, the `appliesTo` version filter, the unknown-version severity downgrade and `opencode run` evaluation. |
| `.skilled/hooks/cli-dispatch/lib/heavy-run-required.test.mjs` | Test | Refused and allowed suite and build commands, and the switch that turns the rule on. |
| `.skilled/skills/system-cli-orchestration/manual-testing-playbook/plugins-and-hooks/cli-dispatch-preflight-authorization.md` | Playbook | Scenario that names this feature |

### Related

- [CLI Executor Two-Axis Dispatch Routing](#cli-executor-two-axis-dispatch-routing): hub-level routing that selects which executor packet composes a dispatch (distinct from the hook-level inspection here).
- [The cli-dispatch preflight authorization scenario](../../manual-testing-playbook/plugins-and-hooks/cli-dispatch-preflight-authorization.md).

---

## OpenCode Version Detection

Use this to see how a `cli-opencode` dispatch checks the installed OpenCode before it runs. The binary's own `--version` output decides, never its name.

### How it works

- A `cli-opencode` lineage runs OpenCode 2, the only supported major. The runtime resolves the binary, parses its `--version` output into a version family, and refuses the lineage unless that family is `v2`.
- The family always comes from the parsed probe output, never from the binary name. A binary named `opencode` that reports a 2.x version is dispatched with the OpenCode 2 command line, and one that reports any other version is refused with the probe output in the message. Install and the capability surface live in [the install and versions reference](../../cli-opencode/references/install-and-versions.md).
- `resolveOpencodeBinary` returns the command name, the executable path, and the parsed version family for one dispatch. `OPENCODE_BIN` overrides the search: a bare name is resolved through `env.PATH`, a path is used as it stands, and an override that does not resolve is an error rather than a fallback. Without the override, the resolver takes the first `opencode` in `PATH` order.
- The probe runs the resolved executable with `--version` under a bounded timeout and joins its standard output and standard error. `parseOpencodeVersion` then reads the first version token in that text: major 2 is `v2`, and every other major or shape is `unknown`. A leading word and a prerelease or build suffix are tolerated, so `2.0.0`, `2.0.0-rc.1`, and `opencode v2.0.32` all parse.
- A binary that cannot be found, a probe that fails or times out, and output with no supported version token all raise `E_OPENCODE_UNRESOLVED`, and the message includes the probe output. Successful probes are cached by canonical path, size, and modification time, and `clearOpencodeVersionCache` empties that cache.
- `buildLineageCommand` routes a lineage to its kind adapter, and the `cli-opencode` adapter composes the argv. It refuses with an input error when the executor cannot be resolved, so an absent binary is a refusal before the run rather than a spawn failure inside it.
- The argv is `run --standalone -m <model>#<effort> --format json --auto`, with the effort folded into the model selector when one is set. Under `workspace-write`, the default when no sandbox mode is set, the builder also hands the child an inline `OPENCODE_CONFIG_CONTENT` that denies `external_directory`. That stops the file tools at the working directory but not Bash, which can still write anywhere.
- `danger-full-access` adds no deny. An explicit `read-only` runs with `--agent build` and an inline `OPENCODE_CONFIG_CONTENT` that denies every action with `*`, then allows only `read`, `grep`, `glob` and `list` and denies `external_directory`, at the top level and on the `build` agent.
- Before dispatch the builder resolves that agent with `opencode debug agents --standalone` and refuses the lineage when any non-read action is left open. That is a tool gate inside OpenCode, recorded as `sandboxEnforcement` `compensating`, not an OS sandbox.
- OpenCode 2 has no directory flag, so the builder sets the spawn `cwd` to the directory root instead.
- The native lineage kind has no fan-out adapter. `buildLineageCommand` refuses a `native` lineage, and a fan-out that expands to one is refused before any spawn, because OpenCode 2 `run` cannot start a registered command. `native` remains the single-executor default, dispatched by the workflow.
- Run the dual-dispatch suite (`npx vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts .skilled/skills/system-deep-loop/runtime/tests/unit/opencode-dual-dispatch.vitest.ts`). All cases are expected to pass.

### Limits

- The family is never inferred from the executable name, and the resolver does not fall back to another candidate once a binary has been chosen. A probe failure is therefore a refusal, not a silent switch to another generation, and the refusal message includes the probe output so the operator can see what the binary reported.
- The hook-side resolver at `.skilled/hooks/cli-dispatch/lib/opencode-version.mjs` applies the same parse rule to the binary named by a dispatch command, and the dispatch rule checks use it to select the version-scoped rules for that command. Its `SUPPORTED_FAMILIES` list holds `v2` alone, so a binary that reports any other version reads as `unknown` and the rule engine applies every rule to it rather than skipping the version-scoped ones. The two surfaces implement the same version rule as separate copies, and a parity test keeps them aligned.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/opencode-version.cjs` | Code | `resolveOpencodeBinary` resolution and probe, `parseOpencodeVersion` family mapping, the `E_OPENCODE_UNRESOLVED` refusal, and the metadata-keyed probe cache. |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Code | The `cli-opencode` lineage builder that composes the OpenCode 2 argv, the native lineage refusal, and the `isOpencodeBinaryAvailable` preflight. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/opencode-dual-dispatch.vitest.ts` | Test | Version resolution cases, the lineage argv cases, the native refusal, the adversarial resolver cases, and the parser parity check against the hook-side resolver. |

### Related

- [Shared Dispatch Inspector And Pi Authorization Gate](#shared-dispatch-inspector-and-pi-authorization-gate): the hook-side inspector and the version-aware rule checks that consume the same parse rule.
- [CLI Executor Two-Axis Dispatch Routing](#cli-executor-two-axis-dispatch-routing): hub-level routing that selects the `cli-opencode` packet in the first place.

---

## Mistral Vibe Dispatch Mode

Use this to run one task through the Mistral Vibe CLI in print mode. The mode is experimental.

### How it works

- `cli-mistral-vibe` is the fifth workflow mode. It composes and checks a one-task `vibe -p` print-mode dispatch over a closed single-alias DeepSeek V4.1 Flash roster, and it remains experimental. Print mode is pinned on vibe 3.2 from 3.2.4, with captures in this repository. The roster row is hand-written, `allowed_models` closes the roster by model name, and ACP (`vibe-acp`) is deferred.
- Vibe picks its model and its reasoning effort from a config row. Vibe 3.2.4 added a `--thinking` flag that overrides the row, so the packet fixes the model through a hand-written roster row, keeps the row at `max` and has the closed-roster rule refuse any other level but `high` for `mistral-5-flash`. A caller reaches the mode through the hub like any sibling.

#### Routing

- The hub selects the mode on Vibe vocabulary only: `mistral vibe`, `ask vibe to`, `use vibe to`, `vibe -p`, `vibe print mode` and `delegate to vibe`. The bare word "vibe" never routes, because it is ordinary design language. A request that names a DeepSeek model with another runtime stays on that runtime. Once the mode is selected, stage two loads the packet's CLI reference and its prompt-quality card.

#### The Dispatch Shape

- A dispatch starts from a fresh scratch directory outside the checkout, points `VIBE_HOME` at a directory inside it and copies the repository's `.vibe/config.toml` into that home. It copies no token file and leaves `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING` and `VIBE_CLI_OIDC_ENABLED` unset, with no `MISTRAL_API_KEY`: the run reads the shared macOS Keychain sign-in `ai.mistral.vibe.oidc`, which concurrent runs in separate temp homes share safely.
- It probes `command -v vibe` and `vibe --version` for `vibe 3.2.4` or a later 3.2 patch, renders the repository hooks into the home, then runs `AI_SESSION_CHILD=1 vibe -p TEXT --model <alias> --output-dir DIR </dev/null`, with `VIBE_SPEC_FOLDER` naming the packet when the task has one. A missing keychain entry fails closed with a message ending `sign in with vibe --setup`.
- A run names a roster alias (`deepseek-flash` or `mistral-5-flash`), and counts as complete only when `DIR/export.json` records `exit_code` 0 and `outcome` `finished`. A clean stdout proves nothing: `--output` carries no exit code, and a denied tool call returns to the model as a tool error while the turn continues. A usage limit ends the run with a clear message.

#### Enforcement

- The shared dispatch inspector classifies a `vibe` print run as `direct cli-mistral-vibe` and leaves the version, help and config commands as `none`.
- The rule engine then judges the command against eight blocking hard rules before it spawns: `print-mode-only`, `isolated-vibe-home`, `output-dir-required`, `vibe-closed-roster`, `no-repo-root-cwd`, `stdin-redirect-required`, `rendered-home-hooks`, which requires the render step to chain before the run and name the same home, and `shared-keychain-sign-in`, which refuses `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1` so a run cannot fork the shared sign-in.
- Inside the run, the repository's guards and goal hook load from the disposable home: `render-home-hooks.cjs` writes `.vibe/hooks.toml` there with absolute paths, because the project file loads only from a trusted project root.

#### Hooks And Guards

- The rendered home carries the repository guard bundle and three composition points.
- `spec-gate-classify` (the prompt classifier) and `turn-start` (an early hand-over withdraw, then the completion advisory, the compaction re-injection, the advisor brief, the save nudge and the hand-over context) run on `pre_agent`.
- `turn-end` runs on `post_agent` and composes the completion advisory, the ask-surface reprompt and the hand-over arm.
- The strict guards run on `pre_tool`.
- The non-strict post-edit quality, dist-freshness, compaction-context and decision-capture checks run on `post_tool`, and the compaction binding also carries the hand-over nudge.
- `session-start` and `session-end` carry the context injection and cleanup. The per-plugin seam, its event and the run that proved it are in `references/guards-and-hooks.md` section 4.

### Limits

- ACP (`vibe-acp`) is a stdio JSON-RPC agent that writes no `export.json` and has no exit taxonomy, so it is deferred. Whether Vibe loads a working-directory `.env` is UNKNOWN, and the no-repo-root rule refuses that cwd either way.
- Whether a Vibe turn draws on the same Mistral usage pool as an API turn is UNKNOWN, so no cost claim combines the two. Of the seven hook payloads, only the `pre_tool` and `post_agent` inputs were captured. The other five are documented rather than observed.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md` | Document | The dispatch contract: activation, the dispatch shape, the lifecycle and the ALWAYS, NEVER and ESCALATE rules. |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/hard-rules.json` | Config | The eight blocking Vibe dispatch rules the rule engine evaluates. |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/cli-reference.md` | Document | The version pin, the three prompt sources, the flag set, the four budgets, the dispatch shape, the output payloads, the `export.json` fields, the exit taxonomy and the process names. |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/providers-and-models.md` | Document | The `mistral` provider row, the roster alias, the `allowed_models` close, the catalog result, the default route and the billing question. |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/runtime-folder-and-sync.md` | Document | The `.vibe/` folder, the trust gate, the three generators and `VIBE_HOME` isolation. |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/references/guards-and-hooks.md` | Document | The seven hook types, the plugin port table and the captured wire format. |
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` | Code | Classifies the Vibe print forms as `direct cli-mistral-vibe`. |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Code | Implements one check per Vibe hard rule. |
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs` | Test | The Vibe print forms resolve to the packet, and version, help and config commands do not. |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Test | A complete isolated dispatch passes every Vibe rule, and each rule refuses its own violating command. |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/cli-mistral-vibe.vitest.ts` | Test | The fan-out adapter's command build, `VIBE_HOME` handling and `export.json` scoring against a shimmed binary. |

### Related

- [CLI Executor Two-Axis Dispatch Routing](#cli-executor-two-axis-dispatch-routing) - the hub routing that selects this mode among the five.
- [Shared Dispatch Inspector And Pi Authorization Gate](#shared-dispatch-inspector-and-pi-authorization-gate) - the inspector and rule engine that judge a Vibe command before it runs.
