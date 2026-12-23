---
title: "Feature Specification: Phase 1: research-pi-bolt-terminal-design"
description: "Research how Pi and Pi-Bolt draw thinking, tool calls and clickable controls, what our bots terminal app should copy as code or as design, and pictures of our own view beside theirs."
trigger_phrases:
  - "research pi bolt terminal design"
  - "phase 1 research pi bolt terminal design"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: research-pi-bolt-terminal-design

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/809-pi-bolt-app-design` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 1 |
| **Predecessor** | None |
| **Successor** | None |
| **Handoff Criteria** | `research/research.md` names what to copy, with file and line, and lists the build phases |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the packet that brings the terminal design of Pi and Pi-Bolt to the bots app.

**Scope Boundary**: Reading, pictures and a build proposal. No app or runtime code changes in this phase.

**Dependencies**:
- Shallow clones of Pi-Bolt (commit d574416) and Pi (commit 4f4f7d5), read only

**Deliverables**:
- `research/research.md` with a checked list of findings and a build proposal
- Pictures of our app and of Pi in `research/pictures/`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots app shows a thought only when it is finished and draws its answers as plain rows of text. The operator wants thinking, tool calls and buttons as close as possible to Pi and Pi-Bolt, raw and live, with full mouse support. Nobody has yet checked how those programs do it or what our recorder leaves out.

### Purpose
A build proposal that the operator can approve, in which every copied idea names its source file and line, its size and its license duty.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: this phase changes no behavior. The state of today is read from the source and shown in the pictures.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run ten research iterations on Pi, Pi-Bolt, the question tool of Claude Code and our own app
- Make pictures of our thinking view, steps view and approve card and compare them with Pi
- Check every recommendation against the source and propose build phases

### Out of Scope
- Building anything - the operator approves the proposal first
- Running, building or installing the cloned programs - they are untrusted sources

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `research/research.md` | Create | The synthesis and the build proposal |
| `research/pictures/` | Create | Pictures of our app and of Pi |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Ten iterations run on `mistral-5-flash` through cli-mistral-vibe | Ten iteration records in `research/deep-research-state.jsonl` and ten completed dispatch receipts name that executor |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Pictures show a thinking run in the chat and in the steps view at 120 and 80 columns, plus one approve card | Five or more PNG files in `research/pictures/`, each made by the running app |
| REQ-003 | Each recommendation is checked against its source line | `research/research.md` marks each one as checked, corrected or refused |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `research/research.md` answers the two conflicts on live thinking and on a click that sends, with a recommendation
- **SC-002**: The strict check of this folder prints `RESULT: PASSED`
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The Mistral Vibe sign-in | No iteration can run | Stop and report, no other model takes over |
| Risk | An iteration states something the source does not say | High | The lead opens each cited file and line before a claim enters the proposal |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:research-context -->
## RESEARCH CONTEXT

Deep research on this topic ran on 2026-12-23. `research/research.md` stays the source of truth for its findings.
<!-- BEGIN GENERATED: deep-research/spec-findings -->
Result of ten completed rounds, abridged from `research/research.md`:

- Pi draws a thought in full, in grey italics, growing in place. A tool call is one coloured box with the last five lines and a clock. Pi-Bolt looks almost the same.
- Pi has the click rule we lack, press and release on the same spot, but no yes or no buttons to copy.
- Live thoughts can hide stored secrets as well as today with the rule in section 6. A thought is only as raw as its provider makes it.
- Four build phases are proposed in section 9: buttons, the look of Pi, live thoughts, live command output.
- Two choices wait for the operator in section 10: how raw a live thought may be, and whether one click or two sends an answer.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:research-context -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Pi-Bolt terminal design for the bots app: how Pi and Pi-Bolt draw thinking, tool calls, streaming, scrolling and clickable controls in the terminal, how the question tool of Claude Code takes mouse and keys, and what of that the Rust app bots-tui of system-skilled-bots should copy as code or as design, including what its step recorder drops today, how raw live thinking can stay free of secrets and what a click on an approve or reject button may do?
- For the operator: may a live thought reach the screen before the whole text was searched for secrets? Options and advice stand in `research/research.md` section 10.
- For the operator: does one click send an answer, or two? Options and advice stand in the same section.
<!-- /ANCHOR:questions -->

---


