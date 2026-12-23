---
title: "Implementation Summary"
description: "AGENTS.md is judged by its required clauses and its size, and the check knows retired sections and adapted documents."
trigger_phrases:
  - "checks and contract implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/001-checks-and-contract"
    last_updated_at: "2026-12-23T22:04:24Z"
    last_updated_by: "claude-opus"
    recent_action: "Built and verified the phase"
    next_safe_action: "Start phase 002"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-checks-and-contract"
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
|---|---|
| **Spec Folder** | 001-checks-and-contract |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The tools that check `AGENTS.md` now describe the file truthfully and can describe the next one. Presence of 20 required clauses and a size of at most 32,768 bytes replace the old rule about byte 16,384. A section Skilled dropped is `retired` and leaves with the next embed. A repository that rewrites the text on purpose is `adapted` and is no longer reported as broken.

### Files Changed

| File | Action | Purpose |
|---|---|---|
| `check-rule-copies.js` and its test | Modified | 20 required clauses and the size ceiling, no byte position |
| `agents-md-manifest.json`, `agents-md-manifest.cjs` | Modified | Correct repository name, refreshed history, adapted marker, 7 pins, no prefix fields |
| `lib/agents-md-sections.cjs` | Modified | `adaptedState`, shared by the check and the embed |
| `agents-md-check.cjs` | Modified | `retired` and `adapted` states, A6 as the size ceiling |
| `agents-md-embed.cjs` | Modified | Retired sections leave and are named, an adapted file is refused |
| The four doctor suites and two fixture notes | Modified | New cases for both states, prefix cases removed |
| Command, workflow, presentation, README, playbook and catalog text | Modified | The rows and lines as the scripts print them |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The work is one commit on the worktree branch, `ae8ddc73274`, not pushed. `AGENTS.md` did not change. Every suite ran again on the final state before the commit.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| Checks before text | A red test after this phase can only come from the new text |
| Retired state goes first | The rewrite removes six sections. Without this state every updating project would keep them, above the new text in precedence |
| Presence instead of position | The clause has to be in the file. Where it stands no longer matters |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Doctor suites | manifest 28, check 54, embed 41 and contract 38 passes, 0 failed, 0 skipped |
| Baseline | manifest 30, check 44, embed 38 with the corrected name. Two manifest cases tested the removed prefix rule |
| Canary and its suite | Both exit 0, 20 required clauses |
| `agents-md-check.cjs --source` | `STATUS=OK`, exit 0 |
| Search for the prefix rule | Exit 1, nothing left |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The trigger phrase `agents md delivery budget report` stays.** It is what somebody may still type, so the route and the advisor keep it.
2. **Old copies.** The recorded history covers six release tags. An older project copy still has to be cleaned by hand.
<!-- /ANCHOR:limitations -->

---
