---
title: "Implementation Summary"
description: "Agents follow the shorter AGENTS.md about as well as the old one: 52 of 60 runs passed against 53 of 60."
trigger_phrases:
  - "behaviour comparison implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/003-behaviour-comparison"
    last_updated_at: "2026-12-23T22:45:22Z"
    last_updated_by: "claude-opus"
    recent_action: "Built and verified the phase"
    next_safe_action: "Ask the operator about phase 004"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-behaviour-comparison"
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
| **Spec Folder** | 003-behaviour-comparison |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Agents follow the shorter text about as well as the old one. Over 120 runs the old text passes 53 of 60 and the new one 52, and no scenario lost more than one run. `AGENTS.md` did not change in this phase.

The experiment runner can now start OpenCode 2, run operator sessions and repeat failed runs on a resume.

### Files Changed

| File | Action | Purpose |
|---|---|---|
| `rule-experiment.py` and `test_rule_experiment.py` | Modified | OpenCode 2, the environment field and the resume |
| Three pages of the `sk-create-repo-rule` playbook | Modified | The new resume and the operator session |
| `scratch/` | Created | The two texts, six prompts, the scorer with its tests and the 120 records |
| `results.md` | Created | The rules, the counts and the decision |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Three commits on the worktree branch, not pushed: the runner in `64344830515`, the pass rules in `a8f7a2c2c90` and the results in `0e9f7643ded`. The pass rules were committed before the first scored run.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| Use the existing runner | It already isolates the texts, shuffles the runs and resumes after a quota stop |
| Six scenarios | Each one probes a rule the rewrite changed: completion, the folder question, content as data, both sides of the confidence table and the rank of the repository block |
| Repeat before repair | Ten runs vary by chance. A repeat costs less than a wrong rewrite |
| A line fixed in advance | A line chosen after the numbers are known proves nothing |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Runs | 120 of 120 with exit 0, no technical failure |
| Pass line | Largest loss of a scenario 1 of 10, total loss 1 of 60 |
| Tests | `test_rule_experiment.py` 14 and `test_score.py` 26 passes |
| Hand reading | Twelve runs agree with their scores. All failed runs were read too |
| Secrets | None in `scratch/runs.jsonl` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Large losses only.** Ten runs per scenario and text with one model cannot show a small loss. `results.md` section 8 lists what else stays unmeasured.
2. **No live hook.** The fixture has no spec-gate hook, so the comparison shows that the text adds no question of its own. It does not test the hook.
3. **Cheap, unclear changes.** With both texts most agents ask for a value instead of choosing one and saying so.
<!-- /ANCHOR:limitations -->

---
