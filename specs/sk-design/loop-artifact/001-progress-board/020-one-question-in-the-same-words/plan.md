---
title: "Implementation Plan: Phase 20: one-question-in-the-same-words"
description: "Let the ask command carry the question, and let the command file ask first after plain words."
trigger_phrases:
  - "one question in the same words plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 20: one-question-in-the-same-words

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
| **Testing** | `node --test` |

### Overview
Every path runs `board.cjs ask` right before it asks. So that output holds the words once, and no command file needs a copy.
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
The tool hands over the words at the moment they are needed

### Key Components
- **`cmdAsk`**: prints the question and its choices with `ask: true`
- **`--starting request`**: stands for a person who asks in plain words
- **Step 1 of `/design:board`**: asks first, unless the command was typed

### Data Flow
A request reaches `/design:board`. `ask` prints the question, `set` stores the answer and `show` builds the page.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The changed scenarios run as real sessions, the uncertain ones more than once. The board tests and the gates that own the changed files pass.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The commands of phase 018 and the page names of phase 019.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a typed `/design:board` starts to ask. Revert the commit of this phase. Stored answers keep their shape.
<!-- /ANCHOR:rollback -->

---

