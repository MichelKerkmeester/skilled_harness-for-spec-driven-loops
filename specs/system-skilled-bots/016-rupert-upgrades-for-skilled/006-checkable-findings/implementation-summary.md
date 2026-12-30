---
title: "Implementation Summary: Phase 6: checkable-findings"
description: "The spec of Phase 6 is written and no code is built yet. The packet waits for its turn in the build order."
trigger_phrases:
  - "checkable findings implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-checkable-findings"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions:
      - "Outcome values are right, wrong and unclear. An unclear claim counts apart in the report and is not due again"
      - "One review item exists for each outcome. No batch review exists"
      - "Comparing each number with the run log stays out of scope and is a known limit"
      - "The claim-judge recipe runs daily by default with schedule 0 9 * * *"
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
| **Spec Folder** | 006-checkable-findings |
| **Completed** | Not started |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. This packet holds the spec of Phase 6 and waits for its turn in the build order.

### Phase 6: checkable-findings

The spec defines one claims file per bot under the state root, an opt-in `claims` key, two run markers settled by one review item for each outcome, three read-only claim commands and one daily judge recipe with a silent precheck. An outcome is `right`, `wrong` or `unclear`. An unclear claim counts apart in the report and is not due again.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| None | Not started | The build has not begun |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered. Only read commands ran to measure today's behavior for `spec.md`. No build, test suite, server or commit ran for this packet.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One claims file per bot under the identity state root | Keeps state in plain files, gives each bot one readable list and needs no database service |
| New behavior is off unless `BOT.md` sets `claims: true` | Bots of today keep their current behavior and ignore the new markers |
| An outcome is `right`, `wrong` or `unclear` | A judge that lacks enough evidence records `unclear`. The claim leaves the due list and the report counts unclear apart from the judged count and the pending count |
| One review item exists for each outcome. No batch review exists | Matches the memory and skill proposal path. One decision covers one outcome and a child run cannot write the state root |
| The judge recipe runs daily by default with schedule `0 9 * * *` | A due claim is checked once each day and a quiet cycle still costs no model call |
| Comparing each number with the run log stays out of scope | `RunRecord` stores no answer text. The build attaches the completed run id and lists number-by-number comparison as a known limit |
| CLI verbs are read only | A bot child can read due claims and the report and has no claim write surface |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Implementation tests | Not started. Run `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/claims.vitest.ts tests/claims-run.vitest.ts` after the build |
| Spec validation | PASSED. `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/006-checkable-findings --strict` printed `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Replay over old data is out of scope.** Claims start from the build forward and no past run is scanned.
2. **Comparing each number with the run log is out of scope and a known limit.** `RunRecord` at `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts:489-519` stores no answer text, so the build checks that the claim cites a completed run of the bot and does not compare each number with the run log.
3. **One review item exists for each outcome. No batch review exists.** A run with several outcomes needs several confirmations. An `unclear` claim is final, counts apart in the report and is not due again.
<!-- /ANCHOR:limitations -->

---
