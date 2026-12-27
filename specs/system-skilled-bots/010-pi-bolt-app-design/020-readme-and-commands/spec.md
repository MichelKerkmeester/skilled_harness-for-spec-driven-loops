---
title: "Feature Specification: Phase 20: readme-and-commands"
description: "The README of the bots skill shows features and screenshots first, and the four bots commands follow the rules for commands."
trigger_phrases:
  - "readme and commands"
  - "phase 20 readme and commands"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 20: readme-and-commands

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-27 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 20 of 21 |
| **Predecessor** | 019-app-folder |
| **Successor** | 021-state-pictures |
| **Handoff Criteria** | Every criterion is Met and the change is on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 20** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: The README of the skill and the four commands under `.skilled/commands/bots`. No bot or command-line verb acts differently.

**Dependencies**:
- Phase 19, whose folder names both name

**Deliverables**:
- A README that a new reader understands in two minutes
- Four commands that meet the rules of `sk-create-command`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

The README of the skill is one wall of long paragraphs. A reader meets key names and config fields before seeing what a bot does, and most of the pictures stand far down. The four bots commands were written before the present rules for commands and were never compared with them.

### Purpose

A person who opens the skill sees what it does, how it looks and how to start, in the style of the README at the repository root.
<!-- /ANCHOR:problem -->
<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ wc -l .skilled/skills/system-skilled-bots/README.md
     286 .skilled/skills/system-skilled-bots/README.md
$ wc -l .skilled/commands/bots/*.md
      74 .skilled/commands/bots/create.md
      74 .skilled/commands/bots/run.md
      78 .skilled/commands/bots/schedule.md
      72 .skilled/commands/bots/status.md
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Rewrite the README with features and screenshots first, short paragraphs and bullets
- Move detail that the guides already hold out of the README and link to it
- Compare the four commands and their assets with `sk-create-command` and repair each difference

### Out of Scope

- The README at the repository root - the operator named it as the example
- New features or new commands - this phase describes what is there
- New pictures of single states - phase 21 makes them

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/README.md` | Modify | Rewritten |
| `.skilled/commands/bots/*.md` | Modify | Aligned with the rules |
| `.skilled/commands/bots/assets/` | Modify | Aligned with the rules |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | One entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The README shows what a bot is, a picture of the screen and a first command before its first long section |
| REQ-002 | No claim in the README differs from the code |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-003 | No paragraph of the README has more than three sentences |
| REQ-004 | Each of the four commands passes the checks of `sk-create-command`, with its mirrors in the other AI tools in step |
| REQ-005 | No fact is lost: what leaves the README stands in a guide |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `validate_document.py` exits 0 on the README and the four commands.
- **SC-002**: A reader who did not write it finds how to start a first bot without leaving the README.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A shorter README drops a warning about safety | Med | List every warning before the rewrite and check it after |
| Dependency | Phase 19 | Med | The paths in the README come from it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-S01**: Pictures show invented bots only.
- **NFR-R01**: The README reads the same on GitHub and in a plain editor.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a repository without a `bots/` folder is the case the first steps start from
- Maximum input: the feature list stays below ten entries, the catalogue holds the rest
- Failure path: a dead link or picture fails the link check
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|---|---|---|
| Scope | 8/25 | One README, four commands, twelve assets |
| Risk | 4/25 | Commands run through these files |
| Research | 4/20 | Two styles to compare |
| **Total** | **16/70** | **Level 2**, because it changes command contracts |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. "Root readme" is read as the README of the bots skill, and the operator can correct that.
<!-- /ANCHOR:questions -->
