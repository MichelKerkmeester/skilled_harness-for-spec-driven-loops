---
title: "system-cli-orchestration: Feature Catalog"
description: "Current-state inventory for CLI executor routing, compiled dispatch, authorization, session-isolated goal bindings and the experimental Mistral Vibe mode."
trigger_phrases:
  - "system-cli-orchestration feature catalog"
  - "system-cli-orchestration hub capabilities"
  - "cli executor dispatch routing"
  - "system-cli-orchestration compiled routing"
  - "cross-runtime goal isolation"
  - "Mistral Vibe Dispatch Mode"
last_updated: "2026-11-19"
version: 1.7.22.0
---

# system-cli-orchestration: Feature Catalog

This catalog inventories the live `system-cli-orchestration` hub surface. The hub scores and dispatches one of five CLI-executor workflow packets (`cli-opencode`, `cli-claude-code`, `cli-codex`, `cli-pi`, `cli-mistral-vibe`), each independently classifying intent, choosing or confirming a provider and conducting the dispatched session. A default-on, flag-gated compiled-routing fast path can resolve the same decision ahead of registry-driven routing without changing what it resolves to.

---

## 1. OVERVIEW

Use this catalog as the current-state inventory for the `system-cli-orchestration` hub. The hub does not itself run a CLI session. It resolves which executor packet conducts it.

---

## 2. CLI EXECUTOR DISPATCH ROUTING

### CLI Executor Two-Axis Dispatch Routing

#### Description

`mode-registry.json` and `hub-router.json` jointly resolve a request to a single executor, an ordered bundle, or a deferred disambiguation across the hub's five modes.

#### Current Reality

The five workflow packets are `packetKind: "workflow"`. Each dispatches writes into this repository's own workspace, so this registry declares no extension at all. The router defers rather than silently defaulting to `cli-opencode` on genuine ambiguity.

#### Source Files

See [`cli-executor-dispatch-routing/cli-executor-dispatch-routing.md`](cli-executor-dispatch-routing/cli-executor-dispatch-routing.md) for the two-axis model, routing rule, and outcome set.

---

## 3. COMPILED ROUTING

### Compiled Routing And Legacy Fallback

#### Description

A default-on, flag-gated directive in `system-cli-orchestration`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode before falling through to registry-driven dispatch.

#### Current Reality

With `SPECKIT_COMPILED_ROUTING` unset, the activated hub follows a fresh compiled-serving manifest. Setting `SPECKIT_COMPILED_ROUTING=0`, encountering a resolver error, or receiving a legacy serving sentinel leaves routing on the registry-driven path.

#### Source Files

See [`compiled-routing-and-legacy-fallback/compiled-routing-and-legacy-fallback.md`](compiled-routing-and-legacy-fallback/compiled-routing-and-legacy-fallback.md) for resolution order, the tri-state flag, and serving-status anchors.

---

## 4. CLI DISPATCH AUTHORIZATION AND INSPECTION

### Shared Dispatch Inspector And Pi Authorization Gate

#### Description

One runtime-neutral inspector classifies a Bash command as `direct`, `ambiguous` or `none`, and the Pi preflight gate turns that classification into an allow/deny authorization decision. Claude, Codex and Pi call the shared cores directly, and Mistral Vibe calls the same rule engine from its repo-guards preflight. It recognizes all five executors.

#### Current Reality

A quoted command-position executor is normalized as a real dispatch: `"pi" -p x` classifies as `direct cli-pi` (identical to the unquoted form) and is audit-visible, while multi-word quoted prose and quoted arguments correctly stay `none`. Under Pi, a `direct` dispatch is denied unless the user's own request asks for the matching executor by skill name or by a natural name such as `use Claude Code`. An `ambiguous` command is denied, and `none` is a no-op. Run the shared inspector suite (`npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs`) and the Pi preflight suite (`npx vitest run --config .skilled/hooks/vitest.config.ts .skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.test.ts`). All cases are expected to pass.

#### Source Files

See [`cli-dispatch-authorization/cli-dispatch-authorization.md`](cli-dispatch-authorization/cli-dispatch-authorization.md) for the classification model, the authorization mapping, and the durable test anchors.

---

## 5. SESSION-ISOLATED GOAL BINDINGS

### Native Session Scope And Legacy Quarantine

#### Description

The runtime-neutral goal core stores one record per workspace, runtime, and native session id, and binds that session to a spec packet whose `goal.md` is the directive. Pi supplies identity through its extension session manager. The OpenCode-native `opencode-goal` plugin remains a separate per-session system that shares the packet slice module.

#### Current Reality

Pi has a native registered `/goal-pi` management command (bind, resent, log, packet, set and the lifecycle actions) plus session-bound injection with the resend reminder and turn-end verification. Every management action still fails with `UNSUPPORTED_SESSION_BINDING`. Claude Code and Codex keep their native host goal command and reach the packet goal through the speckit workflows. Legacy `active-goal.json` is never injected automatically and can only be inspected, migrated to an explicit validated scope, or archived. Aggregate diagnostics expose counts and classification without raw session ids.

#### Source Files

See [`.skilled/hooks/goal/README.md`](../../../hooks/goal/README.md) for the support matrix, state layout, command examples, rollback, and automated verification. The operator scenario is [`goal-manage-cli.md`](../manual-testing-playbook/plugins-and-hooks/goal-manage-cli.md).

---

## 6. OPENCODE VERSION DETECTION

### OpenCode Version Detection

#### Description

A `cli-opencode` lineage resolves the installed OpenCode binary, parses its `--version` output into a version family, and dispatches only when that family is OpenCode 2.

#### Current Reality

The runtime resolves the binary, probes its `--version` output, and refuses the lineage unless the parsed family is `v2`, so a binary named `opencode` that reports a 2.x version is dispatched as OpenCode 2. A probe that finds no supported version refuses the lineage instead of guessing, and a native fan-out lineage is refused because OpenCode 2 `run` cannot start a registered command. Run the dual-dispatch suite (`npx vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts .skilled/skills/system-deep-loop/runtime/tests/unit/opencode-dual-dispatch.vitest.ts`). All cases are expected to pass.

#### Source Files

See [`opencode-version-dispatch/opencode-version-dispatch.md`](opencode-version-dispatch/opencode-version-dispatch.md) for the resolution and probe contract, the lineage argv, and the durable test anchors.

---

## 7. MISTRAL VIBE DISPATCH MODE

### Mistral Vibe Dispatch Mode

#### Description

`cli-mistral-vibe` is the fifth workflow mode. It composes and checks a one-task `vibe -p` print-mode dispatch over a closed single-alias DeepSeek V4.1 Flash roster, and it remains experimental. Print mode is pinned on vibe 3.2 from 3.2.4, with captures in this repository; the roster row is hand-written, `allowed_models` closes the roster by model name, and ACP (`vibe-acp`) is deferred.

#### Current Reality

The mode routes on Vibe vocabulary only: `mistral vibe`, `ask vibe to`, `use vibe to`, `vibe -p`, `vibe print mode` and `delegate to vibe`. The bare word "vibe" stays ordinary design language and selects nothing. A dispatch runs from a scratch cwd with a disposable `VIBE_HOME` carrying the repository config and rendered hooks, reads the shared macOS Keychain sign-in `ai.mistral.vibe.oidc` with no token-store switch and no token file copy, names a roster alias (`deepseek-flash` or `mistral-5-flash`), and counts as complete only when `export.json` records `exit_code` 0 and `outcome` `finished`. The shared dispatch inspector classifies a Vibe print run as `direct cli-mistral-vibe`, and the rule engine judges it against the packet's eight hard rules before it spawns.

#### Source Files

See [`mistral-vibe-dispatch-mode/mistral-vibe-dispatch-mode.md`](mistral-vibe-dispatch-mode/mistral-vibe-dispatch-mode.md) for the routing vocabulary, the dispatch shape the rules enforce and what stays unconfirmed.
