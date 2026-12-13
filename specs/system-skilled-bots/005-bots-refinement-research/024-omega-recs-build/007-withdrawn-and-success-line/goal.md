---
title: "Goal: Phase 7: withdrawn-and-success-line"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "withdrawn and success line goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/007-withdrawn-and-success-line"
    last_updated_at: "2026-12-13T08:27:34Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 7: withdrawn-and-success-line

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make a question that can no longer be acted on read `withdrawn` and take no answer, and show how many runs succeeded since the approval now in force.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `withdrawn` is derived on every read from three facts only: BOT.md gone from an existing checkout, the `disabled` switch set, or the current approval key differing from the parked run's. It is never stored, and it applies to decision items only. |
| D2 | The success line is keyed on an approval key over every digest the approval pins, not on the BOT.md digest, because a config, AGENTS.md or skill change the approval pins would otherwise leave the window unreset. |
| D3 | Precedence is answered, then expired, then withdrawn, then open. Withdrawal only ever takes answerability away. |
| D4 | The resume of an item whose approval changed is refused `item-withdrawn` with no failure class, a deliberate change from today. |
| D5 | The screen stays one screen and dark only. Withdrawn items join 020/014's folded group, no key or command is added, and pictures come only from the headless harness with `--no-window`. |
| D6 | Builds use fakes only: temp checkouts, stub executors, no paid API, no real credential, no real message and no real host. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/needs-you.vitest.ts -t withdrawn)` prints 0 failed, with a removed, a disabled and a re-approved bot's items reading `withdrawn`.
- [ ] A withdrawn item's answer and resume are each refused `item-withdrawn`, pinned by passing cases in `answer.vitest.ts` and `resume.vitest.ts`.
- [ ] `bots status` text ends a bot row with `since approval <approvedAt>: <done> of <n> runs done`, pinned by a passing case in `status.vitest.ts`.
- [ ] `cargo test --locked` in the screen crate prints no FAILED line, with the fold, the withdrawn card and the success line row drawn whole at 80x24, 70x16 and 60x14.
- [ ] The whole bots vitest suite reports 0 failed, typecheck exits 0 and clippy exits 0.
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
| Phase planned | Done | Spec docs written 2026-12-13 on `3dde91c9091` |
| 020/014 merged | Pending | Built in worktree 733 at `f98c526b3d3`, not yet merged |
| Baseline | Pending | Recorded by the first setup task before any edit |
| Build | Pending | Built in this phase's own numbered worktree |

### Deviations and findings

| Item | Note |
|------|------|
| Build home | The research names 020/014 as the home of ranks 6 and 7. 020/014 was built before the research landed, so both ranks are built here on top of it. |
| Approval digests | The research assumed a parked run keeps its approval digests. A run record keeps only the BOT.md digest, so this phase adds the approval key. |
<!-- /ANCHOR:log -->
