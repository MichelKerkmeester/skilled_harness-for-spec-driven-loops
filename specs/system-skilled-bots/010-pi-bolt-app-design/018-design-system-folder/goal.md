---
title: "Goal: Phase 18: design-system-folder"
description: "The durable directive of phase 18 and the criteria that decide when it is done."
trigger_phrases:
  - "design system folder goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/018-design-system-folder"
    last_updated_at: "2026-12-27T15:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Landed the folder on local main"
    next_safe_action: "Review the folder and decide on a push"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "353b8a7f-3302-45d6-8348-a35183563077"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 18: design-system-folder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give the bots terminal app a design system folder that mirrors the one of the Skilled Transcriber, READMEs included, and hold it to the code.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The folder is `.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system`, with the folders, file names and README forms of the example. Each difference stands in section 3 of `spec.md` with its reason. |
| D2 | `design/` keeps only the two frame documents and their script, since the frame tests and CI read them there. |
| D3 | READMEs and pictures are real files here, source files are links. Lists, links and tables come from a script. |
| D4 | Pictures are drawn from the test frames with invented data, never by a visible browser. |
| D5 | This phase describes the app and changes nothing in it. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `component-pages.py --check` and `check-readme-shape.py` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/scripts` print `issues 0` and exit 0.
- [x] `ls -d` counts 9 atoms, 12 molecules, 14 organisms, 5 token folders and 13 pages in the new folder.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0 with no failed test.
- [x] `validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/018-design-system-folder --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|'` on its `acceptance-criteria.md` prints nothing.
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
| Asked for | Done | Operator, 2026-12-27: "check skilled transcriver's design system folder, and add phase that we mimic that 1:1 also with readme's etc" |
| Reading taken | Stated | "We" is the bots terminal app, as in the same request of phase 17. The operator did not name the app |
| Plan | Done | The example was read and mapped folder by folder. Its own checks print `issues 0` on 2026-12-27 |
| Build | Approved | Operator, 2026-12-27: "Yes, build it now (Recommended)", with Muse Ember workers, landed on local `main` only. A push needs its own yes |
| Shared base and two workers | Done | Moved parts, both manifests, README template and folder rule stand in a build copy, commit 09ce48e9880 there. Scripts and tests are with two workers. Nothing of it is on main |
| Scripts, page pictures, guides and recipes | Done | Built by five workers and merged in the build copy, commit 26bda68a84a there. The three Rust test files pass. Writers of the part pages and app pages run. Nothing of it is on main |
| Root pages, link repairs, CI step and picture copies | Done | Build copy commit a664813b059: 27 script tests and the 6 gallery tests pass, the catalogue was looked at headless at 360, 1000 and 1600 pixels. Six writers of pages run or ended. Nothing of it is on main |
| Second reading of the pages | Done | All pages written, checks clean on 95 documents, three of eight readers merged in the build copy. Nothing of it is on main |
| Landed | Done | Commit 9daf6b1c037 on local main. Whole app suite: macOS 2,004 passed, 0 failed, 2 ignored, Linux 2,004 passed, 0 failed, 2 ignored |

### Deviations and findings

| Item | Note |
|------|------|
| README check of this repository | `validate_document.py` wants a first section named Overview, which the example does not have. Its list of skipped paths takes this folder, and the shape check of the example takes over |
<!-- /ANCHOR:log -->
