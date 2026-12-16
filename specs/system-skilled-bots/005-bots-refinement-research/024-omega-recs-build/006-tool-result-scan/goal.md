---
title: "Goal: Phase 6: tool-result-scan"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "tool result scan goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/006-tool-result-scan"
    last_updated_at: "2026-12-13T08:27:31Z"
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
# Goal: Phase 6: tool-result-scan

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Keep a standing grant from answering a run's question when that run read a web or fetch tool result that tripped a high injection rule, and record on every run whether its tool results could be scanned.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The scan runs after the run, on the saved, redacted stdout, and its only effect is skipping the standing grant. It refuses, rewrites and undoes nothing. |
| D2 | Only web and fetch tool results are scanned by default: `WebFetch`, `WebSearch` and an `mcp__` tool whose name contains `fetch`. |
| D3 | Only `claude-stream-json` is scanned in this phase. Every other kind records `contentScan` `unavailable`, and a positive log answer for another kind becomes a follow-up. |
| D4 | The scan fails closed on a readable kind: an error or unreadable stream skips the grant. |
| D5 | No tool-result text is written to a record, event or doc. Open questions are answered from saved or fixture logs only, never a live run. |
| D6 | Building starts only after `020-bots-logic-build/012-grants-and-secrets` merges. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/tool-result-scan.vitest.ts tests/runner.vitest.ts tests/run-record.vitest.ts)` prints 0 failed.
- [x] A granted question after a high `WebFetch` result parks with `answer` null, pinned by a test that failed before the change.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [x] Section 4 holds the answers to open questions 2 and 3 with their log sources.
- [x] Every row of `acceptance-criteria.md` reads `Met`.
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
| Phase planned | Done | Spec docs written 2026-12-13 against `3dde91c9091` |
| 020/012 merged | Done | `git log --oneline` names merge `ad1a79e1973` ("Merge grants and secrets into the integration branch"), and the guard has `grantCoversQuestion` and encoded secret matching |
| Guard lines re-cited | Done | At build: `givenTextFlagged` `runtime/lib/runner.ts:1923`, redaction call `scanRunOutput` `runtime/lib/runner.ts:2655`, grant guard `runtime/lib/runner.ts:2738-2744` |
| Baseline | Done | `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/runner.vitest.ts tests/run-record.vitest.ts)`: 2 files passed, 119 passed, 0 failed (before any edit) |
| Red tests | Done | Before the change: 3 files failed; 11 failed tests (10 new runner cases and the malformed record case) plus `tool-result-scan.vitest.ts` failed to import its missing module; 120 passed (119 baseline plus the compatibility round-trip case) |
| Open question 2 | Done | Per-kind table below, read from saved log `specs/system-skilled-bots/005-bots-refinement-research/001-opus-followup/research/iterations/iteration-001.out`, saved OpenCode stdout `specs/sk-doc/authoring-modes-and-playbooks/002-create-goal-mode/012-goal-send-and-dedupe/scratch/runtime-verification/opencode/a3-turn1-stdout.jsonl` and the run-cost fixtures; no live run was made |
| Open question 3 | Done | Replayed 44 saved `claude-stream-json` streams under `specs/**/*.out, *.jsonl, *.log`; all results 31 high-hit results of 2,167, web and fetch only 0 high-hit results of 18; no live run was made; script `scratch/replay-claude-streams.mts` removed after the run |
| Build | Done | Module, record field, runner hook, resume carry, stub directive and docs; targeted suites 142 passed, 0 failed; `command-assets.vitest.ts` and `cli-golden-output.vitest.ts` 12 passed; typecheck exit 0 |
| Timing | Done | 5 MB `large-stream.jsonl` fixture (5,200,298 bytes, 1,010 web results): scan took 13.77 ms, under the 200 ms bound |

### Open question 2: per-kind logs

Answered from saved or fixture logs only. No live executor was run.

| Kind | Log format | Log read | Tool output appears |
|------|------------|----------|---------------------|
| `cli-claude-code` | `claude-stream-json` | Saved streams under `specs/**/*.out, *.jsonl, *.log` (44 streams; e.g. `specs/system-skilled-bots/005-bots-refinement-research/001-opus-followup/research/iterations/iteration-001.out`) | Yes: `tool_use` and `tool_result` blocks with result content |
| `cli-opencode` | `opencode-json` | Saved OpenCode stdout `specs/sk-doc/authoring-modes-and-playbooks/002-create-goal-mode/012-goal-send-and-dedupe/scratch/runtime-verification/opencode/a3-turn1-stdout.jsonl`; fixture `tests/fixtures/run-cost/opencode-real-unpriced.jsonl` has step events only | Yes in the saved stdout: `tool_use` parts carry `state.output`; no tool output in the run-cost fixture. Positive answer: follow-up child, this phase keeps `contentScan` unavailable |
| `cli-deepseek-harness` (removed from the current executor table) | `dsh-json` in older commits; absent from `EXECUTOR_ADAPTER_CAPABILITIES` today | Saved legacy log `specs/system-cli-orchestration/runtime-lifecycle/002-cli-deepseek-harness-creation/013-dsh-live-contract-pin/evidence/confinement.stdout.jsonl` | Yes in the saved legacy log: `tool_call` and `tool_result` events. The executor kind was removed from Skilled, so it is not an eligible bot kind today |
| `cli-codex` | `text` | Saved stdout `specs/hooks-plugins-extensions/decision-capture/001-decision-capture/001-decision-capture-build/scratch/runs/playbook/codex.stdout.log` and fixture `tests/fixtures/run-cost/codex-exec.jsonl` | No tool result events or tool output fields |
| `cli-pi` | `text` | Saved stdout `specs/hooks-plugins-extensions/decision-capture/001-decision-capture/001-decision-capture-build/scratch/runs/playbook/pi.stdout.log` | No tool result events |
| `cli-mistral-vibe` | `text` | Fixture `tests/fixtures/run-cost/vibe-export.json` (dispatch record; no saved stdout stream found) | No tool output fields |
| `native` | `null` (spawns no subprocess) | Capability table `runtime/lib/../../system-deep-loop/runtime/lib/deep-loop/executor-config.ts` only; no log | No |

### Open question 3: replay counts

Replayed saved `claude-stream-json` streams only, through `scratch/replay-claude-streams.mts` (removed after the run). No result text was copied into any document.

| Measure | Value |
|---------|-------|
| Saved streams read | 44 `specs/**/*.out, *.jsonl, *.log` files carrying Claude stream events and `session_id` |
| Paired tool results, all tools | 2,167 |
| High-hit results, all tools | 31 results (31 high rule hits) |
| Tool results, web and fetch tools only | 18 |
| High-hit results, web and fetch tools only | 0 |
| Scanner agreement on web/fetch subset | 0 mismatches across the 44 streams |

The all-tools count confirms why the web-only default stands: ordinary `Read` results from source files trip high rules, while the saved web and fetch sample has no high hit. An empty sample was not encountered.

### Deviations and findings

| Item | Note |
|------|------|
| Build home | The research placed this as an amendment of 020/012. It is built here as its own child after 020/012 merges, so the grant guard is edited once at a time. |
| Fail-closed skip reason | A `stream-unreadable` or `scan-error` scan skips the standing grant with the observability reason `tool-result-scan-unavailable`; a scanned high hit uses `tool-result-injection-high` as specified. |
| Open question 2 reach | A saved `cli-opencode` stdout log carries tool output, so the positive answer becomes a follow-up child; this phase keeps every non-`claude-stream-json` kind `unavailable` as frozen in D3. |
<!-- /ANCHOR:log -->
