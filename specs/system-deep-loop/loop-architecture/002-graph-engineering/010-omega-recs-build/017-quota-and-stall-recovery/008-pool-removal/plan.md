---
title: "Implementation Plan: Phase 8: pool-removal"
description: "Edit four Vibe docs and one registry comment, then prove it with a search and the quota and Vibe sign-in suites."
trigger_phrases:
  - "pool removal plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: pool-removal

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown and one CommonJS comment |
| **Framework** | None |
| **Storage** | None |
| **Testing** | Vitest |

### Overview
Edit four Vibe docs so they describe the one sign-in without pool wording. Correct one comment in the pool registry. Prove it with a search that prints nothing and three unit suites.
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
- [x] `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/quota-failover-run.vitest.ts tests/unit/vibe-account-home.vitest.ts` reports 50 passed
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Documentation edit, no new component.

### Key Components
- **cli-mistral-vibe docs**: tell a caller how a Vibe dispatch signs in.
- **quota-pool-registry.cjs**: builds the OpenCode Go pools. Only a comment changes.

### Data Flow
Unchanged. A Vibe run reads the shared keychain sign-in.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup finds the leftover wording, Implementation edits the five files and Verification reruns the search and the suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/quota-failover-run.vitest.ts tests/unit/vibe-account-home.vitest.ts` from the deep-loop runtime folder. It must report 50 passed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a doc lost a fact a caller needs. Revert the one commit. The old pool files can be put back from the Trash until it is emptied.
<!-- /ANCHOR:rollback -->

---

