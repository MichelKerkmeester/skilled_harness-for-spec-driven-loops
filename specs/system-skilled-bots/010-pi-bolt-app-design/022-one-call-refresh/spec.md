---
title: "Feature Specification: Phase 22: one-call-refresh"
description: "An open bots terminal app starts one process for each refresh and slows down when nobody uses it."
trigger_phrases:
  - "one call refresh"
  - "phase 22 one call refresh"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 22: one-call-refresh

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-28 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 22 of 22 |
| **Predecessor** | 021-state-pictures |
| **Successor** | None |
| **Handoff Criteria** | Every criterion is Met and the change is on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 22** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: The refresh of an open screen, the merged read of the `bots` command and two small faults of the app. The rented server is not touched.

**Dependencies**:
- Phase 21, whose pictures and checks this phase uses

**Deliverables**:
- One process for each refresh, also with a bot open
- A slower refresh on a screen that nobody touches
- The right words on the page of another repository and the indent of long settings
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

The test on the rented server showed that an open screen loads the machine. With a bot open, each refresh started four `bots` processes, and it did so all day when nobody looked. Phase 21 also found two small faults: the page of another repository said "Answer it" for more than one question, and long settings lost their indent in a narrow window.

### Purpose

An operator can leave the app open on a small server without loading it.
<!-- /ANCHOR:problem -->
<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ the app open for 120 seconds with one bot shown, nobody at the keys, both runs side by side
old: open 120 s, exit 0, CPU 53.5 s
new: open 120 s, exit 0, CPU 19.9 s
$ the same for 720 seconds, so the slower poll takes over after five minutes
old: open 720 s, exit 0, CPU 279.7 s
new: open 720 s, exit 0, CPU 66.8 s
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Read the board, the timeline and the transcript in the one call of a refresh
- Keep a full screen with an older `bots` command that does not know the call
- Refresh every 30 seconds after five minutes without a touch, and at once on the first touch
- The words for more than one question and the indent of long settings

### Out of Scope

- A private cache of the translated code, which would halve each call again - the code switches it off for safety, so it needs its own design and yes
- The two small findings of the first app review
- The first line of a long setting, which draws without bold

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/bin/bots.cjs` | Modify | `inbox --with` takes `list`, `show` and `chat` |
| `.skilled/skills/system-skilled-bots/app/src/` | Modify | The merged read, the slower poll, the words and the indent |
| `.skilled/skills/system-skilled-bots/app/tests/` | Modify | The cases and the stand-in command |
| `.skilled/skills/system-skilled-bots/backend/tests/` | Modify | The cases of the merged read |
| `.skilled/skills/system-skilled-bots/app/design-system/` | Modify | Six pictures and one page |
| `.skilled/skills/system-skilled-bots/changelog/v1.8.0.0.md` | Create | Release entry |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` and the guides beside it | Modify | The call and the poll |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | A refresh with a bot open starts one `bots` process and draws the same screen as before |
| REQ-002 | A failed part marks only its own read, and an answer never shows under another bot or conversation |
| REQ-003 | An older `bots` command that refuses the call still gives a full screen |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | After five minutes without a touch a quiet screen polls every 30 seconds, never while a send is out, and the first touch reads at once |
| REQ-005 | More than one question reads "Answer them", and later lines of a long setting keep their indent |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The log of the stand-in command holds one line for each refresh with a bot open.
- **SC-002**: An open screen uses less processor time than before in the same measurement.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A late answer lands on another bot after a page change | High | Each read keeps its generation, and a second model tries to break it |
| Risk | A question rings up to 30 seconds late on a screen left alone | Low | The guide and the changelog say so |
| Dependency | An older `bots` command | Med | Exit code 2 makes each read its own call |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: One process for each refresh.
- **NFR-S01**: The merged read opens nothing that its parts refuse alone, also inside a bot run.
- **NFR-R01**: Both suites give the same result on macOS and Linux.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: with no bot on the screen the call names no `--bot` and asks for no page
- Maximum input: a merged call that passes its 10 seconds reads the inbox alone once
- Failure path: a document that does not parse marks every read and keeps the last rows
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|---|---|---|
| Scope | 12/25 | One command, one reader, one reducer and their documents |
| Risk | 10/25 | Every refresh of the app runs through it |
| Research | 4/20 | The cause was measured before |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
