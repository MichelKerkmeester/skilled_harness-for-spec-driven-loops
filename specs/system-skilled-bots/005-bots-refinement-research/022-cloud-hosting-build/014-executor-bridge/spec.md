---
title: "Feature Specification: Phase 14: executor-bridge"
description: "Even with a shared lease, a run starts only on the machine that fired it, so the Mac with its logged-in executors cannot take work from the VM. This phase lets a registered machine claim ready runs over an outbound connection and run them locally, fenced by the lease."
trigger_phrases:
  - "executor bridge"
  - "phase 14 executor bridge"
  - "bots executor bridge"
  - "registered executor long poll"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: executor-bridge

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 14 of 15 |
| **Predecessor** | 013-shared-state-lease |
| **Successor** | 015-own-run-sandboxes |
| **Handoff Criteria** | A second simulated machine registered with the state service claims a ready run over an outbound connection, runs it with a fake executor and reports the record back under its fence token |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 11 (the registered executor half) of the cloud hosting research (wave 4, effort L (3 to 6 weeks for rank 11 as a whole), risk High).

**Scope Boundary**: Registering a machine as an executor of the shared state service and running claimed work there. Built default-off: the research starts this recommendation only on a named trigger, so the build ships switched off and the operator's decision (see the parent spec's operator actions) is what turns it on.

**Dependencies**:
- 013-shared-state-lease
- Registering the real Mac is operator action OA12

**Deliverables**:
- `bots bridge register` with a one-time pairing token from the service
- `bots bridge run`, an outbound long-poll that claims ready runs and executes them with local executors
- The run record reported back under the claim's fence token
- A kept-alive `bridge` job
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Shared leases let two hosts agree who runs a bot, but a run still starts only on the machine whose schedule fired it. The Mac, with its own logged-in executors and repositories, cannot take ready work from the VM, and it opens no inbound port for the VM to call.

### Purpose
A registered machine pulls ready runs from the shared state service over an outbound connection, runs them with its local executors and reports each record back under the claim's fence token.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c -e 'bridge' -e 'registered executor' .skilled/skills/system-skilled-bots/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `bots bridge register <service-url>`, which trades a one-time pairing token printed by the service for a per-machine bearer token stored in the vault.
- Add `bots bridge run`, an outbound long-poll that claims one ready run at a time with a fenced lease, executes it through the existing dispatch, and reports the record back.
- Add ready-run queues to the state service: a fire on the VM in shared mode for a bot marked `runOn: any` becomes claimable instead of running locally.
- Add a kept-alive `bridge` job for launchd and systemd with golden units.

### Out of Scope
- Registering the real Mac - operator action OA12.
- Inbound connections to the bridge - it only calls out.
- Any bypass or skip-permission mode for any executor - the operator ruled them out for every executor.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/bridge.ts | Create | Register, poll, claim, run, report |
| .skilled/skills/system-skilled-bots/runtime/state-service/server.ts | Modify | Pairing, ready queue and claim |
| .skilled/bin/bots.cjs | Modify | The `bridge` verb |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Modify | The `bridge` job |
| .skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts | Create | Pair, claim, run, report, fence, lost bridge |
| .skilled/skills/system-skilled-bots/runtime/tests/fixtures/systemd/ | Create | Golden bridge units |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | Registering a machine |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A pairing token printed by the service registers a simulated second machine once; a reused pairing token is refused. |
| REQ-002 | A fire in shared mode for a `runOn: any` bot becomes a ready run, the bridge claims it, runs it with a fake executor and the service holds its record. |
| REQ-003 | A bridge that stops renewing loses its claim after the lease term, the run becomes claimable again, and the lost bridge's late report is refused `lease-fenced`. |
| REQ-004 | Bots without `runOn: any`, and every host in local mode, run exactly as before. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The `bridge` job renders golden launchd and systemd units. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A ready run is executed by exactly one machine, and a lost bridge's late report is fenced.
- **SC-002**: Ordinary bots are unchanged.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 013's service and a reason to bridge (OA9, OA12) | Nothing to claim | Built default-off: the research starts this recommendation only on a named trigger, so the build ships switched off and the operator's decision (see the parent spec's operator actions) is what turns it on. |
| Risk | A run executes with the wrong machine's credentials | High | The bridge runs only bots whose `runOn` names `any` or its machine, and 012's owner namespaces apply |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A ready run is claimed within 5 s of becoming ready with the default poll.

### Security
- **NFR-S01**: The bridge opens only outbound connections and authenticates with its own token.

### Reliability
- **NFR-R01**: A bridge crash mid-run leaves the run claimable after the lease term.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No ready runs: the poll returns empty and waits.
- Maximum input: Many ready runs: the bridge claims one at a time.
- Failure path: The service is unreachable: the bridge backs off and retries, claiming nothing.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 13/25 | About 650 LOC over 7 files |
| Risk | 15/25 | Remote execution and credentials on a second machine |
| Research | 6/20 | Bridge pattern from OpenMA |
| **Total** | **34/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should the bridge run more than one claimed run at once? Not in this phase: one at a time, matching one active run per bot.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
