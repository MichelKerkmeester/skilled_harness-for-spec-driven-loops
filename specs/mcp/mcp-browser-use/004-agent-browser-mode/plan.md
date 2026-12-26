---
title: "Implementation Plan: Agent browser mode"
description: "Trial first, then the packet of the mode, the wiring of the hub, one updater for both browsers and the job on this Mac."
trigger_phrases:
  - "agent browser mode plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Agent browser mode

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown and JSON for the skill, Bash 3.2 for the scripts |
| **Framework** | The parent hub `mcp-browser-use` with its two routing stages |
| **Storage** | `~/.local/share/` for the record and log of each updater job |
| **Testing** | Routing requests, the hub checker, trials in throwaway copies of an install |

### Overview
`agent-browser` 0.45.1 is a program on npm with the Apache 2.0 license, one package per platform and an attestation of its build. Its own guide for agents is 20,439 bytes, so the skill holds a shorter one of its own and points at `agent-browser skills get core` for the rest. The mode copies the shape of the Bladebro packet.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator set the order and asked for the updates

### Definition of Done
- [ ] All acceptance criteria met
- [ ] A second model found no P0 and no P1 in the scripts
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One hub, four modes. Each mode is a packet, and the hub only picks.

### Key Components
- **The packet**: `SKILL.md` below 16 KB, so a bot can load it whole, with references for commands, for work by eye and hand and for install
- **The routing**: registry entry, signals and place in the order, files per intent, words in the metadata of the hub, all of class `metadata`
- **The updater**: the part that stages, swaps, goes back and runs the job is shared. Each browser adds its package, its proof of origin and its test on a local page
- **The start script**: every start without a window and with the sandbox of Chromium on

### Data Flow
A request scores in `hub-router.json`, the registry names the packet and `ROUTER.md` names the files. When a browser is missing, the mode hands the request to the next in the order and says so.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup tries `agent-browser` in a throwaway folder on this Mac. Implementation writes the packet, wires the hub and makes the updater serve both. Verification replays the routing, runs all trials and installs the program and its job.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Routing | One request per mode, one general, one near miss, both stages | `compiled-route.cjs`, `skill_advisor.py` |
| Hub | Registry, signals, order and generated files | `parent-skill-check.cjs` with the path of this hub |
| Trial | All update cases for both browsers | The trial script of phase 011 with the browser as an argument |
| Window watch | Windows and front app during each run | The `win.swift` of phase 011 |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| npm registry | External | Green | No install and no update |
| Chrome on this Mac | Internal | Green | No browser to drive |
| Bladebro updater of `014-bots-server-hosting`, phase 011 | Internal | Yellow | The updater part waits, the skill does not |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The mode takes requests it should not, or a version misbehaves
- **Procedure**: `git revert` takes back the skill and the order. The `rollback` command of the updater brings the previous version back, `remove-job` stops the job and `npm uninstall -g agent-browser` removes the program
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup, and phase 011 for the updater | Verification |
| Verification | Implementation | The skill part of the browser for bots |
<!-- /ANCHOR:phase-deps -->
