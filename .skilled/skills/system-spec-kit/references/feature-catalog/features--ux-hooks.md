---
title: "Spec Kit: UX HOOKS"
description: "Feature catalog for the UX HOOKS category of the system-spec-kit skill."
version: 1.9.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "ask surface guard"
  - "prose option menu guard"
  - "question tool enforcement"
  - "typed option menu"
  - "directive lifecycle dedup"
  - "directive dedup"
  - "SPECKIT_DIRECTIVE_LIFECYCLE_DEDUP"
  - "SPECKIT_PI_DIRECTIVE_DEDUP"
  - "advisor directive repetition"
  - "goal opencode plugin"
  - "opencode-goal"
  - "/goal-opencode command"
  - "active_goal injection"
  - "goalPrompt"
  - "bind packet goal"
  - "operator decision capture"
  - "decision capture"
  - "operator decisions"
  - "capture askuserquestion answers"
  - "verbatim operator answers"
  - "spec mutation gate"
  - "spec gate"
  - "gate 3 hook"
  - "spec folder question"
  - "command-only mode"
---

# Spec Kit: UX HOOKS

## Ask-surface guard

Sends a turn that ends in a typed option menu, with no question-tool call, back once to ask through the runtime's question tool, and logs an advisory where a runtime cannot send a turn back.

This catalog entry maps the ask-surface guard's behavior to its implementation files, validation tests and operator reference.

An operator decision belongs in the runtime's question tool, where the answer is structured and decision capture can record it. A reply that ends in a typed A/B/C or 1/2/3 menu asks the same question in a form neither has. The guard catches that turn as it ends and sends it back once with one instruction: ask that question through the tool. `communication-handoff.md` §4 states the rule, and §5 names each runtime's tool.

This feature is cataloged under UX hooks because it is a turn-end hook on every runtime.

### How It Works

#### Detection

The shared core reads the closing lines of the turn. A menu is two or more sequential labels starting at A or 1, closing the message, with a question on the line just above or after them. Code fences, inline code, quotes, tables and headings are stripped first, so an example menu inside them never counts. A turn that called the runtime's question tool passes, and so does a session with no question tool.

#### Send-back

Claude Code's synchronous Stop hook returns `decision: "block"` with the instruction as its reason, and does nothing when `stop_hook_active` is set. A slash command counts as the operator's prompt, so a question asked in an earlier turn never excuses this one. OpenCode re-prompts through `session.promptAsync` on `session.idle`. Pi starts one follow-up turn from `agent_end`, only in a session with a UI. Codex cannot block a finished turn, so it writes an advisory to stderr only.

Each enforcing runtime sends a turn back at most once. Claude Code relies on `stop_hook_active`, and OpenCode and Pi key a marker on the operator's turn, so a model that repeats the menu still ends its turn.

#### Fire log and kill switch

Every fire appends one line to the gitignored `.skilled/skills/.state/ask-surface/fires.jsonl`, with the runtime and whether it sent the turn back or only advised. `SYSTEM_ASK_SURFACE_DISABLED=1` turns the guard off on every runtime.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/hooks/ask-surface-guard/lib/ask-surface-core.cjs` | Hook core | Menu detector, verdict, per-turn marker, fire log and the instruction text per runtime. |
| `.skilled/hooks/ask-surface-guard/lib/advisory-stop.cjs` | Hook core | Codex Stop runner: stderr advisory and a fire line, never a block. |
| `.skilled/hooks/ask-surface-guard/claude/ask-surface-stop.cjs` | Claude adapter | Synchronous Stop guard that reads the turn from the transcript. |
| `.skilled/hooks/ask-surface-guard/codex/ask-surface-stop.cjs` | Codex adapter | Advisory Stop entry point. |
| `.skilled/hooks/ask-surface-guard/pi/ask-surface-guard.ts` | Pi extension | `agent_end` follow-up turn, imported by an entry file in `.pi/extensions/`. |
| `.opencode/plugins/ask-surface-guard.js` | OpenCode plugin | `session.idle` re-prompt through `session.promptAsync`. |
| `.opencode/plugins/lib/v2-bridge.js` | OpenCode bridge | Carries OpenCode 2 tool parts into the v1 message shape, so the plugin sees a `question` call. |
| `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json` | Registry | The Claude and Codex Stop entries and the Pi extension. |
| `.skilled/repo-rules/communication-handoff.md` | Rule | §4 structured-choice rule and §5 question tool per runtime. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/hooks/ask-surface-guard/lib/ask-surface-core.test.mjs` | Automated test | The ten detector fixtures, the marker and the fire log. |
| `.skilled/hooks/ask-surface-guard/lib/advisory-stop.test.mjs` | Automated test | Codex advises and never blocks; kill switch and bad payload stay silent. |
| `.skilled/hooks/ask-surface-guard/claude/ask-surface-stop.test.mjs` | Automated test | Block once, re-entrant stop, slash-command and earlier-turn boundaries, kill switch. |
| `.skilled/hooks/ask-surface-guard/pi/ask-surface-guard.test.ts` | Automated test | One follow-up per operator turn across loops, no UI skipped, kill switch. |
| `.opencode/plugins/tests/ask-surface-guard.test.cjs` | Automated test | Prompt once, a question call passes, kill switch and failing client. |
| `.opencode/plugins/tests/v2-bridge.test.cjs` | Automated test | OpenCode 2 tool parts reach the v1 message shape. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/ask-surface-guard-live-conversation.md` | Manual playbook | A live decision reaches the question tool on Claude Code, OpenCode and Pi. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/ask-surface-guard-kill-switch-conversation.md` | Manual playbook | The kill switch leaves no fire on three runtimes. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/ask-surface-guard-no-false-positive-conversation.md` | Manual playbook | A numbered summary records no fire. |

### Related

- Related reference: `.skilled/hooks/README.md`

## Cross-runtime directive-lifecycle dedup

Lifecycle-scoped advisor policy delivery with transcript high-water tracking, trusted host-boundary invalidation and hardened durable state.

The skill-advisor brief carries a dynamic `Advisor:` route line followed by constant policy. Model-context runtimes send the complete block on the first proven turn and after lifecycle or transcript boundaries, then may retain only the route line on a proven repeat. When no brief exists the advisor hooks emit a fallback that opens with one status line above the directives block: `Advisor: outage (<label>); route by hand: ...`, `Advisor: no skill matched.` or `Advisor: prompt skipped.` Dedup treats that fallback like a brief, so a known, confirmed session gets the whole text on the first no-route turn and the status line alone on later turns, while unknown sessions, the kill switch and thrown errors always get the whole text. Pi's visible input transform instead suppresses its complete advisor-and-dispatch contribution on a proven repeat so the raw user turn remains byte-identical.

Suppression is fail-open. Missing transcript evidence, ambiguous or conflicting identity, clock drift, insecure durable state, store contention, changed policy, and disabled dedup all retain complete delivery.

### How It Works

The implementation separates three responsibilities:

1. **Contract and decision**
   - `directive-lifecycle-contract.ts` defines the versioned record, clock, state, and flag contract.
   - `directive-lifecycle.ts` owns brief splitting, confirmed-session checks, two-read clock stability, lifecycle boundaries, transcript high-water behavior, and global or per-session boundary advancement.
   - Normal transcript growth advances the high-water mark before route-only delivery is allowed. A later shrink therefore restores full delivery.

2. **Durable cross-process state**
   - `directive-lifecycle-file-store.ts` stores versioned records for per-prompt subprocess adapters.
   - Durable suppression requires private owned directories; regular owned files; restrictive modes; one link; bounded size and scans; no-follow opens; post-open directory identity checks; atomic replacement; per-session writer locks; monotonic high-water merging; and temp cleanup.
   - Symlink, type, owner, permission, link-count, size, topology, contention, Python-helper availability, or IO uncertainty disables suppression for that operation.
   - An identified host boundary advances one session epoch. An unidentified host boundary rotates the store generation so every older record fails open.

3. **Runtime adapters**
   - Claude and Codex use registered system-spec-kit adapters and the canonical advisor target.
   - Session and compaction owners notify the canonical store through a bounded boundary bridge instead of relying only on prompt payload fields.
   - OpenCode keeps an in-process mirror. Only one primitive, non-conflicting session identity can suppress. Ambiguous boundary events invalidate all older receipts. With the plugin's opt-in `deduplicateTransforms` on, the plugin hashes the full advisor block for same-message transform dedup before lifecycle reduction runs. Reduction runs only for a block that will be delivered, so dedup suppresses a repeated transform for the same message instead of delivering it as a shorter block.
   - Pi retains its runtime-local bounded lifecycle decision. A byte-identical repeat of the full contribution (route head plus directives) returns no input transform or delivery receipt; first turns, lifecycle resets, a changed contribution (route head or directives), missing identity, advisor failure, and disabled dedup fail open to the declared full-or-dispatch-only behavior. Tool-call dispatch enforcement remains independent of prompt-text cadence.

Kill switches:

- `SPECKIT_DIRECTIVE_LIFECYCLE_DEDUP`: restores complete delivery for Claude, Codex and OpenCode.
- `SPECKIT_PI_DIRECTIVE_DEDUP`: restores complete Pi delivery.

### Implementation

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-advisor/hooks/lib/directive-lifecycle-contract.ts` | Versioned state and decision contract. |
| `.skilled/skills/system-skilled-advisor/hooks/lib/directive-lifecycle.ts` | Canonical decision, high-water logic, clocks, and in-memory state. |
| `.skilled/skills/system-skilled-advisor/hooks/lib/directive-lifecycle-file-store.ts` | Hardened cross-process durable store. |
| `.skilled/skills/system-skilled-advisor/hooks/claude/directive-lifecycle-boundary.ts` | Canonical trusted-boundary target. |
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Prompt adapter applying the canonical decision. |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/directive-lifecycle-boundary.ts` | Registered runtime-to-advisor boundary bridge. |
| `.opencode/plugins/system-skilled-advisor.js` | OpenCode identity, generation, epoch, and directive-delivery mirror. |
| `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` | Pi lifecycle delivery. |

### Validation And Evidence

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/directive-lifecycle.vitest.ts` | High-water, uncertainty, generation, secure-store, contention, cleanup, and isolation tests. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/directive-lifecycle-boundary.vitest.ts` | Identified and global boundary invalidation tests. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/claude-user-prompt-submit-hook.vitest.ts` | Claude handler cadence, fallback, flag, and transcript integration. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/system-skilled-advisor-plugin.vitest.ts` | OpenCode cadence, identity rejection, global invalidation, and status tests. |
| `.skilled/skills/system-spec-kit/runtime/tests/directive-lifecycle-adapter-parity.vitest.ts` | Registered Claude and Codex payload and envelope parity. |
| `.skilled/skills/system-spec-kit/runtime/tests/directive-lifecycle-boundary-bridge.vitest.ts` | Registered host-boundary coupling. |
| `.skilled/hooks/cli-dispatch/pi` | Pi dispatch and lifecycle suite. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/ux-hooks/directive-lifecycle-dedup.md` | Evidence-class-aware operator scenario. |
| the retired scenario-persistence wrapper | Append-only reports with durable hashes and observed provenance. |

Evidence must state one controlled class: `unit`, `adapter-driven`, `registered-path`, or `native-host-delivered`. Adapter success never implies host delivery.

### Related

- Related reference: `.skilled/hooks/injection-contract.md`
- Manual scenario: 457

## Goal OpenCode plugin

Local `/goal` OpenCode plugin that binds a session to a packet `goal.md`, injects the objective slice built from the file as active-goal context, and exposes `opencode_goal` tools including `bind`, `resent` and `packet`.

This catalog entry maps the current `/goal-opencode` OpenCode plugin behavior to its implementation files, validation tests, and operator reference.

The goal plugin gives OpenCode a session-level completion objective. Users call `/goal-opencode bind <packet-path>` to make a packet's `goal.md` the directive, or `/goal-opencode set <objective>` for a text goal, and the plugin persists the per-session record, injects an active-goal block on each turn (rendered from the packet file when bound, frontmatter never included, the packet's completion criteria carried as their own `criteria:` lines in both the full and compact block), and exposes tool-backed status, history, doctor/health, resume, resent, packet read and mutation operations.

This feature is cataloged under UX hooks because it is a runtime-injection and operator-feedback surface. It runs entirely inside the OpenCode plugin host: no daemon, no CLI bridge, and no dependency on anything else in this package.

### How It Works

`.opencode/plugins/opencode-goal.js` is auto-loaded by OpenCode. It registers:

- `experimental.chat.system.transform` to append `[active_goal:<goalId>]` when the session has an active goal.
- `event` to restore goals, record message activity, track prompt blockers, verify on idle, and gate continuation.
- `opencode_goal` and `opencode_goal_status` plugin tools for command routing and diagnostics.

`.opencode/commands/goal-opencode.md` is intentionally thin. It parses `$ARGUMENTS`, calls exactly one plugin tool, and never reads or writes `.skilled/skills/.state/goal` directly.

Stored state keeps the packet pointer when bound, plus the raw sanitized `objective` and the deterministic `goalPrompt`. The packet projections come from `.skilled/hooks/goal/lib/goal-slice.cjs`, shared with the runtime-neutral core, so the frontmatter boundary is defined once. `resend_pending` in status output tells the agent the packet's durable slice changed since it was last resent in chat; `resent` clears it. The raw objective is audit data; `goalPrompt` is the model-facing execution brief. Idle verification uses an injected `supervisorVerifier` when present; otherwise `OPENCODE_GOAL_VERIFIER=heuristic` applies a deterministic fail-closed verifier over the latest assistant evidence and goal objective. `OPENCODE_GOAL_VERIFIER=llm` opts into `ctx.client.session.promptAsync` semantic verdicts. Status output includes verifier provenance as `verifier_source` with `injected`, `default-heuristic`, or `default-llm` when a verdict has run. Autonomy is disabled unless `OPENCODE_GOAL_AUTONOMY=active` or smoke-tested with `OPENCODE_GOAL_AUTONOMY=smoke`. No token budget, turn count or elapsed time stops continuation, and status output includes `provider_retry_after_ms`.

Each OpenCode session resolves to a fixed 64-character SHA-256 state key, so long native ids cannot exceed the filesystem component limit and raw identity is not reversible from the filename. Valid active and archived files from the previous hex-key format migrate lazily after embedded-id validation; an occupied digest target wins without deleting the conflicting source.

State does not grow unboundedly: on `session.deleted` the goal-state file is archived then pruned past a retention window, `/goal-opencode history` lists archived records read-only, and a throttled sweep on `session.created` archives orphaned active-state files past their own age threshold. `/goal-opencode doctor` and `/goal-opencode health` report active/archive counts, log sizes, last sweep time, and orphan candidates. `/goal-opencode resume` reactivates a `paused`, `usage_limited` or `budget_limited` goal on the OpenCode plugin; the runtime-neutral core resumes a `paused` goal only, because it has none of the other three states. See `.skilled/hooks/goal/goal-plugin.md` for the retention/sweep env vars and the `store_health`/`mutation` output fields.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.opencode/plugins/opencode-goal.js` | OpenCode plugin | State, injection, lifecycle, verifier, continuation gates, and plugin tools. |
| `.opencode/commands/goal-opencode.md` | Slash command | Thin `/goal-opencode` router for `bind`, `unbind`, `resent`, `log`, `packet`, `set`, `show`, `history`, `doctor`, `health`, `clear`, `complete`, `pause`, and `resume`. |
| `.skilled/hooks/goal/lib/goal-slice.cjs` | Shared module | Packet `goal.md` projections: durable slice, chat slice, objective slice, hash. |
| `.skilled/skills/.state/goal/` | Runtime state | Per-session JSON records (pointer, operator copy, liveness, telemetry) and bounded debug logs. |
| `.skilled/hooks/goal/goal-plugin.md` | Operator reference | Contract, env vars, boundaries, verification, and restart guidance. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.opencode/plugins/tests/opencode-goal-state.test.cjs` | Automated test | State persistence, generated prompt fields, injection, caps, sanitization, redaction, and status output. |
| `.opencode/plugins/tests/opencode-goal-tool-path.test.cjs` | Automated test | Plugin tool context persistence, status output, packet bind, resent, packet read and the injected resend reminder. |
| `.opencode/plugins/tests/opencode-goal-export-contract.test.cjs` | Automated test | Export contract. |
| `.opencode/plugins/tests/opencode-goal-render-parity.test.cjs` | Automated test | Shared injection label set across both renderers; brief cache key sensitivity. |
| `.opencode/plugins/tests/speckit-goal-offer-contract.test.cjs` | Automated test | Speckit goal-offer presentation and router contract. |
| `.opencode/plugins/tests/opencode-goal-capabilities.test.cjs` | Automated test | History, doctor/health, resume, token budget display, retired cap env vars, provider-limit detection, and retry-after recovery. |
| `.opencode/plugins/tests/opencode-goal-lifecycle.test.cjs` | Automated test | Event/lifecycle behavior. |
| `.opencode/plugins/tests/opencode-goal-supervisor.test.cjs` | Automated test | Injected verifier precedence, default heuristic positive/negative matrix, LLM verifier mode, provenance, and evidence redaction. |
| `.opencode/plugins/tests/opencode-goal-continuation.test.cjs` | Automated test | Guarded continuation decisions. |

### Related

- Related reference: `.skilled/hooks/goal/goal-plugin.md`

## Operator decision capture

Queues each operator answer to an AI question and lets a full-auto `/speckit:save` write it into the bound packet's `decision-record.md` as a short decision with the exact question, options and answer kept beside it.

This catalog entry maps the current decision-capture behavior to its implementation files, validation tests and operator reference.

An answer the operator gives to an AI question is a product decision, and its exact wording is evidence for it. Decision capture queues each answer locally, and a full-auto `/speckit:save` turns the queued answers into rows in the bound packet's `decision-record.md`, with the verbatim exchange in the same file under the same `Q` id.

This feature is cataloged under UX hooks because its live half is a hook. The save-time half runs inside the continuity writer and needs no daemon.

### How It Works

#### Capture

On Claude, a PostToolUse hook on `AskUserQuestion` hands each answered question to the runtime-neutral core, which appends one record per answer to a per-session queue under the gitignored `.skilled/skills/.state/decision-capture/` folder, inside a subfolder named by a hash of the project's real root, so projects linked to one Skilled checkout keep separate queues. Each record carries a source key built from the runtime, the session, the tool-use id and the question's position, and a key is queued at most once. Questions about Gate 3, spec folders, worktrees, branches and commit or push permission are dropped before they reach the queue. On Pi, an extension on the `tool_result` event does the same for `ask_user_question` and for pi-plan-build's `question` tool, using the Pi sweep's own mapping so both produce the same key. On OpenCode, the `decision-capture.js` plugin does the same on `tool.execute.after` for the `question` tool, with the key the OpenCode sweep builds. On Vibe, a non-strict `post_tool` adapter queues the `ask_user_question` result through the Vibe sweep's mapping; Vibe removes the question tool from a headless run, so the live half is interactive-only. `SYSTEM_DECISION_CAPTURE_DISABLED=1` turns every live capture off.

#### Sweeps

`/speckit:save` runs a sweep for the current runtime before it writes. On Claude, `sweep-transcript.mjs` copies any answered `AskUserQuestion` call the hook missed from the session transcript, and lists plain chat questions that closed an assistant turn together with the typed reply. On OpenCode, `sweep-opencode.mjs` reads answered question calls from OpenCode's SQLite store, opened read-only. On Codex, `sweep-codex.mjs` reads answered `request_user_input` calls from the stored rollout, and on Pi, `sweep-pi.mjs` reads answered `ask_user_question` and `question` results from the session file. Both skip a cancelled or interrupted question. On Vibe, `sweep-vibe.mjs` replays the session journal under `~/.vibe/logs/session`, or `MISTRAL_VIBE_SESSION_ROOT`, and appends any answer the live `post_tool` adapter missed under the same key. Every sweep also lists plain chat questions answered by the next typed prompt, through the shared detector in `lib/chat-questions.mjs`. Each sweep maps its own store into assistant, tool-call and typed-prompt turns, and the OpenCode sweep reads them from `session_message` rows only. Each sweep prints the pending records and the chat candidates, each with its `key`, and every sweep prints an `error` and exits 1 when the session file it reads cannot be read.

#### Save

When the target packet already has a `decision-record.md`, the save first runs `match-decision-table.js`. It finds each pending answer that already sits as a row in a hand-written decision table, and with `--apply` records that row's id in `consumed.jsonl`, so the answer needs no entry. The match is gated on the answer and scored on options, topic, question and date; a tie, a score under the threshold or a row another key holds with a different answer leaves the answer pending.

Every save also runs `match-decision-table.js --scan-orphans --session <id>`. It prints the current session's own count when it still has pending answers, then one line with the total number of sessions with unsaved answers. The sessions are listed only when the operator asks, with `--scan-orphans --list`, and `--recent <days>` limits that list to queues changed in that many days.

Each chat candidate also carries a deterministic `evidence` object: the question's type, whether the reply names an offered option, how many content words it shares with the question, whether it opens with a new task, and whether it shifts topic. No candidate is accepted or rejected by code: the session model still judges each one, reads the evidence first, and ends each chat entry's `why` with an `Evidence:` sentence so the judgment can be audited in the record. The session model writes one `operatorDecisions` entry per pending answer and per confirmed chat candidate, with the printed `key` as its `sourceKey`. A plan-only save lists the entries and writes nothing. A `--full-auto` save hands them to `decision-record-writer.ts`, which upserts a row in the `operator-decisions` anchor and adds the exact question, options and answer to the `operator-answers-verbatim` anchor. A known source key keeps its `Q` id. A row written by hand carries no key, so the writer matches it by its question and answer text, ignoring case and spacing. A repeated save changes no byte. A save whose answer changed for a known key rewrites that row and its appendix item.

The writer can create `decision-record.md` at any level. When it does so in a packet whose `spec.md` carries no level marker, it first stamps the level the validator already detects, so the new file cannot change that level. Written keys go to `consumed.jsonl` once each, so a later save does not offer them again.

#### Nudge

The Claude Stop hook counts the answers still waiting for a record and reports a rising count once. On OpenCode the plugin puts the same count into the next request's system text, and on Pi the extension shows it through `ctx.ui.notify` at the end of a turn. A save that consumes only part of the queue lowers the count it last reported, so the next new answer is reported again.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/hooks/decision-capture/lib/capture-core.mjs` | Hook core | Normalizes answers, filters process questions, appends to the locked queue and computes the Stop-hook count. |
| `.skilled/hooks/decision-capture/claude/decision-capture-posttooluse.mjs` | Claude adapter | PostToolUse entry point for `AskUserQuestion`. |
| `.skilled/hooks/decision-capture/pi/decision-capture.ts` | Pi extension | `tool_result` entry point for `ask_user_question` and `question`, imported by an entry file in `.pi/extensions/`. |
| `.opencode/plugins/decision-capture.js` | OpenCode plugin | `tool.execute.after` capture and the pending-answer system line. |
| `.skilled/hooks/decision-capture/vibe/decision-capture-post-tool.mjs` | Vibe adapter | `post_tool` entry point for `ask_user_question`, silent and fail-open. |
| `.skilled/hooks/decision-capture/bin/sweep-transcript.mjs` | Save-time sweep | Claude transcript reader. |
| `.skilled/hooks/decision-capture/lib/chat-questions.mjs` | Shared detector | Chat-candidate pairing from ordered turns and each candidate's evidence object, used by every sweep. |
| `.skilled/hooks/decision-capture/bin/sweep-opencode.mjs` | Save-time sweep | OpenCode SQLite store reader. |
| `.skilled/hooks/decision-capture/bin/sweep-codex.mjs` | Save-time sweep | Codex rollout reader. |
| `.skilled/hooks/decision-capture/bin/sweep-pi.mjs` | Save-time sweep | Pi session reader. |
| `.skilled/hooks/decision-capture/bin/sweep-vibe.mjs` | Save-time sweep | Vibe journal replay over the shared session reader and Vibe answer mapper. |
| `.skilled/skills/system-spec-kit/runtime/lib/continuity/decision-record-writer.ts` | Runtime library | Row and appendix upsert, level guard and consumed-key log. |
| `.skilled/skills/system-spec-kit/runtime/lib/continuity/decision-table-matcher.ts` | Runtime library | Hand-written table parse, answer-gated scoring and refusals. |
| `.skilled/skills/system-spec-kit/runtime/cli/continuity/match-decision-table.ts` | Save-time CLI | Matches a session's pending answers to table rows; `--apply`, `--scan-orphans` and `--release`. |
| `.skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts` | Save pipeline | Routes each entry to its packet and writes it in full-auto mode. |
| `.skilled/skills/system-spec-kit/runtime/cli/utils/input-normalizer.ts` | Save pipeline | Validates the `operatorDecisions` payload. |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts` | Claude Stop hook | Pending-answer nudge. |
| `.skilled/skills/system-spec-kit/templates/addons/decision-record.md.tmpl` | Template | The two operator anchors. |
| `.skilled/skills/.state/decision-capture/README.md` | Runtime state | Queue, consumed log and cleanup. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/hooks/decision-capture/lib/capture-core.test.mjs` | Automated test | Capture, filter, deduplication, locking, adapter and nudge. |
| `.skilled/hooks/decision-capture/claude/decision-capture-posttooluse.test.mjs` | Automated test | Claude adapter project-directory fallback. |
| `.skilled/hooks/decision-capture/lib/chat-questions.test.mjs` | Automated test | Chat-candidate pairing shared by every sweep. |
| `.skilled/hooks/decision-capture/bin/runtime-refusal.test.mjs` | Automated test | The hooks README coverage row gives every runtime a covered cell or a stated reason. |
| `.skilled/hooks/decision-capture/bin/sweep-transcript.test.mjs` | Automated test | Transcript recovery and chat candidates. |
| `.skilled/hooks/decision-capture/bin/sweep-opencode.test.mjs` | Automated test | OpenCode store reader. |
| `.skilled/hooks/decision-capture/bin/sweep-codex.test.mjs` | Automated test | Codex rollout reader on a redacted live sample. |
| `.skilled/hooks/decision-capture/bin/sweep-pi.test.mjs` | Automated test | Pi session reader on a redacted live sample. |
| `.skilled/hooks/decision-capture/pi/decision-capture.test.ts` | Automated test | Pi extension, kill switch and same-key dedup with the sweep. |
| `.opencode/plugins/tests/decision-capture.test.cjs` | Automated test | OpenCode plugin capture, kill switch, dedup with the sweep and the nudge line. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/decision-record-writer.vitest.ts` | Automated test | Upsert, idempotence, hand-written rows, appendix round trip, level guard and consumed log. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/save-continuity-write.vitest.ts` | Automated test | Plan-only and full-auto saves, routing and consumption. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/decision-table-matcher.vitest.ts` | Automated test | Table parse, scoring threshold, ties and refusals. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/match-decision-table.vitest.ts` | Automated test | Matcher CLI modes, idempotent `--apply` and exit codes. |
| `.skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts` | Automated test | Stop-hook nudge. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/decision-capture-claude-hook.md` | Manual playbook | Claude hook, registry and mirror wiring, kill switch. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/decision-capture-transcript-sweeps.md` | Manual playbook | Claude and OpenCode sweeps queue each answer once, and the Claude sweep prints each chat candidate's evidence. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/decision-capture-save-writer.md` | Manual playbook | Plan-only, full-auto and a byte-identical repeat save. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/decision-capture-live-conversation.md` | Manual playbook | Live multi-turn conversation on four runtimes. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/decision-capture-kill-switch-conversation.md` | Manual playbook | Disabled capture leaves no queue file or nudge. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/decision-capture-sibling-reproof-conversation.md` | Manual playbook | Hand-written row consumed under its id; mid-message chat question offered once. |

### Related

- Related reference: `.skilled/skills/system-spec-kit/references/memory/save-workflow.md`

## Spec mutation gate

Asks which spec folder a session's file changes belong to before the first change, remembers the answer, advises by default and denies only under an opt-in, with a command-only mode that leaves the question to each spec-kit command.

This catalog entry maps the spec gate's current behavior to its implementation files, validation tests and operator reference.

Gate 3 started as a prompt rule in `AGENTS.md` and is now session state that the runtime keeps. A mutation-shaped turn opens the gate, the operator's folder answer binds it, and every later check in the session reads that same record.

One runtime-neutral core holds the policy, and each runtime keeps a thin adapter that only translates its own input and output shapes. Claude Code, Codex, OpenCode, Pi and Mistral Vibe therefore share one set of decisions and one set of switches.

### How It Works

#### Classify

On a mutation-shaped prompt `classifyIntent()` opens the gate and puts nothing on the turn. A later answer that names a folder binds it. A dispatched child, marked by `AI_SESSION_CHILD=1`, is a complete no-op.

#### Enforce

`evaluateMutation()` returns advise for the first in-gate Write or Edit and carries the `SPEC FOLDER QUESTION` notice once per session, then stays silent. With `SYSTEM_SPEC_GATE_ENFORCE=1` it denies a non-exempt write instead. Three allow paths pass an open gate even then: the one-file trivial skip under `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES`, which defaults to 10, a detected packet in a linked worktree and a worktree binding. Spec-tree paths and out-of-project paths are exempt. Every entrypoint fails open.

#### Command-only mode

`SYSTEM_SPEC_GATE_COMMAND_ONLY=1` turns on command-only mode. It is off by default and readable from the environment or from `.skilled/hooks/hook-flags.env`, with the environment winning. An ordinary turn is never asked and never denied, and each spec-kit command asks for and binds its own folder in its setup. With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. The switch never changes how `SYSTEM_SPEC_GATE_ENFORCE` is read, and that variable still comes only from the process environment.

#### Switches

`SYSTEM_SPEC_GATE_DISABLED=1` makes the gate a full no-op. `SYSTEM_SPEC_GATE_3_DELIVERY_SUPPRESSION=0` repeats the notice on every in-gate mutation.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Core | Classify, answer parsing, enforce and every switch. |
| `.skilled/skills/system-spec-kit/shared/gate-3-classifier.ts` | Shared classifier | Decides whether a prompt is mutation-shaped. |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs` | Claude adapter | `UserPromptSubmit` classify. |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs` | Claude adapter | `PreToolUse` enforce for the `Write` and `Edit` tools, and for `Bash`. |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-answer.mjs` | Claude adapter | Binds a folder answered through the question tool. |
| `.skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-classify.mjs` | Codex adapter | Classify. |
| `.skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-enforce.mjs` | Codex adapter | Enforce. |
| `.opencode/plugins/system-spec-gate.js` | OpenCode plugin | Classify and enforce. |
| `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts` | Pi extension | Classify. |
| `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts` | Pi extension | Enforce. |
| `.vibe/plugins/repo-guards/spec-gate.mjs` | Vibe guard | Enforce, with enforcement on when unset. |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Reference | Switch table and deny predicate. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Automated test | Core golden loop, fail-open, answer parsing and command-only mode. |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` | Automated test | Claude adapters. |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs` | Automated test | Codex adapters. |
| `.skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts` | Automated test | Pi extension. |
| `.opencode/plugins/tests/system-spec-gate.test.cjs` | Automated test | OpenCode plugin. |
| `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs` | Automated test | Vibe guard. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md` | Manual playbook | Classify, advise, deny, allow paths, child no-op, kill switch and command-only mode. |

### Related

- Related reference: `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`
