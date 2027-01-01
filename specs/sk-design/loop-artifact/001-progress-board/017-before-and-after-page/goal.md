---
title: "Goal: Before and after page"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "before and after page goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/017-before-and-after-page"
    last_updated_at: "2027-01-01T10:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Built and checked the before and after page"
    next_safe_action: "None in this phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-017"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Before and after page

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A board can tell in plain words how a thing worked before, what changed and how it works now.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One part of the view Overview, with a topic per box and three texts in each. |
| D2 | A board without a topic has no such part. |
| D3 | The texts follow the Human Voice Rules and use plain words. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs` exits 0.
- [x] `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-previews.cjs --check` prints `previews: current`.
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
| Phase | Complete | The part, the command and the guide stand, 138 tests pass |

### Deviations and findings

| Item | Note |
|------|------|
| Operator, 2027-01-01 | "Add to loop artifact a before vs after page outling how the thingn worked before, what changed and how it works in writtennin simpler terms, hvr". Read as a view every board can have |
| Operator, 2027-01-01 | On the first version: "Improve design, also list related specs per group and for bottom footer nav, optimuze design so buttons fit better are better soaved". Read as the related specs in each topic box, and more even buttons in the bar of a phone |
| Operator, 2027-01-01 | On the second version: "Desktop related specs js not vertically centered with chips. Also some text is grey and than after is white. Make all text white" |
| Operator, 2027-01-01 | "Also add reference to it on overview page" |
| Operator, 2027-01-01 | "Merge decisions and change into 1 page." For a phone the same space below the content as at its sides. A group head in List grows with its title, which stops "after 3 sentenves", read as three lines. "not For our artifact but for sk design loop artifact skill and how all artifacts will look" |
| Operator, 2027-01-01 | "Remove before vs after from decisions and make before vs after full part of overview and not its own oage" |
| Operator, 2027-01-01 | "Show as live artifact, base it on spec loop 010 from skilled transcriber" |
| Operator, 2027-01-01 | "Increase bottom mobile page padding beteeen nav and bottom of Page content with 1.5x afterwards this nee template setup is approved. Make sure we update assets, screenshots, design system, skill, readme, router, commands and related skills that use it to use this as the new loop artifact setup. And optimize it more so it barely will use tokens for an ai to create the artifact and update it, as automated as posisble best on perfect design systems etc". The space goes from 16 to 24 px |
<!-- /ANCHOR:log -->

