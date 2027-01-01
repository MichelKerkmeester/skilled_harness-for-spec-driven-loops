---
title: "Implementation Plan: Phase 21: board-and-list-in-one"
description: "Read two new fields from the records, draw them in the panel and the graph, and join two views into one."
trigger_phrases:
  - "board and list in one plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 21: board-and-list-in-one

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Node.js, CSS and plain browser scripts |
| **Framework** | None |
| **Storage** | The packet files, read only |
| **Testing** | `node --test`, and pictures from a headless browser |

### Overview
The reader gives two new fields: `from` for the phases a spec names before it, and `trees` for the files of a folder. The page draws them. Document texts join the local page after the scan, right before the write.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The phase before it met its handoff line in the parent `spec.md`
- [x] The operator asked for this work in their own words

### Definition of Done
- [x] Every requirement in `spec.md` is met
- [x] The three board test files and the repository gates pass
- [x] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
The records give the data, the parts draw it, and the page stays one file

### Key Components
- **`records.cjs`**: `from` and `trees`
- **`documents.cjs`**: the texts for the local page, with its limits and its scan
- **`organisms/files`**: the tree, the reader and a small Markdown drawing
- **`organisms/list`**: the list, which was a view of its own
- **`graph.js`**: two kinds of wires, and rows for a long chain

### Data Flow
The reader reads the packet, the scan checks the data and the pages, and the texts join the local page last.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

One case per cause in the three board test files. Pictures in dark and light at phone, laptop and wide size. A measurement that no wire runs through a node.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The reader of phase 011, the design system of phase 016 and the page names of phase 019.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a document text in a live page. Revert the commit of this phase. Stored notes and answers keep their shape.
<!-- /ANCHOR:rollback -->

---

