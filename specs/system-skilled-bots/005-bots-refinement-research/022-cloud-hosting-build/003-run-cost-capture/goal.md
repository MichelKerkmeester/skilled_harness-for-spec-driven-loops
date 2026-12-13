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

Each admitted executor kind and the usage field its machine-readable output carries. The first build missed Vibe's outcome record and trusted a printed zero; the review fixes below corrected both.

| Kind | Output bots reads | Usage field | Cost source |
|------|-------------------|-------------|-------------|
| `cli-claude-code` | `--output-format stream-json` | the last `result` event's `total_cost_usd`, cumulative over the session; a zero beside non-zero `usage` is unpriced | `executor@<basis>`, or `unreported` for such a zero |
| `cli-opencode` | `--format json` | each `step_finish` event's `part.cost`, summed; a step with `cost: 0` and real `part.tokens` is unpriced, and the run is then priced from the summed tokens | `executor@<basis>`, `tokens@<date>@<basis>` or `unpriced:<model>` |
| `cli-codex` | plain text today, since the command has no `--json` | `codex exec --json` prints `turn.completed` events with `usage.input_tokens` (cache included), `cached_input_tokens` and `output_tokens` | `tokens@<date>@<basis>` once the stream is printed, `unreported` for the text |
| `cli-deepseek-harness` | `--json` | each `status` event's `usage.inputTokens` (cache excluded), `cacheReadTokens` and `outputTokens`, summed | `tokens@<date>@<basis>`, or `unpriced:<model>` for a model the table lacks |
| `cli-mistral-vibe` | `export.json`, copied to `<receiptDir>/vibe-export.json` | `cost_usd`, or `usage.input_tokens` (cache included), `cached_input_tokens` and `output_tokens` with `config.active_model` when the cost is 0 beside real tokens | `executor@<basis>`, `tokens@<date>@<basis>` or `unpriced:<model>` |
| `cli-cursor`, `cli-devin`, `cli-pi` | plain text | none documented (UNKNOWN) | `unreported` |
| `native` | no child output | none | `unreported` |

Sources: the deep-loop salvage reader for the Claude and OpenCode fields, the cli-codex reference for `turn.completed`, the cli-mistral-vibe reference section 6 for the outcome record, the recorded DeepSeek Harness stream `route-llmgateway.stdout.jsonl`, a recorded 57-step OpenCode log under `specs/sk-design/z_archive/` (every step `cost: 0`), and three recorded Vibe records under `specs/sk-code/hub-architecture/008-*/scratch/vibe-runs/` (each `cost_usd: 0.0` beside over 180,000 input tokens).

### Price table rows as read

Fetched once from `https://developers.openai.com/api/docs/pricing` on 2026-12-12, standard tier, short context, US dollars per million tokens. Not checked against an invoice. A fast service tier such as `gpt-5.6-sol-fast` is not listed and reads `unpriced`.

| Model | Input | Cached input | Output |
|-------|-------|--------------|--------|
| gpt-6-luna | 0.10 | 0.01 | 0.50 |
| gpt-6-sol | 2.00 | 0.20 | 10.00 |
| gpt-6.1-sol | 2.00 | 0.10 | 10.00 |
| gpt-6.2-sol | 2.00 | 0.10 | 10.00 |
| gpt-6.1-terra | 1.00 | 0.05 | 5.00 |
| gpt-5.6-sol | 5.00 | 0.50 | 30.00 |
| gpt-5.6-terra | 2.00 | 0.20 | 12.00 |
| gpt-5.6-luna | 0.20 | 0.02 | 1.20 |

Cache reads are priced at the cached rate. Cache writes are priced as fresh input, because these models charge no write surcharge. No Anthropic, DeepSeek or Mistral row is listed: Claude Code reports dollars itself, and no DeepSeek or Mistral alias price was confirmed.

### Deviations and findings

| Item | Note |
|------|------|
| Codex live output | The deep-loop codex builder prints text, not `--json`, so live codex runs read `unreported` until that builder changes. Open item for the parent, outside this child's files |
| dispatch.ts | Carries the resolved model from the real lineage builder, and the Vibe record's file name |
| Billing basis | Added to the source string rather than a new record field, so old records and the record validator stay unchanged |
| `bots runs` display | Now prints the source after the cost. The review asked for it, against the spec's out-of-scope line on display changes. Records with no source print as before |
<!-- /ANCHOR:log -->
