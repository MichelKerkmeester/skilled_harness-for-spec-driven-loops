---
title: "Implementation Plan: Stop the Claude handover Stop hook from waiting on artifact comment watches"
description: "The Claude Stop arm splits the payload's background tasks into artifact subscriptions and running work, defers only on running work, and names the task types in its notice and log. Stop-arm tests cover the watch alone, a watch beside a shell, an untyped task and a control-character label."
trigger_phrases:
  - "ignore artifact watch tasks plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Stop the Claude handover Stop hook from waiting on artifact comment watches

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js ES modules |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `node --test` |

### Overview
`handover-stop-arm.mjs` now drops artifact comment watches from the Stop payload's `background_tasks` before it decides to defer the hop. A watch is a `monitor` with no `command`, `server` or `tool` whose description starts with `live updates for artifact `, the shape captured from a live Stop payload. Deferral still happens for every other task, and the notice and log line name the remaining task types. A sanitized type label keeps the log and the terminal notice clean.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test .skilled/hooks/session-handover/tests/claude-adapters.test.cjs` prints `fail 0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Other: one filter added in front of an existing deferral check.

### Key Components
- **`ARTIFACT_WATCH_DESCRIPTION` and `isArtifactWatch` in `.skilled/hooks/session-handover/claude/handover-stop-arm.mjs`**: the description prefix and the shape check for the artifact comment watch, the one task that never holds a hop.
- **`taskType` and `taskTypes`**: read a task's label, keep plain characters up to 64, fall back to `unknown`, and join the distinct labels.

### Data Flow
Stop reads `background_tasks`, keeps the entries that are not artifact watches, and defers with a typed notice and log line when any remain. Otherwise it arms the record, then logs `subscription-tasks` for the watches the hop goes ahead past.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reproduces the stall from the relaunch log and the transcripts, and captures real Stop payloads from a nested Claude session. Implementation adds the filter, the typed notice and the tests. Verification runs the Stop-arm tests red and green, the full Node suite, strict validation and a live hand-over. Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The replay check runs the Stop-arm tests, built on the captured watch entry, against the hook before and after the matcher fix. The live check is a real hand-over in a Claude session that holds a running comment watch. After the merge, its Stop must log `subscription-tasks` and the loop must log `relaunch`. A hop whose watch was already stopped proves nothing, so the watch's state is checked in the transcript first.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

N/A — record dependencies beyond the components named in the architecture here.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

N/A — record rollback steps beyond reverting the scoped change here.
<!-- /ANCHOR:rollback -->

---
