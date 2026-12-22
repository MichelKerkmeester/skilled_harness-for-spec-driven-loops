---
title: "Implementation Plan: Phase 2: headless-executor-logins"
description: "Keychain-free executor logins: a round-trip probe per executor kind, a metered-key guard at install and dispatch, and amended auth policy text."
trigger_phrases:
  - "headless executor logins plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: headless-executor-logins

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime under `runtime/lib`, the Node CLI, Markdown skill docs |
| **Framework** | The setup walk in `lib/setup-steps.ts` and the installer's render seams |
| **Storage** | The bots secret vault under the state root for tokens; nothing new on disk |
| **Testing** | vitest in `$R` with fake executor binaries first on PATH and HOME set to an empty temp directory |

### Overview
The probe sends one fixed prompt through the real dispatch path for each executor kind a bot uses and passes only on the fixed answer word, so a status command can never stand in for a login. The installer refuses a metered key in a rendered unit unless the install says `--metered`, and bots dispatch refuses a metered Vibe key off macOS unless the bot opts in.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The baseline vitest count is recorded in `goal.md`. Evidence: goal log row `Baseline`.
- [x] T002 has read how a vault secret reaches a dispatch. Evidence: goal log row `Token location`.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
- [x] The policy text and install guide name each login path. Evidence: `INSTALL-GUIDE.md` lines 451 to 454 name each login path.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A probe step in the existing setup walk plus two refusals at the existing render and dispatch seams.

### Key Components
- **`executor-login` step**: For each executor kind in use, dispatch one fixed prompt with a 60 s bound and compare the answer word
- **`metered-key-in-unit`**: An installer refusal before any unit file is written
- **`vibe-metered-key`**: A bots dispatch guard keyed on the platform and the bot's opt-in

### Data Flow
bots/config.json executor kinds to the probe step to dispatch with the vault-sourced credential to the executor child to the answer word compared. Install: job env to the metered-key check to render or refuse.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `executor-audit.ts` allowlist | Filters child env for deep-loop and bots | unchanged | `(cd $D && npx vitest run --no-coverage)` prints 0 failed |
| `/bots:schedule` command doc | Names `schedule install` options | gains `--metered` | `rg -n -- '--metered' .skilled/commands/bots/` prints at least one line |
| Installed jobs on the laptop | Hold whatever env the operator gave them | unchanged until reinstalled | The installer suite passes for a job with no metered key |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and reads how a vault secret reaches a dispatch. Implementation adds the probe step, the two refusals, `--metered` and the docs. Verification runs the new and changed test files, both suites and the diff checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Probe pass, fail, status-only fake and timeout; Vibe guard on a linux stub; metered-key refusal | vitest |
| Integration | The setup walk end to end with fake executors and an empty HOME | vitest spawning the CLI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 and the runtime's dependencies | Internal | Green | No test can run |
| Real tokens on the VM | External | Operator action OA3 | Only the live probe waits; the build does not |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A probe or refusal blocks a working laptop setup.
- **Procedure**: Revert the phase commit with `git revert <sha>`; the refusals add causes and remove no behaviour.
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
| Verification | Implementation | 003-run-cost-capture |
<!-- /ANCHOR:phase-deps -->

---
