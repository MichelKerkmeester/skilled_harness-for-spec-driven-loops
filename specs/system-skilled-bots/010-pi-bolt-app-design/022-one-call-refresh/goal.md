---
title: "Goal: Phase 22: one-call-refresh"
description: "The durable directive of phase 22 and the criteria that decide when it is done."
trigger_phrases:
  - "one call refresh goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/022-one-call-refresh"
    last_updated_at: "2026-12-28T06:20:00Z"
    last_updated_by: "claude-code"
    recent_action: "Landed the phase on origin/main"
    next_safe_action: "Review the P2 of a run that ends while a poll is out"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "e7761023-7844-476c-bb65-7a3c7ea2dbe6"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 22: one-call-refresh

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** An open bots terminal app starts one process for each refresh and rests when nobody uses it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The number of the contract stays 2. An older `bots` command still gives a full screen. |
| D2 | A new question may ring up to 30 seconds late on a screen that nobody touched for five minutes. |
| D3 | The merged read opens nothing that its parts refuse alone. |
| D4 | The rented server is not touched while it counts its 24 hours. |
| D5 | README files, screenshots, the design system folder, the skill and related documents move in the same change. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test` in `.skilled/skills/system-skilled-bots/app` prints no failed test on macOS and Linux.
- [x] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and Linux.
- [x] `scratch/review.md` holds no open P0 or P1.
- [x] `validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/022-one-call-refresh --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|'` on its `acceptance-criteria.md` prints nothing.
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
| Approved | Done | Operator, 2026-12-28: "Let's do it", to one small phase on the Mac for the wrong wording, the lost indent and the heavy refresh while the server counts |
| Code and tests | Done in a copy | Commit 29104841a61 of the work copy |
| Documents | Done in the copy | The guides, the page of the part and the changelog v1.8.0.0 |
| Second review | Passed | One P1 found and repaired, one P2 stays open. `scratch/review.md` |
| Suites | Passed | 0 failed on macOS and Linux for the app and the backend. The numbers stand in `implementation-summary.md` |
| Landing | On origin/main | Commit 203c8dd8a78 on 2026-12-28 |

### Deviations and findings

| Item | Note |
|---|---|
| Seen and not repaired | The first line of a long setting draws without bold. A cache of the translated code would halve each call again and needs its own yes |
<!-- /ANCHOR:log -->
