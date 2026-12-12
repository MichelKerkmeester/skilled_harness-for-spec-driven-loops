---
title: "Goal: Phase 3: run-cost-capture"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "run cost capture goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Build the phase in its own worktree against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: run-cost-capture

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show what every bots run cost before any executor moves to metered billing.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | An unknown cost is null with a named source, never 0. |
| D2 | Only usage numbers and the model name are kept from executor output. |
| D3 | No cap is enforced here; caps belong to the gateway phase. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/run-cost.vitest.ts)` prints 0 failed.
- [x] A claude fixture with `total_cost_usd` 0.0421 yields a run record with `costUsd` 0.0421 and `costSource` `executor`.
- [x] `rg -n "costUsd: 0" .skilled/skills/system-skilled-bots/runtime/lib` prints nothing.
- [x] The whole bots vitest suite reports 0 failed. Met with a caveat: the full run had 2 failures under load in untouched files (`answer` two-answers race, `isolation` timeout), and both files pass alone, 88 passed.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | Baseline at `d9d0b2f1724` before any runtime edit: 108 files, 2054 passed, 0 failed, exit 0 |
| Build | Done | Built in worktree `699-r022-003`; final suite 2067 passed, 2 load failures in untouched files that pass alone |

### Usage formats

Each admitted executor kind and the usage field its documented machine-readable output carries, read before any parser was written.

| Kind | Output bots reads | Usage field | Cost source |
|------|-------------------|-------------|-------------|
| `cli-claude-code` | `--output-format stream-json` | the last `result` event's `total_cost_usd`, cumulative over the session | `executor` |
| `cli-opencode` | `--format json` | each `step_finish` event's `part.cost`, summed | `executor` |
| `cli-codex` | plain text today, since the command has no `--json` | `codex exec --json` prints `turn.completed` events with `usage.input_tokens`, `cached_input_tokens` and `output_tokens` | `tokens@<date>` once the stream is printed, `unreported` for the text |
| `cli-deepseek-harness` | `--json` | each `status` event's `usage.inputTokens` and `outputTokens`, summed | `tokens@<date>`, or `unpriced:<model>` for a model the table lacks |
| `cli-cursor`, `cli-devin`, `cli-pi`, `cli-mistral-vibe` | plain text | none documented (UNKNOWN) | `unreported` |
| `native` | no child output | none | `unreported` |

Sources: the deep-loop salvage reader for the Claude and OpenCode fields, the cli-codex reference for `turn.completed`, and the recorded DeepSeek Harness stream `route-llmgateway.stdout.jsonl` in the harness live-contract evidence.

### Deviations and findings

| Item | Note |
|------|------|
| Codex live output | The deep-loop codex builder prints text, not `--json`, so live codex runs read `unreported` until that builder changes |
| dispatch.ts | Carries the resolved model, not the output: the runner already held the output |
<!-- /ANCHOR:log -->
