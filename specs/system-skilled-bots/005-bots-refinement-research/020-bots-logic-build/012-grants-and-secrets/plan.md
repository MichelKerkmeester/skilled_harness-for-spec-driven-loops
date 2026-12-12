---
title: "Implementation Plan: Phase 12: grants-and-secrets"
description: "Writes three ADRs, then adds grant targets and history, encoded secret matching with a written same-user model, and a stranger reply cooldown."
trigger_phrases:
  - "grants and secrets plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: grants-and-secrets

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and CommonJS on Node 22+ |
| **Framework** | The bots approvals, secrets and channel approval modules |
| **Storage** | Grant files and a new history file in the state root; the OS keychain |
| **Testing** | vitest |

### Overview
Grants gain an optional target checked beside 001's warning guard, and every grant change appends to a history file. The secret matcher builds encoded forms of each stored value. Channel approval counts refusals per actor and replies once per cooldown.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The wave 3 merges are in this worktree's base
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] ADR-001 to ADR-003 are Accepted
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Narrowing checks with an append-only audit trail

### Key Components
- **`state-root.ts` grants**: Store the target; append history
- **`secret-matcher.ts`**: Matches raw and encoded values
- **`channel-approval.ts`**: Counts and rate-limits refusals

### Data Flow
An answer with a target writes the grant and a history line; the runner checks the action's target before the grant answers; output passes the matcher with encoded forms; a stranger's message increments the count and replies only outside the cooldown.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase changes approval and secret handling, so the addendum lists every surface that reads a grant or a stored value.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Runner grant check | Decides whether a grant answers | update | `npx vitest run --no-coverage tests/runner.vitest.ts -t 'grant'` |
| `bots grants list` and `revoke` | Show and end grants | update | `npx vitest run --no-coverage tests/cli-logic.vitest.ts -t 'grants'` |
| Screen grant revoke (phase 014) | Calls bots grants revoke | not a consumer yet | Phase 014 reads the same verb |
| Delivery and run output | Pass through the matcher | update | `npx vitest run --no-coverage tests/secret-matcher.vitest.ts` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and writes the three ADRs. Implementation adds the grant target and history, the encoded matcher and the secrets page, and the cooldown, each test-first. Verification runs the whole runtime suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Target match, encoded variants, cooldown | vitest |
| Integration | answer --scope always with a target, then a run | vitest with the CLI |
| Manual | Sandbox read and network probe, operator only | A live executor on the GPT provider |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The wave 3 merges | Internal | Yellow until merged | The warning guard is missing |
| OS keychain | External | Green on macOS, varies on Linux | Falls back to the file vault |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A valid grant stops answering, or the matcher blocks normal output.
- **Procedure**: Revert the phase merge commit; the history file can stay, as nothing reads it then.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 007, 008, 009 and 010 merged | Implementation |
| Implementation | Setup's baselines and failing tests | Verification |
| Verification | Implementation | The review item of this phase |
<!-- /ANCHOR:phase-deps -->
