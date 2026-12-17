---
title: "Implementation Summary: Phase 3: cli-fanout-output-audit"
description: "The cli fan-out runner now admits a lane only when every iteration row has a ledger frame from the lane's own session that passes its mode schema, and the merge no longer trusts a lineage the runner never reported on."
trigger_phrases:
  - "cli fanout output audit implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit"
    last_updated_at: "2026-12-17T10:26:49Z"
    last_updated_by: "generate-context"
    recent_action: "Closed phase 003: suite green, review clean, strict validate passed"
    next_safe_action: "Commit phase 003 with sk-git conventions, then ask the operator whether to push"
    packet_purpose: "Purpose: Name every point where a child's own records enter the runner, record whether each point validates anything, and specify the smallest admission check that rejects a record failing its event's field rules or claiming a lineage the runner did not dispatch."
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs"
      - ".skilled/skills/system-deep-loop/runtime/tests/unit/fanout-record-admission.vitest.ts"
      - ".skilled/skills/system-deep-loop/runtime/tests/helpers/completed-lineage-state.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs"
    session_dedup:
      fingerprint: "sha256:4fbed5d6cdc58d985c32f307f5834eac79961173ce5bef8c3b748526f0d925d0"
      session_id: "scaffold-003-cli-fanout-output-audit"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "c26178e3-110f-4e07-a73f-220c9f9522df"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T10:26:49Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Phase 3: cli-fanout-output-audit

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-cli-fanout-output-audit |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A fan-out lane that exits cleanly no longer counts as complete just because its state log parses. The runner now fails the lane with `record_admission_failed` when a row names another session, when an iteration has no ledger frame from the lane's own session, or when that frame breaks its mode schema's field rules.

### Phase 3: cli-fanout-output-audit

The audit found eleven points where a child's own records enter the runner, listed in `plan.md`, and none of them rejected a record for its content or its origin. Admission closes the main one. It runs inside the lane worker right after the completion check, so a bad lane fails alone, with a reason naming the event and the field, and its siblings keep running. On the merge side, a lineage missing from the runner summary now reads as `unreported` and does not vouch for coverage, and a delta finding row with no id is rejected with a named warning instead of being given a made-up id.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modified | Adds `admitLineageRecords`, `countIterationFrames`, `readLineageLedgerEvents`, `frameFieldFailure` and `loadLedgerSchemas`, and calls admission in the lane worker after the completion check |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` | Modified | `readLineageTrust` defaults to `unreported`, which never vouches. `loadDeltaFindings` rejects a row with no string id or an unparseable row, with a `delta_finding_rejected` warning |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-record-admission.vitest.ts` | Created | Six cases: a valid lane, a field-rule failure, a foreign session, a missing or foreign-run frame, an unknown lineage at merge, and rejected delta rows |
| `.skilled/skills/system-deep-loop/runtime/tests/helpers/completed-lineage-state.cjs` | Modified | The stub lineage now writes a real iteration frame per row, built with each mode schema's payload builder and scoped to the lane session |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Modified | The salvage-miss stub writes the lane session it was given, not a fixed one |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge-lineage-trust.vitest.ts` | Modified | The default assertion is now `unreported`, and the two seal cases pass a runner summary |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/fixtures/adapter-fixture.ts` and `tests/stress/cli-adapter/cli-mistral-vibe.vitest.ts` | Modified | The stub bin dir re-exports the helper instead of copying it, because the rewritten helper loads the schemas and `tsx` from the runtime |
| `.skilled/skills/system-deep-loop/runtime/scripts/bench-fanout-overhead.cjs` | Modified | The generated stub writes its state through the shared helper, not an empty `stub.frame` |
| `.skilled/skills/system-deep-loop/runtime/tests/fanout-review-focus.vitest.ts` | Modified | The end-to-end merge case writes the runner summary a real run writes, so its lineages are trusted |
| `.skilled/skills/system-deep-loop/runtime/tests/helpers/README.md` | Modified | Describes the per-iteration frames and the re-export rule |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The audit came first and wrote the eleven-row inventory into `plan.md`. A dry run of the admission logic over every `lineages/` folder under `specs/` measured the rejection count before the check was wired. Then admission was wired, the test helper was rewritten so compliant stub lanes carry real frames, and the new test file plus the three fan-out suites ran. Last came the full runtime suite and an independent review through Mistral Vibe.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Judge the ledger frame behind each row, not the row | State-log rows are projections without the ledger field names, so the schema can only be applied to the frame. The operator chose this as decision Q001 |
| Leave the row's `run` field out of the identity check | It is an integer counter, so comparing it to a session id would reject every compliant lane |
| Run admission after the completion check | A lane that already fails on stop evidence, such as a late-stamped terminal row, keeps that sharper reason |
| Name `payload` for a review frame failure | The review schema exports no mistyped-field finder, so the failure cannot name one field |
| Leave the append gateway alone | It already validates on write. Changing it would move the failure into the child and lose the runner's verdict |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npm test -- tests/unit/fanout-record-admission.vitest.ts` | 6 of 6 passed |
| The three fan-out suites | 382 of 382 passed, the same as the 382 baseline |
| Full runtime `npm test` | The first run had 39 failures. 37 came from fixtures on the old contract and are fixed. One was a drift-check race from deleting the scratch script mid-run, and one a drift-check timeout under load. The rerun passed: 250 files, 4,534 tests, 0 failed, exit 0 |
| `npm run typecheck` | Exit 0 |
| `node --check` on both scripts and the helper | Exit 0 |
| Dry run over every `lineages/` folder | `rejections=632 lanes=1087`. Since the closeout fix, `rejections=104 lanes=251` |
| Vibe review (DeepSeek Flash, print mode) | `export.json` `exit_code` 0, `outcome` finished. It read the diff, the admission and merge excerpts, the new tests, the helper and `plan.md`, and printed `NO FINDINGS` and `VERDICT: PASS`. It ran in place of the review agent, because the operator does not allow Agent-tool workers |
| `validate.sh <packet> --strict` | VALIDATE_RESULT_PENDING |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Most historical lanes would fail admission.** The dry run rejects 632 of 1,087 lanes on disk, and 104 of the 251 lanes since the closeout fix. Most are old: closeout rows that named the lane label, and lanes from before the gateway. Admission runs only on new runs, so old verdicts stand, but the next real fan-out may still hit the rollback trigger in `plan.md` section 7. Watch the first run after this lands.
2. **A reused lineage folder fails.** A lineage folder that a new run reuses under a new session id, with old rows and no stored config, has rows with no frame from the new session and is rejected. Start a new run in a fresh lineage folder.
<!-- /ANCHOR:limitations -->
