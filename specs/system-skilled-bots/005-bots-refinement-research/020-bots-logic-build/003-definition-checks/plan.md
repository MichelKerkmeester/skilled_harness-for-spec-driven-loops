---
title: "Implementation Plan: Phase 3: definition-checks"
description: "Adds an allowlist to the runtime block parse, a path check to spec_folder, and two checker rules that read the same predicates the queue and dispatch use."
trigger_phrases:
  - "definition checks plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: definition-checks

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and CommonJS on Node 22+ |
| **Framework** | The bots definition parser and bot-check.cjs |
| **Storage** | None |
| **Testing** | vitest with definition and checker fixtures |

### Overview
The parser refuses unknown runtime keys with a hint and unsafe spec_folder values. The checker gains two rules that read the repository config and the specs tree, so the two configurations that run nothing fail before they are installed.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The queue's gitHookTrigger read and dispatch's spec_folder line are located
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Allowlist validation at parse time plus checker rules

### Key Components
- **`parseRuntime`**: Refuses unknown keys with a hint
- **`bot-check.cjs`**: Two rules for configurations that run nothing

### Data Flow
The checker reads each definition through the parser, then checks the trigger against the repository config and the spec_folder against the specs tree, printing one line per refusal.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup locates the queue and dispatch predicates and records the baseline. Implementation writes the fixtures, then the parser and checker refusals and the template comment. Verification runs the whole runtime suite and the recipe gate.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Runtime key allowlist, did-you-mean, spec_folder parse | vitest |
| Integration | The checker over fixture repositories | vitest running bot-check.cjs |
| Manual | None needed | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The repo-config reader | Internal | Green | The git-hook rule cannot read the flag |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A valid shipped recipe fails the checker.
- **Procedure**: Revert the phase merge commit.
<!-- /ANCHOR:rollback -->
