---
title: "Tasks: Phase 3: lists-and-settings"
description: "The ordered tasks of phase 3 with one file and one check for each task."
trigger_phrases:
  - "lists and settings tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: lists-and-settings

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the notes and the six proposal frames for the three screens exist (`.skilled/skills/system-skilled-bots/README.md`). Verify: `test -f specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/proposals/notes-questions-lists.md` exits 0.
- [ ] T002 Confirm today's settings row tells the operator the settings come only from start flags (`.skilled/skills/system-skilled-bots/app/src/state/health.rs`). Verify: `rg -c 'Set when the screen starts' .skilled/skills/system-skilled-bots/app/src/state/health.rs` prints 1.
- [ ] T003 Confirm the four letter actions on the bots list today (`.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`). Verify: `rg -c "Char\\('(a|e|p|r)'\\)" .skilled/skills/system-skilled-bots/app/src/keys/shell.rs` prints 4.
- [ ] T004 Confirm the two README sentences that phase 004 changes (`.skilled/skills/system-skilled-bots/app/README.md`). Verify: `rg -c 'opens no state file' .skilled/skills/system-skilled-bots/app/README.md` prints 2.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Read `XDG_CONFIG_HOME` and `HOME` and pass the config folder into the app start (`.skilled/skills/system-skilled-bots/app/src/main.rs`). Verify: `rg -c 'XDG_CONFIG_HOME' .skilled/skills/system-skilled-bots/app/src/main.rs` prints 1.
- [ ] T006 Add the config path `skilled-bots/ui.json`, the five file fields, the defaults and the whole-file write through a temporary file in the same folder and a rename at mode 600 (`.skilled/skills/system-skilled-bots/app/src/lib.rs`). Verify: `rg -c 'skilled-bots/ui.json' .skilled/skills/system-skilled-bots/app/src/lib.rs` prints 1.
- [ ] T007 Load the settings file at start, apply a changed setting to the draw options, notice flags, motion and mouse at once, and save each change with the one-line `Could not save settings:` error on a failed write (`.skilled/skills/system-skilled-bots/app/src/app.rs`). Verify: `rg -c 'Could not save settings:' .skilled/skills/system-skilled-bots/app/src/app.rs` prints 1.
- [ ] T008 Add a public mouse capture setter so the `Mouse` row turns capture on or off while the screen runs and the guard restores the current choice (`.skilled/skills/system-skilled-bots/app/src/terminal.rs`). Verify: `rg -c 'pub fn .*mouse' .skilled/skills/system-skilled-bots/app/src/terminal.rs` prints 1.
- [ ] T009 Rework the health and settings data: six settings rows, fixed values, effective values, override source, search match, health problem count and the defaults of a missing file (`.skilled/skills/system-skilled-bots/app/src/state/health.rs`). Verify: `rg -c 'dark or mono' .skilled/skills/system-skilled-bots/app/src/state/health.rs` prints 1.
- [ ] T010 Add the picked row and search text fields for the bots, health and settings lists, with the typed search documented for the app loop (`.skilled/skills/system-skilled-bots/app/src/state/mod.rs`). Verify: `rg -c 'typed search' .skilled/skills/system-skilled-bots/app/src/state/mod.rs` prints 1.
- [ ] T011 Add the action variants for typed search, search delete, list pick up, list pick down and setting change (`.skilled/skills/system-skilled-bots/app/src/keys/mod.rs`). Verify: `rg -c 'list pick' .skilled/skills/system-skilled-bots/app/src/keys/mod.rs` prints 1.
- [ ] T012 Draw the flat bots list in the input band: header with count and needs-you count, search line `>`, one row per bot in attention order, state mark and whole state words, details, times with words and the one-line `Nothing matches <text>.` empty result (`.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs`). Verify: `rg -c 'Nothing matches' .skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` prints 1.
- [ ] T013 Draw the health and settings lists in the input band: health title and problem count, picked `›` with band, repair lines under their bot, listener after a blank row, six settings rows with picked `→`, explanation under the list and the hint `Type to search · Enter/Space to change · Esc to close` (`.skilled/skills/system-skilled-bots/app/src/components/health_page.rs`). Verify: `rg -c 'Type to search' .skilled/skills/system-skilled-bots/app/src/components/health_page.rs` prints 1.
- [ ] T014 Make the flat bots list entries, its pick and its click targets match the rows the draw lays out (`.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs`). Verify: `rg -c 'Nothing matches' .skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` prints 1.
- [ ] T015 Measure the three lists in the input band between two accent rules and map a click on any row to that row's entry (`.skilled/skills/system-skilled-bots/app/src/layout/palette.rs`). Verify: `rg -c 'row_at|Row|row' .skilled/skills/system-skilled-bots/app/src/layout/palette.rs` prints more than 0.
- [ ] T016 Draw the three lists in the input band with the transcript above and the two quiet footer rows below, and draw no BOTS header or key legend bar around them (`.skilled/skills/system-skilled-bots/app/src/screens/mod.rs`). Verify: `rg -c 'draw_health|draw_list_layer' .skilled/skills/system-skilled-bots/app/src/screens/mod.rs` prints 2.
- [ ] T017 Bind bots list keys: printable types search, `/` opens actions, `Esc` clears then closes, arrows move the pick and `Enter` opens the picked bot (`.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`). Verify: `rg -c 'type to search' .skilled/skills/system-skilled-bots/app/src/keys/shell.rs` prints 1.
- [ ] T018 Bind health list keys: `↑` and `↓` move the pick, `Enter` opens the picked bot and `i` keeps showing ids (`.skilled/skills/system-skilled-bots/app/src/keys/health.rs`). Verify: `rg -c 'Enter open' .skilled/skills/system-skilled-bots/app/src/keys/health.rs` prints 1.
- [ ] T019 Bind settings list keys: `↑` and `↓` move the pick, `Enter` and `Space` change the picked setting, printable types search and `Esc` clears then closes (`.skilled/skills/system-skilled-bots/app/src/keys/health.rs`). Verify: `rg -c 'Space' .skilled/skills/system-skilled-bots/app/src/keys/health.rs` prints 1.
- [ ] T020 Handle bots search typing, search delete, pick movement, open picked bot and clear search, with no panel filter left behind (`.skilled/skills/system-skilled-bots/app/src/update/lists.rs`). Verify: `rg -c 'search' .skilled/skills/system-skilled-bots/app/src/update/lists.rs` prints at least 1.
- [ ] T021 Handle health Enter open, settings change cycles and the locked override rows, and open the `/` actions menu from the bots list (`.skilled/skills/system-skilled-bots/app/src/update/shell.rs`). Verify: `rg -c 'wins this start|settings' .skilled/skills/system-skilled-bots/app/src/update/shell.rs` prints at least 1.
- [ ] T022 Route keys and mouse clicks on the three lists: a click picks a row without opening it, a click on the picked row does what Enter does, a click on a detail or repair row picks its bot, and clicks on blank rows do nothing (`.skilled/skills/system-skilled-bots/app/src/update/mod.rs`). Verify: `rg -c 'panel_hit_at|on_click' .skilled/skills/system-skilled-bots/app/src/update/mod.rs` prints at least 1.
- [ ] T023 Add the key, search, empty-search, health-open, settings-change, override and settings-file cases with a temporary config folder from `test_dir` (`.skilled/skills/system-skilled-bots/app/tests/render_keys.rs`). Verify: `rg -c 'Nothing matches' .skilled/skills/system-skilled-bots/app/tests/render_keys.rs` prints at least 1.
- [ ] T024 Add the bots click pick, flattened list and timed-age cases (`.skilled/skills/system-skilled-bots/app/tests/panes/panel.rs`). Verify: `rg -c 'for 41s|Nothing matches' .skilled/skills/system-skilled-bots/app/tests/panes/panel.rs` prints at least 1.
- [ ] T025 Add the flat bots list title, search and 59 and 60 column cases (`.skilled/skills/system-skilled-bots/app/tests/panes/column.rs`). Verify: `rg -c 'Bots \\(3\\)|search' .skilled/skills/system-skilled-bots/app/tests/panes/column.rs` prints at least 1.
- [ ] T026 Update the health and settings drawn frames for 120 and 80 columns, the problem count, the Enter open cases and the empty search line (`.skilled/skills/system-skilled-bots/app/tests/panes/drawn.rs`). Verify: `rg -c '4 problems|Enter open' .skilled/skills/system-skilled-bots/app/tests/panes/drawn.rs` prints at least 1.
- [ ] T027 Update the sheet-over-welcome cases for the new health and settings placement (`.skilled/skills/system-skilled-bots/app/tests/panes/timeline.rs`). Verify: `rg -c 'health_and_settings_sheets_cover_the_welcome_block' .skilled/skills/system-skilled-bots/app/tests/panes/timeline.rs` prints 1.
- [ ] T028 Update the golden entries for the changed bots, health and settings frames (`.skilled/skills/system-skilled-bots/app/tests/golden.rs`). Verify: `rg -c 'lists_entries|panels_entries' .skilled/skills/system-skilled-bots/app/tests/golden.rs` prints at least 2.
- [ ] T029 Rewrite the recorded list frames for the changed bots and health states (`.skilled/skills/system-skilled-bots/app/tests/golden/lists.txt`). Verify: `rg -c '^=== ' .skilled/skills/system-skilled-bots/app/tests/golden/lists.txt` prints more than 0.
- [ ] T030 Rewrite the recorded panel frames for the changed settings and list states (`.skilled/skills/system-skilled-bots/app/tests/golden/panels.txt`). Verify: `rg -c '^=== ' .skilled/skills/system-skilled-bots/app/tests/golden/panels.txt` prints more than 0.
- [ ] T031 Update the sidebar gallery states for the flat bots rows and search states (`.skilled/skills/system-skilled-bots/app/tests/gallery/lists.rs`). Verify: `rg -c 'sidebar' .skilled/skills/system-skilled-bots/app/tests/gallery/lists.rs` prints at least 1.
- [ ] T032 Update the health and settings gallery states for the six rows and the new placement (`.skilled/skills/system-skilled-bots/app/tests/gallery/panels.rs`). Verify: `rg -c 'health_pages' .skilled/skills/system-skilled-bots/app/tests/gallery/panels.rs` prints at least 1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T033 Run the whole app suite once from the final state (`.skilled/skills/system-skilled-bots/app/Cargo.toml`). Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` prints no failed test.
- [ ] T034 Run the linter over every target (`.skilled/skills/system-skilled-bots/app/Cargo.toml`). Verify: `cargo clippy --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings` exits 0.
- [ ] T035 Mark each acceptance row with the evidence actually observed (`.skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' .skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/acceptance-criteria.md` prints nothing.
- [ ] T036 Validate the packet and leave its status Draft (`.skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The app suite passes with no failed test and a changed setting is kept in a temporary config folder
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md section 4. Verify: `rg -c '^| REQ-' .skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/spec.md` prints 15.
- [ ] CHK-002 [P0] Technical approach defined in plan.md section 3. Verify: `rg -c '^## 3. ARCHITECTURE' .skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/plan.md` prints 1.
- [ ] CHK-003 [P1] Dependencies named and available in plan.md section 6. Verify: `rg -c 'Phase 001|serde_json' .skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/plan.md` prints at least 2.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `cargo clippy --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings` exits 0.
- [ ] CHK-011 [P0] No code comment names a spec folder, a phase, a task or a finding. Verify: the added line scan of the phase commit finds none.
- [ ] CHK-012 [P1] Every new behaviour uses the existing state and reducer split, with no file read or process start in `update` or `components`. Verify: `rg -n 'std::fs|Command::new' .skilled/skills/system-skilled-bots/app/src/update .skilled/skills/system-skilled-bots/app/src/components` prints nothing.
- [ ] CHK-013 [P1] ASCII and mono frames keep the same words and marks. Verify: the mono and ASCII golden cases pass.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every acceptance row is Met with observed evidence. Verify: `rg -c '\| Unmet \|' .skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/acceptance-criteria.md` prints nothing.
- [ ] CHK-021 [P0] The whole app suite ran once from the final state and its numbers are written down. Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` prints no failed test.
- [ ] CHK-022 [P1] A settings test uses its own temporary config folder and never writes the real user file. Verify: the settings file cases pass with the config folder from `test_dir`.
- [ ] CHK-023 [P1] The 120 and 80 frames for the three screens draw as the proposals draw them. Verify: the golden and drawn frame cases pass.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`.
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed, or instance-only status proven by grep.
- [ ] CHK-FIX-003 [P0] Consumer inventory completed for changed helpers, policies, schema fields, response fields, docs, and tests.
- [ ] CHK-FIX-004 [P0] Security/path/parser/redaction fixes include adversarial table tests for delimiter, joined-input, outside-root, no-op, and fallback cases.
- [ ] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed.
- [ ] CHK-FIX-006 [P1] Hostile env/global-state variant executed when tests or code read process-wide state.
- [ ] CHK-FIX-007 [P1] Evidence is pinned to a fix SHA or explicit diff range, not a moving branch-relative range.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets in the settings code or tests. Verify: `rg -n 'sk-[A-Za-z0-9]|ghp_' .skilled/skills/system-skilled-bots/app/src .skilled/skills/system-skilled-bots/app/tests` prints nothing.
- [ ] CHK-031 [P0] The settings parser accepts only the five known keys and their fixed values. A bad file reads defaults and never stops the app. Verify: the settings file cases pass.
- [ ] CHK-032 [P1] The settings file is written mode 600 through a temporary file in the same folder and a rename. Verify: the settings file cases pass and the file mode prints 600.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks agree on the six settings, the keys table and the settings path. Verify: `rg -n 'skilled-bots/ui.json' .skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/spec.md .skilled/skills/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/003-lists-and-settings/plan.md` prints at least 2.
- [ ] CHK-041 [P1] Code comments describe the durable why and name no packet, phase, task or finding. Verify: the added line scan of the phase commit finds none.
- [ ] CHK-042 [P2] The README and ARCHITECTURE no-state-file sentences are left for phase 004 and named in `spec.md` out of scope. Verify: `rg -c 'opens no state file' .skilled/skills/system-skilled-bots/app/README.md` still prints 2 after this phase.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temporary files stand in the session scratch folder only. Verify: the phase diff holds none.
- [ ] CHK-051 [P1] A settings test writes only under its own temporary folder from `test_dir`. Verify: `ls ~/.config/skilled-bots/ui.json` is absent after the suite in a clean home.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 13 | 0/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-29
<!-- /ANCHOR:summary -->

---
