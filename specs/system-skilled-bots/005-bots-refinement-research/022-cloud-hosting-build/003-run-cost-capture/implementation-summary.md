---
title: "Implementation Summary: Phase 3: run-cost-capture"
description: "Each run record now carries the spend its executor reported, or the spend priced from its token counts at a dated table, or null with a named reason, instead of null for every kind."
trigger_phrases:
  - "run cost capture summary"
  - "costSource executor tokens unreported"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified run cost capture"
    next_safe_action: "Coordinator review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-run-cost-capture |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A run record's `budget.measured.costUsd` and `costSource` are now filled from what the executor printed. Before this, both were null for every kind.

### The parser

`lib/run-cost.ts` exports `costFor(kind, output, model)` and `PRICE_TABLE`. It has one parser per kind whose output carries usage:

- **Claude Code:** the last `result` event's `total_cost_usd`, source `executor`.
- **OpenCode:** the summed `step_finish` `part.cost`, source `executor`.
- **Codex:** the summed `turn.completed` usage of `codex exec --json`, priced at the table rate, source `tokens@2026-12-12`.
- **DeepSeek Harness:** the summed `status` usage, priced the same way.

Every other kind is `unreported`. So is output with no usage, including empty output. A token count for a model the table lacks is `unpriced:<model>`, and a stream with a line that did not parse, or a usage value that is not a non-negative number, is `parse-error`. No path writes 0 for an unknown cost. A parser fault is caught, so it never fails the run. Only the usage numbers are read from the output.

The table lists five GPT models at standard short-context rates. It names `https://developers.openai.com/api/docs/pricing` and the date it was read, 2026-12-12. Cached input tokens are billed at the cached rate.

### The hand-off

`dispatch.ts` now keeps the model the builder resolved (`effectiveConfig.model`, the pinned model or the kind's default) on `DispatchOutcome.model`. The runner calls `costFor` on the redacted stdout of any run that started a child, and falls back to the posture model when the builder named none. A run that started no child, such as a refusal or a recursion-guard stop, keeps both fields null as before.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts` | Created | Parsers, the dated price table and `costFor` |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | `BuiltCommand.effectiveConfig` and `DispatchOutcome.model` carry the resolved model |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | `buildRecord` takes a cost and the terminal path computes it |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-cost.vitest.ts` | Created | 11 cases: reported, summed, priced, unpriced, unreported, parse error, timing |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/run-cost/` | Created | Five usage-only streams. The DeepSeek one is a recorded run with its text events removed |
| `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts` | Modified | 4 cases: a claude record with 0.0421 printed by `bots runs`, a priced codex record, an unreported record and an old record that prints `cost -` |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | One paragraph naming each `costSource` value |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `699-r022-003` after a fast-forward to the integration head `d9d0b2f1724`. The baseline suite ran on that head before any runtime edit. The runner cases were checked against a temporary revert of the record line: the claude and codex cases failed there (2 failed) and pass with the change.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Parsers are keyed by kind, not by the adapter's log format | Codex's bots log format is `text`, yet its usage lives in the `--json` stream, so a format key would never reach it |
| A reported 0 from an executor is kept as 0 with source `executor` | The spec takes a reported figure as is. The OpenCode and Claude stubs report 0, and a reported 0 is known, not unknown |
| Output with no typed JSON event is `unreported`, not `parse-error` | A text kind's answer may itself be JSON. Only a real event stream with a broken line is a parse error |
| The model comes from the builder's resolved config, then the posture | An unpinned codex bot runs the kind's default model. Without the builder's value, every unpinned run would read `unpriced:unknown` |
| No Anthropic or DeepSeek rows in the table | Claude reports dollars itself. No DeepSeek price was confirmed, so its runs read `unpriced:<model>` rather than a guessed figure |
| `dispatch.ts` carries the model, not the output | The runner already holds the dispatch output, so the only missing piece was the resolved model |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/run-cost.vitest.ts` | 11 passed, 0 failed |
| `npx vitest run --no-coverage tests/runner.vitest.ts -t "run cost"` | 4 passed, 77 skipped. With the record line reverted: 2 failed, 2 passed |
| Whole runtime suite | Baseline at `d9d0b2f1724`: 108 files, 2054 passed, exit 0. Final: 109 files, 2067 passed, 2 failed of 2069 (exit 1), +15 tests. The 2 failures are under full-suite load in files this phase did not touch: `answer` two-answers race (`item-busy` for `item-answered-differently`) and an `isolation` 30 s timeout. Rerun alone: 88 passed in 2 files. `runner` and `run-cost` rerun from the final state: 92 passed |
| `npm run typecheck` | exit 0 |
| `rg -n 'costUsd: 0' runtime/lib` | no output |
| `rg -c -i -e prompt -e content tests/fixtures/run-cost` | no output |
| `git diff -U0 -- .skilled` grep for ephemeral labels and bypass flags | no output for either |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Live Codex runs stay `unreported`.** The deep-loop codex builder runs `codex exec` without `--json`, so a real run prints plain text. The parser reads the documented `turn.completed` stream once the command prints it.
2. **Cursor, Devin, pi and Vibe are `unreported`.** Their bots output is plain text with no documented usage field. Vibe is the kind that moves to metered billing on a Linux host. Its spend needs either a usage-bearing output mode or the gateway phase's measurement.
3. **Prices drift.** The table is dated, and each priced record names that date. A fast service tier or a long context bills more than the table's standard rate.
4. **A subscription run priced from tokens is an API-equivalent figure,** not a charge. The user guide says so.
5. **A timed-out run is priced on its partial output.** A Claude stream cut before its `result` event reads `unreported`. An OpenCode stream sums the steps it finished.

### Seams for the merge

- None stubbed. `DispatchOutcome` gained an optional `model` and `BuiltCommand` an optional `effectiveConfig`. A sibling that adds fields to either, or edits `buildRecord`'s `extra` parameter or the terminal `buildRecord` call in `runner.ts`, touches the same lines.

### Screenshots

None retaken: the terminal screen reads cost through `bots runs`, whose output format did not change.
<!-- /ANCHOR:limitations -->
