---
title: "Implementation Plan: Phase 11: important-work-first"
description: "Adds an optional priority to queued requests through `bots enqueue`. The drain reorders only the waiting requests of a bot with a spend window that has a priority other than normal, when the window does not cover all that waits, using the existing spend window reader and an accepted cost guess from past runs."
trigger_phrases:
  - "important work first plan"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/011-important-work-first"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-important-work-first"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: important-work-first

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node.js, with the CLI handler in JavaScript |
| **Framework** | None, plain backend library modules |
| **Storage** | Existing request files and spend-window state under the state root, no new file |
| **Testing** | Vitest |

### Overview
Add the optional priority field to `request-record.ts` and the CLI option in `bots.cjs`. Add a cost guess helper beside `windowSpend` in `spend-window.ts` and a stable reorder helper in `request-queue.ts`. The drain calls them only for a bot with `maxWindowCostUsd` that has at least one waiting request with a priority other than normal, when its remaining window spend is below the guessed total of all its waiting requests, and proves the rule with Vitest cases on macOS and Linux.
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
- [x] `cd .skilled/skills/system-skilled-bots/backend && npx vitest run --no-coverage tests/queue-priority.vitest.ts` prints all tests passed and exits 0
- [x] `cd .skilled/skills/system-skilled-bots/backend && npx vitest run --no-coverage tests/request-record.vitest.ts tests/request-queue.vitest.ts tests/queued-run.vitest.ts tests/definition.vitest.ts tests/spend-window.vitest.ts` prints all tests passed and exits 0
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
File queue filter stage.

### Key Components
- **`request-record.ts`**: Owns the request file shape. It adds the optional `priority` field and refuses values outside `high`, `normal` and `low`.
- **`request-queue.ts`**: Owns the inbox listing and the request peek. It adds a stable reorder helper that keeps conversation order, promotes a low request older than 6 hours and changes only the slots a bot already holds. The request file stays the only state for a priority.
- **`spend-window.ts`**: Owns the window sum and spend-window state. It reuses `windowSpend` for spent money and adds a helper for the highest metered or gateway cost of one finished run inside the window.
- **`request-drain.ts`**: Decides which bots qualify in one pass, then applies the reorder before the existing claim and run loop.
- **`bots.cjs`**: Owns the `enqueue` verb and adds `--priority`.

### Data Flow
`bots enqueue --priority high` writes one request file with `priority: "high"`. On each drain pass the drain lists the inbox in send order as today. For each bot found in the inbox it reads the definition, checks `maxWindowCostUsd`, reads spent money with `windowSpend` and the cost guess from run records, and checks whether at least one waiting request has a priority other than normal. It decides whether the window covers all waiting requests of that bot. If a non-normal priority waits and the window does not cover them, the reorder helper fills the bot's own existing slots with its requests sorted `high`, `normal` and `low`, keeping conversation order and promoting old low requests. Claim, run, retry and quarantine then proceed unchanged.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup reads the queue and spend files and runs the baseline tests. Implementation adds the request field, CLI option, cost guess, reorder helper and drain call. Verification runs the new and existing tests on macOS and Linux and updates the guide, catalog, playbook and changelog.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run `cd .skilled/skills/system-skilled-bots/backend && npx vitest run --no-coverage tests/queue-priority.vitest.ts` and expect all tests passed with exit 0. The tests use temp state roots, run record fixtures and a fake bot runner, so they start no model and reach no network. Run the same command on macOS and Linux. Existing record, queue, drain, definition and spend-window tests must stay green.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Node.js matching the backend `package.json` engines, existing Vitest from the backend devDependencies and the file queue under the state root. No new package and no service. Both macOS and Linux use the same Node file APIs.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a bot orders waiting requests wrongly or a queue regression appears after the change. First let the high and low requests drain or rewrite them to `normal`, which returns the bot to today's order with no code change. Full revert: `git revert` the single implementation commit. No stored request file needs migration because an absent `priority` reads as normal.
<!-- /ANCHOR:rollback -->

---
