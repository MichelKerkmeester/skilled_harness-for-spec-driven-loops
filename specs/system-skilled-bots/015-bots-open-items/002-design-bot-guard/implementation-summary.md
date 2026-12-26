---
title: "Implementation Summary: Design bot guard"
description: "The state of the phase design bot guard: built and landed with the whole suite boxes open."
trigger_phrases:
  - "design bot guard implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/002-design-bot-guard"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the built parts with evidence"
    next_safe_action: "Run the whole suite once on macOS and once on Linux in the batch at the end"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-design-bot-guard"
      parent_session_id: null
    completion_pct: 60
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-design-bot-guard |
| **Completed** | 2026-12-26, whole suite boxes open |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A design repair round that edits a file outside the files of the checked branch is refused as `not-changed-by-branch` with the file named. A guard and a stored publish job with no branch list meet the same refusal before any other parity rule runs. A file the repair creates itself stays allowed by this one rule and passes every other rule as before.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/runtime/factory/diff-guard.ts` | The branch file refusal and the unknown list refusal |
| `.skilled/skills/system-skilled-bots/runtime/factory/rules/parity.ts` | The branch list from the check facts and the round judge refusal |
| `.skilled/skills/system-skilled-bots/runtime/factory/publisher.ts` | The stored job refusal and the required builder argument |
| `.skilled/skills/system-skilled-bots/runtime/factory/records.ts` | Legacy jobs still parse with the list absent distinct from empty |
| `.skilled/skills/system-skilled-bots/runtime/factory/README.md` | The module map updated for the guard |
| `.skilled/skills/system-skilled-bots/runtime/tests/factory-parity-rule.vitest.ts` | The refusal and deletion and empty list and unknown list and blob cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/factory-diff-guard.vitest.ts` | The lead fixture with the branch list in the parity block |
| `.skilled/skills/system-skilled-bots/runtime/tests/factory-publisher-pull-request.vitest.ts` | The lead fixture and the durable stored job refusal case |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker built the guard and the refusal cases in run one. A repair run closed the fail open publisher path and the tautological blob assertion and the missing deletion case. A second review ended with p0=0 and p1=0. The lead fixtures for the two neighbouring suites stand in the tree. This closing pass read the landed code and ticked only the proven boxes.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Absent list refuses | A guard without the list cannot tell an older copy from a branch file |
| Created files stay allowed | A new file of the repair holds no older copy and still passes every other rule |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Failing case on the old code | The refusal case failed by assertion before the guard landed |
| `factory-parity-rule.vitest.ts` and `dispatch.vitest.ts` | 206 tests pass per the closing order with the review rerun of the filtered refusal cases at 13 passed |
| Three design suites in run one | 230 passed in the worker report |
| Type check in the bots runtime | Exit 0 in the worker report and the review |
| Second review | `COUNTS p0=0 p1=0` |
| AC-033 row reads `Met` | Passed. The row stands on `main` with this case as its proof |
| Whole suite on macOS and Linux | Open. The box stays open for the batch run at the end |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Whole suite boxes stay open.** No run on macOS and Linux has proved this phase at packet level.
2. **Publisher leg durable case.** The review asks the lead to pin the stored job refusal with a case while applying the fixture. That case stands in the tree at the pull request suite.
<!-- /ANCHOR:limitations -->

---
