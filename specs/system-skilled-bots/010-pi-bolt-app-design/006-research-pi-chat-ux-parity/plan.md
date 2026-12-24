---
title: "Implementation Plan: Phase 6: research-pi-chat-ux-parity"
description: "Ten research iterations, a review by Astra and a terminal mock with pictures beside today and Pi."
trigger_phrases:
  - "research pi chat ux parity plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: research-pi-chat-ux-parity

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust for the mock, Markdown for the research |
| **Framework** | ratatui 0.30 and crossterm 0.29 |
| **Storage** | None |
| **Testing** | `cargo test --example pi_chat` in the throwaway crate, and pictures |

### Overview
Five Mistral workers read the sources in two rounds. Astra reviews their work and draws the mock in a copy of the crate outside the repository. Pictures of the running programs prove the result.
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
- [x] `git status --short .skilled` prints nothing
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Research with throwaway mock

### Key Components
- **Research loop**: ten iterations in five lineages under `research/lineages`.
- **Mock**: one example program with thirteen scenes in `scratch/pi-chat-mock`.
- **Harness**: scripts in `scratch/harness` that run Pi, our app and the mock in a private tmux server.

### Data Flow
Sources go to the workers, their files to Astra, its design to the mock and the pictures to the operator.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup prepares the loop, the Pi stand-in and the crate copy. Implementation runs the research and draws the mock. Verification compares the pictures, reviews them and validates the packet. `tasks.md` holds the ordered tasks.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`cargo test --locked --offline --example pi_chat` prints `9 passed; 0 failed`. The scenes are also captured from a real terminal and looked at one by one.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

`cargo` offline, `tmux`, Pi 1.11.0 with its plugins, Vibe for the workers and Codex for Astra. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Nothing ships. Delete this folder and revert the parent documents to undo the phase.
<!-- /ANCHOR:rollback -->

---

