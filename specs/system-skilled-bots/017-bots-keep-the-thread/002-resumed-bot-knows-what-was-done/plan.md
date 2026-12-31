---
title: "Implementation Plan: A resumed bot knows what was already done"
description: "The runner knows whether a run reopens its session. When it does not, it reads the last answer of the parked run with the function that `bots runs show` uses. The answer is cut, escaped, labelled and put before the question."
trigger_phrases:
  - "resumed bot knows what was done plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: A resumed bot knows what was already done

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
The runner knows whether a run reopens its session. When it does not, it reads the last answer of the parked run with the function that `bots runs show` uses. The answer is cut, escaped, labelled and put before the question.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The operator said yes to the build
- [x] The first task gave its result

### Definition of Done
- [x] `npx vitest run tests/resume.vitest.ts tests/session-resume.vitest.ts` in `backend` exits 0 on macOS and on Linux.
- [x] The user guide, the feature catalog, the playbook and the changelog say the same
- [x] `validate.sh --strict` prints `RESULT: PASSED` for this folder
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One block in one prompt.

### Key Components
- **`readRunAnswer`**: gives the scanned last answer, unchanged
- **The new block writer**: cuts, escapes and labels it

### Data Flow
Parked record, last answer, cut to 2,000 characters, secret scan, block, resumed prompt.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`npx vitest run tests/resume.vitest.ts tests/session-resume.vitest.ts` in `backend` exits 0 on macOS and on Linux.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a resumed run fails or acts on the block as an approval. Revert the one commit. No stored file changes its form.
<!-- /ANCHOR:rollback -->

---

