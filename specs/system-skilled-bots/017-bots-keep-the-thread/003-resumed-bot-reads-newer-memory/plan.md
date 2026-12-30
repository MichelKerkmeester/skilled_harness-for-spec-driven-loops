---
title: "Implementation Plan: A resumed bot reads newer memory"
description: "The runner reads both memory files for a resumed run as it does for a fresh one, so the secret check covers them. One function then swaps the memory blocks at the top of the stored prompt for the new ones. Everything after them stays as it was."
trigger_phrases:
  - "resumed bot reads newer memory plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: A resumed bot reads newer memory

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node |
| **Framework** | None |
| **Storage** | Files under the state root |
| **Testing** | Vitest |

### Overview
The runner reads both memory files for a resumed run as it does for a fresh one, so the secret check covers them. One function then swaps the memory blocks at the top of the stored prompt for the new ones. Everything after them stays as it was.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The operator said yes to the build
- [ ] The first task gave its result

### Definition of Done
- [ ] `npx vitest run tests/resume.vitest.ts tests/memory.vitest.ts tests/needs-you.vitest.ts` in `backend` exits 0 on macOS and on Linux.
- [ ] The user guide, the feature catalog, the playbook and the changelog say the same
- [ ] `validate.sh --strict` prints `RESULT: PASSED` for this folder
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One swap by position in one prompt.

### Key Components
- **`renderMemoryBlock`**: writes each block, unchanged
- **The new swap function**: finds the blocks before the decision marker line and puts the new ones there

### Data Flow
Stored first prompt, question and answer, memory files of now, secret check, swap, limit check, dispatch.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`npx vitest run tests/resume.vitest.ts tests/memory.vitest.ts tests/needs-you.vitest.ts` in `backend` exits 0 on macOS and on Linux.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a resumed run loses its question, its answer or a part of its task. Revert the one commit. No stored file changes its form.
<!-- /ANCHOR:rollback -->

---

