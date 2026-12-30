---
title: "Goal: Plan and page design"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "progress board plan and page design goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/001-plan-and-page-design"
    last_updated_at: "2026-12-30T20:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Approved and frozen page Q"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Plan and page design

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One approved plan and one frozen page.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Q is the only source for the look of the board. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] Given the drawn versions, When the operator chooses, Then one page is approved and frozen.
- [x] Every task in `tasks.md` is ticked.
- [x] `validate.sh --strict` prints `RESULT: PASSED` for this phase.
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
| Page design | Done | Round one, three versions in `scratch/design/a`, `b` and `c`, was refused on 2026-12-30: "Way too busy". Round two, `d`, `e` and `f`, was refused the same day: "way too barebones, keep amount of content you had in prev version" and "previous was better". Round three, `g`, `h` and `i`, optimises round one with `sk-code-frontend` and keeps its content. The operator on round three: "I has best styling so far, H bas best overview 'Hero', I best others. But ui/ux is still sketchy, let fresh opus medium refine best of men tioned". Version `j` combined the two and was not chosen: "nah lets just optimize I". Version `k` is I itself with its usability repaired. Added by the operator: the Raycast style of the design library "or another better" one for kanban and timelines (Linear was picked), "for roadmap use route", and the whole collapsed row opens it instead of a button at the right. The Linear look was then stopped: "stop check skilled transcriber app in ai systems and re-use their design system (its swift tho)". Version `k` is built that way and shown, the operator said "I Like it for sure, but lets ask astra medium 6.3 cli codex to refine it", with "a lot of freedom regaridng layout changes" "And optimizing" and a small prompt so the allowance lasts. Astra made version `l`. The question whether to build it was dismissed, with feedback: "should be gap between group parent", "maybe only give parent items a fill and not border", more padding left and right on the roadmap, a Kanban after Notion or ClickUp from Mobbin, "decisions doesnt need search", "kanban dodesnt need search" and "give above all to astra medium again". That is version `m`, built, checked and shown on 2026-12-30. A focus ring that Safari drew after a tap was removed from `m` the same day. The operator then asked for further improvements by DeepSeek flash max and after it Mistral 5 Flash max, "make sure we keep this m new fversion", and let go of `i`, `j`, `k` and `l`. Those rounds are `n` and `o`. They also asked for "a extra new astra medium run after the others are done" "for design proposal", which is `p`, and for Mistral 5 Flash max or high through Vibe for all other work. On `p` the operator said: "It looks good so far btw", "So no complete turn around" "/ direction". Version `q` refines `p` with references from Linear, ClickUp and Notion, as asked, and links to the spec folders and phases after "we dont link to spec folders spec phases properly in artifact". On `q` the operator said: "Kanban looks worse?" and "Kanban should not wrap, it can use full width of page and have overflow if needed" "On desktop that is". So the lanes of `q` stand in one row again, open to done, over the full width and scroll sideways when they do not fit. The checks stand in `scratch/design/checks`. After pictures at 1440, 1280 and 1024 wide the operator approved `q` on 2026-12-30: "Yes, freeze Q". That design system is dark only, so the light look of `k` is derived from its print inks |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->

