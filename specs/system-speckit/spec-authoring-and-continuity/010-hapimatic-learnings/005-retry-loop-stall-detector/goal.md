---
title: "Goal: Phase 5: retry-loop-stall-detector"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "retry loop stall detector goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector"
    last_updated_at: "2026-12-17T06:18:24Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 5: retry-loop-stall-detector

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Tell the agent once when it has failed the same tool three times in a row, so the stop-and-escalate rule at `AGENTS.md:180` arrives while it applies.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One concern key, `retry-loop-stall`, one folder at `.skilled/hooks/retry-loop-stall/`, and one switch, `SYSTEM_RETRY_LOOP_STALL_DISABLED`, which the resolver already derives from the slug. |
| D2 | The concern is advisory only. Every adapter answers with context and exits 0, and no adapter denies a call or changes a tool result. |
| D3 | The count is consecutive failures of one tool name within one session. A success on that tool clears its count. |
| D4 | One advisory per streak, at exactly the third failure. The streak re-arms only after a success. |
| D5 | State is one file per session at `.skilled/skills/.state/retry-loop-stall/<16 hex of the SHA-256 of the session id>.json`, written through a temporary file and a rename, holding tool names, counters and one timestamp. |
| D6 | Any error, from an unreadable payload to an unwritable state file, exits 0 with no output and no state change. |
| D7 | One adapter per runtime that registers a post-tool-result event: Claude Code `PostToolUse`, Codex `PostToolUse`, OpenCode `tool.execute.after`, Pi `tool_result`, Vibe `post_tool`. A runtime whose payload carries no failure marker ships no adapter and is recorded in `.skilled/hooks/coverage-rationale.md`. |
| D8 | `.skilled/hooks/shared/hook-flags.cjs` takes no edit, because `concernFlag()` already resolves the switch name. |
| D9 | The state directory is not pruned in this packet. Its contents are gitignored and a shared sweeper is a separate change. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` prints `fail 0` with at least 8 passing tests.
- [x] `node -e "const f=require('./.skilled/hooks/shared/hook-flags.cjs'); console.log(f.isHookEnabled('retry-loop-stall',{SYSTEM_RETRY_LOOP_STALL_DISABLED:'1'}), f.isHookEnabled('retry-loop-stall',{}))"` prints `false true`.
- [x] `rg -c 'retry-loop-stall' .skilled/hooks/README.md` prints 4, and `rg -c 'SYSTEM_RETRY_LOOP_STALL_DISABLED' .skilled/hooks/hook-flags.env.example` prints 1.
- [x] `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-hook-registrations.cjs --check` exits 0.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Packet planning | Done | `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and this file are filled in, with every current-behavior claim quoting the Measured Behavior block in `spec.md`. |
| Evidence read before planning | Done | `AGENTS.md:180`, `.skilled/hooks/README.md:32`, `.skilled/hooks/shared/hook-flags.cjs:327`, `.skilled/hooks/subagent-dispatch-guard/lib/subagent-dispatch-guard.cjs:47`, `.claude/settings.json:279`, `.codex/hooks.json:144`, `.vibe/hooks.toml:92`, `.opencode/plugins/decision-capture.js:51`, `.pi/extensions/README.md:100`, `.vibe/plugins/repo-guards/post-edit-quality.mjs:48`. |
| Concern core and suite | Done | `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` printed `pass 16` and `fail 0`. Core observe p95 0.227 ms over 2,000 in-process calls, against the 20 ms NFR-P01 cap. A full Claude adapter process takes about 60 ms, nearly all of it Node startup. |
| Runtime adapters | Done | Claude, OpenCode, Pi and Vibe each advised once at the third failure in a smoke run. Codex has no adapter. |
| Registrations and docs | Done | `sync-hook-registrations.cjs --check` PASS for 35 hooks, `sync-runtime-mirrors.cjs --check` PASS for 124 mirrors, hooks README count 4. |
| Packet validation | Done | Strict validation of this packet and recursive strict validation of the parent. |
| Failure markers | Done | `scratch/payloads/` holds 13 live captures, one set per runtime. |
| Build and verification | Done | suite 16/0, both sync checks PASS, strict validate 005 and recursive 010 PASSED |

### Deviations and findings

| Item | Note |
|------|------|
| State pruning | Not planned. One small file per session is written and overwritten, and the open question in `spec.md` section 10 records the decision and why a shared sweeper owns it. |
| Four failure markers unconfirmed | Vibe reports `tool_status` in its payload at `.vibe/plugins/repo-guards/post-edit-quality.mjs:48`. Claude Code, Codex, OpenCode and Pi expose a post-tool event but no marker this packet could read yet, so Setup task T002 captures one failed call per runtime and the adapter ships only for a confirmed marker. |
| Claude binds two events | D7 named `PostToolUse` only. Claude Code fires `PostToolUse` for a success alone and `PostToolUseFailure` for a failure, so the adapter is bound to both: one counts, the other clears. |
| Codex unwired | Codex 0.177 output reads `Script completed` for a pass and a fail, so no marker exists. D7's clause for that case applies, AC-008 is Superseded, and `coverage-rationale.md` records it. |
| OpenCode delivers through the transform | The plugin never changes the tool output. It queues the advisory per session and adds it to the next `experimental.chat.system.transform`, the post-edit-quality pattern. A review finding showed one slot per session could drop a second streak, so the slot became a list. |
| Pi appends content | The Pi adapter appends one text block after the result's own content, the post-edit-quality Pi pattern. |
| Vibe check count | T013 planned `rg -c` to print 1. It prints 2, because the entry name and its script path both carry the key. |
| Resolver left untouched | `concernFlag('retry-loop-stall')` already prints `SYSTEM_RETRY_LOOP_STALL_DISABLED`, so a constant in the resolver would have been a second source of truth. |
<!-- /ANCHOR:log -->
