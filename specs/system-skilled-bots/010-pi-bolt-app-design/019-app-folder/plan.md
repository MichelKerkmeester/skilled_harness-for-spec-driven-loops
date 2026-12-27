---
title: "Implementation Plan: Phase 19: app-folder"
description: "How phase 19 is built and proven."
trigger_phrases:
  - "app folder plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 19: app-folder

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript, CommonJS, Rust, Python, shell |
| **Framework** | tsx loads the engine, ratatui draws the app |
| **Storage** | No stored data of a bot moves |
| **Testing** | vitest, cargo test, the upgrade drill, the image check |

### Overview

One work order moves the folders and repairs code, tests and CI, because half a move cannot be tested. Documents follow side by side in groups that share no file. The lead runs the whole checks once at the end.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
### Definition of Ready

- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done

- [ ] All acceptance criteria met
- [ ] `npx vitest run` in `backend` and `cargo test` in `app` print no failed test on macOS and Linux
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

A move with its callers in one commit, without a bridge at the old place

### Key Components

- **`app/`**: the crate, `design/`, `design-system/`, `tests/` and `scripts/`
- **`backend/`**: `lib/`, `factory/`, `browser/`, `state-service/`, `assets/`, `tests/` and `scripts/`
- **`.skilled/bin/bots.cjs`**: the one door into both, it stays where it is
- **Upgrade drill**: a list of needed paths for each layout, chosen by what the version holds

### Data Flow

A job or a person starts `bots.cjs`. It loads the engine from `backend/` and starts the program built in `app/`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the test numbers and the list of callers. Implementation moves the folders, repairs the callers and then the documents. Verification runs both suites, the drill, the image check and the document checks from the final state.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Engine and scripts | vitest in `backend` |
| Integration | App, frames, design folder and command line | cargo test in `app`, the folder checks |
| System | Update from v4.2.2.2 and back, image build | `upgrade-drill.cjs`, `check-image.sh` |
| Manual | `bots ui`, `bots setup --check` form and the printed paths | A stub host in a container |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Yes of the operator | Internal | Green | Given on 2026-12-27 |
| Docker on the Mac | External | Green | No Linux proof without it |
| Muse Ember through OpenCode | External | Green | The lead does the work itself |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A host or a job on GitHub breaks because of a path and cannot be repaired at once
- **Procedure**: Revert the commits of this phase. No stored data depends on the layout.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|---|---|---|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | None |
<!-- /ANCHOR:phase-deps -->
