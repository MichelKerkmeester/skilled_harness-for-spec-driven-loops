---
title: "Implementation Summary"
description: "Every command passage that handed its folder question to Gate 3 now names the command's own setup, and the compiled deep contracts were rebuilt."
trigger_phrases:
  - "command wording implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/004-command-wording"
    last_updated_at: "2026-12-16T07:57:46Z"
    last_updated_by: "template-author"
    recent_action: "Reworded the command folder-question passages and rebuilt the deep contracts"
    next_safe_action: "Implement the runtime tests in phase 005"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-command-wording"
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
| **Spec Folder** | 004-command-wording |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

No command now says Gate 3 owns its folder question. Each reworded passage names the command's own setup as the one that asks for and binds the folder, which is true whether `SYSTEM_SPEC_GATE_COMMAND_ONLY` is off or on.

### Phase 4: command-wording

Sixteen command files carry 28 phrase replacements across 24 passages: the deep routers, presentations and legacy bodies, the speckit plan, complete, implement, resume and ai-council assets, and the save and handoff routers. The two compiled deep contracts were rebuilt from those sources. `/speckit:complete` keeps its existing `Q1. Spec Folder` question and gains no second binding step.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/commands/deep/loop.md` | Modified | Folder resolved in the command's setup |
| `.skilled/commands/deep/research.md`, `.skilled/commands/deep/review.md` | Modified | Advisor offer names the setup folder question |
| `.skilled/commands/deep/assets/deep-*-presentation.txt` (three files) | Modified | Offer and default folder wording |
| `.skilled/commands/deep/assets/legacy/deep-*.body.markdown` (two files) | Modified | Advisor-brief folder answer |
| `.skilled/commands/deep/assets/compiled/deep-*.contract.markdown` (two files) | Regenerated | Rebuilt with the contract compiler |
| `.skilled/commands/speckit/assets/speckit-{plan,complete,implement,resume,ai-council}.yaml` | Modified | Setup attribution and folder-question wording |
| `.skilled/commands/speckit/save.md`, `.skilled/commands/speckit/assets/save-presentation.txt`, `.skilled/commands/speckit/handoff.md` | Modified | Session-bound folder wording |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

One script applied every replacement from the plan's target wording table and asserted that each anchor matched exactly once. The contract compiler then rebuilt both deep contracts, and the closing greps, drift check and compiled-route guard ran.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The ai-council line drops the comma before "or by asking" | The plan's own rule bars a serial comma, and its quoted line carried one |
| No route manifest remint | `compiled-route-guard.cjs` reports every hub fresh after the recompile, exit 0 |
| AC-006 and AC-007 doctor checks amended | Phase 003's regenerated manifest is uncommitted under `.skilled/commands/doctor`, so a clean doctor diff could not hold. The checks now confirm this phase added no doctor change |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Exact grep `Gate 3\|Gate-3` over tracked commands | 36 hits in 13 files, every one a keep, regenerate, doctor-copy or fixture row |
| Negative ownership phrase grep | No line, exit 1 |
| `check-contract-drift.cjs` | `[CONTRACT DRIFT] OK commands=2`, exit 0 |
| `compiled-route-guard.cjs` | All hubs fresh, exit 0 |
| `speckit-complete-presentation.txt` | Unchanged, `Q1. Spec Folder` still at line 72 |
| Doctor manifest and instruction checks | PASS and `STATUS=OK rows=12 findings=0 unknown=0` |
| Added words in this phase's files | No em dash and no semicolon |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Hook session-handover docs outside `.skilled/commands` still say Gate 3.** For example `.skilled/hooks/session-handover/handoff-protocol.md` sits outside this phase's path scope.
2. **The Barter overlay copies of these commands are not re-based here.** Phase 006 owns that.
<!-- /ANCHOR:limitations -->
