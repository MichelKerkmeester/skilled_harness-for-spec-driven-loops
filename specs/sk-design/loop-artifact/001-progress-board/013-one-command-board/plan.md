---
title: "Implementation Plan: Phase 13: one-command-board"
description: "`show` joins the steps that exist today in one call."
trigger_phrases:
  - "one command board plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 13: one-command-board

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Node.js and one Markdown command |
| **Framework** | None |
| **Storage** | Files |
| **Testing** | `node --test` and pictures in a browser |

### Overview
`show` joins the steps that exist today in one call. The command file tells an agent the three calls and nothing else. A test and a dry run on a large packet prove it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The phase before it met its handoff line in the parent `spec.md`
- [ ] The operator said yes to the plan

### Definition of Done
- [ ] Every requirement in `spec.md` is met
- [ ] The suite prints `fail 0` and one real run gives a page in three calls.
- [ ] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One front door

### Key Components
- **`board.cjs show`**: Runs the steps in order
- **`/design:board`**: Tells the agent the three calls

### Data Flow
Packet name in, page file out. The agent hands the file to the artifact tool by its path and stores the address with `published`.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The suite prints `fail 0` and one real run gives a page in three calls.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The artifact tool of the runtime, only for a page online.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: `show` breaks a loop board. Revert the commit of this phase, the older commands stay as they were.
<!-- /ANCHOR:rollback -->

---

