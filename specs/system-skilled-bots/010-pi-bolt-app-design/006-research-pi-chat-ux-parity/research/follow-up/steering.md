# Steering: taking a new operator message during a run, per executor

## 1. The answer in three sentences

No executor the bots runtime starts today leaves an open input: both spawn paths write the initial prompt and then close stdin. Four installed programs now document a way to add a message during a run (Pi RPC mode, Claude Code stream-json input, the OpenCode v2 server API, Codex queue). Vibe also ships a second program `vibe-acp` that our runtime does not use. Ranked by cost from lowest: cli-pi, cli-claude-code, cli-opencode, cli-codex, cli-mistral-vibe, native.

## 2. Evidence

### The executor list

[CONFIRMED] The six executor kinds are declared at `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11-17`: `native`, `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-pi`, `cli-mistral-vibe`. Each kind's binary and prompt channel are in `EXECUTOR_ADAPTER_CAPABILITIES` (declared at `executor-config.ts:212`): native `binary: null`/`promptChannel: null` (214-215), cli-codex `codex`/`stdin` (226-227), cli-claude-code `claude`/`argv` (236-237), cli-opencode `opencode`/`argv` (246-247), cli-pi `pi`/`argv` (256-257), cli-mistral-vibe `vibe`/`file` (266-267).

### Does the way we start each today leave an open input?

[CONFIRMED] No. Both spawn paths close stdin after the initial prompt.

Path A (bots runtime dispatch, `dispatchInLineage` at `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1468`, which calls `runAuditedExecutorCommandAsync` at line 1576): the audited runner at `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` writes the input then at line 2203:
```
child.stdin?.end();
```
Path B (deep-loop fan-out runner, `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`): at line 4617:
```
child.stdin?.end(opts.input);
```
Both close stdin unconditionally after the write.

[CONFIRMED] The runtime also deliberately leaves later human messages out of a running turn's context. `renderDispatchBlock` at `.skilled/skills/system-skilled-bots/runtime/lib/conversation.ts:706-707` states: "A human message stored after it is left out: the run must not answer a question it was not asked." The TUI holds one queued line at a time at `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:778-779`.

### Does each installed program offer a documented way to add a message during a run?

**cli-pi: YES.** [CONFIRMED] Pi 1.11.0 RPC mode. The command types at `/Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/modes/rpc/rpc-types.d.ts:14-30` define `{ type: "prompt", message, streamingBehavior?: "steer" | "followUp" }` (16-19), `{ type: "steer", message }` (22), `{ type: "follow_up", message }` (27). Responses are `{ type: "response", ... }` (162). Commands are JSON lines on stdin, responses and events on stdout (rpc-types.d.ts:4-5). This is the only executor with the steer versus follow-up distinction written down.

**cli-claude-code: YES (mechanism documented, timing UNKNOWN).** [CONFIRMED] `claude --help` prints `--input-format <format>`: `Input format (only works with --print): "text" (default), or "stream-json" (realtime streaming input)`. It also prints `--replay-user-messages`: `Re-emit user messages from stdin back on stdout for acknowledgment (only works with --input-format=stream-json and --output-format=stream-json)`. Our runtime already reads `--output-format stream-json` (run-steps.ts:746 `source: 'claude stream-json'`). So a documented input way exists and the output side already matches. Whether a message sent mid-turn steers at once or waits for the turn is UNKNOWN; the help does not say.

**cli-opencode: YES.** [CONFIRMED] `opencode api --help`: `Make a request to the running server`, taking an OpenAPI operation id or a method plus path. `opencode serve --help`: `Start the v2 API and web server`. `opencode acp --help`: `Start an Agent Client Protocol server`. In the installed package (`/Users/michelkerkmeester/.local/opencode-v2/lib/node_modules/@opencode/cli/bin/opencode.exe`) the route that adds a message to a session is `session.prompt` at `/api/session/:sessionID/prompt`, summary "Send message". Its embedded description reads: "Send a user message and start the agent unless resume is false. Returns once the message is queued, not when the agent finishes: wait with POST /api/experimental/session/:sessionID/wait or the session.execution.* events, then read the reply with GET /api/session/:sessionID/message." The `resume` field: "false adds the message to the inbox without starting the agent; it is delivered the next time the session runs." No server was started and no request was sent.

**cli-codex: YES (command documented, reach UNKNOWN).** [CONFIRMED] `codex queue --help` prints `Queue a message for an existing session. Usage: codex queue [OPTIONS] --thread <THREAD> --message <TEXT>`. `--thread` takes a "Session UUID or exact session name". `--resume`: "After queueing, try to resume the thread on the local daemon or selected --remote server. A failed resume produces a warning and the command still succeeds". `codex app-server --help` prints `[experimental] Run the app server or related tooling` with subcommands `daemon`, `proxy`, `generate-ts`, `generate-json-schema`. Whether the queue reaches a turn of `codex exec` that is already running is UNKNOWN: the runtime starts Codex as `codex exec` (run-steps.ts:741 `source: 'codex exec --json'`). No source read states that `codex exec` uses the app-server daemon the queue talks to.

**cli-mistral-vibe: SECOND PROGRAM EXISTS, UNUSED.** [CONFIRMED] `vibe-acp` is a real second program. `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md` states: "ACP (`vibe-acp`) is a stdio JSON-RPC agent that writes no `export.json` and has no exit taxonomy, so it is deferred and is not a dispatch surface." The same file rules: "Never dispatch interactive `vibe`, a pipe with no `-p`, or `vibe-acp`." So "no documented IPC" was wrong: a documented stdio JSON-RPC agent exists. Our runtime does not use it; print mode is the only dispatch surface and the audit reads `export.json`, which `vibe-acp` does not write.

**native: NO.** [CONFIRMED] `executor-config.ts:214-215` shows `binary: null`, `promptChannel: null`. Native runs inside the parent session with no subprocess. There is no separate process to send a message to.

### What would have to change in our runtime

[CONFIRMED] Both spawn paths call `child.stdin.end()` after the initial prompt (`executor-audit.ts:2203`, `fanout-run.cjs:4617`). To keep stdin open, the `.end()` call must become conditional and the stdin handle must stay referenced for later writes.

**cli-pi, cost re-judged: medium (was low).** What the readers read is now confirmed. The step reader `createPiReader` (run-steps.ts:662) and the final-text reader `readPiFinal` (run-steps.ts:830) parse stdout lines that `toJsonEvent` produced: events with `type` of `message_start`/`message_end`/`tool_execution_update`/`message_update` and `message.role` of `assistant`/`toolResult`. `withLiveStepArgs` (run-steps.ts:798-799) forces `--mode json` onto a cli-pi print command and tags the output `pi-json`. The dispatch final-answer read (`runAnswerText`, dispatch.ts:1109) and the audit completion check (dispatch.ts:1601-1604) both call `readPiFinal` on the child's full stdout at process exit. One nuance the earlier "low" missed in Pi's favor: print mode and RPC mode emit the same agent-event shapes. `print-mode.js:62-64` and `rpc-mode.js:240-241` both write `toJsonEvent(event)` (`json-event.js:16`) to stdout. [INFERRED] That the readers keep producing correct steps on a real RPC stream: the code shows the event shapes match and `readPiFinal` skips non-`message_end` lines (run-steps.ts:844), but no run has tested it. What raises the cost is the lifecycle. Print mode exits after the run (`print-mode.js:43,45` `process.exit`). RPC mode is persistent and signals completion with the `agent_settled` event (`rpc-mode.js:242`), not process exit. The runtime detects completion and reads the final answer at process exit, so both must be reworked to watch for `agent_settled`. That is a change to dispatch and the audit, not only to spawn and input handling. Net: medium.

**cli-claude-code: medium (was high).** An open input changes when the process ends, so the same completion rework as for Pi can apply. Keep stdin open, add `--input-format stream-json`, write stream-json input lines when the operator sends. The output side already reads stream-json, so it needs no change. Whether print mode stays alive for a stream and whether mid-turn input steers are UNKNOWN.

**cli-opencode: medium-high (API now confirmed).** The route exists, but the runtime starts OpenCode as one-shot `opencode run` (run-steps.ts:751 `source: 'opencode run --format json'`). Steering needs a persistent `opencode serve` plus HTTP calls to `session.prompt`, a bigger spawn-model change than keeping a stdin open.

**cli-codex: high (was low-medium).** `codex queue` is a documented sidecar call, but whether it reaches a running `codex exec` turn is UNKNOWN. The cost stays high until a source confirms `codex exec` registers with the app-server daemon.

**cli-mistral-vibe: high (was very high).** `vibe-acp` exists, but using it means leaving print mode. ACP writes no `export.json`, which the audit reads as the completion record, so the dispatch contract would have to change.

**native: highest.** No subprocess. Steering means changing how the parent session receives input, outside the bots runtime.

### Ranking by cost (lowest to highest)

| Rank | Executor | Cost | Reason |
|------|----------|------|--------|
| 1 | cli-pi | Medium | Documented RPC `steer`/`follow_up`. Agent-event parsing shared across modes. Persistent lifecycle breaks exit-based completion and the at-exit final-answer read. |
| 2 | cli-claude-code | Medium | Documented `--input-format stream-json`. Output already read as stream-json. Mid-turn timing and process lifetime UNKNOWN. |
| 3 | cli-opencode | Medium-high | Documented `session.prompt` route on the v2 server. Needs a persistent server instead of one-shot `opencode run`. |
| 4 | cli-codex | High (UNKNOWN) | `codex queue` documented. Whether it reaches a running `codex exec` turn UNKNOWN. |
| 5 | cli-mistral-vibe | High | `vibe-acp` exists but is unused. Writes no `export.json` the audit reads. |
| 6 | native | Highest | No subprocess. Architecture change. |

## 3. What follows for the build phases in section 10

Phase 7 (Steering) is rated "Very high risk" in research.md section 10. This follow-up narrows that:

- Four executors now have a documented injection path, not two. Phase 7 is not blocked on unknown mechanisms for cli-pi, cli-claude-code, cli-opencode or cli-codex. It is blocked on the timing and reach questions listed in section 4.
- cli-pi remains the first candidate. It is the only executor with the steer versus follow-up distinction documented. Its reader parsing is shared across modes. Its risk drops from "very high" to "medium" once the completion-detection rework is planned.
- cli-claude-code moves up. A documented input way exists and the output side already matches. Its risk drops to "medium" once the mid-turn timing question is settled.
- cli-codex moves down. The queue command is documented but whether it reaches a running `codex exec` turn is UNKNOWN. It stays "high" until that is settled.
- cli-opencode stays "medium-high". The API is confirmed but the spawn model changes from one-shot to a persistent server.
- Phase 7 should still be split per executor kind. cli-pi and cli-claude-code can be estimated first. cli-codex needs a reach spike before it can be estimated.
- The TUI change (one queued line at a time, chat.rs:778-779) is independent of the executor work and can proceed in any phase.

## 4. What I could not find out (UNKNOWN)

1. **cli-claude-code mid-turn timing.** `--input-format stream-json` is documented as "realtime streaming input", but the help does not say whether a message sent mid-turn steers the current turn or waits for it. What would settle it: a controlled test with a running print-mode session, or the Claude Code source for the stream-json input handler.

2. **cli-claude-code process lifetime with stream input.** Whether print mode stays alive reading stdin after the first turn, or exits, is not stated. What would settle it: the same controlled test.

3. **cli-codex queue reach.** Whether `codex queue` reaches a turn of `codex exec` already running is UNKNOWN. `codex exec` may not use the app-server daemon. What would settle it: the Codex source for how `exec` registers sessions, or a controlled test against a running `codex exec`.

4. **cli-opencode steer versus queue for a running turn.** The `session.prompt` description says the call "returns once the message is queued" and that `resume: false` delivers "the next time the session runs". Whether a message sent while the agent is mid-turn interrupts it or waits is not stated as clearly as Pi's steer/followUp. What would settle it: the OpenCode server source for the prompt route, or a controlled test.

5. **Pi RPC mode under the bots runtime's sandbox flags.** The runtime starts pi with `--offline`, `--tools` allowlists and `--no-extensions` for read-only. Whether `--mode rpc` composes with those flags is UNKNOWN. What would settle it: reading the Pi source for flag interaction, or a controlled test.
