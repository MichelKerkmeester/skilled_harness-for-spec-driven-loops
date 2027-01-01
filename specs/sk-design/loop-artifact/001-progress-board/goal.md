---
title: "Goal: Optional progress board for deep loops and nested goals"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "progress board goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board"
    last_updated_at: "2026-12-31T16:45:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned phases 011 to 015: records, design system, one command, token proof and the loop"
    next_safe_action: "Get the yes on page and plan, then start the loop in phase 015"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-parent"
      parent_session_id: null
    completion_pct: 67
    open_questions: []
    answered_questions: []
---
# Goal: Optional progress board for deep loops and nested goals

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Any deep loop and any parent goal with child goals can have a progress board that is built from its records, after the operator said yes once.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One generator and one rule file serve every command and skill. |
| D2 | No board exists without a stored yes, and the stored answer is never asked again. |
| D3 | An item is Done only when its record says so. An unreadable state is unknown. |
| D4 | One page, with the views of D16. |
| D5 | A failing board never stops or fails a loop. |
| D6 | The pages stand in the owner folder. Pages and notes stay out of git unless the operator says otherwise. |
| D7 | Page, generator and rule file live in the mode `sk-design-loop-artifact`. |
| D8 | An AI never reads or writes the page. The mode has its own `DESIGN.md`. |
| D9 | Replaced by D16. |
| D10 | The mode follows the standards of `sk-doc` in full. |
| D11 | Replaced by D21. |
| D12 | A build runs as a deep loop of at most 3 rounds. Commits are allowed, a push needs a yes. |
| D13 | Ended on 2026-12-31. |
| D14 | Small and quick: code only for what normal use can hit, one case per cause. |
| D15 | Astra only when a pinned check needs it. |
| D16 | From phase 010 on the page is the design in `010-board-redesign/scratch/designs/e-final/`: one page with Overview, Board, List, Graph and Decisions. |
| D17 | The records give the whole board. Notes are optional. |
| D18 | Only a typed `/design:board` is the yes of D2. A loop, a goal and a request in plain words ask once. |
| D19 | After the yes a loop item and a save build the board again. An agent only brings it online. |
| D20 | A board costs an agent at most 3,000 tokens at any packet size. A test guards it. |
| D21 | Mistral 5 Flash high through Vibe builds and reviews in the loop of phase 015. |
| D22 | Overview also tells the before and after when the notes hold one. |
| D23 | `show` names the next step. Nobody writes a note per item. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each binds as if written here. Phases 001 to 016 are closed.

| Phase | Goal document |
|-------|---------------|
| 017-before-and-after-page | `017-before-and-after-page/goal.md` |
| 018-cheap-updates | `018-cheap-updates/goal.md` |
| 019-pages-in-the-packet | `019-pages-in-the-packet/goal.md` |
| 020-one-question-in-the-same-words | `020-one-question-in-the-same-words/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` exits 0.
- [x] `loop.cjs status` on `008-loop-board-build` prints `"stop":"done"`.
- [x] Every acceptance row of every phase is Met with evidence.
- [x] A real loop of three items ends with three items under Done on its board, with no build started by hand.
- [x] The `sk-doc` validators for skills, catalogs, playbooks and hub routing exit 0 on the mode and its hub.
- [x] The existing loop, goal and command suites match their counts from before the build.
- [x] `loop.cjs status` on `015-design-system-build-loop` prints `"stop":"done"`.
- [x] A fresh agent makes a right board of a packet of 160 phases within 3,000 tokens.
- [x] A packet with a yes keeps its board current without a build by hand.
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
| Plan | Done | The operator said yes on 2026-12-30 |
| Page design | Done | The operator said "Yes, freeze Q" on 2026-12-30 |
| Structure | Done | The operator asked for a "multi ohased parent with nested goals and deep:loop" on 2026-12-30 |
| Build | Done | 14 of 14 loop items verified, `loop.cjs status` prints `"stop":"done"`. The code stands in `6d280357935` |
| Proof | Done | 2,150 tests, 20 pictures, eleven conversations and a real loop pass |
| Review | Done | Four DeepSeek rounds and two Mistral reviews found no P0 and no P1. The report stands in `009-review-progress-board-build/review/review-report.md` |
| Redesign | Done | The operator on 2026-12-31: "Yes, final and start" |
| Design system | Done | All eleven loop items of phase 015 are verified. A fresh agent made a right board of 160 phases for 1,710 tokens |

### Deviations and findings

| Item | Note |
|------|------|
| `phases.json` | No packet in this repository has one, so the phase folders are the main source |
| Completion script | It reports gaps on closed packets, so the board reads the closing records itself |
| Night of 2026-12-30 | The operator: "continue autonomously persisted post in session handover dont wait for me to answer questions, continue as recommended always and push things back to do need human decisions untill i wake up at 06:00" |
| Operator, 2026-12-30 evening | "Yes, repair and pin" for the outside checks of the generator. Done in `578188b3466`. The contract now says that `todo` leaves out open items ("Correct the contract") |
| Operator, 2026-12-30 evening | "Yes, when all 14 pass" for the push of the branch and the join to main. If one item fails, nothing is pushed |
| Operator, 2026-12-31 | "Yes to both". The loop gets one line that skips the first check of `review-generator`, because the lead wrote the review file before the item started. The kanban shows the date of a card on its own line, in the page and in the approved template, because Mistral judged the hanging dot as a fault |
| Operator, 2026-12-31 | Yes to new words for AC-018: "opens no design file and no page part". The first words asked for `SKILL.md` only, but `SKILL.md` itself points to two more files |
| Operator, 2026-12-31 | Yes to ticking the three met criteria in the pinned goal of phase 008 |
| Operator, 2026-12-31 | The review: "dont use vibe" for the DeepSeek rounds, two Mistral 5 Flash runs "As replacement for 2 deepseek opencode", those two through Vibe because the API allowance was used up, "No, close it now" for a last round, and "Repair all 4" |
| Operator, 2026-12-31 afternoon | "Plan phases so we naken proper design system so it doesnt take much tokens to pop up a artifact like this", "Yeah optimize that too", "Should be as automated as possible", "Use mistral flash hogh or max as needed" and "Update loop, goal, state erc". That changed D4, D8 and D9 through D16 to D21 |
| Reader on a large packet | On 159 real phases it found 495 items, called 248 unknown and asked for 123 notes. One cause is that a status with a colon, such as `Done: closed on ...`, is not read |
| First text of D9 | The page is version Q, approved on 2026-12-30 and frozen in `001-plan-and-page-design/scratch/design/q/template.html`. |
| First text of D11 | Mistral 5 Flash at max or high through Vibe builds. Astra medium reviews the state reader and the link to the loop runner. |
| First text of D13 | Until 2026-12-31 06:00 the build runs on without questions. A push, a join and what cannot be undone wait for the operator. |
| Operator, 2026-12-31 evening | "Yes, final and start" for page and loop, and "mistral cli vibe flash 5 at high level" as the answer to what happens when the Mistral week runs out. Read as: every step on high, and wait when it runs out |
| Operator, 2026-12-31 evening | "Yes, push to main (Recommended)" for the push of phases 010 to 015 to main |
<!-- /ANCHOR:log -->

