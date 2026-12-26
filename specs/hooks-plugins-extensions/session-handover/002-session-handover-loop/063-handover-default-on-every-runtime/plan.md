---
title: "Implementation Plan: Phase 63: handover-default-on-every-runtime"
description: "Add Codex and Vibe to the default-on runtimes, measure Vibe against the model window under the shared ceiling, and prove both with tests and live hops."
trigger_phrases:
  - "handover default on every runtime plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 63: handover-default-on-every-runtime

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript, Bash and TypeScript |
| **Framework** | The repository's hook adapters |
| **Storage** | Plain files |
| **Testing** | `node --test`, Vitest and live hops in tmux |

### Overview
One list per resolver decides which runtimes start with handover on. Vibe gets a window resolver that applies the shared ceiling to the model's window, so one setting gives one nudge point.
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
- [x] Affected suites pass
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared defaults, read by thin adapters.

### Key Components
- **`DEFAULT_ON_RUNTIMES`**: the runtimes where the concern is on with no switch set.
- **`resolveVibeWindow`**: picks the model window, or the compaction point when the last nudge would come too late.
- **`lastNudgeRatio`**: the fill ratio of the last nudge at a given threshold.

### Data Flow
Vibe's turn-start part reads the journal fill and the model facts, resolves the window, caps it and asks the shared nudge decision.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run the handover, flag, Vibe lifecycle, OpenCode plugin and Pi suites. Then run `scratch/harness/live-hop.sh <runtime> <label>` with an empty flags file and no enable switch, and score it with `scratch/harness/score.cjs`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Usage allowance on the runtime under a live test.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Set `SYSTEM_SESSION_HANDOVER_CODEX_ENABLED=0` or `SYSTEM_SESSION_HANDOVER_VIBE_ENABLED=0` in `.skilled/hooks/hook-flags.env` to turn one runtime off at once. Revert the change to restore the old defaults.
<!-- /ANCHOR:rollback -->

---
