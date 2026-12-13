---
title: "Implementation Plan: Phase 6: github-app-tokens"
description: "Mints one-hour GitHub App installation tokens scoped to one repository and serves them to git through a credential helper."
trigger_phrases:
  - "github app tokens plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: github-app-tokens

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, `node:crypto` for RS256, the Node CLI |
| **Framework** | git's credential helper protocol on stdin and stdout |
| **Storage** | A 0600 token file per run under the state root; the private key in the secret vault |
| **Testing** | vitest with a loopback fake GitHub API and a generated test key pair |

### Overview
`github-app.ts` signs a JWT and exchanges it for an installation token scoped to the run's repository. The token is written to a run-scoped 0600 file, and `bots git-credential get` answers git only for that repository.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The baseline vitest count is recorded in `goal.md`
- [x] The fake API serves the token endpoint

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met
- [x] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0 (the two baseline load timeouts aside, each passing on rerun; see `implementation-summary.md`)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Short-lived brokered credential served through the tool's own helper protocol.

### Key Components
- **`github-app.ts`**: JWT, mint, cache
- **`git-credential.ts`**: Parse the helper request, match host and path, print the answer
- **`fake-github.ts`**: Loopback endpoints for tokens, pulls and refs

### Data Flow
Vault key to JWT to the token endpoint to the run token file to the helper to git.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `bots/config.json` approval digest | Covers the config bytes | covers the new block too | The approval suite prints 0 failed |
| sk-git worktree creation | Creates the bot branch | unchanged | The isolation suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and builds the fake API. Implementation adds signing, minting, the cache, the helper, the config block and the verb. Verification runs the leak check, the refusals and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | JWT claims, scope, cache expiry, refusals, helper matching | vitest |
| Integration | The CLI helper answering a piped git request | vitest spawning the CLI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The operator's GitHub App | External | Operator action OA5 | Only live minting waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A token leaks into a written file, or config validation refuses a valid config.
- **Procedure**: Revert with `git revert <sha>`; bots without a `github` block are untouched.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 007-push-and-pr-step |
<!-- /ANCHOR:phase-deps -->

---
