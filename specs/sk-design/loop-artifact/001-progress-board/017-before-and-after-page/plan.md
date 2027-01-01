---
title: "Implementation Plan: Phase 17: before-and-after-page"
description: "Add one list to the notes, one form to the note command and one part to the view Overview."
trigger_phrases:
  - "before and after page plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 17: before-and-after-page

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | CSS, browser JavaScript, Node.js and Markdown |
| **Framework** | None |
| **Storage** | `board-notes.json` |
| **Testing** | `node --test` and pictures in a browser |

### Overview
The notes get a list `changes`. The command fills it, the scan reads it and the page shows it. The part is left out when the list holds no topic.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The phase before it met its handoff line in the parent `spec.md`
- [x] The operator asked for this work in their own words

### Definition of Done
- [x] Every requirement in `spec.md` is met
- [x] The three board test files, the README test and the repository gates pass.
- [x] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Notes in, one page out, like every other note

### Key Components
- **`note --change`**: Writes one topic and keeps its place when it is written again
- **`organisms/changes`**: Shows three texts beside each other, or under each other on a phone

### Data Flow
The command writes the notes, the build scans them and the page draws them.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The three board test files and the repository gates pass. Measurements at 320 and 393 px prove the phone layout.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The two previews and an installed browser.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a board draws wrong. Revert the commit of this phase. Stored topics then stay in the notes file without effect.
<!-- /ANCHOR:rollback -->

---

