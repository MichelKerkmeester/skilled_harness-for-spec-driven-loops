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
    recent_action: "Fixed the review findings on run cost capture"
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

A run record's `budget.measured.costUsd` and `costSource` are now filled from what the executor printed. Before this, both were null for every kind. The first build was reviewed (`review/review.md`, one P0 and three P1). The fixes below are part of this summary.

### The parser

`lib/run-cost.ts` exports `costFor`, `readRunCost`, `billingBasis`, `PRICE_TABLE` and `VIBE_EXPORT_FILE`. There is one parser per kind whose output carries usage:

- **Claude Code:** the last `result` event's `total_cost_usd`.
- **OpenCode:** the summed `step_finish` `part.cost`, or the summed `part.tokens` when a step printed a zero cost beside real tokens.
- **Codex:** the summed `turn.completed` usage of `codex exec --json`.
- **DeepSeek Harness:** the summed `status` usage, including `cacheReadTokens`.
- **Vibe:** the `cost_usd`, or its `usage` and `config.active_model`, from the outcome record the dispatch copies to the receipt folder.

A dollar figure the executor reported reads `executor@<basis>`. A figure priced from tokens at the dated table reads `tokens@2026-12-12@<basis>`. The basis is `subscription`, `metered` or `unknown`. A null cost names why: `unreported`, `unpriced:<model>` or `parse-error`.

An executor's zero printed beside real tokens, or with no token record at all, is never a known cost. CLIs print 0 for a model they hold no price for, and a recorded 57-step OpenCode run did exactly that. Such a zero is priced from tokens when the table holds the model, and otherwise reads `unpriced:<model>`. A Claude Code zero of that kind reads `unreported`. A genuine 0 is kept only beside a token record whose counts are all zero. Claude Code and Codex read `metered` when an API key, a Bedrock or Vertex switch or endpoint, an Azure OpenAI key or an OpenAI base URL is set; only presence is checked. A summed stream (OpenCode, Codex, DeepSeek Harness) longer than the 20 MB the audited runner hands back reads `unreported`, never a smaller sum.

Some stream rules:

- A torn last line with no newline, which a killed child leaves, ends the stream instead of failing it.
- A broken line inside the stream is a `parse-error`.
- A parser fault is caught, so it never fails the run. Only usage numbers and the model name are read.

The table lists eight GPT models at standard short-context rates. It names its source page and the date the rates were read, and records that they were read by fetch, not checked against an invoice. The rows are copied into `goal.md` section 4. Cache reads are priced at the cached rate and cache writes as fresh input.

### The hand-off and the display

- **The model:** `lineageCommandBuilder` now forwards the model the fan-out builder resolved (`effectiveConfig.model`), so an unpinned bot is priced at its kind's default. The real-builder runner case shows this.
- **The record:** the runner calls `readRunCost` for any run that started a child, reading Vibe's kept outcome record from the receipt folder.
- **The basis:** read from the run's environment. Claude Code and Codex are `subscription` unless their API key variable is set. Vibe off macOS is `metered`.
- **The display:** the plain `bots runs` and `bots runs show` text is unchanged from the base. The re-check ruled that an old verb keeps its own output and that display changes are out of scope. `bots runs --json` and `bots runs show --json` carry `costSource`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts` | Created | Parsers, the zero guard, the dated price table, billing basis, `costFor` and `readRunCost` |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | `BuiltCommand.effectiveConfig`; the lineage builder forwards the resolved model; `DispatchOutcome.model`; the Vibe record's file name from `run-cost.ts` |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | `buildRecord` takes a cost and the terminal path reads it |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-history.ts` | Modified | `costSource` on the entry and the detail, read only by the JSON output |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-cost.vitest.ts` | Created | 21 cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/run-cost/` | Created | Usage-only streams, three trimmed from recorded runs (DeepSeek Harness, OpenCode with `cost: 0`, Vibe record) |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor/vibe-stub.cjs` | Modified | `STUB:export-cost` writes a cost and usage into the record |
| `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts` | Modified | 5 cases: claude subscription figure in `bots runs`, unpinned codex priced through the real builder, Vibe from its kept record, unreported, old record |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-history.vitest.ts`, `tests/import-closure.vitest.ts` | Modified | The plain line and detail unchanged whatever the source; `costSource` in the `runs --json` document |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Every source and basis, and that a figure is a charge only on `@metered` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `699-r022-003` after a fast-forward to the integration head `d9d0b2f1724`. The baseline suite ran on that head before any runtime edit. The review fixes followed in a second commit.

Each new case that guards a defect was run against the code without its fix, and failed there:

- **The real OpenCode zero-cost fixture**, run against the first commit's `run-cost.ts`, read `costUsd: 0, costSource: executor`.
- **The real-builder codex case**, run with the model forwarding removed, read `unpriced:unknown`.

Under the coordinator's later rule, the whole suite was not rerun after the fixes. The affected files and the type check gate them, and the coordinator runs the whole suite on the integration branch at merge.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Parsers are keyed by kind, not by the adapter's log format | Codex's bots log format is `text`, yet its usage lives in the `--json` stream, and Vibe's lives in a file, not stdout |
| A zero printed beside real tokens is not a cost | Recorded OpenCode and Vibe runs print 0 for models they hold no price for, so trusting it wrote free runs |
| When any OpenCode step is unpriced, the whole run is priced from tokens | Mixing reported step costs with priced ones would blend two price sources in one figure |
| The billing basis rides in the source string | Old records and the record validator stay unchanged, and `bots runs` shows it without a new column |
| Output with no typed JSON event is `unreported`, not `parse-error` | A text kind's answer may itself be JSON. Only a real event stream with a broken line inside it is a parse error |
| No Anthropic, DeepSeek or Mistral rows | Claude reports dollars itself, and no DeepSeek or Mistral alias price was confirmed, so those runs read `unpriced:<model>` rather than a guessed figure |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| First commit, whole runtime suite | Baseline at `d9d0b2f1724`: 108 files, 2054 passed, exit 0. After the first commit: 2067 passed, 2 failed of 2069; the two (`answer` race, `isolation` timeout) were in untouched files and passed alone, 88 passed |
| Review fixes: `run-cost`, `run-history`, `runner`, `dispatch`, `import-closure`, `cli-logic` | 183 passed, 1 failed of 184: `import-closure` expected the `runs --json` document without `costSource`. Updated, then `import-closure`, `run-cost`, `run-history` and `cli-verb-aliases`: 68 passed, 0 failed |
| `npx vitest run tests/runner.vitest.ts -t "run cost"` | 5 passed |
| Defect cases against the unfixed code | The real OpenCode fixture: 1 failed (`costUsd: 0, executor`). The real-builder codex case: 1 failed (`unpriced:unknown`) |
| `npm run typecheck` | exit 0 |
| `rg -n 'costUsd: 0' runtime/lib` | no output |
| `rg -c -i -e prompt -e content tests/fixtures/run-cost` | no output |
| Ephemeral-label and bypass-flag greps over `git diff -U0 -- .skilled` | no output |
| Whole suite after the review fixes | Not run, per the coordinator's rule; the coordinator runs it on the integration branch |
| Re-check fixes | `run-cost`, `run-history`, `runner`, `dispatch`, `import-closure`, `cli-logic`, `cli-verb-aliases`: 195 passed, 0 failed, exit 0. Typecheck exit 0. `git diff d9d0b2f1724 -- lib/run-history.ts` adds only the `costSource` fields, so the plain text is unchanged |
| Merge of the integration branch at `f09cda52a7b` | Conflicts in `runner.ts` imports and the user-guide version, resolved keeping both sides. The eight files including `cli-golden-output` gave 215 passed, 1 failed of 216 (exit 1). The one failure is the golden `bots help all` block: the branch's help text names `sms` and its golden file does not. This child does not touch the help text or the golden file. A regenerated golden differed from the committed one only in those help lines, so the `bots runs` lines (`cost -`) match unchanged, and the golden file was restored. Typecheck exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Open item for the parent: live Codex runs stay `unreported`.** The shared deep-loop codex builder runs `codex exec` without `--json`, and bots has no codex JSON answer reader. Both are outside this child's files. Once the stream is printed, the parser and the model forwarding price it. Until then, a codex answer line shaped like a `turn.completed` event would be read as usage, so the stream should only be read when the command asked for it.
2. **Cursor, Devin and pi are `unreported`.** Their bots output is plain text with no documented usage field.
3. **Vibe on its usual models reads `unpriced:<model>`.** The recorded runs print `cost_usd: 0.0` for `deepseek-flash`, and the table holds no price for the aliases Vibe allows. Spend on a Linux host needs a confirmed price or the gateway phase's measurement.
4. **Prices drift and were not invoice-checked.** The table is dated, and each priced record names that date. A fast service tier or a long context bills more and reads `unpriced`.
5. **The basis is read from the environment, not from the CLI.** A Claude Code or Codex login switched to an API key by a config file rather than a variable still reads `subscription`. Vibe on macOS reads `unknown`, because the keychain decides.
6. **A summed stream over 20 MB loses its figure.** The runner sees only the last 20 MB, so such a run reads `unreported`. Parsing the whole stdout file would keep the figure.
7. **The deep-loop salvage reader** sums the same Claude and OpenCode fields with looser rules. The `run-cost.ts` header names that twin. The salvage reader is outside this child's files, so its header does not name this one yet.
8. **Follow-up: `cost $0` for a tiny figure.** `bots runs` prints `cost $0` for a known cost under $0.00005, because it rounds to four places. Fixing it changes how `bots runs` prints cost, which the spec puts out of scope, so it stays open.

### Seams for the merge

- None stubbed. `DispatchOutcome` gained an optional `model` and `BuiltCommand` an optional `effectiveConfig`, and the lineage builder's return gained a field. `RunHistoryEntry` and `RunDetail` gained `costSource`, so `bots runs --json` carries one more key. A sibling that edits `buildRecord`'s `extra` parameter, the terminal `buildRecord` call in `runner.ts` or `formatRunLine` touches the same lines.

### Screenshots

None retaken: `rg -n "costUsd|costSource" runtime/bots-tui/src` finds nothing, so the screen draws nothing this change touches.
<!-- /ANCHOR:limitations -->
