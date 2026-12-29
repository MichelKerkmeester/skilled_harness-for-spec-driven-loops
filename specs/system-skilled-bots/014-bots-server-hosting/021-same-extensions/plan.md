---
title: "Implementation Plan: Phase 21: same-extensions"
description: "One tracked setup file of the project runs in each new job copy before the session, bounded and recorded by the server program."
trigger_phrases:
  - "same extensions plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 21: same-extensions

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node 24, TypeScript, Bash |
| **Framework** | None |
| **Storage** | Files beside the job record in the encrypted folder |
| **Testing** | Vitest, a throwaway container and a live job |

### Overview
The server program runs one tracked file of the project in each new copy before it starts the session. The file knows what the project needs, the program only runs it, bounds it and records the result.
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
- [ ] The whole Mac suite and the whole Linux suite print no failed test on the final commit
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A setup hook owned by the project.

### Key Components
- **`.bots-cloud-setup.sh`**: without it a copy has none of the 35 installed paths a checkout needs
- **`runSetup` in `cloud-server.cjs`**: without it each agent would have to install these itself, and the hooks would miss its first commit

### Data Flow
1. `start` makes the copy, trusts its folder and runs the setup with its output in `records/<job>.setup.txt`.
2. What it left running ends. The ignored paths and files that exist then go to `records/<job>.setup-made.txt`.
3. The session starts, with `--mcp-config` after a setup that passed. After a failed one its prompt names the output file.
4. `list` and `show` read the result from the record. `remove` leaves the noted paths out and deletes both files.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup tries by hand what a copy needs. Implementation writes the hook, the setup file and the guides. Verification runs the cases, two copies at once, a review by a second model and a live job.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | A setup that passes, fails and runs too long, and the removal after it | Vitest, `cloud.vitest.ts` |
| Integration | The setup file of this repository, two copies at once and a broken part | A container of the image on the Mac |
| Live | Time, project server, commit hooks, `tell` and `remove` | One job on the server |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The `agents` container of phase 020 | Internal | Green | No place to run |
| npm, GitHub and the plugin marketplace | External | Green | A part fails and is named |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A start hangs or fails because of its setup, or `remove` hides work
- **Procedure**: Remove `.bots-cloud-setup.sh` and commit, then each start is as before. The code goes back with a revert of its commit. The Mac sends the server program with each call, so the server needs no step
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The image | What the setup file installs |
| Implementation | The trials | Verification |
| Verification | All parts on one commit | Closing the phase |
<!-- /ANCHOR:phase-deps -->

---

