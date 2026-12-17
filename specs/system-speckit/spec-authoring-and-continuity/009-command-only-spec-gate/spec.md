---
title: "Feature Specification: Command-only spec gate flag"
description: "Phase parent for an opt-in switch, SYSTEM_SPEC_GATE_COMMAND_ONLY, that keeps the Gate 3 spec-folder question out of ordinary conversation and leaves it to the setup of the spec-kit commands. Off in the Skilled source, on in sandboxes and in the Barter coder."
trigger_phrases:
  - "command only spec gate phase parent spec"
  - "system spec gate command only flag"
  - "command-only spec gate"
  - "silence gate 3 outside commands"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate"
    last_updated_at: "2026-12-16T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Closed phase 006, the last open phase, so every child is Complete"
    next_safe_action: "None. The epic is Complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "template-session"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->
<!-- CONTENT DISCIPLINE: PHASE PARENT
  FORBIDDEN content (do NOT author at phase-parent level):
    - merge/migration/consolidation narratives (consolidate*, merged from, renamed from, collapsed, X→Y, reorganization history)
    - migrated from, ported from, originally in
    - heavy docs: plan.md, tasks.md, decision-record.md, implementation-summary.md — these belong in child phase folders only
  REQUIRED content (MUST author at phase-parent level):
    - Root purpose: what problem does this entire phased decomposition solve?
    - Sub-phase list: which child phase folders exist and what each one does
    - What needs done: the high-level outcome the phases work toward
-->

# Feature Specification: Command-only spec gate flag

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
| **Parent Spec** | None (top-level packet in the `system-speckit/spec-authoring-and-continuity` track) |
| **Parent Packet** | system-speckit/spec-authoring-and-continuity |
| **Predecessor** | None |
| **Successor** | None |
| **Handoff Criteria** | Every child validates strict, and the flag is off in the Skilled source, on in a sandbox per runtime and on in the Barter coder |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The spec-gate hook raises the Gate 3 spec-folder question on any turn it classifies as a write, so an agent in ordinary conversation stops to ask for a packet before small edits. Some teams, the Barter coder first, want packets only when a spec-kit command is run on purpose. Today the only way to quiet the hook is `SYSTEM_SPEC_GATE_DISABLED`, which also removes the folder ask that commands rely on, and the root docs and command docs hard-code the hook as the owner of that question.

### Purpose
Ship one opt-in switch, `SYSTEM_SPEC_GATE_COMMAND_ONLY`, under which ordinary turns never raise Gate 3 and each spec-kit command asks for and binds its own folder in its interactive setup, with the source default left off.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read the switch in the spec-gate core at both Gate 3 entrypoints, through the shared hook-flag resolver.
- Register and document the switch where the other spec-gate switches live, so `/doctor:env` lists it.
- Make the five Gate 3 passages in `AGENTS.md` flag-conditional and regenerate the doctor manifest twin.
- Reword every tracked `.skilled/commands` passage that names Gate 3 as the owner of a command's folder question.
- Test the switch on Claude Code, Codex, OpenCode (both run modes), Pi and Mistral Vibe.
- Roll out off in the Skilled source, on in sandboxes, and on in the Barter coder through its overlays.

### Out of Scope
- Command detection in the hook. The research ships pure suppression first, and detection stays a later option.
- Hermes. The runtime was removed in commit `0eb2881ff65` and has no adapter.
- Changing `SYSTEM_SPEC_GATE_ENFORCE`. It stays process-environment-only, and command-only mode never changes how it is read, though with the switch on the hook allows every write.
- The cli-mistral-vibe docs that still name the 3.2.1 pin. That drift is tracked separately.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | 001-hook-core-flag | Early return in `classifyIntent()` and `evaluateMutation()` |
| `.skilled/hooks/README.md`, `.skilled/hooks/hook-flags.env.example`, `.skilled/hooks/shared/hook-flags.test.cjs` | Modify | 002-flag-registry-and-docs | Document the switch and test its resolution |
| `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Modify | 002-flag-registry-and-docs | Spec Gate table row for `/doctor:env` |
| `AGENTS.md`, `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | 003-agents-md-wording | Flag-conditional Gate 3 wording and regenerated twin |
| `.skilled/commands/**` (23 tracked files with a Gate 3 mention) | Modify | 004-command-wording | Command setup owns the folder question |
| `.skilled/skills/system-spec-kit/runtime/tests/**` spec-gate tests | Modify/Create | 005-runtime-tests | Flag-on, flag-off and child cases per runtime |
| `barter/ai-speckit/overlays/**` | Modify | 006-sandbox-and-barter-rollout | Barter switch file and re-based overlay sources |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-hook-core-flag/ | Core reads the switch and returns early at both Gate 3 entrypoints | Complete |
| 2 | 002-flag-registry-and-docs/ | Hooks README, env example, resolver tests and the ENV-REFERENCE row | Complete |
| 3 | 003-agents-md-wording/ | Five flag-conditional AGENTS.md passages and the regenerated manifest | Complete |
| 4 | 004-command-wording/ | Every tracked command passage that hands the folder question to Gate 3 | Complete |
| 5 | 005-runtime-tests/ | Automated tests on five runtimes plus live smoke, OpenCode in both modes | Complete |
| 6 | 006-sandbox-and-barter-rollout/ | Off in source, on in sandboxes, on in Barter through overlays | Complete |
| 7 | 007-alignment-fixes/ | Fixes from the local alignment run over the switch: docs, env templates, catalogs, tests and CI inputs | Complete |
| 8 | 008-deep-loop-phased-folder/ | The deep commands place every run in a child phase of a phase parent and scaffold its follow-up phases | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-hook-core-flag | 002-flag-registry-and-docs | Core exports the switch name and both entrypoints return early with it on | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 |
| 002-flag-registry-and-docs | 003-agents-md-wording | The switch is documented in the hooks README, env example and ENV-REFERENCE | `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` lists four files |
| 003-agents-md-wording | 004-command-wording | AGENTS.md wording is conditional and the manifest check passes | `node .skilled/commands/doctor/scripts/agents-md-check.cjs` exits 0 |
| 004-command-wording | 005-runtime-tests | No tracked command passage names Gate 3 as the folder-question owner | The phase 004 grep inventory has no row left at `reword` |
| 005-runtime-tests | 006-sandbox-and-barter-rollout | Flag tests pass on all five runtimes and the live smoke is recorded | Each test command in phase 005 exits 0 |
| 006-sandbox-and-barter-rollout | 007-alignment-fixes | The Skilled source stays off and Barter runs the switch at a pin whose core reads it | `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED` |
| 007-alignment-fixes | 008-deep-loop-phased-folder | Every surface the alignment run checked describes command-only mode the way the code behaves | `validate.sh 007-alignment-fixes --strict` prints `RESULT: PASSED` |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Does Codex forward the launching environment to its hooks? Its binary hung at launch on this machine, so phase 005 probes it live.
- Should a suppressed turn write a `command-only` row to the spec-gate warning log? No tool displays that log, so phase 001 treats it as optional.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Research**: `research/research.md`, the source of every recommendation these phases plan
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
