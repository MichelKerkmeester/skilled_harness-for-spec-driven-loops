---
title: "Retry Loop Stall: One Advisory at the Third Failure in a Row"
description: "Counts consecutive failures of one tool in a session and tells the agent once, at the third, to stop retrying and escalate. Claude Code, OpenCode, Pi and Vibe run it, and Codex has no adapter."
trigger_phrases:
  - "retry loop stall"
  - "retry-loop-stall hook"
  - "same tool failed three times"
importance_tier: "normal"
contextType: "reference"
---

# Retry Loop Stall: One Advisory at the Third Failure in a Row

---

## 1. OVERVIEW

This hook stops the agent from hammering a broken tool. After three failures in a row from the same tool in one session, it tells the agent once to stop retrying and ask for help. Codex has no adapter for this one. You can rely on it when a tool keeps failing and the agent needs a nudge to escalate.

`retry-loop-stall/` watches tool results and tells the agent once when the same tool has failed three times in a row in one session. The rule in `AGENTS.md` to stop local retries after three failed fixes and escalate then arrives at the moment it applies, instead of only at the top of the turn.

Every adapter imports the core in `lib/retry-loop-stall.cjs`. The core maps a runtime's payload to a session, a tool and an outcome, keeps the count on disk and returns the advisory text. An adapter only reads its payload and prints the advisory in its runtime's context channel.

The concern key is `retry-loop-stall`. Its switch is `SYSTEM_RETRY_LOOP_STALL_DISABLED`, and `SYSTEM_HOOKS_DISABLED=1` is the master switch.

---

## 2. HOW IT WORKS

`payloadToObservation(runtime, payload)` turns one post-tool payload into `{ sessionId, tool, ok }`, or into `null` when the payload names no session, no tool or no outcome the concern counts. Tool names are lowercased so a runtime's casing cannot split a streak.

`recordObservation(observation)` reads the session's state file, then applies the outcome. A failure adds one to that tool's count. The failure that brings the count to exactly three returns the advisory, so a streak advises once and the fourth failure stays silent. A success removes the tool's count, which re-arms the streak. A success with no count writes nothing, so a clean session never touches disk.

`observe(runtime, payload)` wraps both and catches every error. A payload it cannot read, a missing session id, a corrupt state file or an unwritable state folder all answer with no advisory and leave the state as it was.

State is one file per session at `.skilled/skills/.state/retry-loop-stall/<16 hex>.json`. The name is the first 16 hex characters of the SHA-256 of the session id, from `sessionKey()`, so the raw id never reaches disk. The file holds tool names, counters and one timestamp, and it is written through a temporary file and a rename.

---

## 3. RUNTIME COVERAGE

| Runtime | Event | Failure marker | Entry in this folder | Real file | What the runtime shows |
|---|---|---|---|---|---|
| Claude | `PostToolUseFailure` counts, `PostToolUse` clears | The event itself. Claude Code fires `PostToolUseFailure` for a failed call, a Bash exit 1 included, and `PostToolUse` only for a success. `is_interrupt: true` is ignored | `claude/retry-loop-stall.cjs` | `.skilled/hooks/retry-loop-stall/claude/retry-loop-stall.cjs` | `additionalContext` on the third failure |
| Codex | None | None observable. Codex 0.177 runs the shell as a code-mode `exec` script, and its `PostToolUse` output reads `Script completed` for a pass and a fail alike | None | None | Nothing. See the coverage rationale |
| OpenCode | `tool.execute.after`, delivered by `experimental.chat.system.transform` | `output.metadata.error` for a tool error, and a non-zero `output.metadata.exit` for a shell command that ran and failed | `opencode/retry-loop-stall.js` | `.opencode/plugins/retry-loop-stall.js` | One system line on the next model call |
| Pi | `tool_result` | `isError: true`, set for a tool error and for a non-zero bash exit | `pi/retry-loop-stall.ts` | `.skilled/hooks/retry-loop-stall/pi/retry-loop-stall.ts` | One text block appended after the result's own content |
| Vibe | `post_tool` | `tool_status: "failure"` for a tool error. A bash command that exits non-zero reports `success` with a non-zero `tool_output.returncode`, which also counts | `vibe/retry-loop-stall.mjs` | `.vibe/plugins/repo-guards/retry-loop-stall.mjs` | `additional_context` on the third failure |

Claude Code registers the adapter twice in `.claude/settings.json`, once on `PostToolUse` and once on `PostToolUseFailure`, both with an empty matcher and a 5 second timeout. The hook registry at `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json` renders both, along with the Pi entry `.pi/extensions/retry-loop-stall.ts`. OpenCode loads `.opencode/plugins/retry-loop-stall.js` from its own folder. Vibe runs a non-strict `post_tool` entry in `.vibe/hooks.toml` with no `match`, so every tool is observed.

Every adapter fails open. The Claude and Vibe adapters exit 0 with no output. The OpenCode plugin and the Pi extension swallow the error and leave the tool result untouched. No adapter denies a call or changes what a tool returned.

---

## 4. DIRECTORY TREE

```text
retry-loop-stall/
+-- README.md
+-- claude/    retry-loop-stall.cjs, the PostToolUse and PostToolUseFailure adapter
+-- lib/       retry-loop-stall.cjs, the core, and retry-loop-stall.test.cjs
+-- opencode/  retry-loop-stall.js, a link to .opencode/plugins/retry-loop-stall.js
+-- pi/        retry-loop-stall.ts, the tool_result extension
`-- vibe/      retry-loop-stall.mjs, a link to .vibe/plugins/repo-guards/retry-loop-stall.mjs
```

The `opencode/` and `vibe/` links are for browsing. Each runtime loads the real file from its own folder.

---

## 5. KEY FILES

| File | Responsibility |
|---|---|
| `lib/retry-loop-stall.cjs` | Maps payloads, keeps the per-session count and returns the advisory. |
| `lib/retry-loop-stall.test.cjs` | The suite for the threshold, the reset, the switches, the fail-open paths and each runtime's mapping. |
| `claude/retry-loop-stall.cjs` | The Claude adapter. |
| `pi/retry-loop-stall.ts` | The Pi adapter. |
| `.opencode/plugins/retry-loop-stall.js` | The OpenCode plugin. |
| `.vibe/plugins/repo-guards/retry-loop-stall.mjs` | The Vibe adapter. |
| `.skilled/skills/.state/retry-loop-stall/` | The per-session state files. |
| `.skilled/hooks/shared/hook-flags.cjs` | The switch resolver every adapter calls. |

---

## 6. CONFIGURATION

The concern is on by default. A switch is on when its value is `1`, `true`, `yes` or `on`, in any case.

| Switch | Concern key | Effect |
|---|---|---|
| `SYSTEM_RETRY_LOOP_STALL_DISABLED=1` | `retry-loop-stall` | Every adapter returns at once, writes no state and prints nothing. |
| `SYSTEM_HOOKS_DISABLED=1` | Every concern | Turns off this concern along with every other repository hook. |

Set a switch inline for one command or export it for a session. To keep it, write it in `.skilled/hooks/hook-flags.env`, a gitignored copy of `.skilled/hooks/hook-flags.env.example`. The environment wins over the file.

---

## 7. VALIDATION

Run from the repository root.

```bash
node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs
```

Expected result: every case passes, `fail 0`, and the command exits 0.

```bash
SYSTEM_RETRY_LOOP_STALL_DISABLED=1 node .skilled/hooks/retry-loop-stall/claude/retry-loop-stall.cjs < /dev/null
```

Expected result: no output on either stream and exit status 0.

---

## 8. RELATED

- [`../README.md`](../README.md): the hooks tree, with the switch index and the coverage matrix.
- [`../coverage-rationale.md`](../coverage-rationale.md): why Codex has no adapter.
- [`../shared/README.md`](../shared/README.md): the switch resolver every adapter calls.
- [`../../../.vibe/hooks.toml`](../../../.vibe/hooks.toml): the Vibe registration.
