---
title: "Implementation Plan: Phase 16: readable-design-system"
description: "Format and rename by tool, prove the pixels, then write one README per folder and guard them with one test."
trigger_phrases:
  - "readable design system plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 16: readable-design-system

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | CSS, browser JavaScript, Node.js and Markdown |
| **Framework** | None |
| **Storage** | Files |
| **Testing** | `node --test` and pictures in a browser |

### Overview
The sources are formatted and renamed by tools that read the code, so nothing is retyped. Pictures from before and after prove that each view draws the same. The READMEs follow one form, and one test keeps them true.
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
Sources for the reader, a slim page for the browser

### Key Components
- **`scripts/lib/page.cjs`**: Drops comments, empty lines and indentation when it joins
- **`scripts/build-pictures.cjs`**: Draws 34 pictures from the two previews
- **The README test**: Finds a folder without README, a picture nobody shows and a function nobody names

### Data Flow
The parts become the previews, the previews become the pictures, and each README shows the pictures of its folder.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The three board test files, the README test and the repository gates pass.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The two previews and an installed browser.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a board draws wrong. Revert the commit of this phase, the generator and the records do not depend on it.
<!-- /ANCHOR:rollback -->

---

