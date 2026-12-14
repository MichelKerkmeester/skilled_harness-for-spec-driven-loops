---
title: "Implementation Plan: Phase 5: listener-health-and-retention"
description: "Writes listener health beside the lease, widens the status row to four states, restarts listener jobs only on failure, and lets the status retention pass cap agent logs and prune old conversations."
trigger_phrases:
  - "listener health and retention plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: listener-health-and-retention

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+, Rust 2021 for one health line |
| **Framework** | The bots runtime status, installer and retention pass; the bots-tui health state |
| **Storage** | Listener health files, agent logs and conversation files in the state root |
| **Testing** | vitest in the runtime, cargo test in the crate |

### Overview
Each listener writes its last poll result and failure streak beside its lease. Status reads both into one of four states, doctor and the screen flag the bad ones, and listener jobs restart only on a nonzero exit. The existing status retention pass gains two trims: agent logs over a size cap and conversations past a default age.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The 002 merge is in this worktree's base
- [ ] The runtime and crate baselines are recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` and `cargo test --locked` report 0 failed and clippy exits 0
- [ ] The chosen threshold, cap and default are recorded in implementation-summary.md
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Heartbeat file beside a lease, read by status

### Key Components
- **`status.ts`**: Derives the four states from the lease and the health file
- **`status-index.ts`**: The one retention pass, now trimming logs and conversations
- **Job renderers**: Restart listener jobs on failure only

### Data Flow
A listener poll writes its result to the health file; a status read joins lease and health into the row, then runs the retention pass over agent logs and conversations.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes the research's rank 6 and rank 13 findings, so the addendum lists every surface that reads the listener row or the files it trims.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `status.ts` listener row | Reports listener state | update | `npx vitest run --no-coverage tests/status.vitest.ts -t 'listener'` |
| Screen health line | Flags down listeners | update | `cargo test --locked --lib health` |
| `/doctor:bots` | Reports bot and listener problems | update | `npx vitest run --no-coverage tests/command-assets.vitest.ts` |
| Job renderers | Keep listener jobs alive | update | `npx vitest run --no-coverage tests/installer.vitest.ts tests/systemd-backend.vitest.ts` |
| `chat --prune` | Prunes conversations on request | unchanged | Its tests still pass; the pass calls the same function |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records both baselines and the current job renders. Implementation adds the health file, the four-state row, the restart rule, the doctor and screen flags, then the two retention trims. Verification runs both suites and clippy.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | State derivation, log trim, conversation prune | vitest |
| Integration | Rendered plist and unit for a listener job; the health line frame | vitest, cargo test |
| Manual | None needed: fixtures cover every state | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 002 merged | Internal | Yellow until merged | No credential-rejected state to read |
| cargo toolchain and the local registry cache | External | Green | The health line cannot be tested |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A healthy listener shows degraded, or a stopped listener restarts in a loop.
- **Procedure**: Revert the phase merge commit; job renders return to KeepAlive true on the next reinstall.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 001, 002 and 003 merged | Implementation |
| Implementation | Setup's baselines and failing tests | Verification |
| Verification | Implementation | The review item of this phase |
<!-- /ANCHOR:phase-deps -->
