---
title: "Feature Specification: Phase 9: one-transcript"
description: "The work of a run stays in the conversation after the run, in the order it happened, with whole thoughts and one wording for cut text."
trigger_phrases:
  - "one transcript"
  - "phase 9 one transcript"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: one-transcript

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-24 |
| **Branch** | `worktrees/824-pi-chat-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 13 |
| **Predecessor** | 008-full-page-chat |
| **Successor** | 010-quiet-tools |
| **Handoff Criteria** | A finished run keeps its work in the conversation, and every criterion is Met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: What stands in the conversation and in which order. The look of a tool call changes in phase 10.

**Dependencies**:
- Phase 8
- `../006-research-pi-chat-ux-parity/research/follow-up/old-run-links.md`: message, run and steps are already linked
- Points 4, 5, 6 and 9 of `../006-research-pi-chat-ux-parity/research/follow-up/older-gaps.md`

**Deliverables**:
- A read path for the steps of a finished run
- One ordered transcript for running and finished turns
- One wording for text that was cut and for rows above
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

When a run ends the app draws no rows for it, and `done in 21s` is all that is left of the work. A long thought can begin in the middle of a sentence, and rows above are announced in four different wordings.

### Purpose

The operator reads afterwards what the bot thought, ran and changed, in the order it happened.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ sed -n '72,77p' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/block.rs
    let steps = &state.steps;
    let working = working_run(state).is_some_and(|run| run.run_id == steps.run_id);
    if !working || steps.bot != state.chat_view.bot {
        return Vec::new();
    }
    let fold = window_fold(state);

$ rg -n 'replied.contains\(id\)' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/timeline.rs
247:                if id.is_some_and(|id| replied.contains(id)) && id != newest {
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Read the steps of a finished run through the `bots` command
- Draw messages, thoughts, steps and answers as one ordered list
- Keep thoughts whole, in grey and open
- Say when text was cut or when the work was not kept, in one wording

### Out of Scope

- Work of runs from before 2026-12-23 - its steps were never recorded
- Higher limits for stored output - the limits protect the store
- Folding of tool calls - phase 10

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/read.rs` | Modify | Asks for the steps of a run |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/data.rs` | Modify | The reads of steps, a few at a time |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` | Modify | Starts the reads near the window |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/kept.rs` | Create | The steps of finished runs |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/kept.rs` | Create | Which runs are read and when |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/timeline.rs` | Modify | Keeps the run of an answered message |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs` | Modify | Steps for more than one run |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/messages.rs` | Modify | The messages of a read |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Modify | Finished runs get rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/kept.rs` | Create | The rows of a finished run |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/block.rs` | Modify | The rows of a run at work |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs` | Modify | Whole thoughts |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | Modify | Draws the rows of finished runs |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/words.rs` | Create | One wording for rows above and for cut output |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | Modify | Message without clock and name columns |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat/` | Modify | The acceptance tests |

**Amended 2026-12-24, from the build.** `.skilled/bin/bots.cjs` and `run-follow.ts` already print the steps of a finished run as JSON, so neither changes.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | After a run its thoughts, steps and answer stand in the conversation in the order they happened, each once |
| REQ-002 | The read path returns only stored text, which was cleaned of known secrets when it was written |
| REQ-003 | A run without a steps file shows its answer and says that the work was not kept |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A thought is drawn whole and stays open after the run |
| REQ-005 | Cut text and rows above are announced in one wording each |
| REQ-006 | The rows on the screen stay in place when a step arrives while the operator reads further up |
| REQ-007 | Opening a conversation reads the steps of the runs near the screen and not of every run |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A test ends a recorded run and finds its thought, commands, edit and answer in order and once each.
- **SC-002**: A test reads a finished run back and finds the hidden mark in place of an invented secret.
- **SC-003**: A test opens a run without a steps file and finds its answer with the line that the work was not kept.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | An answer appears twice or the page jumps | High | Every row has a stable identity from run and step, with a test for each |
| Risk | Reading old steps makes opening slow | Med | Only runs near the screen are read, and the calls are counted |
| Dependency | Run folders are pruned past 200 per bot | Low | The line about work that was not kept |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a run without any step shows its answer alone
- Maximum input: a steps file at its limit of 8 MiB says that the rest was not stored
- Failure path: a steps file that cannot be read counts as not kept and the page still opens
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
