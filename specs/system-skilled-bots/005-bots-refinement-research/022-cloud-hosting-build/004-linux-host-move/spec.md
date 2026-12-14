---
title: "Feature Specification: Phase 4: linux-host-move"
description: "The systemd path is built but never run live, desktop delivery calls osascript and fails off macOS, and GitHub events cannot reach intake on a VM with no inbound ports. This phase makes bots run unchanged on one always-on Linux VM: chat delivery, an intake tunnel job and a host readiness check."
trigger_phrases:
  - "linux host move"
  - "phase 4 linux host move"
  - "bots linux vm host"
  - "intake tunnel job"
  - "desktop delivery linux"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: linux-host-move

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 15 |
| **Predecessor** | 003-run-cost-capture |
| **Successor** | 005-host-deploy-routine |
| **Handoff Criteria** | On a linux platform stub, desktop delivery resolves to chat, `tunnel:intake` renders a golden unit, and the host check names each missing host step |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation ranks 1 and 4 of the cloud hosting research (wave 1, effort S each, about one week together, risk Medium).

**Scope Boundary**: What bots needs to run unchanged on one Linux VM: delivery off macOS, an intake tunnel job, a host readiness check and the hosting runbook. No VM is bought or touched.

**Dependencies**:
- 002-headless-executor-logins (the host check reuses its probe and metered-key check)
- 003-run-cost-capture (metered spend must be visible before the move)
- The live soak and reboot drill wait for operator actions OA1, OA2 and OA7

**Deliverables**:
- Desktop delivery resolved to the linked chat off macOS, or to local-only with a notice
- A `tunnel:intake` kept-alive job for launchd and systemd with golden units
- A host readiness check in the setup walk
- A "Hosting on one Linux VM" runbook with the soak, the reboot drill and the Mac fallback
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Bots runs only on one laptop. The systemd backend is built and CI-tested with a fake `systemctl` but has never run live, the default desktop delivery is built on `osascript` and fails with `osascript not found` off macOS, and only WhatsApp has a tunnel job, so intake on `127.0.0.1:47800` cannot receive GitHub events on a VM that opens zero inbound ports. Nothing tells an operator whether a host is ready: linger on, state root on local disk, loopback-only listeners and no unchosen metered key.

### Purpose
Bots runs unchanged on one always-on Linux VM, with chat delivery where desktop means nothing, GitHub events reaching intake through the named tunnel, and a host check that names every missing step.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'desktop: desktopSender' .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts
294:export const DEFAULT_SENDERS: Readonly<DeliverySenders> = Object.freeze({ desktop: desktopSender });
$ rg -c 'tunnel:intake' .skilled/skills/system-skilled-bots/runtime/lib/installer.ts
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Resolve a `desktop` delivery target off macOS to the bot's linked chat, or to `local-only` with the evidence `desktop unavailable on linux` when no chat is linked; macOS keeps `osascript`.
- Add a `tunnel:intake` kept-alive job, named tunnel by default and `own` for a TLS reverse proxy, rendered for launchd and systemd with golden units.
- Add a `host` group to the setup walk: linger (`loginctl show-user` reports `Linger=yes`), state root on a local filesystem, loopback binds for intake and WhatsApp, no unchosen metered key, and the 002 executor probes.
- Write the "Hosting on one Linux VM" runbook: zero inbound ports, an encrypted disk, the 7-day soak, the reboot drill, and the Mac-at-console fallback with its power-cut and FileVault caveat.

### Out of Scope
- Renting, configuring or soaking the VM - operator actions OA1, OA2 and OA7.
- The deploy routine and one active host per bot - phase 005.
- Telegram webhooks - eliminated; Telegram keeps long-polling.
- Any bypass or skip-permission mode for any executor - the operator ruled them out for every executor.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts | Modify | Desktop target resolution off macOS |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Modify | The `tunnel:intake` job kind |
| .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts | Modify | Render the intake tunnel unit |
| .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts | Modify | Render the intake tunnel plist |
| .skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts | Modify | The `host` check group |
| .skilled/skills/system-skilled-bots/runtime/tests/delivery.vitest.ts | Modify | Linux stub cases |
| .skilled/skills/system-skilled-bots/runtime/tests/systemd-backend.vitest.ts | Modify | The new golden unit |
| .skilled/skills/system-skilled-bots/runtime/tests/fixtures/systemd/ | Create | Golden `tunnel:intake` service |
| .skilled/skills/system-skilled-bots/runtime/tests/host-check.vitest.ts | Create | Host check with fake loginctl and filesystem probes |
| .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md | Modify | The Linux VM runbook |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With the platform stubbed to linux and a linked chat, a run delivering to `desktop` sends through the chat sender and the record names the chat; with no link it records `local-only` with evidence `desktop unavailable on linux`. |
| REQ-002 | `bots schedule install tunnel:intake` renders a systemd service that runs cloudflared for the named tunnel to `127.0.0.1:<intake port>`, matching a golden file. |
| REQ-003 | The host check reports linger, local state root, loopback binds and unit environment each as pass or fail with a fix line, and any failure makes `bots setup --check` exit nonzero. |
| REQ-004 | macOS behaviour is unchanged: with the platform stubbed to darwin, desktop delivery still calls the osascript sender. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The install guide has a Linux VM section with the soak exit (7 days, every scheduled bot fires once on the VM and zero times on the laptop), the reboot drill and the Mac fallback. |
| REQ-006 | The new golden unit is parsed by the CI job's `systemd-analyze verify` step, which picks it up by glob. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every delivery, installer and host-check test passes on a linux platform stub with no real systemd, loginctl or osascript.
- **SC-002**: The runbook lets an operator take a fresh VM to a passing host check without reading code.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | A real Linux VM for the soak (open question 3) | Rank 1 stays "S" only if the systemd path works live | The golden units and the CI `systemd-analyze` job cover the render; the 7-day soak and reboot drill are operator checks after OA1 and OA2 |
| Risk | Keys on a rented host | Med | Encrypted disk and zero inbound ports in the runbook; vault files at 0600; the host check fails on a non-loopback bind |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The host check finishes in under 5 s with fakes, excluding the executor probes, which keep their own 60 s bound.

### Security
- **NFR-S01**: Every listener the check finds bound outside loopback fails the check; the tunnel is the only public side.

### Reliability
- **NFR-R01**: A missed calendar fire still catches up once at boot: the golden timers keep `Persistent=true`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No linked chat on linux: desktop delivery records `local-only` with its evidence, not a failure.
- Maximum input: Intake on a non-default port through `--port`: the tunnel targets that port.
- Failure path: cloudflared missing: the install is refused at the existing `tool:cloudflared` step.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | About 550 LOC over 10 files |
| Risk | 12/25 | Delivery semantics and a new job kind; macOS must stay unchanged |
| Research | 6/20 | The live systemd behaviour is known only from CI |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does the systemd path work end to end on a real VM (open question 3)? UNKNOWN until OA1 and OA2 and the 7-day soak; this phase leaves the render covered by goldens and CI.
- Mac variant only: does the console login return after a power cut with FileVault on? UNKNOWN; the runbook names it as the fallback's main risk and the reboot drill that would settle it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
