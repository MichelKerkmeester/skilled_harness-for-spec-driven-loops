---
title: "Goal: Phase 3: lists-and-settings"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "lists and settings goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings"
    last_updated_at: "2026-12-29T23:09:19Z"
    last_updated_by: "spec-author"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "003-lists-and-settings"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: lists-and-settings

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The bots, health and settings screens stand in the place of the input as searchable lists and a setting changed on screen acts at once and is kept for the next start.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Bots, health and settings stand in the place of the input between two accent rules, with the transcript above and the two quiet footer rows below. |
| D2 | Settings live in one JSON file `skilled-bots/ui.json` under `XDG_CONFIG_HOME`, else under `~/.config`, written whole through a temporary file and a rename at mode 600. It holds the five display choices only. |
| D3 | A start flag, `NO_COLOR` and `BOTS_NO_MOTION` win over the file for that start. The row shows the value in effect and names the source that wins, and the row is locked for that start. |
| D4 | Typing searches the bots and settings lists. The letter actions `a`, `e`, `p` and `r` move behind `/` on the bots list, and an empty search shows `Nothing matches <text>.`. |
| D5 | A settings change acts at once. `Editor` is read-only and comes from `VISUAL` then `EDITOR`. |
| D7 | A click on a row picks it. A click on the picked row does what `Enter` does, so the mouse alone still opens a bot. |
| D6 | A missing, broken or unwritable settings file never stops the app. A broken file reads as defaults and an unwritable file shows one `Could not save settings:` line while the change holds for this run. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` prints no failed test.
- [x] `cargo clippy --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings` exits 0.
- [x] `rg -n 'skilled-bots/ui.json' .skilled/skills/system-skilled-bots/app/src` prints at least one line and `rg -n 'XDG_CONFIG_HOME' .skilled/skills/system-skilled-bots/app/src` prints at least one line.
- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/acceptance-criteria.md` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings --strict --quiet` prints `RESULT: PASSED`.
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
| Spec packet authored | Done | `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and this file |
| Built and landed | Done | On main as 03833c97562, 2163 passed, 0 failed |

### Deviations and findings

| Item | Note |
|------|------|
| Health listener row has no page to open | The proposal note `scratch/proposals/notes-questions-lists.md:47` says picking a row and Enter opens it. A listener row holds only identity, channel, state and since in `src/model.rs:158-167` and is only text in `src/state/health.rs:141-142`, with no detail read or page. Enter on a listener row therefore does nothing, as REQ-008 states. |
| `r` is a fourth letter action the notes do not name | The notes name `a`, `e` and `p` at `scratch/proposals/notes-questions-lists.md:41`. The code also binds `r` to Refresh on the panel at `src/keys/shell.rs:92-99`. Because typing searches every printable character, `r` also moves behind `/` so a bot name with `r` can be typed. |
| The theme row reads `dark` | The proposal draws `Theme system`. The app has two looks: `ThemeName` in `src/style/look.rs` maps `system` and `dark` to the same dark sheet and nothing reads the colours of the terminal. Two choices that look the same would mislead, so the row offers `dark` and `mono`. |
| The no-state-file sentences move in phase 004 | `.skilled/skills/system-skilled-bots/app/README.md:25` says the binary opens no state file and line 42 says it opens no state file of its own. `.skilled/skills/system-skilled-bots/ARCHITECTURE.md:805` says the crate reads no state file and line 828 says the binary reads environment variables never to find a state file. This phase adds `skilled-bots/ui.json`, so those four lines change in phase 004 and stay out of this phase. |
| Today the settings screen is read-only | `src/state/health.rs:75-76` says nothing is stored and a setting changes only on a restart, `src/update/shell.rs:261-268` opens the sheet read-only, and `src/app.rs:158-167` builds the values from start options. The live change and the file are this phase's work. |
| Editor stays off screen | `src/external_editor.rs:131-145` reads `VISUAL` then `EDITOR` and `src/app.rs:155` stores the command. `Editor` shows that value and cannot change on screen. |
<!-- /ANCHOR:log -->
