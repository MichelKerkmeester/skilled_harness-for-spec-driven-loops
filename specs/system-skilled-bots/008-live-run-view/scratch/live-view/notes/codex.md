# Codex CLI 0.177.4: what `codex exec` exposes (no model call)

Source = github.com/openai/codex at tag rust-v0.177.4 (local copy removed; load limit). Links: BASE = https://github.com/openai/codex/blob/rust-v0.177.4/codex-rs

## Our flags (fanout-run.cjs:4622-4668)
[--search] exec --model M -c model_reasoning_effort=E [-c service_tier=T] -c approval_policy=never --sandbox S [budget args] -
Prompt on stdin. No --json, --ephemeral, -o, or any reasoning key. Default model gpt-6-luna (:5016). `exec --help` marks -c "Deprecated".

## A. Default mode (CONFIRMED, BASE/exec/src/event_processor_with_human_output.rs)
- stderr, live: header (version, workdir, model, sandbox...), the full prompt, "exec <cmd> in <cwd>" at start, status+duration+whole output at completion,
  agent messages, reasoning, mcp/web search/apply patch lines, changed paths, turn diff, plan steps, warnings, "tokens used".
- stdout: final message only, at the end (when not both streams are a TTY).
- No output deltas: a running command is silent until it ends. No truncation in this renderer; unified exec buffer cap 1 MiB (core/src/unified_exec/mod.rs:76).
- Reasoning printed if not hide_agent_reasoning and the item is non-empty; raw used only if show_raw_agent_reasoning and content non-empty.

## B. --json (CONFIRMED, BASE/exec/src/exec_events.rs, event_processor_with_jsonl_output.rs)
Events: thread.started{thread_id}, turn.started{}, turn.completed{usage{input_tokens,cached_input_tokens,cache_write_input_tokens,output_tokens,reasoning_output_tokens}},
turn.failed{error{message}}, item.started|updated|completed{item}, error{message}.
Items (id, type, ...):
- agent_message{text,phase?}           completed only
- reasoning{text}                      completed only; summary joined by newline; empty summary = no event; raw never
- command_execution{command:string,aggregated_output,exit_code|null,status:in_progress|completed|failed|declined}
- file_change{changes[{path,kind:add|delete|update}],status:completed|failed}   no diffs; also gets item.started (processor maps it, despite the struct doc comment)
- mcp_tool_call{server,tool,arguments,result{content,_meta?,structured_content}|null,error{message}|null,status}
- collab_tool_call{tool,sender_thread_id,receiver_thread_ids,prompt,agents_states,status}
- web_search{call_id,query,action,results?}
- todo_list{items[{text,completed}]}   the ONLY type that gets item.updated (in_progress state is lost: boolean only)
- error{message}                       non-fatal warnings
No timestamps, no cwd, no duration, no deltas, no per-request usage (usage only at turn end, thread total).
Dropped (`_ => None`): image view, dynamic tool call, image generation, sleep, plan text item, context compaction and others. Interrupted turn: no turn.completed/failed.
stderr: tracing at error level by default (exec/src/lib.rs:197,279,389; RUST_LOG raises), stdin notices (not with `-`, lib.rs:2815).
-o FILE works with --json; written once at shutdown after a successful turn (print_final_output).
Docs: https://learn.chatgpt.com/docs/non-interactive-mode

## C. Reasoning
- Request sends summary only if supports_reasoning_summary_parameter and summary != none (core/src/client.rs:1244).
- Turn uses configured model_reasoning_summary else the model's default (core/src/session/step_settings.rs:84). Bundled models-manager/models.json: every gpt-6* = "none".
- Observed probe: turn_context summary=none, 26/26 summaries empty, content absent, raw_content [] , encrypted_content 26/26.
  => with --json there are zero reasoning events unless we pass -c model_reasoning_summary=auto|concise|detailed. That it then returns text for gpt-6-luna: UNKNOWN (one paid call settles).
- hide_agent_reasoning (default false), show_raw_agent_reasoning (default false; forced true only with --oss, lib.rs:684): human renderer honours both; JSON processor honours neither.
- model_supports_reasoning_summaries: no occurrence in 0.177.4 Rust source (removed).
- Raw thinking for GPT-6: "we don't expose the raw reasoning tokens" https://developers.openai.com/docs/guides/reasoning . Summary or encrypted only.

## D. Rollout
- $CODEX_HOME/sessions/YYYY/MM/DD/rollout-<local ts>-<thread_id>.jsonl (rollout/src/recorder.rs:1665-1690, rollout_file_name.rs:67).
- Appended live: each line written then flushed (recorder.rs:2124-2130); AddItems flushes once materialized (:1976-1978). No fsync claim. Creation is deferred until first persist: poll for the file.
- Line: {timestamp(ms, at write), ordinal, type, payload, metadata?}. Exec uses history_mode=paginated unless --ephemeral (exec/src/lib.rs:1781).
- Kept (rollout/src/policy.rs): response_item (message, reasoning, function/custom tool calls+outputs, web search, ...), turn_context, session_meta, world_state, token_usage_record, compaction,
  event_msg item_completed (command output capped 64 KiB middle-truncated; MCP result 64 KiB), token_count, task_started/complete, turn_aborted, thread_settings_applied.
- Dropped: item_started, all deltas, exec begin/output, plan_update, warnings, errors, stream errors, turn diff.
- We do not use --ephemeral. No stability promise found (UNKNOWN). Old rollouts may get compressed (rollout/src/compression.rs).

## E. Probe session (scripts/struct.py, s2.py, s3.py; structure only)
245 lines, 1,057,224 bytes, ordinals on all. Share: item_completed:CommandExecution 32.3% (33, med 1,666, max 68,519); custom_tool_call_output 23.4% (32, max line 41,897);
reasoning 12.2% (26); message 7.6%; world_state 4.5%; custom_tool_call 3.7%; additional_tools 2.8%; token records 5.6%; FileChange 2.7% (6); session_meta 1.8%.
Tools: only custom_tool_call "exec" (32). No function_call. Output JSON size med 1,020, max 41,418. aggregated_output med 766, max 65,536 (cap hit). exec input med 385 max 4,692.
Nesting: 24 calls -> 1 command, 6 -> 1 file change, 1 -> 5 commands, 1 -> 4 commands; none with zero.
Images: none. Model gpt-6-luna, effort medium, summary none. originator codex_exec, 0.177.4, paginated.
Timing: 165.5 s first to last, 226 distinct of 245, median gap 0.11 s, max 16.1 s, monotonic. File times are useless here (birth ~= mtime, after first record: a copy); live append rests on source + write-time stamps.

## F. Code mode
gpt-6*: tool_mode code_mode_only (models.json). Nested tool calls emit normal items (core/src/tools/events.rs:198,577,617), so shell commands and patches appear in --json.
The outer custom_tool_call "exec" (JS source) and what it returned to the model (text() output) appear ONLY in the rollout. A script with no nested tool is invisible in --json.

## Version breakage
exec_events.rs v0.160.0 -> v0.177.4: agent_message gained phase; web_search field id renamed call_id (breaking). policy.rs 206 -> 350 lines (paginated persistence rules). JSON is the documented surface; rollout is internal.
