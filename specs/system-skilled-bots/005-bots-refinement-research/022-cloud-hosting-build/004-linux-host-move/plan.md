---
title: "Implementation Plan: Phase 4: linux-host-move"
description: "Runs bots unchanged on one Linux VM: chat delivery off macOS, an intake tunnel job, a host check and the hosting runbook."
trigger_phrases:
  - "linux host move plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: linux-host-move

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, the Node CLI, systemd and launchd renderers, Markdown |
| **Framework** | The installer's job seams, the setup walk and the delivery sender table |
| **Storage** | The state root on the VM's own disk, never synced |
| **Testing** | vitest with a platform stub, fake `systemctl` and `loginctl`, golden units; the existing CI job runs `systemd-analyze verify` on the goldens |

### Overview
Delivery picks its sender by platform before it picks by target, so a desktop target off macOS becomes the linked chat. The installer gains a `tunnel:intake` job beside `tunnel:whatsapp`. The setup walk gains a `host` group that checks what the runbook asks the operator to do.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 002 and 003 are merged
- [ ] The baseline vitest count is recorded in `goal.md`

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0
- [ ] The runbook names every operator step with its check
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Platform resolution at the existing seams; one new job kind; one new check group.

### Key Components
- **Delivery resolver**: darwin keeps osascript; other platforms map desktop to the linked chat or local-only
- **`tunnel:intake`**: A kept-alive cloudflared job pointed at the intake port
- **`host` check group**: Linger, local state root, loopback binds, unit env, executor probes

### Data Flow
Run result to delivery resolver to chat sender or local-only. GitHub webhook to named tunnel to cloudflared on the VM to intake on loopback.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `tunnel:whatsapp` job | The existing tunnel job | unchanged | Its golden units still match |
| CI `bots-systemd` job | Verifies every golden unit | picks up the new golden by glob | The job runs on the merged branch |
| `/bots:schedule` command doc | Names the job kinds | gains `tunnel:intake` | `rg -n 'tunnel:intake' .skilled/commands/bots/` prints at least one line |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline. Implementation adds the delivery resolver, the intake tunnel job with its golden units, the host check group and the runbook. Verification runs the linux-stub and darwin-stub cases, the systemd suite and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Delivery resolution per platform; host check items | vitest with stubs |
| Golden | Rendered `tunnel:intake` units | vitest comparing to fixtures |
| CI | systemd parses every golden | `systemd-analyze verify` in the existing job |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 002 and 003 merged | Internal | Planned | The host check lacks its probe and metered-key items |
| A real VM | External | Operator actions OA1, OA2 | Only the soak waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A darwin delivery or an existing golden changes.
- **Procedure**: Revert with `git revert <sha>`; the job kind is additive.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 002 and 003 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 005-host-deploy-routine |
<!-- /ANCHOR:phase-deps -->

---
