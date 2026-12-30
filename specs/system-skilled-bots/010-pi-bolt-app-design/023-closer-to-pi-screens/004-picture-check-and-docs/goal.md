---
title: "Goal: Phase 4: picture-check-and-docs"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "picture check and docs goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs"
    last_updated_at: "2026-12-30T00:00:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "ses_d3bee18f5ffe3kCQZbASmM5Wqf"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: picture-check-and-docs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** All seventeen approved screens stand in the real app beside their proposals with no open P0 or P1 fault and every doc and picture matching what the app draws.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The reviewer is a fresh run of Mistral 5 Flash at high effort through the Vibe CLI that built none of the screens. It grades each picture P0, P1 or P2 by `../scratch/RULES.md`. |
| D2 | The review loop ends after 3 rounds at the latest or at the first round whose P0 and P1 count does not fall. That round stops with its findings kept. |
| D3 | The pictures show the running app on the invented data of the proposals. Capture uses the built binary and the stand-in only, never a browser on the Mac. |
| D4 | Where a proposal asks for a fact the app does not have, the safety rule of `../scratch/RULES.md` wins. Pictures show only facts the app has. |
| D5 | The whole suites run as heavy runs on GitHub, with the server as a second Linux on macOS and on Linux. A suite on the Mac never starts a browser. |
| D6 | No release and no tag is part of this phase. The changelog entry and its metadata move to version 1.19.0.0. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -name '*.png' | wc -l` prints 34 and `rg -n '^Final: P0 0, P1 0' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line.
- [x] `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` and `cargo clippy --all-targets --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml -- -D warnings` exit 0 on macOS and on Linux.
- [x] `(cd .skilled/skills/system-skilled-bots/backend && npx vitest run)` exits 0 on macOS and on Linux.
- [x] `DS=.skilled/skills/system-skilled-bots/app/design-system && python3 $DS/scripts/component-pages.py --check && python3 $DS/scripts/check-readme-shape.py && python3 $DS/scripts/component-links.py --older` prints `issues 0` and lists no picture older than its code.
- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/acceptance-criteria.md` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Spec and plan authored | Done | This packet, 2026-12-30 |
| 34 pictures | Done | In `pictures/`, drawn on the server from the running app |
| Review and repairs | Done | 2 rounds in `review.md`, no open P0 or P1 |
| App suite on Linux | Done | 2163 passed, 0 failed, run 52817959416 at 3e3095ee7e2 |
| App suite on macOS | Done | 2163 passed, 0 failed, run 52817959416 at 3e3095ee7e2 |
| Backend suite on Linux | Done | 7021 passed, 0 failed, run 52817959416 at 3e3095ee7e2 |
| Backend suite on macOS | Done | 7029 passed, 0 failed, run 52817959416 at 3e3095ee7e2 |
| Docs and version 1.19.0.0 | Done | The changelog entry and four version lines stand, no tag |

### Deviations and findings

| Item | Note |
|------|------|
| D1 amended | The operator moved the building and the reviews from Sonnet 5.6 to Mistral 5 Flash on 2026-12-30. The parent goal records it as D4, and D1 follows it here. |
| F1 Effort word in the footers | The app has no effort field, but the model id may carry the effort as a suffix, as `deepseek-v4.1-flash#high` does. Phase 001 draws it from there. The capture data uses that id, so the pictures read as the proposals. |
| F2 Theme system on the settings screen | The proposals show `→ Theme system` at `../scratch/proposals/settings-120.txt:28` and `settings-80.txt:12`. The app stores `dark` or `mono` only (`.skilled/skills/system-skilled-bots/app/src/state/health.rs:80` and the default `dark` at line 98) and maps `--theme system` to dark (`.skilled/skills/system-skilled-bots/app/src/app.rs:158-161`). No system theme fact exists. The pictures and the settings doc show the theme the app has, `dark` or `mono`. |
| F3 No macOS app suite job in CI | The job `bots-tui` in `.github/workflows/bots-runtime.yml` runs on `ubuntu-latest` only. This phase gives it a system matrix with `macos-latest`. |
| F4 Question labels in the proposals | `../scratch/proposals/notes-questions-lists.md:13` and line 22 say the app has no question labels and short labels would need a new fact. `.skilled/skills/system-skilled-bots/app/src/model.rs:297-301` holds `id` and `text` only. D7 of the parent goal fixes the tabs as `Question 1` to `Question 8` with no new runtime field. The ask-many and ask-many-send pictures use `Question 1` to `Question 3`. |
<!-- /ANCHOR:log -->
