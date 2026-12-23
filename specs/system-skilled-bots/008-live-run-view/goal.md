---
title: "Goal: Live view of what each bot does and a terminal app that works in small windows"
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
    packet_pointer: "system-skilled-bots/008-live-run-view"
    last_updated_at: "2026-12-22T21:20:00Z"
    last_updated_by: "claude-code"
    recent_action: "Landed on main and rebuilt"
    next_safe_action: "Operator reviews the security of the permissions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-authoring-2026-12-22"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Live view of what each bot does and a terminal app that works in small windows

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator can follow every step of a working bot from any window size, read a finished run back and answer every question in a terminal app whose design is finished.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Order: phases 002 to 007, phase 008, commit, merge, push, then the app rebuild in the main checkout. |
| D2 | 008 covers visible thinking, an approve and reject card with "don't ask again" and "no with a reason", standing permissions and the four approved design points. |
| D3 | 008 builds, reviews and refines. Round cap: at most 8 rounds. It stops when two reviewers find nothing important. No-progress exit: a round that fixes no important finding ends it and the rest become follow-ups. |
| D4 | Known secrets, also of several lines, are removed before a step is stored or shown. Steps stay up to 8 MB per run and 200 runs per bot. |
| D5 | At most one short paid test run each for Codex, Claude Code, OpenCode, Pi and Vibe. |
| D6 | Commit, merge to `main` and push through sk-git are approved for this packet only, once built, reviewed and green. |
| D7 | Only from 23:00 on 2026-12-22 to 05:30 on 2026-12-23: ask the operator nothing, decide as recommended and record it in `decision-record.md`. After that, decisions go to the operator again. |
| D8 | Until 05:00 high effort with ultracode, then medium without it. Workers are CLI runs, never native Claude agents: `mistral-5-flash` max through cli-vibe and DeepSeek Flash max through cli-opencode on OpenCode Go. |
| D9 | Design and code come before test cycles. A worker runs only its own test file once, a reviewer reads, and the full suites run once before the merge or the last commit. Target 05:00 on 2026-12-23, latest 07:00. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001 | `001-multi-line-secret-scan/goal.md` |
| 002 | `002-small-window-fixes/goal.md` |
| 003 | `003-step-recorder-and-follow/goal.md` |
| 004 | `004-pi-and-vibe-steps/goal.md` |
| 005 | `005-live-view-screen/goal.md` |
| 006 | `006-chat-and-bots-list-steps/goal.md` |
| 007 | `007-step-search-and-depth/goal.md` |
| 008 | `008-design-perfection/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `validate.sh --recursive --strict` on this packet prints `RESULT: PASSED` with all 8 phases at status Complete.
- [x] `npm run typecheck` and `npm test` in `system-skilled-bots/runtime` exit 0 with 0 failed tests.
- [x] `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` and `cargo test --locked` for `bots-tui` each exit 0.
- [x] Tests show `bots show <bot> --follow` printing live steps for all five runtimes and a question answered at 40 columns by 24 rows.
- [x] `008-design-perfection/scratch/rounds/` holds 1 to 8 round reports and the last names two reviewer verdicts or the no-progress exit.
- [x] After the push, `git merge-base --is-ancestor <packet commit> origin/main` exits 0.
- [x] In the main checkout `cargo build --release --locked` for `bots-tui` exits 0 after the merge.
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
| Phase 001 | Done | `spec.md` phase map reads Complete |
| Phases 002 to 007 | Done | `spec.md` phase map reads Complete for each |
| Phase 008 | Done | Of the 25 rows 24 are `Met` and AC-023 is waived by ADR-001, 9 review rounds |
| Merge, push and rebuild | Done | On `main` as 94f092d35b5 on 2026-12-23. The release build in the main checkout exited 0 |

### Deviations and findings

| Item | Note |
|------|------|
| D9 | Added on 2026-12-22 at 23:15. Operator: "Maybe we should be less reliant on test runs and focus on design implementation, code implementation above test cycles. I need all to be done ideally by 05:00 or 07:00". |
| D8 | Workers changed on 2026-12-23 at 06:33, before that Claude workers. Operator: "Start using mistral 5 flash max cli vibe and deepseek flash 1214 max cli opencode go, from here on out instead of native claude agents", then "Save to loop goal erc". |
| Round cap in D3 | One round more than the 8 of D3. The operator asked for it before the landing, Q012 of `decision-record.md`. Nine reports stand in the folder. |
| Child goals | Phases 001 to 007 now hold a `goal.md`. Another worker writes the documents of phase 008, so its binding row still names a file to add. |
| No-progress exit in D3 | Added because the goal contract asks for one. The operator set the 8 rounds and the stop on two clean reviews. |
<!-- /ANCHOR:log -->
