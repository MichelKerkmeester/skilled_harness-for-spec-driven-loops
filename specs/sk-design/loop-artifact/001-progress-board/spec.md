---
title: "Feature Specification: Optional progress board for deep loops and nested goals"
description: "A deep loop or a parent goal with nested child goals has no page that shows the operator what is done, running and open. These phases add an optional board that one generator builds from the records."
trigger_phrases:
  - "progress board phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board"
    last_updated_at: "2026-12-30T20:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Page Q approved, eight phases with their goals"
    next_safe_action: "Run the build loop in phase 008"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-spec-parent"
      parent_session_id: null
    completion_pct: 12
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Optional progress board for deep loops and nested goals

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-30 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | None |
| **Parent Packet** | system-speckit/spec-folder-tooling |
| **Predecessor** | 007-nested-subtracks |
| **Successor** | None |
| **Handoff Criteria** | Every phase is complete and `validate.sh --recursive --strict` prints `RESULT: PASSED` on every line |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A loop records its state in `loop-state.jsonl` and nested goals record theirs in many child folders. No page brings them together, so the operator cannot see at a glance what is done, what runs and which decision waits.

### Purpose
Any deep loop and any parent goal with child goals can have a board that stays right by itself, and only after the operator said yes.

> **Phase-parent note:** Detailed planning, tasks and decisions live in the child phase folders. `goal.md` beside this file binds them.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A mode `sk-design-loop-artifact` with a mini design system and one generator
- The question and the refresh in the deep loop, the goal skill and the spec commands
- A feature catalog, a testing playbook and routing after the `sk-doc` standards

### Out of Scope
- A question in `/deep:research` and `/deep:review`, which record iterations and no items
- A server, a watcher process or editing on the page

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/` | Create | 002 | Tokens, shell and parts |
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | Create | 002 | The mode contract |
| `.skilled/skills/sk-design/sk-design-loop-artifact/DESIGN.md` | Create | 002 | The mini design system |
| `.skilled/skills/sk-design/mode-registry.json` | Modify | 002 | The fourth mode |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Create | 003 | The generator |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Create | 003 | One case per rule |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json` | Create | 003 | The form of the notes |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modify | 004 | Refresh after a write |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Modify | 004 | The note rule for the lead |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Create | 005 | The rule file |
| `.skilled/commands/deep/loop.md` | Modify | 005 | Flag and question |
| `.skilled/commands/create/goal.md` | Modify | 005 | Flag and question |
| `.skilled/commands/speckit/plan.md` | Modify | 005 | Flag and question, also in complete and implement |
| `.skilled/commands/speckit/handoff.md` | Modify | 005 | The `Board:` line |
| `.skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/` | Create | 006 | One page per feature |
| `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/` | Create | 006 | One scenario per behaviour |
| `.skilled/skills/sk-design/manual-testing-playbook/` | Modify | 006 | Scenarios that route to the mode |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> Each phase is a child spec folder with its own goal, plan, tasks and criteria.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-plan-and-page-design/ | One approved plan and one frozen page. | Complete |
| 2 | 002-mode-and-design-system/ | A mode `sk-design-loop-artifact` with a short design system, so an AI makes a board without reading the page. | Complete |
| 3 | 003-generator/ | One script `board.cjs` that turns the records of any packet into a right and safe board. | Complete |
| 4 | 004-loop-connection/ | The loop runner refreshes the board itself and can never be harmed by it. | Complete |
| 5 | 005-commands-and-skills/ | The question comes once in every command and skill that starts a loop or nested goals. | Complete |
| 6 | 006-catalog-playbook-routing/ | The mode follows the `sk-doc` standards in full, and a plain request leads to it. | Complete |
| 7 | 007-proof/ | A real loop, real conversations and the existing suites show that the feature works and breaks nothing. | Complete |
| 8 | 008-loop-board-build/ | One bounded deep loop carries phases 002 to 007 to their proof. | Complete |
| 9 | 009-review-progress-board-build/ | Two outside models read the whole build and report what a normal user can meet. | Complete |
| 10 | 010-board-redesign/ | One approved design with five views, two themes and real data. | Complete |
| 11 | 011-board-data-from-records/ | The records give the whole board, so nobody writes notes to get one. | Complete |
| 12 | 012-board-design-system/ | The approved design becomes tokens, parts and views the generator joins. | Complete |
| 13 | 013-one-command-board/ | `/design:board <packet>` brings a page online in three calls. | Complete |
| 14 | 014-token-proof-and-docs/ | Short instructions, current docs and a measured limit of 3,000 tokens per board. | Complete |
| 15 | 015-design-system-build-loop/ | One bounded loop builds phases 011 to 014 and proves them. | Complete |
| 16 | 016-readable-design-system/ | Every folder of the design system shows itself by picture, in the Skilled code style. | Complete |
| 17 | 017-before-and-after-page/ | Overview tells in plain words how it worked before, what changed and how it works now. | Complete |
| 18 | 018-cheap-updates/ | An unchanged board ends after one call, and no caller writes a note per item. | Complete |
| 19 | 019-pages-in-the-packet/ | The page of a board stands in its spec folder, where every runtime finds it. | Complete |
| 20 | 020-one-question-in-the-same-words/ | A request in plain words asks once, in the words the tool prints. | Complete |
| 21 | 021-board-and-list-in-one/ | Board and list in one view, file trees in the panel and a graph that shows how phases connect. | Complete |
| 22 | 022-loop-progress-artifact-name/ | The docs name the page the loop progress artifact, and the command, the file names and the old keywords stay | Implemented and tested, landing open |

### Phase Transition Rules

- Each phase passes `validate.sh` before the next one begins
- Phase 008 runs beside phases 002 to 007 and closes last
- Phase 015 runs beside phases 011 to 014 and closes last
- `validate.sh --recursive` on this folder checks all phases together

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-plan-and-page-design | 002-mode-and-design-system | The operator approved plan and page | The acceptance rows of 001-plan-and-page-design |
| 002-mode-and-design-system | 003-generator | The joined page equals Q and the hub knows the mode | The acceptance rows of 002-mode-and-design-system |
| 003-generator | 004-loop-connection | All cases pass and Astra found no open P0 or P1 | The acceptance rows of 003-generator |
| 004-loop-connection | 005-commands-and-skills | A crashing board leaves a loop unchanged and Astra found no open P0 or P1 | The acceptance rows of 004-loop-connection |
| 005-commands-and-skills | 006-catalog-playbook-routing | Every command holds the same question and the mirrors are fresh | The acceptance rows of 005-commands-and-skills |
| 006-catalog-playbook-routing | 007-proof | Every validator of `sk-doc` exits 0 on the mode and the hub | The acceptance rows of 006-catalog-playbook-routing |
| 007-proof | 008-loop-board-build | Every acceptance row in every phase is Met | The acceptance rows of 007-proof |
| 008-loop-board-build | 009-review-progress-board-build | The build is on main and its checks are green | The loop log of 008-loop-board-build and the GitHub checks on `222cee88245` |
| 009-review-progress-board-build | 010-board-redesign | The four small repairs are on main | `git log` of the mode |
| 010-board-redesign | 011-board-data-from-records | The operator approved the page and `e-final/` holds its script, style and notes | The requirements of 010-board-redesign |
| 011-board-data-from-records | 012-board-design-system | The reader gives the right state for every phase of the test packet and needs no note | The requirements of 011-board-data-from-records |
| 012-board-design-system | 013-one-command-board | The built page equals the drawing and `build-previews.cjs --check` prints `previews: current` | The requirements of 012-board-design-system |
| 013-one-command-board | 014-token-proof-and-docs | `/design:board <packet>` gives a page online in three calls | The requirements of 013-one-command-board |
| 014-token-proof-and-docs | 015-design-system-build-loop | A fresh agent makes a right board within the limit and every validator passes | The checks `docs` and `proof` of 015-design-system-build-loop |
| 015-design-system-build-loop | 016-readable-design-system | The build is on main | `git log` of the mode |
| 016-readable-design-system | 017-before-and-after-page | Every folder shows itself and every view draws as before | The requirements of 016-readable-design-system |
| 017-before-and-after-page | 018-cheap-updates | The operator approved the page | The log in the goal of 017-before-and-after-page |
| 018-cheap-updates | 019-pages-in-the-packet | An unchanged board ends after one call | The requirements of 018-cheap-updates |
| 019-pages-in-the-packet | 020-one-question-in-the-same-words | Every board has its page in its own spec folder | The requirements of 019-pages-in-the-packet |
| 020-one-question-in-the-same-words | 021-board-and-list-in-one | Plain words ask once | The requirements of 020-one-question-in-the-same-words |
| 021-board-and-list-in-one | 022-loop-progress-artifact-name | Phase 021 is closed and the one-view page stands | The acceptance rows of 021-board-and-list-in-one |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Goal**: See `goal.md`
- **Design of the whole feature**: See `001-plan-and-page-design/plan.md`
- **Graph Metadata**: See `graph-metadata.json`
