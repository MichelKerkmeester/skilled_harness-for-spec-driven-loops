---
title: "Implementation Plan: Phase 13: spec-kit-and-git-integration"
description: "Writes three ADRs, then carries the goal slice into spec-bound prompts with an opt-in validate postcheck, adds a post-rewrite bots leg, and marks bot commits with a trailer."
trigger_phrases:
  - "spec kit and git integration plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 13: spec-kit-and-git-integration

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+, bash git hooks |
| **Framework** | The bots dispatch, runner and queue; the Skilled git hooks |
| **Storage** | Queued requests in the state root |
| **Testing** | vitest and shell tests in scratch repositories |

### Overview
Dispatch reads the goal slice through the goal hook's packet command, so bots never parse goal.md themselves. The runner can run validate as a postcheck. Post-rewrite gains a leg that supersedes requests for rewritten SHAs, and bot commits carry a trailer sk-git accepts.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The wave 3 merges are in this worktree's base
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed, both leg tests exit 0 and `npm run typecheck` exits 0
- [ ] ADR-001 to ADR-003 are Accepted
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Integration through existing owners' entry points

### Key Components
- **`goal.cjs packet`**: The one reader of a packet goal
- **`post-rewrite`**: Receives the old and new SHA pairs
- **`request-queue.ts`**: Supersedes a request by SHA

### Data Flow
Dispatch asks goal.cjs for the slice and adds it to the prompt; after the run, the postcheck may run validate; on a rewrite, the hook passes SHA pairs to bots, which supersedes queued requests for the old SHAs.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline, reads sk-git's commit rules and writes the three ADRs. Implementation adds the goal slice, the postcheck, the rewrite leg and the trailer, each test-first. Verification runs the whole runtime suite and both leg tests.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Goal slice budget; supersede by SHA | vitest |
| Integration | Amend and rebase in a scratch repository with the hooks installed | bash test scripts |
| Manual | None needed | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| goal.cjs packet | Internal | Green | No goal slice |
| The commit-msg hook | Internal | Green | The trailer is untested |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A spec-bound bot's prompt breaks its budget, or a needed request is superseded.
- **Procedure**: Revert the phase merge commit; the post-rewrite leg is one block and goes with it.
<!-- /ANCHOR:rollback -->
