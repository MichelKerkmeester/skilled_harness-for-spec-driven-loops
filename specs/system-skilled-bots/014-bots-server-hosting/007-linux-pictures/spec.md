---
title: "Feature Specification: Factory pictures on Linux"
description: "The software factory photographs pages on macOS only, because its lock is a macOS tool. This phase gives Linux a lock that is as tight, and the same pictures step."
trigger_phrases:
  - "linux pictures"
  - "linux pictures spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Factory pictures on Linux

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 9 |
| **Predecessor** | 006-upgrade-and-rollback-test |
| **Successor** | 008-ovh-server-test |
| **Handoff Criteria** | The capture suite passes on Linux with nothing skipped for macOS, and two captures of one commit are equal |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the Bots server hosting specification.

**Scope Boundary**: The capture step of the factory. The comparison, the settings and the rest of the factory stay as they are.

**Dependencies**:
- None on a Linux server
- Phase 005, for the run in the image and its container settings

**Deliverables**:
- The capture step on Linux with its own lock and self-test
- A clear refusal on a host that cannot lock
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The factory builds and opens the code of a branch, so that code runs under a lock that keeps it from files and network. The lock is `sandbox-exec`, which only macOS has. On a Linux server, where the factory should run all day, the capture step refuses and no design check happens.

### Purpose
A factory on a Linux server checks designs as on a Mac, with a lock that is at least as tight.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'needs macOS' .skilled/skills/system-skilled-bots/runtime/factory/capture.ts
149:  if (process.platform !== 'darwin') return 'a capture needs macOS, because its confinement is sandbox-exec';

$ bubblewrap 0.12.0 and Chromium 156 in a container, no call filter, open /proc
browser with its own sandbox:   <p>hello</p>
network from inside:            bash: connect: Network is unreachable
home folder from inside:        not there
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a Linux lock with `bubblewrap`: only the capture folder, the system folders to read and a network of its own with nothing in it.
- Run the preview and the browser in that one closed network, since they must reach each other and nothing else.
- Keep Chromium's own sandbox on inside the lock, which macOS does not allow.
- Give the self-test its Linux targets, so a capture still proves the lock before it runs any code of a branch.
- Refuse with the exact missing piece when the host does not allow such a lock.
- Add Chromium, `bubblewrap`, fixed fonts and enough shared memory to the image of phase 005.

### Out of Scope
- Pictures that are equal between macOS and Linux - fonts are drawn differently. A comparison uses pictures of one system
- A live factory run - it waits for the operator
- A weaker lock as a fallback - the code of a branch never runs free
- Turning on the `seatbelt` setting on Linux - that is about bots that write, and a question of its own

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/factory/capture.ts` | Modify | Use the lock of the host and drop the macOS stop |
| `.skilled/skills/system-skilled-bots/runtime/factory/capture-lock-linux.ts` | Create | The `bubblewrap` lock, the process list and the clean-up on Linux |
| `.skilled/skills/system-skilled-bots/runtime/factory/host-check.ts` | Modify | Name the missing piece on Linux |
| `.skilled/skills/system-skilled-bots/runtime/tests/factory-capture.vitest.ts` | Modify | Run on both systems |
| `.github/workflows/bots-runtime.yml` | Modify | Install the browser and the lock for the Linux job |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Section 15: Linux and what it needs |
| `.skilled/skills/system-skilled-bots/docker/Dockerfile, .skilled/skills/system-skilled-bots/docker/compose.yaml` | Modify | Browser, lock, fonts and shared memory |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | On Linux the code of a branch cannot read the home folder, the bot data or another project, cannot write outside its folder and cannot reach any network |
| REQ-002 | The self-test finds each planted opening on Linux, one by one |
| REQ-003 | A host that does not allow the lock is refused with the reason. No capture runs without it |
| REQ-004 | Two captures of one commit on Linux give equal pictures and values |
| REQ-005 | No process of a capture is left after it ends, fails or is stopped |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | Nothing changes on macOS: the suite there gives the same result as before |
| REQ-007 | The capture works in the image of phase 005 with its container settings, or the README says that it does not |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The capture suite passes on Linux with no case skipped for macOS.
- **SC-002**: A planted page that tries files, network and other processes gets nothing.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Servers can forbid the lock to normal users, as Ubuntu does through AppArmor, and so can the Linux machines of GitHub | High | The check says which setting stops it. The trial covers a real Ubuntu LTS and the CI job prepares its machine first |
| Risk | The preview and the browser are now in a network that our own process cannot enter | Med | A small helper starts inside, and the browser speaks through its pipe as it does today |
| Risk | On Linux a closed file looks like a missing one, so the self-test could mistake a typing error for a wall | High | Each target is first proven to exist outside, then tried inside |
| Dependency | `bubblewrap`, Chromium and fonts on the host | No capture | The host check names the packages |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A page with no visible content is refused as today.
- Maximum input: A page higher than 16,384 pixels is refused as today.
- Failure path: A browser that ends early gives `capture-failed` with its last words.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which fonts are the base for designs made on a Mac? Proposed: install the fonts of the project in the image and refuse a page that falls back to another font. T002 checks what the capture already sees.
<!-- /ANCHOR:questions -->
