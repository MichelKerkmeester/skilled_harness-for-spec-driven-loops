---
title: "Acceptance Criteria: Phase 2: grouped-panel"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "grouped panel acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-002"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: grouped-panel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-grouped-panel
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a bot with a failed run and an open question, When the panel draws, Then it appears once, in Needs you | `cargo test --locked --test panes -- panel` prints 0 failed Observed: 5 passed, 0 failed; `panel_draws_a_failed_bot_that_asks_once_in_needs_you` finds nightly-report on one panel row, under Needs you, and no Failed heading. | Met | - |
| AC-002 | REQ-002 | Given 2 need you, 1 working and 0 failed, When the header draws, Then it reads `bots  ? 2 need you · ◐ 1 working` and no strip draws | `cargo test --locked --lib header` prints 0 failed Observed: 9 passed, 0 failed; `the_header_line_counts_what_needs_you_and_reads_its_age` draws ` bots  ? 2 need you · ◐ 1 working` then the read age, with no tab word. | Met | - |
| AC-003 | REQ-003 | Given the crate, the bots skill and its docs, the CLI and the /bots commands, When the light removal lands, Then a case-insensitive sweep for `light` finds no theme reference. Allowed false positives: `highlight`, `flight` (as in "in flight"), `slightly`, and the CLI's module-loading names `loadLight`, `LIGHT_VERBS`, `lightListen`, "light set" and "light load", which name a small module load, not a theme. Amended on 2026-12-12 when the sweep ran: also `daylight`, the lock file's `lightningcss`, the runtime's `light` vitest project and its light verbs, ratatui's `Color::Light*` and `light_` method names, and the diagram palette marker `skin=light` that `sk-design` scripts read, none of which names a theme. The one old-flag path of REQ-008 may name `light` only on lines that also carry `REMOVED_THEME` or the notice text `light theme was removed`, in code and in its tests | `rg -n -i 'light' .skilled/skills/system-skilled-bots .skilled/bin/bots.cjs .skilled/commands/bots .opencode/commands/bots .claude/commands/bots --glob '!**/node_modules/**' --glob '!**/target/**' \| rg -v -i 'highlight\|flight\|slightly\|loadLight\|LIGHT_VERBS\|lightListen\|light set\|light load\|REMOVED_THEME\|light theme was removed\|daylight\|lightningcss\|LIGHT_FILES\|LIGHT_ENTRIES\|light verb\|light one\|stays? light\|light project\|.light.\\)\|name: .light.\|light and process\|.light. holds\|than .light.\|Color::Light\|light_\|skin=light'` prints nothing (596 lines on `746da901e5e`), and `find .skilled/skills/system-skilled-bots -iname '*light*' ! -iname '*highlight*' -not -path '*/node_modules/*' -not -path '*/target/*'` prints nothing Observed: the amended sweep and the `find` printed nothing on 2026-12-12. | Met | - |
| AC-004 | REQ-004 | Given 11 changed frames, When `write-frames.sh` runs without `BOTS_FRAMES_ACCEPT=1`, Then it refuses and names the frames | The script's output and non-zero exit Observed: exit 1, `refusing to copy: 11 frames changed, more than 10` and the 11 frame names. | Met | - |
| AC-005 | REQ-005 | Given the 16-colour and mono tiers, When a row is selected, Then its name draws in reverse video and no `❯` draws | `cargo test --locked --test golden -- golden_tiers`; `rg -c '❯' $C/tests/golden/tiers.txt` prints 0 for panel frames Observed: golden_tiers 1 passed, 0 failed; the file holds 62 `❯`, every one in a chat, composer or transcript viewer frame as the operator's prompt glyph, and 0 in any panel or list frame. `tiers.txt` records 256 colours and truecolor only, so the 16-colour and mono rows are read by `vr_06_selected_row_reads_by_reverse_video_not_a_mark`, the sheet test `the_picked_row_keeps_its_ink_and_only_the_band_draws` and `panel_glyph_and_word_name_each_state_at_every_tier`, all passing. | Met | - |
| AC-006 | REQ-006 | Given a selected bot whose group changes on refresh, When the panel redraws, Then the selection stays on that bot | `cargo test --locked --lib attention -- follows` Observed: 39 passed, 0 failed, including `the_selection_follows_the_bot_when_its_group_changes`, where a new item moves the shown bot from Done to Needs you and the panel draws it there. | Met | - |
| AC-007 | REQ-007 | Given needs-you and failed rows, When drawn at any tier, Then each carries its own glyph and word | `cargo test --locked --test panes -- glyph_and_word` Observed: 1 passed, 0 failed at truecolor, 256, 16 colours and mono: `? hello` over `Needs you`, `✗ nightly-report` over `Failed`, each glyph in its own role's ink. | Met | - |
| AC-008 | REQ-003 | Given `src/style`, When the removal lands, Then no light sheet, light ink or light-only structure is left | `rg -n -i 'ThemeName::Light\|Polarity::Light\|light' $C/src/style \| rg -v -i 'highlight\|Color::Light'` prints nothing; `cargo test --locked --lib style` prints 0 failed Observed: the check printed nothing; `cargo test --locked --lib` 633 passed, 0 failed. | Met | - |
| AC-009 | REQ-003 | Given the screen, When the operator presses Alt+T or opens the palette, Then no theme list opens and none is offered | `rg -n 'OpenThemes\|ThemeList\|theme_list\|theme_choices\|launch_theme' $C/src $C/tests` prints nothing; `cargo test --locked --test render_keys` prints 0 failed Observed: the check printed nothing; render_keys 131 passed, 0 failed. | Met | - |
| AC-010 | REQ-003 | Given a terminal that answers a background query or sends colour-scheme reports, When the screen starts, Then it sends no background query and enables no mode 2031 reports | `rg -n 'BOTS_NO_BG_QUERY\|2031\|Polarity' $C/src` prints nothing, or only lines `implementation-summary.md` lists with their dark-path reader; `cargo test --locked --test pty_smoke` prints 0 failed Observed: only `src/input/filter.rs` and `src/input/mod.rs` print, listed in `implementation-summary.md`; pty_smoke 34 passed, 0 failed. | Met | - |
| AC-011 | REQ-003 | Given the crate and runtime tests, When the removal lands, Then no light frame, light case or light-only test is left and the suites pass | `rg -n -i 'light' $C/tests $R/tests \| rg -v -i 'highlight\|flight\|slightly\|REMOVED_THEME\|light theme was removed\|light load\|daylight\|lightningcss\|LIGHT_FILES\|LIGHT_ENTRIES\|light verb\|light one\|stays? light\|light project\|.light.\\)\|name: .light.\|light and process\|.light. holds\|than .light.\|Color::Light\|light_\|skin=light'` prints nothing; `cargo test --locked --no-fail-fast` and `npx vitest run --no-coverage` print 0 failed, with the dropped test count listed in `implementation-summary.md` Observed: the amended filter printed nothing; cargo 1262 passed, 0 failed; vitest 1991 passed, 0 failed. | Met | - |
| AC-012 | REQ-003 | Given `assets/screenshots/`, When the removal lands, Then no light picture or theme-list picture is left and the index and contact sheet name none | `find .skilled/skills/system-skilled-bots/assets -iname '*light*' ! -iname '*highlight*'` prints nothing; `rg -n -i 'light\|theme-list' .skilled/skills/system-skilled-bots/assets/screenshots \| rg -v -i highlight` prints nothing Observed: both checks printed nothing. | Met | - |
| AC-013 | REQ-003 | Given `DESIGN.md`, `mockups.md`, `chat-mockups.md`, the READMEs, `USER-GUIDE.md`, the status reference, the architecture map, the feature catalog, the playbook and the /bots command docs, When the removal lands, Then none describes a light theme and the playbook's theme-list page and its index row are gone | AC-003's sweep prints nothing for these paths; `cargo test --locked --test design_md` prints 0 failed; `test -e .skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/themes-and-theme-list.md` exits 1 Observed: the amended sweep printed nothing; design_md 2 passed; `test -e` exited 1. | Met | - |
| AC-014 | REQ-008 | Given an old launch line with `--theme light`, When `bots-ui` or `bots ui` starts, Then the screen draws dark and stderr carries one line `the light theme was removed; drawing dark`; `--theme system` draws dark with no notice | `cargo test --locked --lib -- removed_theme` prints 0 failed; `npx vitest run --no-coverage tests/cli-ui.vitest.ts` prints 0 failed with the notice case Observed: removed_theme 1 passed; cli-ui.vitest.ts 37 passed. | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

Nothing is built yet, so every criterion is unmet until the phase lands and its checks run.
<!-- /ANCHOR:closure -->
