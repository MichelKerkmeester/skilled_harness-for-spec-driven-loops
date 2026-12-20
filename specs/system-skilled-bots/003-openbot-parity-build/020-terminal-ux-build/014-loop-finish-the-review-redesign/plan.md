---
title: "Implementation Plan: Phase 14: loop-finish-the-review-redesign"
description: "This plan finishes the bots terminal screen review redesign from packet 013 as one graph loop over the bots-tui crate. CLI executor workers fix the pty harness flake and the mockup fidelity items in the drawing code, then the coordinator runs the gate, the review, the difference list, the retake and the closeout. Each item proves itself with the verify command loop.md names."
trigger_phrases:
  - "loop finish the review redesign plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 14: loop-finish-the-review-redesign

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, the bots-tui crate |
| **Framework** | ratatui 0.30 with crossterm 0.29 |
| **Storage** | None. The screen reads the bots CLI's JSON verbs and status payload files. |
| **Testing** | cargo test with the pty_smoke integration target, plus the packet verify scripts under `scratch/verify/`. |

### Overview
This plan finishes the bots terminal screen review redesign from packet 013 as one graph loop. CLI executor workers fix the pty harness flake and the mockup fidelity items in the crate's drawing code. The coordinator then runs the crate gate, the code review, the release pty smoke, the difference list, the screenshot retake and the closeout. Each item proves itself with the verify command `loop.md` names.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh` exits 0 with at least 1,199 tests passing
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Other: a graph loop of CLI executor workers over one Rust crate.

### Key Components
- **The bots-tui crate** (`.skilled/skills/system-skilled-bots/runtime/bots-tui`): holds the drawing code every fidelity item changes.
- **The packet verify scripts** (`scratch/verify/`): prove each loop item and stay pinned by sha256 in the loop contract.

### Data Flow
The loop runner reads `loop.md` and dispatches one item to its CLI executor. The executor changes the crate and commits. The item's verify command reads the crate and the recorded frames, and a passing run records a verified row in `loop-state.jsonl`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup closes the pty harness flake. Implementation fixes the mockup fidelity items. Verification runs the gate, the review, the release smoke, the difference list, the retake and the closeout.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

N/A: the verification tasks in `tasks.md` cover the testing for this packet. Each task line names its verify command and the output it must print.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The CLI executors `cli-opencode` and `cli-vibe` named in `goal.md` decision D3, and `cargo` for the crate gate and the release smoke. No new package is added.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Revert the commits the item made and re-run the item. `scratch/decisions.md` records that a rollback or a rebind undoes a pinned decision.
<!-- /ANCHOR:rollback -->

---
