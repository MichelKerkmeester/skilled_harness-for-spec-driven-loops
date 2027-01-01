---
title: "Implementation Plan: Phase 5: move-into-frontend"
description: "Move the useful parts of the sk-design-improver mode into sk-code-frontend and prove the routing with the compiled route and the sync check."
trigger_phrases:
  - "move into frontend plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: move-into-frontend

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown and JavaScript with Node.js built-ins |
| **Framework** | None, the routing of the sk-code skill hub |
| **Storage** | None, files in the skill folders |
| **Testing** | node:test for the script, the router sync check, the playbook validator and the advisor and doctor suites |

### Overview
This plan moves the useful parts of the sk-design-improver mode into sk-code-frontend. It adds two references, three mobile guides, a lost-control script with tests, four router intents and four playbook scenarios. It also updates the versions, the changelogs and the generated files. It proves the change with the compiled route, with verify-router-sync.cjs and with the playbook validator.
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
- [x] `node .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify-router-sync.cjs` prints 5/5
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Keyword intent routing

### Key Components
- **Router intents**: four new intents in ROUTER.md and in hub-router.json map improve and mobile screen requests to the new references
- **Reference files**: the two references and the three mobile guides hold the guidance
- **check-lost-controls.cjs**: compares the controls in a git ref with the work tree and prints what is lost
- **Playbook scenarios**: four new scenarios exercise the new intents

### Data Flow
A request text meets the intent keywords in the router files. The compiled route picks sk-code-frontend and the skill loads the matched references. The script reads the old text from git and the new text from disk and prints each control that is gone.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the current defer and reads the router files.
Implementation adds the references, the guides, the script, the intents, the scenarios and the versions.
Verification runs the compiled route, verify-router-sync.cjs, the playbook validator and the advisor and doctor suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The script tests run with `node --test` on `tests/check-lost-controls.test.cjs` and print fail 0. Every other check is a Verify line in `tasks.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Node.js built-ins and git for the lost-control script. No new package. The generated files come from the repository's own generators.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a P0 requirement fails after landing. Revert the one landing commit. That removes the new files and restores the previous routing.
<!-- /ANCHOR:rollback -->

---
