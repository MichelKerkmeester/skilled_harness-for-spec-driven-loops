---
title: "Feature Specification: Store each feature catalog category as one file instead of one file per feature"
description: "Skilled feature catalogs take one file per category instead of one file per feature, and the Barter copies follow."
trigger_phrases:
  - "feature catalog consolidation phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation"
    last_updated_at: "2026-04-11T00:00:00Z"
    last_updated_by: "template-author"
    recent_action: "Phase parent created, child phases own continuity"
    next_safe_action: "Plan or resume a child phase folder"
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

# Feature Specification: Store each feature catalog category as one file instead of one file per feature

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `main` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | scaffold/008-feature-catalog-consolidation |
| **Predecessor** | 007-playbook-run-recording |
| **Successor** | None |
| **Handoff Criteria** | All four phases close and Michel approved the pilot |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skilled holds 681 catalog files for 651 features. About four in five catalog sessions maintain them and few only read them, each title and description lives in two places, and two Barter systems copy the same files.

### Purpose
Keep every documented feature while Skilled carries 111 catalog files instead of 681.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The catalog contract, its validator, templates and create command
- All 30 catalogs under `.skilled/skills`
- Links, tests, routers and generated files that name catalog paths
- The vendored copies in Product Owner and Document Writer
- The catalogs and benchmark folders of HolyArrs, the Transcriber, Moneybird, Proton, Media Editor and the Sync Loop, added by Michel on 2026-12-31
- The catalog moves from its own `feature-catalog/` folder into the skill's `references/` folder, on the operator's word of 2026-12-31
- Each `benchmark/` folder moves into its playbook as `z_benchmark/`
- The `sk-create-feature-catalog` mode becomes part of `sk-create-skill` after the rollout, as proposed by the operator on 2026-12-31. `/create:feature-catalog` stays as the entry point, and it still serves catalogs of apps that are not skills
- The benchmark skill merges into `sk-create-manual-testing-playbook` as the mode `sk-create-manual-testing-playbook-benchmark`, and `/create:benchmark` stays with its options, on the operator's word of 2027-01-01. The operator removed the command on 2027-01-02, see phase 016
- One entry point per skill writes and checks what a tool can compute: `sk-create-skill/scripts/catalog.py` for the catalogs and `sk-create-manual-testing-playbook/scripts/playbook.cjs` for the playbooks, each with a pre-commit gate and a CI job
- A writer only writes what a feature does or how a scenario is run, and the tools keep the counts, tables, links and lists
- The commands, READMEs, skill texts and copies of both skills name the same options as the tools
- One pinned graph loop holds the order and the proof of each step of phases 10 to 14

### Out of Scope
- New facts about a feature. Phase 10 changes the wording and the layout, on the operator's word of 2027-01-01
- What a playbook scenario says, apart from its catalog links
- The measurement contracts that `system-deep-loop` owns, and old benchmark reports and release notes, because they record the past

### Files to Change
| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/sk-doc/sk-create-feature-catalog/` | Modify | 1, 2, 3 | Contract, validator, converter |
| `.skilled/skills/*/feature-catalog/` | Modify | 2, 3 | One file per category |
| `AI Systems/Barter - */mcp-*/` | Modify | 4 | Vendor sync output |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-dual-layout-tooling/ | Gate, templates and readers accept both layouts | Complete |
| 2 | 002-converter-and-clickup-pilot/ | Converter with a loss check, ClickUp from 118 to 16 files, approval | Complete |
| 3 | 003-skilled-rollout/ | The other 29 catalogs in five batches | Complete |
| 4 | 004-barter-copies-and-legacy-removal/ | Two Barter systems sync, old layout text goes | Complete |
| 5 | 005-benchmark-into-playbook/ | Benchmark output moves into z_benchmark of each playbook | Complete |
| 6 | 006-merge-into-create-skill/ | The catalog mode becomes part of sk-create-skill, the command stays | Complete |
| 7 | 007-loop-finish-the-feature-catalog/ | The loop that builds, checks and lands phases 1 to 6 | Complete |
| 8 | 008-other-systems/ | 17 catalogs and the benchmark folders of six other systems | Complete |
| 9 | 009-file-names/ | Detail files are named features.md or features--subject.md everywhere | Complete |
| 10 | 010-reading-layout/ | Tables in the index and one short shape for each feature | Complete |
| 11 | 011-merge-benchmark-into-playbook-skill/ | One skill owns scenarios, their runs and their benchmarks, and `/create:benchmark` stays. The operator removed the command on 2027-01-02, see phase 016 | Complete |
| 12 | 012-automate-the-feature-catalog/ | A writer writes what a feature does, and `catalog.py` writes and checks the rest | Complete |
| 13 | 013-automate-the-playbook/ | The same split for the playbooks, with a pilot on one root playbook | Complete |
| 14 | 014-commands-readmes-and-copies/ | Every command, README and copy says the same as the tools | Complete |
| 15 | 015-loop-automate-catalog-and-playbook/ | One pinned graph loop holds the order and the proof of each step of phases 10 to 14 | Complete |
| 16 | 016-remove-create-benchmark-command/ | The command `/create:benchmark` goes, and its work stays as the benchmark operation of `/create:manual-testing-playbook` | Implemented and tested, landing open |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-dual-layout-tooling | 002-converter-and-clickup-pilot | The validator passes every package in both layouts and the link checker fails on a missing heading | Phase 3 tasks in `001-dual-layout-tooling/tasks.md` |
| 002-converter-and-clickup-pilot | 003-skilled-rollout | The ClickUp catalog is converted, the loss check prints 0 missing, and Michel approves the result | Phase 3 tasks in `002-converter-and-clickup-pilot/tasks.md` |
| 003-skilled-rollout | 004-barter-copies-and-legacy-removal | All 30 packages pass, the catalog count is 111, and the public export still withholds the factory | Phase 3 tasks in `003-skilled-rollout/tasks.md` |
| 004-barter-copies-and-legacy-removal | 005-benchmark-into-playbook | The previous phase has landed and its closing checks passed | Phase 3 tasks of the previous phase |
| 005-benchmark-into-playbook | 006-merge-into-create-skill | The previous phase has landed and its closing checks passed | Phase 3 tasks of the previous phase |
| 006-merge-into-create-skill | 007-loop-finish-the-feature-catalog | The previous phase has landed and its closing checks passed | Phase 3 tasks of the previous phase |
| 007-loop-finish-the-feature-catalog | 008-other-systems | The previous phase has landed and its closing checks passed | Phase 3 tasks of the previous phase |
| 008-other-systems | 009-file-names | The previous phase has landed and its closing checks passed | Phase 3 tasks of the previous phase |
| 009-file-names | 010-reading-layout | The previous phase has landed and its closing checks passed | Phase 3 tasks of the previous phase |
| 010-reading-layout | 011-merge-benchmark-into-playbook-skill | The second-reader repairs are landed in Skilled and in the Transcriber, Moneybird, Proton, Media Editor and HolyArrs | Loop items read-skilled and land-transcriber in `015-loop-automate-catalog-and-playbook/loop.md` |
| 011-merge-benchmark-into-playbook-skill | 012-automate-the-feature-catalog | Phase 011 is built and on origin/main with a green CI, and every old phrase and option reaches the new owner | Loop items benchmark-merge and land-benchmark in `015-loop-automate-catalog-and-playbook/loop.md` |
| 012-automate-the-feature-catalog | 013-automate-the-playbook | `catalog.py` finds each planted fault on a broken copy, and sync repairs what it may | Loop item catalog-tool in `015-loop-automate-catalog-and-playbook/loop.md` |
| 013-automate-the-playbook | 014-commands-readmes-and-copies | The commands call the tools and stay below 30 KB and 60 KB | Loop items catalog-command and playbook-command in `015-loop-automate-catalog-and-playbook/loop.md` |
| 014-commands-readmes-and-copies | 015-loop-automate-catalog-and-playbook | The loop contract is pinned before any session handover | `loop-state.jsonl` in `015-loop-automate-catalog-and-playbook/` holds a rebind row |
| 015-loop-automate-catalog-and-playbook | 016-remove-create-benchmark-command | Phase 015 is closed and the benchmark work stands in the playbook skill | The acceptance rows of 015-loop-automate-catalog-and-playbook |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

None. The pilot approval is a gate in phase 2, not an open question.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
