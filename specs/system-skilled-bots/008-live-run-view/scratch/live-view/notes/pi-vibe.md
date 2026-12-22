# Pi 1.11.0 and Vibe 3.2.4 headless output (static reading, no run, no model call)
PI = ~/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works ; CA = PI/pi-coding-agent ; AC = PI/pi-agent-core/dist
VB = ~/.local/share/uv/tools/mistral-vibe/lib/python3.12/site-packages ; RS = https://github.com/mistralai/mistral-vibe/blob/v3.2.4/vibe/cli-rust/src (copies of some files in vibe-src/)
FR = .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
"CONFIRMED" = read in source/docs. Nothing was observed from a live run.

## Current commands
- Pi (FR:5106-5136): `pi -p --offline --model <provider/id> [--tools read,grep,find,ls --no-extensions --no-skills --no-prompt-templates] [--thinking L] [budget] <prompt>`; stdin ignored.
  stdout: final assistant text blocks only, after the run (CA/dist/modes/print-mode.js). stderr: errors, truncation notice, diagnostics. Exit 1 on error/aborted/length; FR ignores pi exit codes (FR:6815).
- Vibe (FR:5346-5362): `vibe --prompt-file F --output-dir D --trust --model A --auto-approve [--enabled-tools read_file]`, VIBE_HOME=<lineage>/vibe-home.
  stdout (text): the answer at end (RS/headless_output.rs finalize). export.json + session/ written at exit (RS/headless_run.rs write_export; RS/run_export/journal.rs).
- Runner: stdout buffered live, 20 MiB cap, kill with ENOBUFS (FR:4316-4330, maxBuffer FR ~6575); stderr capped; logs/fanout-lineage.out written on exit.

## Pi --mode json
Events: CA/docs/json.md; CA/dist/modes/json-event.js. Header `session`(version 3,id,timestamp,cwd); agent_start/end(messages,willRetry); agent_settled(aborted); turn_start; turn_end(message,toolResults); message_start/end(message); message_update(usage, assistantMessageEvent: start,text_*,thinking_*,toolcall_start(id,toolName)/delta/end(toolCall),done,error); tool_execution_start(toolCallId,toolName,args)/update(+partialResult)/end(result,isError,durationMs); queue_update; entry_appended; session_info_changed; thinking_level_changed; compaction_*; auto_retry_*; summarization_retry_*.
RPC adds bash_execution_update, extension_error, responses; no header.
- message_update is delta only (no partial): linear.
- Repetition: a message appears in message_end, turn_end, agent_end; a tool result also in tool_execution_end and its toolResult message_start/end.
- First message events include the system message and user prompt (AC/agent-loop.js runAgentLoop + declareToolChanges).
- Events have no timestamps or sequence; messages have ms timestamp; pair by toolCallId.
- bash partialResult = cumulative tail snapshot, throttle 100 ms (renderers/bash.js:15, tools/bash.js emitOutputUpdate); replace, do not append. Limits 2000 lines / 50 KB (truncate.js). Final result also carries structuredContent with output up to 1 MiB (bash.js:14, 309-331).
- Non-zero exit: isError true, text "Command exited with code N", structuredContent.exit_code.
- edit: result.details {diff, patch, firstChangedLine}; write: no diff (args.content only). No built-in todo/plan tool (CA/dist/core/tools).
- Usage {input,output,cacheRead,cacheWrite,reasoning?,totalTokens,cost{..,total}} (CA/docs/message-types.md); may stay 0 until done.
- Images: base64 `data` in content blocks, copied into each repetition.
- Exit code in json mode: provider error/aborted/length stays 0 (only the text branch sets 1); thrown errors 1. Read stopReason/errorMessage of last assistant message_end.
- --thinking off..max; per model thinkingLevelMap (PI/pi-ai/dist/providers/data/*.json). openai and opencode-go muse: openai-responses, reasoning summary "auto" (openai-responses.js:291; summaries, though reasoning_text deltas are also handled). opencode-go deepseek, openrouter: openai-completions reasoning_content/reasoning as sent. minimax: anthropic-messages, display default "summarized" (anthropic-messages.js:1113); what MiniMax really returns UNKNOWN. redacted blocks possible.
- Sessions: ~/.pi/agent/sessions/--<path>--/<ts>_<uuid>.jsonl, documented and versioned v3 (CA/docs/session-format.md). Created at first user/assistant message then appended live (session-manager.js _persist). Our flags do NOT disable (`--no-session` would).

## Vibe --output streaming / json
- streaming: one history entry per line, only when generationStatus == completed (RS/headless_output.rs). No token deltas, no running tool call, unfinished entries never printed. No header, no final result line, no usage.
- json: whole history array, pretty, at end.
- Combines with --output-dir: yes (independent code paths; docs/programmatic-mode.md).
- Entry types (VB/vibe/app_server/models.py): message(role,content[],source,outcome), reasoning(text,summary[]), effect(title,detail,state,toolCallId), checkpoint, notice, callback, agent_result. camelCase (_model.py). Common: id,sessionId,turnId,createdAt,updatedAt (ms assumed),generationStatus.
- detail.kind: shell, file_edit, file_read, file_write, file_search, todo, web_*, skill, process, subagent, tool (_effect_models.py, _unified_tool_projection.py).
- state: running|completed|failed|cancelled|skipped|blocked|pending. Completed output: shell {stdout,stderr,output,truncated} with NO exit code; failure shows as state completed + display.success false. edit {file,oldString,newString,occurrences[],previousContent(whole old file)}. Call and result are one entry, so no timing per call (durationMs likely 0 in the unified harness: inferred).
- Caps: 100k chars per string, structured output dropped past 200k (_effect_output_cap.py); shell output is stored up to three times (stdout, output, outputText). Image bytes stripped from effect output. Limits 512 pending, 10000 history entries.
- Todo: `todo` effect kind exists; whether offered in our roster config UNKNOWN.
- Tokens/cost: export.json only (usage, cost_usd, steps; schema_version 1).
- Exit: 0 finished, 1 usage/config, 2 infra, 3 limit/deadline/terminated/length/refusal, 4 aborted. Same in all output modes.
- Thinking: reasoning entries appear in streaming; --thinking off..max, our config row pins max. Full vs summary for DeepSeek/Mistral via the Mistral API: UNKNOWN (one live run settles it).
- Session store: $VIBE_HOME/logs/session/ (here inside the lineage folder), on by default, append-only lines (VB/mistralai_vibe_local_harness/vibe/_session_log.py, _storage.py). Records are versioned internally (*V1) but not publicly documented. Exact 3.2.4 on-disk layout (logs/ vs journal/) UNKNOWN until one run is listed. A live tail of it is the only token-free way to see more than stdout, but needs a private-format reader.

## What switching to JSON output would break
- detectPendingQuestion (lib/cli-guards.cjs:231): raw stdout; in pi json the echoed prompt holds "FANOUT_LINEAGE_COMPLETE:" (FR:3822), so it would always return null. Claude streams are special-cased, pi/vibe are not.
- detectQuotaExhaustion: last 40 stdout lines, would match tool output or message text inside JSON.
- fanout-salvage: falls back to raw stdout; would salvage JSON instead of prose.
- Pi final text = text blocks of last assistant message_end (after agent_settled). Vibe = last assistant message entry whose outcome is not discarded.
- A reader of final text must be added for pi/vibe like readClaudeStreamFinalText.
- 20 MiB cap: pi bash updates (up to ~50 KB each, 10/s) can reach it in under a minute of chatty output. Filter before buffering.
- validateVibeCompletion reads export.json only: unaffected.

## Samples (invented)
sample-pi.jsonl (thinking, edit+diff, failed command, long output, unfinished call). sample-vibe.jsonl (streaming: no unfinished call by design). sample-vibe-history-unfinished.json (running effect as a stopped --output json history might hold it: inferred). sample-vibe-export.json. Lines split per real framing: one JSON object per LF. Pi delta chunking is arbitrary.
