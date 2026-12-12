---
title: "Implementation Plan: Phase 5: host-deploy-routine"
description: "A host role under the state root and a redeploy command that reinstalls exactly the bots whose approved bytes or skill pins drifted."
trigger_phrases:
  - "host deploy routine plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: host-deploy-routine

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime and the Node CLI |
| **Framework** | The CLI's `VERB_SPECS`, the installer, approval and skill pin modules |
| **Storage** | One host file under the state root, mode 0600, written atomically |
| **Testing** | vitest with the runner support world and a fake clock |

### Overview
`host-deploy.ts` reads each installed bot's approval and pins, compares them with the checkout and returns the drifted set; redeploy runs the installer for each. The drain and the scheduled-fire path read the host file first and refuse on standby.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 004 is merged
- [ ] The baseline vitest count is recorded in `goal.md`

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Read-compare-reinstall over existing approval data; one role gate at the fire path.

### Key Components
- **`host-deploy.ts`**: Drift listing and reinstall
- **Host file**: `{ name, role }` under the state root
- **Standby gate**: In the drain and scheduled-fire path, before any lease

### Data Flow
Checkout bytes and skill bodies compared with approval and pins to the drifted list to the installer per bot. Scheduled fire to host file read to refuse on standby or continue.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `bots install` and `bots enable` | Write approvals today | unchanged; redeploy calls the same path | The installer suite prints 0 failed |
| `/bots:status` command | Shows bot state | unchanged in this phase | The command-assets test prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the host file, the verb, the drift listing, the reinstall and the standby gate, then the docs. Verification runs the new tests, the drift test and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Drift listing, reinstall, standby gate, no host file default | vitest |
| Integration | The CLI verb against a fixture world | vitest spawning the CLI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 004 merged | Internal | Planned | The runbook has no host section to extend |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A clean bot is reinstalled, or an active host refuses a fire.
- **Procedure**: Revert with `git revert <sha>`; with no host file every host is active.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 004 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 006-github-app-tokens |
<!-- /ANCHOR:phase-deps -->

---
