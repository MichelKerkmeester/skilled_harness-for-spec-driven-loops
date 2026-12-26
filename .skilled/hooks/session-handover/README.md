---
title: "Session Handover Hook: Context-Limit Handoff and Fresh-Session Handover"
description: "Shared core, per-runtime adapters, CLI and skilled-loop wrapper that hand unfinished work to a fresh session in the same terminal when a runtime nears its context limit."
trigger_phrases:
  - "session handover hook"
  - "skilled-loop relaunch"
  - "context limit handoff"
  - "opencode session handover"
  - "opencode context nudge"
  - "opencode relaunch plugin"
---

# Session Handover: Carries Work to a Fresh Session

---

## 1. OVERVIEW

Never lose a long session to a full context window. Near its configured context threshold, `session-handover/` nudges the session to write a handoff note and prepares a relaunch record, and a fresh session in the same terminal picks it up. Use it when a long task is about to run out of context, or start a session through `skilled-loop` to have the handoff happen for you. The goal, what is left, the running command, the model, the launch flags and the session name all carry over. A matching runtime event arms that record. If the record is current, `skilled-loop` starts a fresh session with a claim seed. Without the wrapper, Claude Code keeps the note and returns to it after its own compaction.

The note's `Running workers:` line also carries a detached deep-loop run, a loop led by a process of its own that goes on after the session ends. The receiving session finds the run through that line, compares the recorded start time when the entry carries one, and starts a dead run again only when its status names no end. See [Handoff protocol](./handoff-protocol.md) for the entry format.

The shared core in `lib/relaunch-core.cjs` checks notes and tracks relaunch state. Each automatic adapter uses it. `bin/session-handover.cjs` is the command-line entry.

The concern key is `session-handover`. Its global enable flag is `SYSTEM_SESSION_HANDOVER_ENABLED`. The repository-wide master switch is `SYSTEM_HOOKS_DISABLED`.

---

## 2. QUICK START

Start a supported session through `bash .skilled/bin/skilled-loop <runtime> [args...]`. The supported runtimes are `claude`, `pi`, `opencode`, `codex` and `vibe`.

Use the runtime's handoff command for a manual handoff. The [handoff command](../../commands/speckit/handoff.md) is the shared definition. Outside the loop, `prepare` prints a manual claim command.

---

## 3. RUNTIME COVERAGE

| Runtime | Event | Entry | Real file | What the runtime shows |
|---|---|---|---|---|
| Claude | `PostToolUse`, `UserPromptSubmit`, `Stop`, `SessionStart`, `PreToolUse` | `claude/handover-context-nudge.mjs`<br>`claude/handover-stop-arm.mjs`<br>`claude/handover-compact-pointer.mjs`<br>`claude/handover-subagent-guard.mjs` | `.skilled/hooks/session-handover/claude/handover-context-nudge.mjs`<br>`.skilled/hooks/session-handover/claude/handover-stop-arm.mjs`<br>`.skilled/hooks/session-handover/claude/handover-compact-pointer.mjs`<br>`.skilled/hooks/session-handover/claude/handover-subagent-guard.mjs` | Adds nudge or claim context. Stop arms the record. PreToolUse can deny a guarded call. |
| Codex | `UserPromptSubmit`, `PostToolUse`, `Stop`, `SessionStart` | `codex/handover-prompt-seed.mjs`<br>`codex/handover-context-nudge.mjs`<br>`codex/handover-stop-arm.mjs`<br>`codex/handover-compact-pointer.mjs` | `.skilled/hooks/session-handover/codex/handover-prompt-seed.mjs`<br>`.skilled/hooks/session-handover/codex/handover-context-nudge.mjs`<br>`.skilled/hooks/session-handover/codex/handover-stop-arm.mjs`<br>`.skilled/hooks/session-handover/codex/handover-compact-pointer.mjs` | Adds prompt and claim context. Stop arms the record. |
| OpenCode | Plugin events | `opencode/session-handover.js` | `.opencode/plugins/session-handover.js` | Sends the nudge as a message into the running turn and adds claim text to the system context. The nudge falls back to the system context when the host refuses the message. It refuses the `question` tool while the record can still arm. It reads the latest stored step usage so the nudge lands on the request right after the crossing step. OpenCode 2 leaves the window size out of the request, so the plugin reads it from the host's model list and takes the input limit when that is smaller. The idle hook continues the session once when a turn ends before the handover instructions were followed. |
| Pi | `message_end`, `before_agent_start`, `turn_end`, `agent_end`, `agent_settled`, `agent_start`, `tool_call`, `session_compact` | `pi/session-handover.ts` | `.skilled/hooks/session-handover/pi/session-handover.ts` | Adds context and can steer a running turn. The `agent_settled` event arms the record. A question tool is refused while it can still arm. |
| Vibe | `pre_agent`, `post_agent`, `post_tool` | `vibe/handover-parts.mjs` | `.skilled/hooks/session-handover/vibe/handover-parts.mjs` | Adds context before agent work and after tool calls. Post-agent can arm the record. |

Claude registers its hooks in `.claude/settings.json`. Codex registers in `.codex/hooks.json`. OpenCode loads its plugin from the `.opencode/plugins/` glob. Pi's extension entry is `.pi/extensions/session-handover.ts`. Vibe registers lifecycle composers in `.vibe/hooks.toml`. They call `vibe/handover-parts.mjs` through the session-lifecycle scripts.

Claude and Codex exit 0 with no envelope on quiet paths. Their Stop hooks may print a deferral message when they cannot arm. Pi and OpenCode catch handler errors and return without handover context. Vibe composers catch a failed handover part and continue with other turn parts.

---

## 4. DIRECTORY TREE

Main code paths:

```
session-handover/
+-- README.md
+-- bin/
|   `-- session-handover.cjs
+-- claude/
+-- codex/
+-- lib/
|   +-- nudge.cjs
|   `-- relaunch-core.cjs
+-- opencode/
|   `-- session-handover.js
+-- pi/
|   `-- session-handover.ts
+-- tests/
`-- vibe/
    `-- handover-parts.mjs
```

Command-only runtimes keep their entries outside this folder.

---

## 5. KEY FILES

| File | Responsibility |
|---|---|
| `bin/session-handover.cjs` | Command-line entry for the handoff protocol. |
| `lib/relaunch-core.cjs` | Checks notes and manages relaunch records. |
| `lib/nudge.cjs` | Chooses when to show a nudge and builds its text. |
| `.skilled/hooks/shared/hook-flags.cjs` | Resolves concern flags and the master switch. |
| `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json` | Holds the Claude and Codex adapter bindings. It also names the Pi extension. |

---

## 6. CONFIGURATION

Flags resolve from the environment or the optional `.skilled/hooks/hook-flags.env` file. An environment value takes precedence. With no enable flag set, Claude Code, Codex, OpenCode and Vibe are on by default and Pi is off. `SYSTEM_SESSION_HANDOVER_PI_ENABLED=1` turns Pi on. Truthy values are `1`, `true`, `yes` or `on`, without case sensitivity.

| Switch | Effect |
|---|---|
| `SYSTEM_SESSION_HANDOVER_ENABLED` | Enables the concern across runtimes unless a runtime switch overrides it. |
| `SYSTEM_SESSION_HANDOVER_<RUNTIME>_ENABLED` | Enables or disables one runtime. `<RUNTIME>` is `CLAUDE`, `CODEX`, `PI`, `OPENCODE` or `VIBE`. |
| `SYSTEM_SESSION_HANDOVER_DISABLED` | Disables this concern even when an enable flag is set. |
| `SYSTEM_HOOKS_DISABLED` | Disables repository hooks across runtimes. |
| `SESSION_HANDOVER_THRESHOLD` | Context fill ratio for the first nudge. Defaults to `0.70` and accepts values above 0 through 1. |
| `SESSION_HANDOVER_MAX_TOKENS` | Hard ceiling on the context window the ratio is measured against. Defaults to `500000`. An unset, invalid or non-positive uses the default, and a larger positive value raises the ceiling. With `0.70` and `500000`, a 1M-window model nudges at 350000 tokens on every runtime. Vibe measures against its own compaction point instead when the last nudge would land above 95% of it. |
| `SESSION_HANDOVER_FIRST_TOKENS` | Token count of the first request on a large window. The threshold still brings it forward on a smaller one. Replaces the ceiling when set. Unset by default. |
| `SESSION_HANDOVER_SECOND_TOKENS` | Token count of the second request. Ignored when it is not above the first or passes 85% of the window, and the reminder then stays five points after the first. Unset by default. |
| `SESSION_HANDOVER_<RUNTIME>_THRESHOLD`, `_FIRST_TOKENS`, `_SECOND_TOKENS` | The same three values for one runtime, for example `SESSION_HANDOVER_CLAUDE_SECOND_TOKENS`. They answer before the shared ones. |

Only the main session relaunches its process. A sub-agent that fills up relies on its runtime's own compaction, unless the switch below is on.

### Sub-agent handover (on by default for OpenCode)

Sub-agent handover is on by default for OpenCode, where compaction lost the most detail in tests. `SYSTEM_SUBAGENT_HANDOVER_ENABLED=1` turns it on for Claude Code, Codex and Vibe too, whether the main session's handover is on or off. `SYSTEM_SUBAGENT_HANDOVER_<RUNTIME>_ENABLED` sets one runtime and `SYSTEM_SUBAGENT_HANDOVER_DISABLED=1` always wins. A nearly full sub-agent then ends its turn with a handover note, and its parent starts a fresh sub-agent on that note, so the new one reports to the same parent.

- The note holds facts only. The instruction to continue reaches the parent from the hook, and only for a sub-agent the hook asked.
- The new sub-agent can search the earlier one's turns with `bin/subagent-history.mjs`, which redacts credentials.
- A chain stops after five continuations. The last sub-agent then relies on compaction.
- OpenCode refuses further tool calls two calls after the sub-agent could read the request.
- `SUBAGENT_HANDOVER_TOKENS` sets the token point, 400000 by default. A smaller window pulls it down to 85% of what the runtime fills before it compacts, so Codex asks at about 219000 tokens and a 200000 window on Claude Code or OpenCode at about 143000. This needs a known window. When the size is unknown, only the 400000 point counts, and `relaunch.log` gets one `subagent-handover-window-unknown` line. On Claude Code, `SESSION_HANDOVER_WINDOW_TOKENS` or `autoCompactWindow` sets the size.
- Pi has no sub-agent tool of its own, so there is nothing to hand over there.
- Only sub-agents: set `SYSTEM_SESSION_HANDOVER_ENABLED=0` and `SYSTEM_SUBAGENT_HANDOVER_ENABLED=1`. A runtime's own `SYSTEM_SESSION_HANDOVER_<RUNTIME>_ENABLED` still answers first, so clear it or set it to `0` too.

---

## 7. VALIDATION

The session-handover Node tests and their commands are in the [test suite guide](./tests/README.md). The Pi extension suite is listed there too.

Run this enabled Claude adapter smoke check from the repository root:

```bash
SYSTEM_SESSION_HANDOVER_CLAUDE_ENABLED=1 node .skilled/hooks/session-handover/claude/handover-context-nudge.mjs < /dev/null
```

Expected result: no output on stdout or stderr. The command exits 0.

---

## 8. RELATED

- [Handoff protocol](./handoff-protocol.md): the note and relaunch flow.
- [Runtime behavior](./runtime-behavior.md): adapter behavior and the wrapper's runtime support.
- [State files](./state-files.md): relaunch records and note states.
- [Troubleshooting](./troubleshooting.md): refusal output and failure details.
- [Handoff command](../../commands/speckit/handoff.md): the shared manual entry.
