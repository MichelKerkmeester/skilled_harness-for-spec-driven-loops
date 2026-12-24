---
title: "Implementation Summary"
description: "The build of the detached loop run is under way. This summary states what the feature will do, which decisions the contract fixes and what is still unproven."
trigger_phrases:
  - "detached loop runs implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/012-detached-loop-runs"
    last_updated_at: "2026-12-24T20:16:31Z"
    last_updated_by: "template-author"
    recent_action: "Initialized Level 2 template"
    next_safe_action: "Replace continuity placeholders"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-detached-loop-runs"
      parent_session_id: null
    completion_pct: 0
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
| **Status** | In Progress |
| **Completed** | Not yet, the build is under way |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The build is under way and nothing here is proven yet. When it lands, a loop of `/deep:loop` can run detached: a process of its own leads it beside the chat that started it, and it goes on after a handover or a closed chat. The user can start it, see it, stop it and find it again.

### Detached loop runs: a deep loop led by a process of its own that goes on after a session handover

The planned change adds two scripts under `.skilled/skills/system-deep-loop/deep-loop/scripts/`. `detached.cjs` starts, reads and stops the run and prints the handoff note line. `detached-driver.cjs` leads the loop in wakes of `claude -p`, in the form `one` or `fresh`. The run state lives under `<packet>/.detached/`, gitignored so nothing of a run is committed. `loop.cjs status` gains a `detached` block. `/deep:loop` gains the flags `--detached`, `--lead=one|fresh` and `--lead-model=<id>`. The handoff protocol names the detached form beside the existing worker form.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` | Planned create | The CLI with `start`, `status`, `stop` and `note-line` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Planned create | The driver that leads the loop in wakes |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Planned modify | A `detached` block in `status` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/` | Planned modify | Tests with a fake `claude`, no test calls a model |
| `deep-loop/SKILL.md`, its README, references and changelog | Planned modify | The detached form and version 1.0.2.0 |
| `system-deep-loop/SKILL.md`, its routing JSON and changelog | Planned modify | Hub version 2.3.19.0 |
| `.skilled/commands/deep/loop.md` and `.skilled/commands/deep/assets/` | Planned modify | The flags, the `:confirm` question and the `:auto` rule |
| `.skilled/hooks/session-handover/handoff-protocol.md` and its README | Planned modify | The detached form beside the worker form |
| `deep-research/SKILL.md` and `deep-review/SKILL.md` | Planned modify | One line each: no detached support in this version |
| This packet folder | Planned modify | The packet texts you are reading |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Nothing has been delivered yet. Five workers build the parts side by side in one worktree: `scripts and tests`, `skill texts`, `command`, `handover and orchestration` and `packet`. After them come a fresh review, the validators, the generated files and the landing by the lead. No test has run against finished code, and no criterion in `acceptance-criteria.md` has evidence.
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
| The tests of `deep-loop/scripts/tests/` with a fake `claude` first in `PATH` | Not run, the build is under way |
| The command contract tests and the handover tests | Not run, the build is under way |
| `validate.sh --strict` on this folder, run on the packet texts | PASSED, exit 0, 0 errors and 0 warnings |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Version one supports the lead `claude-code` only.** Another kind is refused with exit 2 and a message that says so.
2. **`/deep:research` and `/deep:review` do not support detached runs in this version.** Their fan-out runner ends with its parent.
3. **A worker the lead started in a session of its own is not in the driver's child group.** It has to watch `DEEP_LOOP_STOP_FILE`.
<!-- /ANCHOR:limitations -->

---

