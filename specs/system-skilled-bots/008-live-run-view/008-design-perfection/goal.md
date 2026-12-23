---
title: "Goal: Phase 8: design-perfection"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/008-design-perfection"
    last_updated_at: "2026-12-22T23:10:14Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-authoring-2026-12-23"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Phase 8: design-perfection

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator see what a yes would do, answer with a yes, a permission that ends or a no with the next instruction and follow what the bot thinks in any window.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `design/drawings.md` decides what a person sees. Section 6 of `../shared-contract.md` decides fields and stores. Where the code and a drawing cannot both be right, the contract wins and the safer form is built and reported. |
| D2 | A permission covers one exact command or one named place for one bot. It ends after at most 24 hours or 20 answers. Pay, credentials, merge and deploy never get one. |
| D3 | Nothing is chosen when a card opens, an answer takes at least two presses and typed words never send a yes by themselves. |
| D4 | A chat approves only an action that its message showed whole and never gives a permission. |
| D5 | The runtime decides what a question asks for and what may be offered. The app never reads that out of a question text. |
| D6 | No crate or npm package is added. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] In `bots-tui`, `cargo test --locked --test card_frames --test answer_flow --test card_opens --test permissions` exits 0 with 0 failed tests.
- [x] Tests show that a permission answers the same command only, stops at its end and after 20 answers and answers nothing once it is taken back.
- [x] Tests show that a no with a reason reaches the next run for a send, a merge, a deploy and a use of a secret and that its prompt does not call that action approved.
- [x] Recorded frames show the card, the permissions page, the steps with thinking and the chat at 120, 80, 60, 46 and 32 columns and `cargo test --locked --test golden` exits 0.
- [x] `scratch/rounds/security.md` holds a result for each of the 20 attacks and no open finding of weight P0 or P1.
- [x] `scratch/rounds/` holds 1 to 8 round reports and the last names two reviewer verdicts without P0 or P1 or the exit after a round that repaired none. Waived by ADR-001: round 9 was an extra round and still had two P1, repaired after it.
- [x] `npm run typecheck` and `npm test` in `system-skilled-bots/runtime` and `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` and `cargo test --locked` for `bots-tui` each exit 0.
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
| Phase work | Done | Of the 25 rows 24 are `Met` and AC-023 is waived by ADR-001 and the last gate is green at 25c56fda56f |

### Deviations and findings

| Item | Note |
|------|------|
| Reach of "don't ask again" | Narrower than a whole kind of action. The lead decided it for the night and the operator may change it. See L001 in `../decision-record.md` |
<!-- /ANCHOR:log -->
