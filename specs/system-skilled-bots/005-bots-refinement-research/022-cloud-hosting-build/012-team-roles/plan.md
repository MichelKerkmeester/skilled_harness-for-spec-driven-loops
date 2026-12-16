---
title: "Implementation Plan: Phase 12: team-roles"
description: "Per-bot owners, per-kind approvers, an actor on definition approvals and per-owner credentials, off until a second approver exists."
trigger_phrases:
  - "team roles plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: team-roles

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime |
| **Framework** | The roster in `channel-link.ts`, the answer seam, the approval writer and the vault |
| **Storage** | Roster schema 2 and owner vault namespaces under the state root |
| **Testing** | vitest with fixture rosters of schema 1 and 2 |

### Overview
The roster gains an optional schema 2. The answer path asks the roster for the action kind's approvers; schema 1 answers as today. Every approval writer records the actor, and dispatch reads credentials from the bot owner's namespace.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] 002 and 009 are merged (their runtime code is present in this worktree and the approval-narrowing suite passed in the worker run)
- [x] The baseline vitest count is recorded in `goal.md` (named required files: 121 passed)

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met
- [x] Worker-scoped gate: the six named required files report 132 passed, 0 failed, and typecheck exits 0; whole-suite run deferred to the coordinator merge gate per worker ban
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A versioned roster whose old version is the permissive default.

### Key Components
- **Roster schema 2**: Owner and per-kind approvers
- **Per-kind check**: In the answer path
- **Actor field**: On every approval
- **Owner namespaces**: In the vault

### Data Flow
Answer to roster lookup by kind to accept or refuse. Install, enable or manual run to approval with actor. Dispatch to owner namespace to credentials.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `bots channel` roster commands | Edit the roster | gain per-kind flags | The channel-link suite prints 0 failed |
| 009 ungated kinds | Bind approvals to arguments | unchanged; roles decide who may answer | The approval-narrowing suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the schema, the check, the actor and the namespaces. Verification runs the schema 1 regression and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Per-kind check, schema 1 default, actor, owner keys, torn roster | vitest |
| Regression | Existing roster, approval and answer suites | vitest |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 002 and 009 merged | Internal | Planned | No shared-host key policy, no ungated kinds |
| A second approver | External | Operator action OA9 | Roles stay unused |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A schema 1 roster behaves differently.
- **Procedure**: Revert with `git revert <sha>`; schema 1 is the default.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 002 and 009 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 013-shared-state-lease |
<!-- /ANCHOR:phase-deps -->

---
