---
title: "Shared Dispatch Inspector And Pi Authorization Gate"
description: "One runtime-neutral inspector classifies a Bash command as `direct`, `ambiguous` or `none`, and the Pi preflight gate turns that classification into an allow/deny authorization decision. Claude, Codex and Pi call the shared cores directly, and Mistral Vibe calls the same rule engine from its repo-guards preflight. It recognizes all five executors."
trigger_phrases:
  - "cli dispatch authorization"
  - "dispatch inspector classification"
  - "quote-safe executor normalization"
  - "shouldDenyPiDispatch pi authorization gate"
version: 1.5.9.0
---

# CLI Dispatch Authorization And Inspection (system-cli-orchestration)

## 1. OVERVIEW

The dispatch hooks share one runtime-neutral inspector that decides whether a Bash command is an external-CLI dispatch, and under Pi whether that dispatch is authorized. The inspector (`inspectDispatch` in `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs`) tokenizes a bounded command without evaluating it and returns exactly one classification:

- `direct`: exactly one proven command-position executor (e.g. `pi -p x`, `codex exec -p x`, `opencode run x`, `opencode run x`).
- `ambiguous`: an executor-shaped candidate that cannot be pinned to a single direct executor, such as a variable (`$CLI -p x`), an alias, a command substitution, an unknown wrapper, a variable prompt, or two dispatch segments.
- `none`: no dispatch evidence.

The OpenCode executor name is a version family rather than a fixed binary. `OPENCODE_EXECUTOR_RE` in the same module admits any `opencode<digits>` basename, and the `DISPATCH_SHAPES` row `\bopencode\d*\s+run\b` maps that shape to `cli-opencode`, so `opencode run x` is `direct cli-opencode` exactly as `opencode run x` is. The name decides only which packet owns the dispatch. Which OpenCode generation the run reaches is a separate question, answered by the rule checks from the binary's own `--version` output (see Version-Aware Rule Checks).

A shell `-c` wrapper (`bash -c`, `sh -c`, `zsh -c` or `dash -c`) is not an unknown wrapper: the inspector classifies the quoted command it runs, so `bash -c 'pi -p task'` is `direct cli-pi`. A variable counts as an executor only in command position, so `mkdir -p "$DIR"` and `node -p "$EXPR"` are `none`.

The same classification feeds two consumers: the observational audit trail (`matchDispatchShape` / `recordDispatch`, which records only `direct` dispatches) and the Pi authorization gate (`shouldDenyPiDispatch`). Claude, Codex and Pi call the shared cores directly. A separate rule engine evaluates a dispatch skill's hard rules against the same command before it is spawned.

**Quote-safe executor normalization.** A quoted command-position token still names the binary the shell will run, so `"pi" -p x` invokes `pi` exactly as the bare form does. The inspector classifies such a quote-safe executor as `direct` by exact basename membership, identical to its unquoted twin, and also resolves quoted executors behind a transparent `env KEY=v` wrapper. Exact basename membership admits only a real executor name, so multi-word quoted prose (`"pi -p task"` as a single token) and a quoted token used as an argument (`echo "pi" -p "hi"`) correctly remain `none`.

---

## 2. HOW IT WORKS

### Classification To Authorization

`shouldDenyPiDispatch` maps the inspector's `kind` to an allow/deny decision for a Pi `bash` `tool_call`:

- `none` → no-op (not a dispatch, so the preflight returns early).
- `ambiguous` → deny, because the command does not prove one direct executor.
- `direct` → deny unless the user's own request asks for the matching executor (or a `/deep:* --executor=cli-X` override authorizes it). The request can use the skill name (`cli-codex`), a multi-word natural name anywhere (`Claude Code`, `Mistral Vibe`, `cli claude code`) or a one-word name right after an intent verb (`use codex`, `have claude review it`, `delegate it to pi`). A name inside a path, or followed by a surface noun such as `hooks`, `adapter` or `extension`, never counts. Quoting, negation, retraction and the reset form apply to natural names the same way they apply to skill names.

The gate reads the user's original request text (captured before sibling transforms and stripped of injected directives) so that an explicit, un-negated executor mention is what authorizes a dispatch, not the injected advisor or spec-gate content.

### Cross-Runtime Scope

The Claude and Codex dispatch hooks consume the same shared inspector for their preflight and post-tool audit adapters. The `DISPATCH_SHAPES` registry is the single source of truth shared between the audit and preflight twins, so they can never disagree about what counts as a dispatch. A classification change in the shared inspector is therefore a cross-runtime change by construction.

### Version-Aware Rule Checks

A second authorization surface evaluates hard rules against the composed command before it is spawned. `evaluate` in `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` reads the `hard-rules.json` sidecar beside a dispatch skill's `SKILL.md` through `readHardRules`, which fails open to an empty list on any read, parse, or shape error, and runs each declared check against the command text. The Claude, Codex and Pi preflight lints and the Mistral Vibe preflight adapter call this engine, so an ad-hoc dispatch is judged before the process starts.

Rules are version-scoped. Each rule declares an `appliesTo` list of version families, and when the command invokes an OpenCode binary the engine resolves that binary's family through `.skilled/hooks/cli-dispatch/lib/opencode-version.mjs`. That resolver parses the first supported version token in the binary's `--version` output under a three-second probe timeout, maps major 2 to `v2` and anything else to `unknown`, and caches the answer by canonical path, size, and modification time. A rule whose `appliesTo` list excludes the resolved family is skipped. When the family stays `unknown`, every rule is applied, rules that cover every supported family keep their declared severity and version-specific rules are downgraded to `warn`, so a failed probe or an unrecognized install cannot block a dispatch over advice that may not apply. A check that throws is treated as passing, because a rule bug must never block the dispatch it observes.

### Rules For Every Shell Command

The same engine holds three rules that belong to no skill, so they apply to a command with no dispatch too. `process-env-dump.mjs` refuses a command that would print a process environment. `process-kill-pattern.mjs` refuses one that would kill processes by pattern or by a shared name. `heavy-run-required.mjs` refuses a full test suite or build that starts outside `.skilled/bin/heavy-run`. That third rule is off until `SYSTEM_HEAVY_RUN_GUARD_ENABLED` is set. Each verdict comes back as a `block` from a pseudo-skill, `heavy-run-guard` for the third. The Pi preflight calls the rules by name when a command holds no dispatch.

The `cli-opencode` sidecar at `.skilled/skills/system-cli-orchestration/cli-opencode/hard-rules.json` carries four OpenCode rules, every one scoped to `v2`. `stdin-redirect-required` and `explicit-model-required` are blocking errors. `v2-slash-prompt-route` (warn) covers the case where `run` does not expand a slash-command prompt and the dispatch has to use the server API route instead. `share-requires-confirmation` (warn) covers `--share`, which is not a `run` flag.


---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` | Shared | `inspectDispatch` classification (`direct`/`ambiguous`/`none`), `directExecutor` quote-safe normalization and the `opencode<digits>` executor regex, `matchDispatchShape`, `recordDispatch`. |
| `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts` | Pi | `shouldDenyPiDispatch` authorization gate and the `tool_call` deny path. |
| `.skilled/hooks/cli-dispatch/claude/dispatch-preflight-lint.mjs` | Claude | Preflight twin consuming the shared inspector. |
| `.skilled/hooks/cli-dispatch/codex/dispatch-preflight-lint.mjs` | Codex | Preflight twin consuming the shared inspector. |

| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Shared | Reads a skill's `hard-rules.json` sidecar and evaluates each declared rule against the composed command before it is spawned, filtering by the resolved OpenCode family and downgrading version-specific rules when the family is unknown. |

| `.skilled/hooks/cli-dispatch/lib/opencode-version.mjs` | Shared | Version resolver for the rule filter: parses a binary's `--version` output into `v2` or `unknown` under a bounded probe and caches by canonical path, size, and modification time. |
| `.skilled/hooks/cli-dispatch/lib/process-env-dump.mjs` | Shared | Names the form of a command that would print a process environment. |
| `.skilled/hooks/cli-dispatch/lib/process-kill-pattern.mjs` | Shared | Names the form of a command that would kill processes by pattern or shared name. |
| `.skilled/hooks/cli-dispatch/lib/heavy-run-required.mjs` | Shared | Names the full suite or build a command would start outside `heavy-run`. Off by default. |
| `.skilled/skills/system-cli-orchestration/cli-opencode/hard-rules.json` | Shared | The `cli-opencode` rule sidecar: rule id, check id, message, severity, and the `appliesTo` version list for each rule. |


### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs` | Automated test | Inspector classification table, including the quote-safe executor rows and prose/argument controls, plus the OpenCode version-resolution rows and the `DISPATCH_SHAPES` registry test. |
| `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts` | Automated test | `shouldDenyPiDispatch` authorization contract and the `tool_call` gate. |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Automated test | Sidecar reading, the check-registry bijection, the `appliesTo` version filter, the unknown-version severity downgrade and `opencode run` evaluation. |
| `.skilled/hooks/cli-dispatch/lib/heavy-run-required.test.mjs` | Automated test | Refused and allowed suite and build commands, and the switch that turns the rule on. |

---

## 4. SOURCE METADATA

- Group: CLI Dispatch Authorization And Inspection
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cli-dispatch-authorization/cli-dispatch-authorization.md`

Related references:
- [cli-executor-dispatch-routing.md](../cli-executor-dispatch-routing/cli-executor-dispatch-routing.md): hub-level routing that selects which executor packet composes a dispatch (distinct from the hook-level inspection here).
- Manual scenario: `../../manual-testing-playbook/plugins-and-hooks/cli-dispatch-preflight-authorization.md`.
