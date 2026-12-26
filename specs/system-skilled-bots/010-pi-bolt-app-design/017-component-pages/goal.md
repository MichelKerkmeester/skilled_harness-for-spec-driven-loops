---
title: "Goal: Phase 17: component-pages"
description: "The durable directive of phase 17 and the criteria that decide when it is done."
trigger_phrases:
  - "component pages goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/017-component-pages"
    last_updated_at: "2026-12-26T20:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Wrote the goal of the component pages"
    next_safe_action: "Execute the open tasks of tasks.md"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2fdf3014-90ce-41cd-9227-a76ea9fdb63a"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 17: component-pages

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give every part of the terminal app a page, a picture and a link to its source, held to the code by a test.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One folder per part with a page, a link to the picture and a link to the source, as in the design system of the Skilled Transcriber. |
| D2 | One picture per part with all its states, about 35 small files in the repository, drawn by a script from the gallery of the app and never by a browser. |
| D3 | A test fails when a part has no page or picture, or when either is older than the code. |
| D4 | This phase describes the app and changes nothing in it. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --test gallery` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exits 0 with `every_component_has_its_page_and_picture` among the passed tests.
- [x] `ls .skilled/skills/system-skilled-bots/assets/screenshots/components/*.png | wc -l` prints 33.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/017-component-pages --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/017-component-pages/acceptance-criteria.md` prints nothing.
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
| Asked for | Done | Operator, 2026-12-26: "Analyxe skilled transcriber app its design system we need something similar for our terminal app symlinks to components with screenshot and a md describing compoment usage etc" |
| Place and pictures | Done | Operator, 2026-12-26: "New phase in 010 (Recommended)" and "One per component (Recommended)" |
| Build | Done | All 35 pages and 33 pictures are compared with the code. The whole app suite: 2000 passed, 0 failed. Clippy and fmt exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| 33 pictures, not 35 | Two parts draw nothing by themselves, so their folders link the picture of the part that shows them |
<!-- /ANCHOR:log -->
