---
title: "Goal: Phase 19: app-folder"
description: "The durable directive of phase 19 and the criteria that decide when it is done."
trigger_phrases:
  - "app folder goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/019-app-folder"
    last_updated_at: "2026-12-27T18:50:00Z"
    last_updated_by: "claude-code"
    recent_action: "Merged the four workers in the build copy and started the review"
    next_safe_action: "Review the findings, repair them, then run the final checks and land"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "49c669f9-9746-49e6-8bb3-4ed7a704b666"
      parent_session_id: null
    completion_pct: 60
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 19: app-folder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give the bots skill three clear parts: `app` for the terminal app, `backend` for the engine and `scripts` for the skill itself.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The content of `bots-tui` stands straight in `app/`. The rest of `runtime` is `backend/`. |
| D2 | `scripts/` keeps `bot-check.cjs`, `recipe-instantiate.cjs`, `capability-report.cjs`, `factory.cjs` and `fixtures/`. The table in section 3 of `spec.md` places the others. |
| D3 | No bot, command or screen acts differently. No link or copy stands at an old place. |
| D4 | Workers are `opencode-go/muse-ember-1.1` through OpenCode, `#max` for the code and `#high` for documents. Each works in a copy, a second run reviews, the lead lands it on local `main`. A push needs its own yes. |
| D5 | The rented server is not touched before its 24 hours are over. |
| D6 | README files, screenshots, the design system folder, the skill and related documents move in the same change. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `git ls-files .skilled/skills/system-skilled-bots/runtime | wc -l` prints 0.
- [x] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` and `cargo test` in `.skilled/skills/system-skilled-bots/app` print no failed test on macOS and Linux.
- [x] `node .skilled/skills/system-skilled-bots/backend/scripts/upgrade-drill.cjs --from v4.2.2.2` and `docker/check-image.sh` of the skill exit 0.
- [x] `node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots` exits 0.
- [x] `validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/019-app-folder --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|'` on its `acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Asked for | Done | Operator, 2026-12-27: "Justnlike skilled transcriber we want an app folder inside skilled bots" |
| Widened | Done | Operator, 2026-12-27: "Runtime renamed to backend or something idk make clear split between app, skilled bots backend and skill scripts" |
| Plan | Done | Callers measured, places settled in section 3 of `spec.md` |
| Base in a build copy | Done | 1,105 files moved, 331 files with repaired paths, no file left under `runtime/`, typecheck exit 0. Nothing of it is on main |
| Four workers | Done | Their changes are read, corrected and together in the build copy. Typecheck and hub check exit 0, the citation count is the same as before |
| Review | In progress | One Muse Ember run at max reads the whole change. Both whole suites, the drill and the image check wait for its repairs |
| Review of the whole change | Done | scratch/review.md: no P0, three P1 repaired, tests run from 3dd84f3da0c |
| Landed | On local main, not pushed | Commit aa7d17a3119, 1,114 renames. Both suites, the drill, the image check and the host proof passed on 3dd84f3da0c of the copy |

### Deviations and findings

| Item | Note |
|---|---|
| Closed | Every criterion is met on 2026-12-27 |
| `factory.cjs` stays | Installed jobs of the software factory start it by its path |
| Goal criteria of packets 010 and 014 name `runtime` | Their paths are amended on 2026-12-27 |
<!-- /ANCHOR:log -->
