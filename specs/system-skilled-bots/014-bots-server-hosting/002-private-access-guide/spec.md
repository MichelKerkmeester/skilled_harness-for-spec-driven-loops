---
title: "Feature Specification: Private access guide"
description: "The server guide allows SSH as the one open port and says nothing about reaching the server without an open port or over a poor connection. This phase adds Tailscale and Mosh as optional steps."
trigger_phrases:
  - "private access guide"
  - "private access guide spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Private access guide

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-25 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 9 |
| **Predecessor** | 001-container-disk-warning |
| **Successor** | 003-backup-and-restore |
| **Handoff Criteria** | Both parts are in section 3.12 and the Mosh part states what was tried |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Bots server hosting specification.

**Scope Boundary**: Text in the install guide, plus one check that the terminal app works in Mosh. No code.

**Dependencies**:
- None. This phase can run beside 001.

**Deliverables**:
- An optional Tailscale part in the server guide
- An optional Mosh part with what was seen to work in it
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Our server guide keeps bots closed to the internet but leaves SSH open to one address. An operator with a changing address, or one on a phone or in a train, has no described way in. HolyClaude solves this with Tailscale and Mosh, and we have not one word on either.

### Purpose
An operator opens the terminal app on the server from anywhere, with no port open to the internet and without losing the screen when the connection drops.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i -c 'tailscale|mosh' .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md .skilled/skills/system-skilled-bots/USER-GUIDE.md
(no output, exit 1)

$ mosh --version   (Debian stable package)
mosh 1.4.0 [build mosh 1.4.0]
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add Tailscale as an optional way in: install it, join the private network, close the public SSH port and check it from outside.
- Add Mosh as an optional second step on top of SSH, reachable over the private network only.
- Try the terminal app in Mosh once and write down what works: colours, mouse, buttons and copying.
- Say plainly that Tailscale does not replace the tunnel for WhatsApp and webhooks, which need a public address.

### Out of Scope
- A verb that installs or sets up Tailscale or Mosh - a guide step does it, and no bot needs either
- Tailscale Funnel and Serve - Funnel makes a port public, and nothing of bots needs Serve
- Answering for a Tailscale account - the operator makes it and accepts its terms

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | Two optional parts in section 3.12 |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | One line that points there from the terminal app section |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The Tailscale part ends with a check that the public SSH port is closed | The guide names the command to run from another network and what it must print |
| REQ-002 | The guide keeps the rule of no inbound port for bots | The part says to keep every bots port on 127.0.0.1, and `host:loopback` still fails for a port on the Tailscale address |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The Mosh part states what was seen in the terminal app, the UDP ports it needs, that these are open on the private network only and the UTF-8 locale the server needs | `scratch/mosh-check.md` holds the version, the colours, the mouse and the copy result, and the guide names ports and locale |
| REQ-004 | Steps that need a rented server or an account carry the words `Documented, not run here` until phase 008 runs them | `rg -n 'not run here'` on the guide prints the line |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A reader can follow the part from a fresh server to the open terminal app without another page.
- **SC-002**: The terminal app was used in Mosh and its limits stand in the guide.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Closing public SSH before the private way works locks the operator out | High | The steps open a second session over Tailscale first and name the provider's console as the way back |
| Dependency | Mosh passes mouse clicks and full colours through | The buttons do not work in it | The guide says so, and the keys still do everything |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
