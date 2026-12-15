---
title: "Implementation Plan: Add DeepSeek V4.1 Flash 1214 beside 1017"
description: "Add the 1214 ids next to each live 1017 entry in the deep-loop allowlists, the dispatch guard and the pi, OpenCode and Vibe configs, then prove it with the roster suites and one live Vibe run."
trigger_phrases:
  - "deepseek v4 1 flash 1214 alongside plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Add DeepSeek V4.1 Flash 1214 beside 1017

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, Node CommonJS, JSON, TOML |
| **Framework** | Deep-loop runtime, cli-dispatch hook |
| **Storage** | None |
| **Testing** | vitest, node --test |

### Overview
The change is additive. Each roster that names a 1017 id gets a 1214 sibling, the Flash pin regex accepts both, and the tests and docs that list the rosters follow. The roster suites and a live Vibe run prove it.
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
- [x] `npx vitest run` on the four suites prints 419 passed, and `node --test lib/dispatch-rule-checks.test.mjs` prints pass 58
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Closed roster lists

### Key Components
- **Deep-loop allowlists**: `executor-config.ts` and its synchronous mirror in `fanout-run.cjs` refuse any model not listed.
- **Runtime configs**: `.pi/models.json`, `opencode.json` and `.vibe/config.toml` define which ids each CLI can resolve.

### Data Flow
A lineage names a model, the allowlist accepts or refuses it, and the provider map composes the CLI selector that the runtime config resolves.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The roster suites must print the baseline counts, and a `deepseek-flash` Vibe run must finish with exit 0.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a 1214 entry breaks an existing route. Revert the commit, or delete the added 1214 lines. No 1017 line changed.
<!-- /ANCHOR:rollback -->

---
