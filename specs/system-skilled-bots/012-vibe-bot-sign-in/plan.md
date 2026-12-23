---
title: "Implementation Plan: Vibe bots sign in on macOS without an exported Mistral key"
description: "One guard in the dispatch code removes the exported key from a macOS Vibe child. A failing test and one real run prove it."
trigger_phrases:
  - "vibe bot sign in plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Vibe bots sign in on macOS without an exported Mistral key

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node |
| **Framework** | None |
| **Storage** | None |
| **Testing** | Vitest and one real Vibe run |

### Overview
`dispatchInLineage` already builds the child environment and removes the proxy key there. The same place now removes `MISTRAL_API_KEY` for a macOS Vibe child of an unmetered bot. A stand-in `vibe` program records what it received.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] Every part of the bots suite prints no failed test and exits 0
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One guard clause

### Key Components
- **`dispatch.ts`**: builds the environment of the executor child.

### Data Flow
The runner hands the parent environment to the dispatch. The dispatch copies it, removes the keys a child must not use and starts the executor with the copy.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`npx vitest run --no-coverage tests/executor-login.vitest.ts` in the bots runtime prints 20 passed. The new test failed before the change with `absent` expected and `set` received.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a macOS Vibe bot that should use the exported key fails to sign in. Revert the code commit of this packet.
<!-- /ANCHOR:rollback -->

---

