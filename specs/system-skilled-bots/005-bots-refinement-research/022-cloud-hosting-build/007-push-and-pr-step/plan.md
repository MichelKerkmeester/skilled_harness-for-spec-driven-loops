---
title: "Implementation Plan: Phase 7: push-and-pr-step"
description: "A post-run step that pushes an opted-in bot's branch with the App token and opens or updates one pull request."
trigger_phrases:
  - "push and pr step plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: push-and-pr-step

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, git through `child_process`, the fake GitHub API from 006 |
| **Framework** | The runner's post-run hooks and the delivery message builder |
| **Storage** | The run record's evidence gains the pull request number and URL |
| **Testing** | vitest with a local bare repository as the remote and the loopback fake API |

### Overview
When a run of an opted-in bot ends with new commits on its own branch, `pull-request.ts` mints the token through 006, pushes with the helper for that one command, then creates or updates the pull request. The record and the delivery message carry the link.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 006 is merged
- [ ] The baseline vitest count is recorded in `goal.md`

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A post-run step gated by an opt-in, with all git credential config passed per command.

### Key Components
- **`pull-request.ts`**: Commit check, protected branch check, push, create or update
- **Runner hook**: Calls the step after the executor exits
- **Delivery**: Adds the URL to the message

### Data Flow
Run end to commit check to token mint to `git push` with the helper to the pulls endpoint to the record and the message.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Definition approval digest | Covers BOT.md | covers `deliver` too | The approval suite prints 0 failed |
| sk-git branch naming | Names the bot branch | read, not changed | The isolation suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and the bare-remote fixture. Implementation adds the opt-in, the step, the runner hook and the delivery link. Verification runs the remote URL check, the old-bot check and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Integration | Push and open, update, protected branch, no commits, remote URL unchanged | vitest with a bare remote and the fake API |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 006 merged | Internal | Planned | No token to push with |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An existing bot's run changes, or a push targets a protected branch.
- **Procedure**: Revert with `git revert <sha>`; only opted-in bots run the step.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 006 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 008-vendor-sandbox-delegate |
<!-- /ANCHOR:phase-deps -->

---
