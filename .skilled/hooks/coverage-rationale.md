---
title: "Hook Coverage Rationale: Why a Runtime Lacks a Concern"
description: "The technical reason each runtime has or lacks a hook for a concern, based on its event surface and extension model. Companion to the README coverage matrix."
trigger_phrases:
  - "why does only opencode have this hook"
  - "why doesnt this runtime have this hook"
  - "hook coverage rationale"
  - "runtime extension model differences"
  - "uneven hook coverage explained"
importance_tier: "important"
contextType: "reference"
---

# Hook Coverage Rationale: Why a Runtime Lacks a Concern

The coverage is uneven because the five runtimes have different event surfaces and extension models. A concern's adapter appears only where it can attach and where it isn't already handled elsewhere.

---

## 1. OVERVIEW

A concern gets an adapter on a runtime only when the runtime fires an event the concern needs, the concern is not already handled elsewhere, and the extension model wires it as its own entry rather than bundling it.

Most asymmetry comes from factoring. Claude and Codex wire discrete hooks, OpenCode groups behavior in plugins, Pi groups several startup checks in an extension, and Vibe uses its hook table. A runtime that lacks a separate concern folder may still run the same logic through another entry.

The per-cell coverage authority lives in [`README.md`](./README.md).

---

## 2. THE FOUR EXTENSION MODELS

- **Config-invoked discrete hooks: Claude and Codex.** Named events such as `SessionStart`, `Stop`, `PreToolUse`, `PostToolUse`, `UserPromptSubmit` and `PreCompact` run one file per matcher. Each concern can have its own entry.
- **In-process event-bus plugins: OpenCode.** One event handler per plugin branches on `eventType`. Concern logic is grouped by plugin, so session work is distributed across a small number of folders.
- **TS session-bound extensions: Pi.** Extensions register on `session_start`, `session_compact`, `prompt`, `tool_call` and `turn_end`, and can shell out via `ctx.exec()`. Several startup checks share one extension.
- **Hook table: Vibe.** The runtime reads `.vibe/hooks.toml` and starts entries from `.vibe/plugins/repo-guards/`.

---

## 3. PER-CONCERN RATIONALE

Only concerns whose coverage or wiring needs explaining appear. The coverage matrix in [`README.md`](./README.md) remains the per-cell authority.

### `session-lifecycle`: folder on all but OpenCode

OpenCode has no per-event files. Its session events are consumed by the concern plugins, so there is nothing to centralize. Claude, Codex, Pi and Vibe have explicit session lifecycle entries.

### `git-worktree-guard` and `git-hooks-check`: folders on Claude and Codex

OpenCode and Pi run the same `.sh` guards during session-start handling. Vibe starts the checks from its hook table. The different folder shape is a factoring choice.

### `dist-freshness`: folder on all but Pi

OpenCode's `system-dist-freshness-guard` plugin owns the rebuild-on-stale projection. Claude, Codex and Vibe wire `check-dist-staleness.sh` discretely. Pi runs `check-dist-staleness.sh --all` inside its session-start extension.

### `session-cleanup`: folder on all but Pi

The shared `session-cleanup.sh` handles startup and teardown for Claude, Codex and Vibe, with an OpenCode plugin. Pi covers the startup half inside `session-start-advisories.ts`.

### `codex-global-hooks-check`: folder on OpenCode and Claude

Claude runs `install-codex-hooks.mjs --check` as a registered session-start hook. OpenCode runs the same check from the `codex-hooks-watchdog` plugin on `session.created`. Pi runs it once at session start inside `session-start-advisories.ts`. Codex owns the checked file and does not check itself.

### `directive-lifecycle`: folder only on Claude

Host lifecycle hooks advance durable policy state independently of prompt payloads. Elsewhere the de-dup lives in Pi's `prompt-advisor.ts`, OpenCode's `system-skilled-advisor` state and Codex's shared `user-prompt-submit` hook. The `directive-lifecycle` switch restores the full brief every turn.

### `subagent-dispatch-guard`: folder on all but Codex

Claude fires a tool event for the spawn, and OpenCode and Pi expose a subagent `tool_call`. A live codex-cli 0.160 capture shows the spawn reaching `PreToolUse` as `collaborationspawn_agent` with `tool_input` holding `task_name`, `fork_turns` and an encrypted `message`. The guard's mode check needs the prompt, so Codex is n/a until a payload carries it in clear text. Pi is partial because it intercepts direct `subagent` calls only.

The Claude-only `fable-subagent-guard.mjs` stays single-runtime by design. It guards Claude Code's Agent-tool model override and its `fork` sub-agent type, which inherit the parent's Fable model.

### `goal`: folders on OpenCode, Pi and Vibe

OpenCode has `opencode-goal` and `/goal-opencode`, Pi has a native extension and `/goal-pi`, and Vibe has its goal plugin. Claude and Codex keep their native host goal command and reach the packet goal through the speckit workflows.

### `ask-surface`: enforcing on Claude, OpenCode, Pi and Vibe; advisory on Codex

It enforces only where a turn-end seam can make the agent take another step. Claude Code's synchronous `Stop` hook returns `decision: "block"`. OpenCode's `session.idle` and Pi's `agent_end` cannot block, but their follow-up APIs start another turn. Codex raises `Stop` with the last message but documents no block decision there, so its adapter only logs. Sessions with no tool, a subagent or a headless run are never sent back.

### `native-mcp-advisory`: folders on Claude, Codex, OpenCode and Pi

The advisory runs where the runtime has native MCP config to scan. Vibe has no native MCP config section.

### `decision-capture`: live on Claude, OpenCode and Pi; save-time on Codex

Codex's rollout holds the same answered `request_user_input` calls a `PostToolUse` hook would see, and `sweep-codex.mjs` copies them into the queue when a save runs. A live hook would add another mapping to keep in step with that sweep, and its only gain is a live pending-answer reminder. Without a save, neither path writes a record. The pending-answer reminder reaches the operator on Claude, OpenCode and Pi.

### `git-preflight`: covered on all but Vibe

Claude and Codex share the `shared/` adapter. OpenCode and Pi carry runtime-native subfolders. Vibe runs no preflight advisory, so its rules stay in the sk-git skill docs.

### `git-message-gate`: covered on all five runtimes

Claude and Codex share the `shared/` gate. The OpenCode plugin and the Pi and Vibe extensions import its `evaluateCommand`.

### `live-sync` (`git-live-follow` and `git-primary-reconcile`): covered on all five runtimes

Claude and Codex wire each script at SessionStart. Pi runs both inside `session-start-advisories.ts` via `ctx.exec()`. OpenCode launches both from its `session-cleanup` plugin. Vibe also wires both scripts. The two scripts are the follow and converge legs of the same live-sync loop, so they share this rationale.

### `session-handover`: covered across the five runtimes

Each runtime can prepare and resume a hand-off through its supported session entry. The wrapper's runtime list in `.skilled/bin/skilled-loop` names Claude, Pi, OpenCode, Codex and Vibe, and the per-runtime enable switch list in `shared/hook-flags.cjs` follows the same roster.

### `retry-loop-stall`: covered on all but Codex

The concern needs to tell a failed tool call from a successful one. Claude Code fires `PostToolUseFailure` for a failure, OpenCode reports `metadata.error` or a non-zero `metadata.exit`, Pi sets `isError` and Vibe reports `tool_status` or a non-zero `returncode`. A live codex 0.177 capture shows `PostToolUse` firing for both a failed and a successful shell call, but the shell runs as a code-mode `exec` script and its output reads `Script completed` either way, so no field marks the failure. Codex stays n/a until a payload carries a failure marker. Codex project hooks also need an interactive trust approval before they fire, which an adapter would need too.

---

## 4. RELATED

- [`README.md`](./README.md): the coverage matrix and directory tree.
- [`injection-contract.md`](./injection-contract.md): what each hook injects, per event and channel.
