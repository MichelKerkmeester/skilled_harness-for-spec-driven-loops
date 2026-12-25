---
title: "Implementation Summary"
description: "A deep loop can run detached and outlive its chat. This summary states what was built, which decisions the contract fixes and what is not tried yet."
trigger_phrases:
  - "detached loop runs implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/012-detached-loop-runs"
    last_updated_at: "2026-12-25T00:03:17Z"
    last_updated_by: "lead"
    recent_action: "Built, reviewed three times and tested the detached runs"
    next_safe_action: "Try one run with a real lead after the operator agrees"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-detached-loop-runs"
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
| **Spec Folder** | 012-detached-loop-runs |
| **Status** | Complete |
| **Completed** | 2026-12-25 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A loop of `/deep:loop` can run detached: a process of its own leads it beside the chat that started it, and it goes on after a handover or a closed chat. The user can start it, see it, stop it and find it again.

### Detached loop runs: a deep loop led by a process of its own that goes on after a session handover

The change adds three scripts under `.skilled/skills/system-deep-loop/deep-loop/scripts/`. `detached.cjs` starts, reads and stops the run and prints the handoff note line. `detached-state.cjs` holds the reads, the locks and the driver claim that both share. `detached-driver.cjs` leads the loop in wakes of `claude -p`, in the form `one` or `fresh`. The run state lives under `<packet>/.detached/`, gitignored so nothing of a run is committed. `loop.cjs status` gains a `detached` block. `/deep:loop` gains the flags `--detached`, `--lead=one|fresh` and `--lead-model=<id>`. The handoff protocol names the detached form beside the existing worker form.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Created | The CLI with `start`, `status`, `stop` and `note-line` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Created | The driver that leads the loop in wakes |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-state.cjs` | Created | The shared reads, locks and the driver claim |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modified | A `detached` block in `status` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/` | Modified | Tests with a fake `claude`, no test calls a model |
| `deep-loop/SKILL.md`, its README, references and changelog | Modified | The detached form and version 1.0.2.0 |
| `system-deep-loop/SKILL.md`, its routing JSON and changelog | Modified | Hub version 2.3.19.0 |
| `.skilled/commands/deep/loop.md` and `.skilled/commands/deep/assets/` | Modified | The flags, the `:confirm` question and the `:auto` rule |
| `.skilled/hooks/session-handover/handoff-protocol.md` and its README | Modified | The detached form beside the worker form |
| `deep-research/SKILL.md` and `deep-review/SKILL.md` | Modified | One line each: no detached support in this version |
| This packet folder | Modified | The packet texts you are reading |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Five workers built the parts side by side in one worktree: scripts and tests, skill texts, command, handover and orchestration and packet. Three fresh reviews followed. The findings of each were proven with a small script, repaired and covered by a test. The last review looked at the driver claim alone and found one gap: a lock written without a start time could block later starts. A process that cannot read its own start time now takes no lock, and a refusal names the file to remove.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Two forms of the lead, `one` and `fresh` | `one` keeps a memory of what was tried, and `fresh` fits long loops with independent rounds |
| Version one supports the lead `claude-code` only | `one` needs a conversation that can be resumed by id |
| The driver starts with an allow list of variables | A child inherits the session variables of the parent, so it starts clean instead |
| Identity compares the start time with the recorded one | A pid alone does not prove identity |
| `--allow-unattended` is required | The lead runs without permission prompts, so the operator has to say yes to that |
| The parser of `prepare` stays unchanged | `pid <digits>` stays the only thing it needs |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| The tests of `deep-loop/scripts/tests/` with a fake `claude` first in `PATH` | 315 of 315 passed |
| The handover tests | 1113 of 1113 passed |
| The skill checks of `sk-create-skill` and `validate_skill_package.py` on both hubs | All passed |
| The layout check on the four changelogs | All passed |
| `validate.sh --strict` on this folder | PASSED |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Version one supports the lead `claude-code` only.** Another kind is refused with exit 2 and a message that says so.
2. **`/deep:research` and `/deep:review` do not support detached runs in this version.** Their fan-out runner ends with its parent.
3. **A worker the lead started in a session of its own is not in the driver's child group.** It has to watch `DEEP_LOOP_STOP_FILE`.
4. **No run with a real lead was made yet.** All tests use a fake `claude`. A real one works without permission prompts and needs the yes of the operator.
5. **A stop in the same instant as the start may read `none`.** That holds only until the run folder exists. A second stop finds the run.
<!-- /ANCHOR:limitations -->

---

