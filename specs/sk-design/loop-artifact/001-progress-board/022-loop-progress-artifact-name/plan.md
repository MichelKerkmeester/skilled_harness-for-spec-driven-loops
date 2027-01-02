---
title: "Implementation Plan: Phase 22: loop-progress-artifact-name"
description: "Rename the prose to loop progress artifact across the mode docs, the hub, the commands and the README, keep every identifier, and add the new keyword beside the old ones."
trigger_phrases:
  - "loop progress artifact name plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 22: loop-progress-artifact-name

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, JSON and Node.js |
| **Framework** | None |
| **Storage** | Markdown and JSON files in git |
| **Testing** | Routing probes, the board test file and the one test stage, which ran green on 2027-01-02 |

### Overview
The docs say "loop progress artifact" where they said "progress board", across the mode `sk-design-loop-artifact`, the hub `sk-design`, its feature catalog and playbook prose, the commands that offer it, the root README and the docs of system-deep-loop, system-spec-kit and sk-create-goal. The question the program prints is now `Do you want a loop progress artifact for this work?`, in `board.cjs`, its test and the commands, and the extra keyword stands beside every old keyword. The proof is a set of greps and json reads over the working tree, which `tasks.md` lists with their output, plus the rebuild, the routing check and the one test stage that ran on 2027-01-02. The work landed on main through sk-git finish in commit `c421955f251`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] The one test stage ran green on 2027-01-02
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Rename, keep, prove

### Key Components
- **Mode docs**: the SKILL.md and the references of `sk-design-loop-artifact` name the loop progress artifact in prose
- **Printed question**: `board.cjs` prints `Do you want a loop progress artifact for this work?`, and its test asserts the same words
- **Keyword row**: `mode-registry.json` carries "loop progress artifact" beside every old keyword of `sk-design-loop-artifact`

### Data Flow
A request reaches the advisor, the advisor matches the new or the old keyword, the mode returns `/design:board`, and the script prints the new question when it asks.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

N/A: this phase answers an operator request, not a review finding, so no fix surface applies. The surfaces the change touches are named in `spec.md` under Files to Change.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| N/A | N/A | N/A | N/A |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the request and the operator answer. Implementation renames the prose, changes the printed question and adds the keyword. Verification rebuilds the generated routing files, runs the routing check and the one test stage, and lands the work on main.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The printed question and the keyword row | `grep` over `board.cjs` and `board.test.cjs`, and a json read of `mode-registry.json` |
| Integration | The routing baseline, the trigger index and the advisor probe | The rebuild commands and the routing check, which ran on 2027-01-02 |
| Manual | Read the renamed docs against the wording rules | Reading and `grep` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 021 | Internal | Green | The rename waits for the one-view page |
| The one test stage | Internal | Green | It ran green on 2027-01-02 on the final code state |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A routing probe fails after the rename, or a doc is found that the rename made wrong
- **Procedure**: Revert the change in git. The old prose and the old question return with the revert, and no identifier was touched, so nothing else moves.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 021 is closed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | The landing on main and the close of this phase |
<!-- /ANCHOR:phase-deps -->

---

