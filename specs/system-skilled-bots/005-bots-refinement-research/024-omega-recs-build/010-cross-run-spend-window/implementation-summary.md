---
title: "Implementation Summary"
description: "A per-bot rolling spend window over metered run records and the gateway spend ledger pauses a bot through the existing paused switch, with one inbox notice and a resume floor."
trigger_phrases:
  - "cross run spend window implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window"
    last_updated_at: "2026-12-16T21:50:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Built and verified the phase; all criteria Met"
    next_safe_action: "Review the diff and let the coordinator commit the phase"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-cross-run-spend-window"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 010-cross-run-spend-window |
| **Status** | Implemented |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A bot can now declare `budget.maxWindowCostUsd` (and optionally `budget.windowHours`, 1 to 720, default 24) and be paused through the existing `paused` switch once its metered and gateway spend inside the rolling window reaches the cap. The pause leaves one `failure-notice` inbox item, one small state record and the switch, and `bots resume <bot>` dismisses the notice, sets a floor and clears the pause so the next run under the cap is not paused again.

### Phase 10: cross-run-spend-window

`runtime/lib/spend-window.ts` sums metered run records by dispatch time plus each gateway ledger request once by request id, skips subscription, unknown and null-cost records, and returns a refusal on an unreadable ledger or damaged state record so evaluation fails closed. `evaluateSpendWindow` skips a bot with no window without reading the ledger or writing a file, and otherwise writes notice, state record and switch in that order, each safe to repeat and keeping the first item id. `recordSpendResume` keeps only `{ schemaVersion, pausedAt, itemId, floorAt }` and records the floor; the state record never stores a dollar figure. A `runner.ts` seam after `writeTerminal` evaluates the window after every recorded run, outside the failure-streak block, and the CLI `resume` branch dismisses the notice and records the floor before clearing the switch. `status.ts` reads the spend-window state beside the paused switch to show `spend-paused` for a window pause and `paused` for an operator pause.

The gateway's merged ledger is keyed by request id or run id and carries `key`, `spentUsd`, `runs`, `inflight`, `capped` and `updatedAt`, with no stored bot id or per-entry time. A single read export `readGatewaySpend` in `gateway.ts` reads every ledger file and derives `botId` and the dispatch instant `at` from the run records that name the request or run, leaving an unattributable entry at `botId: null`; no ledger write path changed. `run-cost.ts` gains `costSourceBasis` beside the producer that writes `executor@<basis>`, `tokens@<date>@<basis>` and `gateway`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts` | Created | `windowSpend`, `evaluateSpendWindow`, `recordSpendResume`, state read/write with owner-only mode and no dollar figure |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `maxWindowCostUsd` and `windowHours` budget keys with the three refusals and the 24-hour default |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts` | Modified | `costSourceBasis` reader beside the `costSource` producer |
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | Modified | `spendWindows` identity path under `spend-windows`, made on first write |
| `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts` | Modified | One read export `readGatewaySpend` returning `{ botId, requestId, runId, usd, at }`; no write change |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Window evaluation after `writeTerminal`, outside the failed-run block |
| `.skilled/skills/system-skilled-bots/runtime/lib/status.ts` | Modified | `spend-paused` and `paused` row states ahead of `held` and their flags |
| `.skilled/bin/bots.cjs` | Modified | `bots resume` dismisses the window notice and records the floor before clearing the switch |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 5.3.1 documents both keys, subscription rule, one-run overshoot, `spend-paused`, `bots resume` and a troubleshooting row |
| `.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts` | Created | 17 fixture, sum, pause, long-run, idempotence, fail-closed, floor, secret, mode, runner and warmed timing cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/definition.vitest.ts` | Modified | Two cases for the keys and their three refusals |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-cost.vitest.ts` | Modified | Basis reader cases on every producer form |
| `.skilled/skills/system-skilled-bots/runtime/tests/status.vitest.ts` | Modified | Two cases for `spend-paused`, `paused`, flags, open notice priority and expired notice |
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-run.vitest.ts` | Modified | Resume-after-window, repeated-resume floor and manual-pause-beside-window CLI cases |
| `spec.md`, `tasks.md`, `goal.md`, `acceptance-criteria.md`, `implementation-summary.md` | Modified | Phase state, evidence, deviations and closure |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The gate grep exited 0 before any edit. The baseline ran the eight pre-existing targeted files and printed `Test Files 8 passed (8)`, `Tests 310 passed (310)`, 0 failed, exit 0; typecheck exited 0. The whole suite was not run because the conductor brief forbids it.

Tests were written first: the new spend-window file failed on `Cannot find module '../lib/spend-window.js'`, `definition.vitest.ts -t 'spend window'` failed on `unknown-key`, `run-cost.vitest.ts -t 'basis of a cost source'` failed on `costSourceBasis is not a function`, `status.vitest.ts -t 'paused'` failed on the undefined `spendWindows` path, and `cli-run.vitest.ts` failed on the missing module import. Implementation then added the parser keys, basis reader, state path, gateway read, spend-window module, runner seam, status states, CLI resume step and guide section.

The spend-window suite first ran 14 passed and 2 failed: the secret case asserted three files after resume had cleared the switch, and the timing case measured 5.6 s only because it ran beside heavy parallel suites. The secret assertion was corrected to expect two files after resume, the record scan was folded into one pass, and the suite then passed alone (`Tests 16 passed (16)`, exit 0), with the timing filter passing repeatedly (`elapsed < 200`). The eight non-spend targeted files printed `Test Files 8 passed (8)`, `Tests 317 passed (317)`, 0 failed, exit 0, including command-assets and the unchanged golden output. None of the golden output changed. After adversarial review, F-01 (dispatch-anchored window), F-02 (no floor move on repeated resume) and F-08 (warmed best-of-three timing) were fixed; the spend-window suite holds 17 tests and the required five-file combined run printed `Test Files 5 passed (5)`, `Tests 231 passed (231)`, 0 failed, exit 0.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Count only metered and gateway spend | A subscription figure is an API equivalent, not a charge, so only `metered` records and gateway ledger dollars are real spend |
| Read each gateway request once by request id from the ledger | A retried request writes several attempt records, but one ledger file holds its total, so counting attempt records would double count |
| Derive gateway attribution from run records | The merged ledger stores no bot id or per-entry time; deriving them from the requestId/runId join avoids inventing a ledger field and keeps the floor on dispatch time |
| Keep the state record free of dollar figures | The run records and gateway ledger remain the only spend truth; the state holds only instants and the notice id |
| Write notice, then state record, then switch | The notice is visible to the operator first, the state record names the pause, and the switch refuses the next run; each is safe to repeat |
| Fail closed to paused | An unreadable ledger or damaged state record must never read as zero spend and let a bot keep spending |
| Clear the pause only through `bots resume` | The notice is `failure-notice` and dismissing it settles nothing, matching the fatigue precedent |
| Key the window on dispatch time and enforce a resume floor | A run dispatched before a resume no longer counts even if it settled after, so the next run under the cap is not paused again |
| Show the reason ahead of `held` | An open notice should not hide whether the pause came from the window or the operator |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/spend-window.vitest.ts)` | `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/spend-window.vitest.ts tests/status.vitest.ts tests/cli-run.vitest.ts tests/definition.vitest.ts tests/run-cost.vitest.ts)` | `Test Files 5 passed (5)`, `Tests 231 passed (231)`, 0 failed, exit 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/status.vitest.ts tests/cli-run.vitest.ts tests/definition.vitest.ts tests/run-cost.vitest.ts tests/request-queue.vitest.ts tests/routine-state.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts)` | `Test Files 8 passed (8)`, `Tests 317 passed (317)`, 0 failed, exit 0 |
| Baseline before any edit (same eight files) | `Test Files 8 passed (8)`, `Tests 310 passed (310)`, 0 failed, exit 0; delta +7 from the new definition, run-cost, status and cli-run cases |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/spend-window.vitest.ts tests/status.vitest.ts tests/cli-run.vitest.ts tests/definition.vitest.ts tests/run-cost.vitest.ts tests/request-queue.vitest.ts tests/routine-state.vitest.ts)` | `Test Files 7 passed (7)`, `Tests 321 passed (321)`, 0 failed, exit 0 |
| Exact filters: definition `-t 'spend window'`, run-cost `-t 'basis of a cost source'`, spend-window `-t 'sums'`, `-t 'pauses'`, `-t 'idempotent'`, `-t 'fails closed'`, `-t 'no window'`, `-t 'runner'`, `-t 'secret'`, `-t 'timing'`, status `-t 'paused'`, cli-run `-t 'resume after a spend window'` | Each printed 0 failed, exit 0; the full spend-window run covered all of them |
| `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` | exit 0, no diagnostic |
| `rg -n 'maxWindowCostUsd' .../USER-GUIDE.md` and `rg -n 'spend-paused' .../USER-GUIDE.md` | Printed lines 1082, 1083, 1087, 1091 and 1050, 1087, 1091, 2954; exit 0; line 1091 is the troubleshooting table row |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window --strict` | `RESULT: PASSED` |
| Comment-label, second-ledger, switches-diff and secret-literal greps | All printed nothing (exit 1); state record JSON keys are exactly `floorAt`, `itemId`, `pausedAt`, `schemaVersion` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Ledger attribution needs a run record** The merged gateway ledger stores no bot id or per-entry time; an entry whose request or run has no matching run record stays `botId: null` and is not counted for any bot. The window never invents a ledger field.
2. **The cap can be passed by one run** The check runs after the run record is written, so the run that crosses `maxWindowCostUsd` finishes before the bot is paused. The guide states the bound.
3. **Whole-suite baseline was not run** The conductor brief forbids running the full vitest suite; the coordinator runs the whole suite at merge. The recorded baseline and final numbers are the eight targeted files plus the spend-window suite.
<!-- /ANCHOR:limitations -->
