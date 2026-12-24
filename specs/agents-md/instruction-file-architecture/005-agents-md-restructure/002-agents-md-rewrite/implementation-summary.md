---
title: "Implementation Summary"
description: "AGENTS.md states each rule once in nine ordered sections, 20,641 bytes instead of 28,509, and every old rule has a row in the ledger."
trigger_phrases:
  - "agents md rewrite implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/002-agents-md-rewrite"
    last_updated_at: "2026-12-23T22:21:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Built and verified the phase"
    next_safe_action: "Run the comparison of phase 003"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-agents-md-rewrite"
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
| **Spec Folder** | 002-agents-md-rewrite |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`AGENTS.md` now has nine sections in numeric order and states each rule once, in the section where it applies. It is 20,641 bytes, 28% smaller than before. The ledger names the new place of every old rule or the reason it is gone, and lists the 13 changes in what agents are asked to do.

### Files Changed

| File | Action | Purpose |
|---|---|---|
| `AGENTS.md`, `design/agents-md-draft.md` | Modified | The new text, equal in both |
| `design/rule-ledger.md` | Modified | One corrected row and two added ones |
| `agents-md-manifest.json` | Modified | 38 sections, 7 pins and the derived bodies |
| `check-rule-copies.js` and three documents that print its line | Modified | 18 required clauses |
| `communication-handoff.md`, `delegation-and-orchestration.md` | Modified | The two citations of the old section 10 |
| `agents-md-check.cjs` | Modified | A comment about section order |
| Three doctor suites and two fixtures | Modified | Counts, one section name and inputs sized to the old text |
| `ci.json` | Modified | The renamed repository, in its own commit |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The text, the manifest, the canary list, the citations and the tests are one commit on the worktree branch, `0974c485142`, not pushed. A model that did not write the text read the ledger against both versions first, and its findings are in that commit.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| Keep the section numbers | Dozens of files cite sections 1, 2, 3, 5, 7 and 9. Only two citations point at section 10 |
| Move rules instead of repeating them | A rule in two places drifts, and the reader has to compare both |
| Let the hook own Gate 3 | The hook already carries the question and its options. A second description in the text caused questions on turns the hook left quiet |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Doctor suites | manifest 28, check 54, embed 41 and contract 38 passes, 0 failed, 0 skipped |
| Canary and its suite | Both exit 0, 18 required clauses |
| `agents-md-check.cjs --source` | `STATUS=OK`, 0 findings, exit 0 |
| Update of a project with the previous text | Six sections named as retired, 38 replaced, 0 dropped, and the result equals the new `AGENTS.md` |
| Searches for section 10 and the retired headings | Only the manifest history |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Behavior is untested here.** Whether agents follow the shorter text at least as well is measured in phase 003.
2. **A dispatched child still records and continues** where an operator session would wait for a yes. Whether to bar that is a question for the operator.
<!-- /ANCHOR:limitations -->

---
