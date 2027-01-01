---
title: "Implementation Plan: Phase 18: cheap-updates"
description: "Let show decide the next step, take many notes at once and remove the note per item from every caller."
trigger_phrases:
  - "cheap updates plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 18: cheap-updates

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Node.js, Markdown and YAML |
| **Framework** | None |
| **Storage** | `board.json` and `board-notes.json` |
| **Testing** | `node --test` and a count of what a fresh agent reads and writes |

### Overview
`published` stores a hash of the whole page without its build time. `show` compares it and prints one next step. Notes come in through one file or the standard input.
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
One command reads the records and names the next step

### Key Components
- **`show`**: Builds, compares with what is online and prints the next command
- **`story`**: Lists the topics and the done items no topic names
- **`note --file`**: Checks everything first and then stores it at once
- **`--out`**: A folder that holds page, answer and notes of a board whose packet must not change

### Data Flow
Records and notes become a page. The artifact tool puts it online, and `published` stores what stands there.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The three board test files and the tests of the loop driver pass. A fresh agent makes a board of 160 phases and updates one, and its journal gives the token counts.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The page and the notes of phase 017.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a board reads as current while it is not. Revert the commit of this phase. Stored answers and notes keep their shape.
<!-- /ANCHOR:rollback -->

---

