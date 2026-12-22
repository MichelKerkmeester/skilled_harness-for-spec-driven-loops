# Claude Code 2.1.355 and OpenCode v2.5.1: what a headless run exposes

Method: official docs, public source (anomalyco/opencode tag v2.5.1), Agent SDK 0.3.355 types, and runs of
both installed CLIs against a fake model server on 127.0.0.1 in an isolated HOME (fake/run.cjs, fake/server.cjs;
captures in fake/c1..c5, o1, o2). No model was called. Model-side content in the captures is invented.

Samples: sample-claude.jsonl (ends on an unfinished tool call), sample-claude-result.jsonl (final result line),
sample-claude-partial.jsonl (--include-partial-messages, one turn), sample-opencode.jsonl (--thinking; the last
step_start stands for a tool still running, since OpenCode prints nothing for it).
Edited from captures: paths, init trimmed, progress-update and answer text invented. In Claude captures made
without partial messages the progress-update text was added by hand, following the API docs.

## Thinking (measured request + stream)
Claude, claude-sonnet-5-6 and claude-opus-5-6, our flags: request carries thinking {type:adaptive, display:"updates"}.
  Reasoning blocks: thinking="" plus signature. Only progress updates carry text (API docs, progress-updates/reference).
  Assistant lines add thinking_display and thinking_duration_ms.
  --thinking-display summarized (hidden from --help) or --settings '{"showThinkingSummaries":true}' -> display:"summarized".
  On Opus 5.6 / Sonnet 5.6 the summary arrives after the block ends (API docs, thinking/reference/blocks).
  Caveat: measured with an API key, custom base URL and nonessential traffic off. Subscription auth: UNKNOWN.
  Settle: one real run, read thinking_display and thinking length.
OpenCode: without --thinking no reasoning event (o1). With it, {"type":"reasoning",part:{text,time,metadata}} (o2),
  printed when the block ends. noninteractive.ts:391.

## Claude stream (flags: fanout-run.cjs:4666-4690)
system/init, system/status, system/thinking_tokens (seen with partials), stream_event (partials), assistant
(one content block per line), user (tool_result + tool_use_result + tool_result_meta), system/permission_denied,
system/task_started|task_notification (seen for a 9 s Bash, about 3 s in), result.
Types only, not captured (sdk.d.ts): api_retry, hook_*, tool_progress, task_progress.
Failed Bash: is_error true, "Exit code 1\n..." in text; no numeric field.
Edit: tool_use_result.structuredPatch[{oldStart,oldLines,newStart,newLines,lines}]. Write create: patch [], content.
Todo: TaskCreate/TaskUpdate; TodoWrite answered "disabled for this session".
Long Bash: content is a ~2.4k preview + saved-file path; tool_use_result.stdout holds 30,000 chars.
Image Read: base64 appears twice in one line (message content and tool_use_result.file.base64).
Ids: tool_use.id = tool_result.tool_use_id; uuid; session_id; parent_tool_use_id.
Time: timestamp on assistant/user; written_at on system lines; stream_event and result had neither checked field.
Subagents: tool_use/tool_result forwarded with parent_tool_use_id; text/thinking only with --forward-subagent-text (docs, headless).
Transcript: $CLAUDE_CONFIG_DIR/projects/<proj>/<id>.jsonl; format internal and may break (docs, sessions).

## OpenCode stream (flags: fanout-run.cjs:4924-4934)
step_start, text, reasoning (--thinking), tool_use (only success/failed), step_finish, error, retry, background_wait
(source noninteractive.ts). Every line: type, timestamp(ms), sessionID.
tool_use: part{partID,messageID,id,tool,state{status,input,output|error,metadata,time{start,end}}}
Exit code: part.state.metadata.metadata.exit. Edit diff: part.state.metadata.metadata.files[].patch (+additions,deletions).
Write: no diff. Tools seen: edit glob grep question read shell skill subagent webfetch websearch write execute. No todo tool.
Long shell output cut (~10k chars here), metadata.truncated true. Image: data: URI in state.metadata.content.
Cost: step_finish part.cost and part.tokens{input,output,reasoning,cache}.
Child-session events are dropped (noninteractive.ts:173), so no live subagent activity.
Text is printed when a part ends, not as deltas. A killed run shows nothing for the running tool.
Alternatives: `opencode session export`; `opencode serve` HTTP API (experimental event log
/api/experimental/session/{id}/log?follow=true, docs/server); SQLite $XDG_DATA_HOME/opencode/opencode.db.
