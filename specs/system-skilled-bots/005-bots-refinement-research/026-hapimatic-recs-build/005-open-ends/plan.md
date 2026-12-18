---
title: "Implementation Plan: Phase 5: open-ends"
description: "Fix one test type in the deep-loop runtime, then change two matchers behind failing-first tests: the prose reset reader in executor-audit.ts and the chat search in the bots TUI."
trigger_phrases:
  - "open ends plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: open-ends

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript (deep-loop runtime), Rust (bots-tui) |
| **Framework** | None |
| **Storage** | None |
| **Testing** | Vitest, cargo test |

### Overview
Declare the `pool` field the quota-recovery test already passes, so the test typecheck stops failing. Change `proseResetMs` to try the prose times in text order and keep the first one still ahead. Fold each whitespace run to one space before chat search compares the message and the query.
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
- [x] Deep-loop `typecheck` and `typecheck:tests` exit 0, the reset test prints 7 passed and `cargo test --locked --test chat` prints 222 passed
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Two local matcher changes.

### Key Components
- **`proseResetMs` in `executor-audit.ts`**: reads `try again at` and `resets at` times from outage output.
- **`transcript_matches` in `layout/chat.rs`**: finds the rows that hold the chat search text.

### Data Flow
Both read text already in hand and return a value. No caller, record shape or signature changes.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup reproduces the type errors, Implementation lands each fix after its failing test, and Verification runs the gates.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Each behavior fix adds one case that failed before the change: `skips a prose reset time already past and takes a later future one` and `tx_16_a_single_space_matches_a_run_of_spaces_wrapped_or_not`. The post-merge gate on main runs both suites whole.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a gate fails on main after the merge. Revert the merge commit with `git revert -m 1 <merge>`.
<!-- /ANCHOR:rollback -->

---
