---
title: "Goal: Phase 8: docs-and-pictures"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "docs and pictures goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-008"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 8: docs-and-pictures

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make every doc and picture show the one screen as built.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Pictures are taken headless with `--no-window` only, from the fixture world; never a real window. |
| D2 | Mockup frames are regenerated through the guard after an eye review. |
| D3 | Historical spec packets are not rewritten. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --locked --test design_md` prints 0 failed. Observed 2026-12-17: 3 passed, 0 failed, exit 0.
- [x] Every changed doc passes `validate_document.py`. Observed 2026-12-17: all 55 changed `.md` files exit 0 (packet docs with `--type spec`).
- [x] The contact sheet count equals the PNG count on disk. Observed 2026-12-17: 177 `<img>` tags against 177 PNGs on disk.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-12; nothing built yet |
| Baseline | Done | Planning baseline recorded in spec.md: 116 desktop pictures and 16 mobile pictures. Checkout at phase start (2026-12-17): 125 desktop pictures, 16 mobile pictures and 35 component pictures. Capture harness copied into `scratch/capture/` and `--help` names `--no-window` |
| Built | Done | Final checks on 2026-12-17: `cargo test --locked --test design_md` 3 passed; `cargo test --locked` 1192 passed, 0 failed; `npm run typecheck` exit 0; desktop 125 and phone 16 captures `--no-window` exit 0; gallery 5 passed; `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exit 0; `validate.sh --strict` RESULT: PASSED |

### Deviations and findings

| Item | Note |
|------|------|
| None | No deviation was recorded |
<!-- /ANCHOR:log -->
