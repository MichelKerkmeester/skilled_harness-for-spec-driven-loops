---
title: "Feature Specification: Phase 6: research-pi-chat-ux-parity"
description: "Research and mockups that show how the chat of the bots terminal app can look and work like Pi, with a fork of its question plugin."
trigger_phrases:
  - "research pi chat ux parity"
  - "phase 6 research pi chat ux parity"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: research-pi-chat-ux-parity

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/820-pi-chat-ux-parity` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 6 |
| **Predecessor** | 005-live-command-output |
| **Successor** | 007-safe-answers-and-small-fixes |
| **Handoff Criteria** | The operator judged the pictures and answered the choices in `research/research.md` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the Pi-Bolt design for the bots terminal app.

**Scope Boundary**: Research and mockups. The shipped app does not change.

**Dependencies**:
- Phases 001 to 005, which this phase judges.
- Pi 1.11.0 and its two plugins on this computer, read only.

**Deliverables**:
- `research/research.md` with the gaps, the design and the build phases.
- `pictures/` with the app today, the real Pi and the mock.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The operator says the chat of `bots-ui` must look like Pi and work exactly like it. Phases 002 to 005 changed the steps inside the chat and the page still reads as a dashboard.

### Purpose
The operator can see what a Pi-like chat would look like in our app and decide what to build.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'RULED_SIDEBAR_(MIN|MAX|FROM): u16' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs
34:pub const RULED_SIDEBAR_FROM: u16 = 60;
47:pub const RULED_SIDEBAR_MIN: u16 = 25;
51:pub const RULED_SIDEBAR_MAX: u16 = 40;
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run ten research iterations over Pi, its two plugins, our app and the terminal libraries.
- Check the claims in the source and let GPT 6.3 Astra review them.
- Draw the new chat with real terminal code in a throwaway copy of the crate and take pictures.
- Show the same content in our app today, in Pi and in the mock.

### Out of Scope
- A change to the shipped app - the operator decides first.
- Runtime work for several questions or for steering - it belongs to the build phases.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `research/` | Create | Ten iterations, Astra's analysis and the synthesis |
| `pictures/` | Create | Pictures and `index.md` |
| `scratch/pi-chat-mock/` | Create | Source of the mock |
| `scratch/harness/` | Create | Scripts that made the pictures |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Ten iterations complete | Ten files `research/lineages/vibe-*/iterations/iteration-*.md` exist and each state row says `complete` |
| REQ-002 | The synthesis ranks the gaps and marks each claim as checked or not | `rg -c '\[C\]' research/research.md` prints a number above 20 |
| REQ-003 | The mock draws every asked scene in a terminal | `pictures/mock` holds the scenes at 120 and at 80 columns |
| REQ-004 | The shipped app stays unchanged | `git status --short .skilled` prints nothing |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-005 | The same content stands side by side as today, Pi and mock | `pictures/compare` holds the sheets |
| REQ-006 | Opus at medium improves the mock and a fresh Opus run reviews the result | A review file in `research/` with no open P0 or P1 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `ls pictures/compare | wc -l` prints 13 sheets.
- **SC-002**: `research/research.md` names the gaps in order, the design, the build phases and the choices for the operator.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The Codex account for Astra | Its limit stopped the improvement round and the review | The operator gave both to Opus at medium |
| Risk | A mock is read as finished work | High | Every sheet carries the words `MOCK, not built` or `MOCK` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Should the bots list open on demand or stand as a side panel?
- Should one question alone keep two steps to send? Pi uses one.
- Should old thoughts stay open or fold?
- Should live output show under a running command without a key? Pi hides it.
- May the mock's approval start on a safe row instead of `Allow once`?

<!-- BEGIN GENERATED: deep-research/spec-findings -->
### Findings of the research run

- The permanent frame, the work that disappears and the coloured slabs are the three critical gaps.
- Phases 002 to 005 copied stock Pi. The operator's Pi runs a plugin that draws single quiet lines.
- The question plugin can be written again in Rust. Its look fits today's data. Several questions, checkboxes, notes and previews need new runtime fields.
- Source: `research/research.md`.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:questions -->

---


