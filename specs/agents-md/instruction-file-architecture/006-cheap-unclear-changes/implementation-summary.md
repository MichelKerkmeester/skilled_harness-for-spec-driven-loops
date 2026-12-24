---
title: "Implementation Summary: Choose and state the assumption when an unclear change is cheap to undo"
description: "Agents now make a small unclear change, say what they chose and still ask when a wrong guess is costly. 30 of 30 test runs did so."
trigger_phrases:
  - "cheap unclear changes summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/006-cheap-unclear-changes"
    last_updated_at: "2026-12-24T06:30:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Changed the three passages, all pass lines hold"
    next_safe_action: "None here. Barter takes the wording over in its own plan"
    blockers: []
    key_files:
      - "AGENTS.md"
      - ".skilled/repo-rules/uncertainty-and-honesty.md"
      - ".skilled/repo-rules/communication.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-006-cheap-unclear-changes"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Choose and state the assumption when an unclear change is cheap to undo

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-cheap-unclear-changes |
| **Completed** | 2026-12-24 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Ask for a small change without naming the value, and the agent now makes it and tells you what it chose. It still asks before it touches something that one revert cannot take back.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `AGENTS.md` | Modified | The cost of a wrong guess decides. Cheap and costly are defined, and an unconfirmed fact stays UNKNOWN |
| `.skilled/repo-rules/uncertainty-and-honesty.md` | Modified | Follows the table and says that a named choice is a decision, not an invented fact |
| `.skilled/repo-rules/communication.md` | Modified | Follows the table for an ambiguous request |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modified | Derived again |
| `.skilled/skills/sk-doc/sk-create-repo-rule/` | Modified | The experiment runner can start Mistral Vibe, version 2.0.2.0 |
| `.skilled/skills/sk-doc/scripts/tests/test_rule_experiment.py` | Modified | Tests for the Vibe support |
| `.skilled/changelog/skilled/v4.2.2.2.md` | Modified | The new rule, the counts and the new size |

The rule cards did not change, because no rendered part did.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The scenarios, the scorer and the pass line were committed first. Then the text changed, a pilot of six runs checked the setup, and 60 scored runs compared both texts. The checks and the doctor suites ran on the new text.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A separate table row for facts | The plan put `UNKNOWN` in the costly row. A cheap edit could then have been read as leave to guess a fact |
| Runs as operator sessions without hooks | A dispatched worker never asks, and the hooks would put the same rule cards into both texts. The operator approved this |
| The scorer reads the last message only | Print mode shows the operator nothing else |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| 60 scored runs | New text 10, 10 and 10 of 10. Old text 2, 3 and 10 of 10 |
| `test_score.py` | 19 passed |
| `test_rule_experiment.py` | 18 passed |
| Manifest, canary, rules and cards | Exit 0 each |
| `run-all.sh` of the doctor scripts | 7 suites passed, 0 failed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

- One model and three short tasks. `results.md` section 7 lists what the numbers cannot show.
- The command files under `.skilled/commands/` keep their own confidence bands. They were outside the scope.
<!-- /ANCHOR:limitations -->
