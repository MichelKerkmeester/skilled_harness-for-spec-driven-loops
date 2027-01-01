---
title: "Implementation Plan: Phase 19: pages-in-the-packet"
description: "Put the two pages beside the spec under fixed names, take old pages along and let every caller name the page."
trigger_phrases:
  - "pages in the packet plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 19: pages-in-the-packet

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
The guard names both pages from the owner folder alone. A build writes them there, and then removes the older pages in `specs` that carry the mark of this board.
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
One folder holds the spec, the answer, the notes and the page

### Key Components
- **`pageNames`**: `board.html` and `board-live.html` in the owner folder
- **`localBase`**: The way from that folder back to the repository root, for the links of the local page
- **`oldPages`**: The pages an older version left in `specs`
- **`isBoardFile`**: The names the loop runner leaves out

### Data Flow
Records and notes become a page beside the spec. `show`, `status` and the handover line name it.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The three board test files and the tests of the loop runner pass. The gates of the repository that own the changed files pass.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The commands of phase 018.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a build removes or overwrites a file that is not its own. Revert the commit of this phase. Stored answers and notes keep their shape, and the next build writes the pages to the old place.
<!-- /ANCHOR:rollback -->

---

