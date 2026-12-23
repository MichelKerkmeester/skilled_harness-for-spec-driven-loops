---
title: "Feature Specification: Phase 7: step-search-and-depth"
description: "Search inside the live view, copy a step and show the file changes of a Codex run from the run own worktree."
trigger_phrases:
  - "step search and depth"
  - "phase 7 step search and depth"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: step-search-and-depth

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/795-live-run-view` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 7 |
| **Predecessor** | 006-chat-and-bots-list-steps |
| **Successor** | None |
| **Handoff Criteria** | In: the steps are visible in the chat, the bots list and the live view and the crate gate passes. Out: this is the last phase, so the whole runtime suite and the whole crate gate pass from the final state |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the Live view of what each bot does and a terminal app that works in small windows specification.

**Scope Boundary**: three additions on top of the live view. Find inside it, copy one step and show Codex file changes as line diffs.

**Dependencies**:
- Phase 003: the recorder (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts` and `.skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts`) and its Codex step reader
- Phase 005: the live view (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs`, `update/live.rs`, `keys/live.rs`, `screens/live_run.rs`, `components/step_row.rs`)
- These files did not exist when this phase was planned. Task T001 and T002 check their real names

**Deliverables**:
- A diff per file for Codex edit steps, labelled as all changes so far
- `Ctrl+F` find with `n` and `N` in the live view
- `c` copies the picked step
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A long run has many steps, so the operator cannot find one command, file or error without scrolling through all of them. A folded or long step cannot be copied as a whole. Codex names only the paths of the files it changed, so its edit steps show no lines.

### Purpose
The operator finds any step, takes its text away and sees what Codex changed.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Read at commit 88e52e0408b. The first command runs in the packet folder `specs/system-skilled-bots/008-live-run-view`. The second runs in `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
```text
$ grep -n 'file_change{' scratch/live-view/notes/codex.md
23:- file_change{changes[{path,kind:add|delete|update}],status:completed|failed}   no diffs; also gets item.started (processor maps it, despite the struct doc comment)
$ rg -n "Ctrl\('f'\)" src/keys
src/keys/chat.rs:75:        key: KeyMatch::Exact(Key::Ctrl('f')),
src/keys/chat.rs:183:        key: KeyMatch::Exact(Key::Ctrl('f')),
```
Find exists only for chat messages. Codex reports no diff.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Make the recorder add a diff to each file of a finished Codex edit step when the run has its own worktree
- Start each such diff with the line `# all changes so far`, so every reader shows the label
- Find text in the live view with `Ctrl+F`, `Enter`, `n`, `N` and `Esc`
- Copy the whole picked step with `c`

### Out of Scope
- Diffs for a Codex run without its own worktree. The checkout also holds the operator's own changes, so those steps keep paths only
- Diffs for other runtimes. Claude Code and OpenCode already send patches and Pi and Vibe send their own text
- A diff of one step only. Codex gives no content, so only the change since the run base is known
- Git or file reads in the app. The app opens no state file (`.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md:25`)
- A new contract field, a new verb, a new crate or a new npm package
- Search over steps the app has already dropped from its 2,000 step store

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts` | Create | `fileDiff` builds one file's diff. Without its own file the pure readers in `run-steps.ts` would start git, or a test would have to start the worker |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts` | Modify | Call `fileDiff` for Codex edit steps before cleaning |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modify | Hand the worker the run's tree path, base commit and checkout root |
| `.skilled/skills/system-skilled-bots/runtime/lib/README.md` | Modify | One row for the new module |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-steps-diff.vitest.ts` | Create | Four tests of the diff |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs` | Modify | Find state, `live_matches` and `step_text` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/live.rs` | Modify | Rows for `Ctrl+F`, `n`, `N` and `c` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/tests.rs` | Modify | Row counts |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs` | Modify | `live_find_key`, the copy action and four tests |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs` | Modify | Share the cell marking of the chat search as `mark_rows` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/live_run.rs` | Modify | Find line, match count and marks |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs` | Modify | A folded diff keeps its label line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/keys.txt` | Modify | The new key rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/panels.txt` | Modify | The hint `Ctrl+F Find` and the live view frames |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` | Modify | The four new keys |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` | Modify | The four new keys |
| `specs/system-skilled-bots/008-live-run-view/shared-contract.md` | Modify | One sentence on the run wide diff |
| `specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md` | Modify | The same sentence, since phase 003 copied the shape there |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | In a Codex run with its own worktree, a finished edit step carries a `patch` per changed text file. The patch starts with `# all changes so far` and compares the run base commit with the file on disk. A new file and a deleted file also get a patch |
| REQ-002 | A stored secret never reaches `events.jsonl` through a diff, also a secret of several lines |
| REQ-003 | The diff reads nothing outside the run's tree and runs no program that the repository config names. A link, a file outside the tree, an ignored file, a binary file and a file over 1 MB give paths only. A run without its own tree gives paths only |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | In the live view `Ctrl+F` opens find. `Enter` jumps to the newest matching line, `n` goes to the next older one and `N` to the next newer one, as in the chat search. A match in a folded step opens it. `Esc` closes find and restores the place |
| REQ-005 | A search with no match shows `no match` and moves nothing |
| REQ-006 | `c` copies the whole stored text of the picked step, folded or not. On a view with no step it does nothing |
| REQ-007 | The label `all changes so far` shows with the diff when the step is folded and when it is open |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npm test -- tests/run-steps-diff.vitest.ts` passes four tests
- **SC-002**: `cargo test` of the crate passes with the four `live_find_` and `live_copy_` tests and the `live_label_` test
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 003 and 005 | Names in this plan may differ from what was built | T001 and T002 check first. Keep the built names |
| Dependency | Phase 005 might already bind `Ctrl+F` | Find would be built twice | T002 stops the builder if the key is bound |
| Risk | Git in a tree the bot can change could run the bot's filter or textconv program as the runner | High | Never run git inside the tree. Read the base blob from the main checkout and diff two copies in a temp folder |
| Risk | A diff puts `+` before each line of a secret of several lines | High | The recorder's line by line match covers it. One test holds it |
| Risk | Git takes too long at the end of a run. The runner waits 2 s for the recorder, so a step with many files could lose the last steps | Med | 1 s for a whole edit step. The files after that keep paths only |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: All git calls of one edit step together take 1 s at most. They run in the recorder's worker thread, never on the runner's main loop
- **NFR-P02**: A file over 1 MB is not read

### Security
- **NFR-S01**: Every diff goes through the recorder's cleaning and cutting before it is written
- **NFR-S02**: The temp copies live in a folder of mode 0700 and are removed before `fileDiff` returns

### Reliability
- **NFR-R01**: A failed diff leaves the step as it was. It never fails the run or stops recording
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a view with no step ignores `c`. An empty search text has no match
- Maximum input: a patch is cut at 32 KB like every patch. The label stays because the cut keeps the start
- Failure path: git is missing or fails, so the step shows its path without a diff
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | About 350 lines in the runtime and the app |
| Risk | 12/25 | Secrets and git on a bot's files |
| Research | 4/20 | Built names of phases 003 and 005 |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does Codex send absolute or relative paths in `file_change`? UNKNOWN until the recorded sample of phase 003 is read. `fileDiff` accepts both.
<!-- /ANCHOR:questions -->

---
