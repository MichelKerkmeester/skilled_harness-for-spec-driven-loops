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
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 100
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

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/needs-you.vitest.ts -t withdrawn)` prints 0 failed, with a removed, a disabled and a re-approved bot's items reading `withdrawn`. Evidence: 5 passed, 0 failed on 2026-12-21.
- [x] A withdrawn item's answer and resume are each refused `item-withdrawn`, pinned by passing cases in `answer.vitest.ts` and `resume.vitest.ts`. Evidence: cases `refuses an answer to a withdrawn item and writes nothing` and `refuses the resume of an item whose approval changed` passed.
- [x] `bots status` text ends a bot row with `since approval <approvedAt>: <done> of <n> runs done`, pinned by a passing case in `status.vitest.ts`. Evidence: case `bot row reads the success line since the approval` passed.
- [x] `cargo test --locked` in the screen crate prints no FAILED line, with the fold, the withdrawn card and the success line row drawn whole at 80x24, 70x16 and 60x14. Evidence: crate suite in UTC 2026-12-21: 1,258 passed, 0 failed, 1 ignored, `cargo fmt --check` and clippy with `--all-targets -D warnings` exit 0. The goal log records the frame review.
- [x] The whole bots vitest suite reports 0 failed, typecheck exits 0 and clippy exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0, clippy exit 0.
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
| 020/014 merged | Done | `git log --oneline --grep 'fold expired questions on the screen' | head -1` printed `f98c526b3d3`; `rg -n 'PageItem::Expired' bots-tui/src/state/timeline.rs` printed lines 232 and 361 |
| Baseline | Recorded at closeout | Not run by this phase's builder. The whole suite recorded at `5c64308c0ec`, which lacks this phase, printed 3,294 passed, 1 skipped, 0 failed. The builder captured no baseline before the edit, because the brief restricted vitest to named files. No crate or clippy baseline exists |
| Build | Done | Built in worktree `761-r024-007`; all tasks complete, gates green (see below) |

### Verification evidence and red-first log

| Item | State | Evidence |
|------|-------|----------|
| Final named files at build time | Done | Instruction restricted vitest to named files; final named suite plus command-assets and cli-golden-output: 11 files, 270 passed, 0 failed. Typecheck exit 0. Cargo test: 1191 passed across targets, 0 failed. Clippy and fmt check exit 0. |
| Red first: approval key and summary | Failed before fix | `npx vitest run tests/approval.vitest.ts tests/status-index.vitest.ts ... -t 'approval key|stamps the same approval key|summary carries the run'` failed: `approvalKeyOf is not a function`; `summarizeRecord(...).approvalKey` was `undefined`. |
| Red first: status/runs success line | Failed before fix | `tests/status.vitest.ts` `since approval` failed with `approvalKeyOf is not a function`; `tests/run-history.vitest.ts` failed with `payload.run.sinceApproval` received `undefined`. |
| Red first: withdrawn state, answer, resume, board, CLI | Failed before fix | 15 tests in the initial red run failed on the unchanged code: withdrawn listing, answer, resume, board, status item row, inbox/show ordering and card/screen cases; e.g. `status.vitest.ts` item row received `state: 'needs-you'`, `run-history.vitest.ts` `sinceApproval` undefined. |
| Red first: Rust screen | Failed before fix | New Rust cases failed to compile on the unchanged tree (`ItemState::Withdrawn`, `withdrawn_cause`, `SinceApproval` absent) and then `withdrawn_questions_fold_beside_expired_with_both_counts` failed at 70x16 (`group hint missing`) before the group-line and render-width fixes. |
| Reviewed golden frames | Reviewed | `bots-tui/tests/golden/withdrawn.txt`: 36 blocks: `withdrawn: the folded group`, `withdrawn: the card`, `withdrawn: the run detail success line` at 80x24, 70x16 and 60x14 in color, c256, rgb and mono; `rg -n '…' tests/golden/withdrawn.txt` prints nothing. |
| Edge cases (CHK-022) | Tested | Empty window and keyless/missing-key record in approval/status/needs-you tests; missing checkout root and record fallback in `needs-you.vitest.ts`; precedence and kinds in `needs-you.vitest.ts` and `answer.vitest.ts`; reversal (`clearSwitch`) in `needs-you.vitest.ts`; manual re-approval same key in `approval.vitest.ts`. |
| CHK-030 secret/text diff | Named line | `git diff -U0 -- runtime/lib .skilled/bin/bots.cjs | rg -n '^\+.*(question|prompt|answer\.text|secret)'` printed one added line, `timeline.ts` formatting an item line from `entry.question` (existing field, never printed from a new field); no new field or line carries question/answer/prompt/secret text from the approval or item questions beyond existing reads. |
| Docs | Done | `rg -n 'withdrawn' USER-GUIDE.md DESIGN.md` prints lines in both; `rg -n 'since approval' USER-GUIDE.md` prints lines. |
| Pictures | Retaken headless | `capture.sh --set desktop --no-window` exit 0 (shots 118, 119, 127, 128); `--set phone --no-window` exit 0 (shots 05, 12); index version 1.7.0.0 and contact-sheet head bumped. |

### Deviations and findings

| Item | Note |
|------|------|
| Build home | The research names 020/014 as the home of ranks 6 and 7. 020/014 was built before the research landed, so both ranks are built here on top of it. |
| Approval digests | The research assumed a parked run keeps its approval digests. A run record keeps only the BOT.md digest, so this phase adds the approval key. |
<!-- /ANCHOR:log -->
