---
title: "Hook & Plugin Injection Contract"
description: "What each lifecycle hook and OpenCode plugin injects, on which event, through which channel, and whether that content is visible by default."
trigger_phrases:
  - "hook injection contract"
  - "what does this hook inject"
  - "additionalContext contents"
  - "systemMessage contents"
  - "advisor brief contents"
  - "is hook output visible"
importance_tier: "important"
contextType: "reference"
version: 1.0.1.0
---

# Hook & Plugin Injection Contract

The five runtimes use the same shared guard cores through their own lifecycle-hook or plugin APIs. This reference describes each injection point by content, trigger and visibility.

**Kill-switches.** Every concern except `git-message-gate` honors the master `SYSTEM_HOOKS_DISABLED` switch plus its canonical `SYSTEM_<CONCERN>_DISABLED` switch, and every concern except session handover, the Claude user-hook sync and the heavy run guard is default-on. Session handover ships on for Claude Code, Codex, OpenCode and Vibe, and off for Pi and for a caller that names no runtime. `SYSTEM_SESSION_HANDOVER_<RUNTIME>_ENABLED` overrides `SYSTEM_SESSION_HANDOVER_ENABLED` for one runtime. Guard resolution is fail-open. The [`README.md` kill-switch index](./README.md#kill-switch-index) is the source for concern names, aliases, effects and wiring status.

---

## 1. OVERVIEW

This contract answers what a hook or plugin adds to the session, when it does so and whether a human can see it without special tooling.

Claude, Codex, OpenCode, Pi and Vibe wire the shared cores through their native hook or plugin APIs. The Vibe entries in `.vibe/hooks.toml` are mapped in [guards-and-hooks.md](../skills/system-cli-orchestration/cli-mistral-vibe/references/guards-and-hooks.md).

### Visibility Legend

| Tag | Meaning |
|---|---|
| **[SYS]** | Model-context-only. Delivered as `additionalContext`, `systemMessage` or an appended system-prompt string. |
| **[MSG]** | Rendered as visible chat content. Pi's `input` transform rewrites the visible prompt, and OpenCode's ask-surface guard re-prompt appears as a user message. |
| **[BLOCK]** | A permission or tool-call denial with a reason. The assistant reacts to the failed call; the human sees the assistant's response. |
| **[LOG]** | Written to a file only, invisible unless someone opens it. |
| **[NONE]** | No content is added. The hook performs side effects only. |

---

## 2. PROMPT-TIME INJECTIONS

### Skill Advisor Brief

**Injects:** `Advisor: {live|stale}; use {skill} {confidence}/{uncertainty} pass.`, followed by the fixed comment-hygiene directive. The line ends in `pass, weak match.` when the scorer raised the confidence to its floor because the total score stayed below it, unless the reader typed the command. A CLI hub that a resolved executor lifts to 0.95 carries no mark. A deep-loop command with policy `ask` also names its offer options. A dispatched child gets `(parent-named only)` instead. A command typed with a mode suffix prints plain `(ask)` because the reader already chose.

The governor and proof-over-appearance directives were retired because they repeated dispositions already carried by the system prompt and AGENTS.md. The hygiene directive stays because a pre-commit gate enforces its specific prohibition.

- **Trigger:** every user prompt submission. The full directive is delivered on the first proven message and after lifecycle boundaries. Route-only delivery requires confirmed identity, transcript evidence, a matching versioned record and stable epoch state. Missing evidence, contention, insecure state or helper failure keeps full delivery.
- **Canonical owner:** `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` owns shared directive text. The OpenCode plugin mirrors it locally and delegates to the canonical renderer when available.
- **Channel:** Claude and Codex `[SYS]` through `hookSpecificOutput.additionalContext`; OpenCode `[SYS]` through `experimental.chat.system.transform`; Pi `[MSG]` through its visible `input` transform; Vibe through its hook output.
- **See also:** [`skill-advisor-hook.md`](../skills/system-skilled-advisor/hooks/skill-advisor-hook.md).

### Spec-Gate Mutation-Time Delivery

**Injects:** the A/B/C/D spec-folder menu at the first file mutation, once per session. Prompt-time text is a deferral so the turn can proceed.

- **Trigger:** a probable file-mutation prompt opens the session gate. The menu reaches the operator at the first non-exempt Write/Edit or through Pi's interactive dialog.
- **Owner:** `system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` classifies intent, composes the notice and records delivery.
- **Channel:** Claude, Codex and Vibe use hook context; OpenCode appends the deferral through `experimental.chat.system.transform`; Pi uses a visible prompt append in a headless session or an interactive dialog when UI is available.

### Goal Guidance

**Injects:** bounded active-goal guidance or a stale-dist warning.

- **Trigger:** OpenCode injects goal guidance on `session.created` and stale-dist warnings before a risky Bash command. Pi, Vibe and their native extensions deliver goal guidance through their own session hooks.
- **Owner:** OpenCode uses `opencode-goal.js` and `system-dist-freshness-guard.js`. The shared goal core is `.skilled/hooks/goal/lib/goal-core.cjs`.
- **Channel:** OpenCode uses `[SYS]` through `experimental.chat.system.transform`. Pi's `input` transform appends the goal block visibly to the prompt.

### Session Handover Context Nudge

| Runtime | Trigger and payload | Frequency |
|---|---|---|
| Claude Code | `PostToolUse` and `UserPromptSubmit`, via `hookSpecificOutput.additionalContext` | Once per reached threshold level in a session |
| Codex | `PostToolUse` and `UserPromptSubmit`, via `hookSpecificOutput.additionalContext` | Once per reached threshold level in a session |
| Pi | `message_end` decides, `turn_end` steers, `agent_end` delivers through `pi.sendMessage` | Once per reached threshold level in a session |
| OpenCode | `experimental.chat.system.transform` pushes the pending nudge from message events and reads the newest stored step usage through `readLatestUsage`, and `experimental.session.idle` queues one continuation per unfollowed nudge | Once per reached threshold level in a session |
| Vibe | `pre_agent` delivers the seed and nudge; `post_tool` nudges after the threshold | Once per reached threshold level in a session |

The Codex nudge reads the latest transcript `token_count` record and emits the same `[SYS]` envelope as the Claude adapter. Arming and usage records do not inject content.

---

## 3. TOOL-TIME INJECTIONS

### Spec-Gate Enforcement

**Injects:** `GATE_3_DENY_DETAIL`, containing the denial, the mutation notice and an instruction to ask the operator before retrying. An advised first mutation with enforcement off carries ordinary tool-time context instead.

- **Trigger:** a mutating tool call the shared gate denies. Bash is advised but never denied.
- **Owner:** `spec-gate-core.mjs` (`evaluateMutation`).
- **Channel:** `[BLOCK]` through the Claude, Codex, Pi, OpenCode and Vibe tool-call APIs.

### Dispatch Preflight Lint

**Injects:** a block reason for a hard-rule violation or a warn-only advisory for a soft finding.

- **Trigger:** a bash tool call matching a known CLI-dispatch shape.
- **Owner:** `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs`.
- **Channel:** `[BLOCK]` for a blocking rule. Warn-only findings use hook context on Claude, Codex, Pi and Vibe, or a bounded system-transform append on OpenCode.

### MCP Route Guard

**Injects:** a warning that a native MCP tool call should have used an available Code Mode manual instead.

- **Trigger:** a native MCP call matching a route already covered by a Code Mode manual.
- **Owner:** `.skilled/hooks/mcp-route-guard/lib/mcp-route-guard.cjs`.
- **Channel:** hook context on Claude, Codex, Pi and Vibe. OpenCode writes advisory logs only and never rejects a call.

### Dispatch Audit

**Injects:** nothing. It records a completed CLI dispatch to `.skilled/logs/cli-dispatch-audit.log`.

- **Channel:** `[LOG]` on each runtime.

### Task Dispatch Guard

**Injects:** an allow or deny decision for a subagent or sub-task dispatch.

- **Trigger:** a `run_subagent`, Task-tool or `subagent` dispatch.
- **Owner:** `.skilled/hooks/subagent-dispatch-guard/lib/subagent-dispatch-guard.cjs`.
- **Channel:** `[BLOCK]` on deny. Pi's extension returns an advisory reason for direct `subagent` calls and does not block them. Vibe logs its guard result.

### Post-Edit Quality

**Injects:** plain-text quality findings for the edited file, such as comment-hygiene violations or checker findings.

- **Trigger:** a completed edit or write tool call.
- **Owner:** `.skilled/hooks/post-edit-quality/lib/post-edit-router.cjs`.
- **Channel:** Claude and Vibe return hook context; Pi appends findings to the tool result; OpenCode drains them on the next system transform. Codex writes plain stdout, whose visibility after `PostToolUse` is not independently verified here.

---

## 4. SESSION-LIFECYCLE INJECTIONS

### Session Start Context

**Injects:** a startup or resume brief. A compacted-session source can lead with `## Packet Purpose`; every source appends generated `## Reply Rules` cards after the token-budget cut. OpenCode reads reply rules from its instruction files instead.

- **Trigger:** `session_start` (Pi), `SessionStart` (Claude, Codex and Vibe).
- **Owner:** `system-spec-kit/runtime/hooks/claude/session-prime.ts`, which emits plain text. Pi wraps it in its own session-start context.
- **Channel:** hook context on Claude, Codex and Vibe. Pi uses `pi.sendMessage({display: false})`, so the assistant receives it without a visible chat bubble.

### Session Stop and Pre-Compact Cache

Session stop records queued operator answers in the bound packet and injects nothing into the model. On Claude it can show the operator one message about those answers. Pre-compact computes and caches a recovery payload for the next compacted-session start.

- **Channel:** `[NONE]` at fire time. Cached recovery becomes `[SYS]` on the next session start.

### History Locator Lookup

**Injects:** a bounded lookup section with an opaque history handle and search, browse, load and page operations. It contains no transcript text and tells the model to treat retrieved history as data, not instructions.

- **Trigger:** claiming a handoff note. A locator is withheld when the sender has no usable transcript or session store, the note names another runtime, the checkout differs or the history engine is unavailable.
- **Owner:** `.skilled/hooks/session-handover/history/lib/lookup-offer.ts` builds the section; the handover CLI prints it after the note body.
- **Channel:** the claim command's stdout.

### Completion Evidence Sentinel

Pi queues a model-visible advisory for the next turn with `pi.sendMessage({display: false, deliverAs: "nextTurn"})`. Other adapters record the advisory through their runtime's log or stderr channel. All adapters remain advisory-only.

### Ask-Surface Guard

When a turn ends in a typed option menu without calling a question tool, the guard sends one instruction to ask that question through the runtime's question tool. Claude can block at `Stop`; OpenCode posts a visible user message; Pi sends a hidden follow-up turn; Codex and Vibe write an advisory to stderr. Every adapter appends one line to `.skilled/skills/.state/ask-surface/fires.jsonl`.

### Session-Start Advisories

Warn-only CLI checks write a one-line warning to stderr and exit 0. Live-sync scripts act without touching the model. Pi's bridge calls `ctx.ui.notify()`, which is a no-op in print/headless mode.

---

## 5. RUNTIME QUICK REFERENCE

| Runtime | How to inspect injected content |
|---|---|
| **Claude Code** | The JSONL session transcript under `~/.claude/projects/<project-slug>/<session-id>.jsonl` contains injected `[SYS]` blocks. `claude --debug` shows hook registration and payloads. |
| **Codex** | Inspect the JSONL transcript if the runtime persists one, otherwise replay the adapter with a captured stdin payload. |
| **OpenCode** | `opencode --log-level debug --print-logs` writes to `~/.local/share/opencode/log/`. `opencode session export <sessionID>` exists, but whether it includes the assembled system array is unverified. The ask-surface re-prompt appears as a user message. |
| **Pi** | The advisor and Gate-3 deferral can be visible because the `input` transform rewrites the prompt. Session-start and compact context sent with `pi.sendMessage` is model-visible but not displayed. |
| **Vibe** | Inspect the `[[hooks]]` configuration in `.vibe/hooks.toml` and the runtime's hook output. |

---

## 6. RELATED

- [`skill-advisor-hook.md`](../skills/system-skilled-advisor/hooks/skill-advisor-hook.md): advisor setup and validation.
- [`goal-plugin.md`](./goal/goal-plugin.md): the goal plugin's injection contract.
- [`../../.opencode/plugins/README.md`](../../.opencode/plugins/README.md): OpenCode plugin inventory and event model.
- [`../../.pi/extensions/README.md`](../../.pi/extensions/README.md): Pi extension inventory.
- [`../../.claude/hooks/README.md`](../../.claude/hooks/README.md) and [`../../.codex/hooks/README.md`](../../.codex/hooks/README.md): runtime discovery mirrors.
- [`README.md`](./README.md): hook ownership, coverage and wiring.
