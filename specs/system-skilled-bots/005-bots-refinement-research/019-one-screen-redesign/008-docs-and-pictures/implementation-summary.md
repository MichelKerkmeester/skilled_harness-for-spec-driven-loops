---
title: "Implementation Summary: Phase 8: docs-and-pictures"
description: "DESIGN.md, the crate READMEs, the user guide, the terminal-screen reference and playbook, every published screenshot and component picture, the regenerated mockup frames, the before and after page, and the design_md drift test for the built one screen."
trigger_phrases:
  - "docs and pictures implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures"
    last_updated_at: "2026-12-17T10:00:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Built docs, pictures, indexes and verification"
    next_safe_action: "Conductor runs the whole suite and closes the phase after review"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/design_md.rs"
      - ".skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md"
      - ".skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/before-after.html"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-008"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 008-docs-and-pictures |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
| **Base** | `21b6b7e6ac4` on `worktrees/770-r019-008` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

- **DESIGN.md section 5 and its drift test.** `tests/design_md.rs` gained `the_structure_section_matches_the_one_screen_as_built`, which failed first on the old 100-column section, then passed after section 5 was rewritten to the built one screen: the 60-column side-by-side breakpoint and below-60 stack, the grouped bots panel with its compact active row, the calm header line, the open-bot tabs above the page (with Ctrl+Left/Right, Ctrl+W, click and overflow), the bot page timeline with its schedule line and pinned question card, the composer without a bot label, the shared sheets, the folded expired/withdrawn questions and the run-detail `since approval` row. The ink table test stays green.
- **Docs rewritten to the one screen.** The crate `README.md`, the `src/*/README.md` folder references (including `src/keys/README.md`, whose `SHELL_SPLIT` is now recorded as 9 and whose tables name the current shell, chat, overlay and health rows), `USER-GUIDE.md` section 6, the `terminal-screen.md` reference and 37 playbook terminal-screen pages were updated for the grouped panel, open-bot tabs, page timeline, question card, narrow stack and current keys. No old tab strip or `Alt+1..4` wording remains in the updated docs.
- **Pictures retaken headless.** The capture harness was copied into this phase's `scratch/capture/` with its shot lists rebuilt for the bot-tabs layout and the 60-column breakpoint. The desktop set ran 125 shots and the phone set 16 shots with `capture.sh --no-window` from the fixture world and the release build: every shot passed `--no-window` (window column `-`, `run-meta.txt` `window: skipped`, logged in `scratch/capture/harness.log`). Run 1 stopped at shot 128 `run-detail-sheet` (`capture: shot 128: the text never showed: hello asks`, `exit=1`) and that shot was retaken alone in a fresh temp root (`scratch/capture/capture-desktop-128.log`, which records only its temp root and no failure line); the retake's `out-desktop/run.tsv` holds all 125 rows. The gallery run drew the 30 current component pictures again from a fresh `BOTS_GALLERY_NERD_FONT=1 cargo test --locked --test gallery -- --nocapture` run, `tab-strip.png` among them, and the six archived renders of removed parts were left as they were.
- **Contact sheet, indexes and mockup frames.** `contact-sheet.html` was rebuilt with 177 `<img>` tags matching 177 PNGs on disk; `terminal-screen/index.md` is version 1.8.0.0 with the 125 desktop and 16 phone shot tables and `components/index.md` is version 1.2.0.0 with the tab-strip row, a 30-row inventory of the parts the screen draws, and an archive section for the six renders of removed parts. `BOTS_FRAMES_ACCEPT=1 bash design/write-frames.sh` exited 0 and both packet copies match byte for byte (`cmp` exit 0).
- **Before and after page.** `assets/screenshots/terminal-screen/before-after.html` is self-contained and pairs the tabbed Activity, Inbox and Chat pictures with their one-screen counterparts (6 `<img>` tags, one per line).
- **Packet state.** `spec.md` Status is Implemented, `tasks.md` carries task evidence and leaves only the whole-suite and clippy rows for the conductor, `acceptance-criteria.md` marks AC-001 to AC-006 Met with observed evidence and the goal log records the baseline counts.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md` | Modified | Section 1 overview and section 5 structure rewritten for the one screen and bot tabs |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/design_md.rs` | Modified | New structure section drift test added |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` | Modified | One-screen reads, keys, breakpoint and screen description |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/{README.md,components/README.md,keys/README.md,layout/README.md,screens/README.md,state/README.md,update/README.md}` | Modified | Folder READMEs aligned to the built one screen, tabs, tables and two pane screens |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 6 rewritten for the one screen, open-bot tabs, card and keys |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` | Modified | Reference rewritten for the one screen, eleven contexts, payloads including list/show, contract 2 |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/*.md` | Modified (37 pages) | One-screen keys, breakpoint, panel, page and card wording |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/desktop/*.png` | Retaken (125) | Headless `--no-window` one-screen desktop captures |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/mobile/*.png` | Retaken (16) | Headless `--no-window` one-screen phone captures |
| `.skilled/skills/system-skilled-bots/assets/screenshots/components/desktop/*.png` | Redrawn (36 incl. new `tab-strip.png`) | Fresh component gallery renders |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/contact-sheet.html` | Rebuilt | 177 images matching the PNG count on disk |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md` | Modified | Version 1.8.0.0 run record and 125 + 16 shot tables |
| `.skilled/skills/system-skilled-bots/assets/screenshots/components/index.md` | Modified | Version 1.2.0.0: 30-row inventory, `tab_strip` row, archive section for the six removed-part renders |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/before-after.html` | Created | Self-contained Activity, Inbox and Chat before/after pairs |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/mockups.md`, `chat-mockups.md` | Verified | Regenerated through `write-frames.sh`; packet copies match |
| `specs/.../008-docs-and-pictures/{spec.md,tasks.md,acceptance-criteria.md,implementation-summary.md,goal.md}` | Modified/Created | Status, evidence, criteria and continuity |
| `specs/.../008-docs-and-pictures/graph-metadata.json` | Regenerated | `repair-derived.cjs --apply` re-derived the generated metadata after the source docs changed, as required by `validate.sh --strict` |
| `specs/.../008-docs-and-pictures/scratch/capture/` | Created | Harness copy, shot lists, run logs and harness log for the picture proof |

### Follow-up old-tab sweep

| File | Change |
|---|---|
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/feature-catalog/terminal-screen/terminal-screen.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/README.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/README.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/README.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/README.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/README.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/README.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/README.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/activity-fold.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/banner-and-overlay.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/chat-stop-send.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/claude-code-look.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/crisp-panes.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/detail-view.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/every-defined-bot.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/failed-reason-and-fresh-done.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/focus-aware-bell-and-seen.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/footer-row-action.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/help-and-command-menu.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/menu-answer-entries-and-initials.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/mono-and-ascii-sources.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/mouse-capture-and-wheel.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/mouse-click-targets.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/next-waiting-and-advance.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/phone-grid.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/real-window-captures.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/real-window-look.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/run-progress-elsewhere-and-stop.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/short-and-narrow-terminals.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/startup-chat-first.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/startup-welcome-and-last-bot.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/status-signals-and-bell.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/tabs-and-navigation.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/unseen-run-mark.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/working-run-age-and-quiet-reason.md` | Rewrote the remaining old pane-tab wording for the current open-bot tab row and one screen |

<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The crate's existing design drift test was kept and the new structure assertion was written first; `cargo test --locked --test design_md` failed on the old 100-column wording before DESIGN.md was rewritten, then passed as 3 passed, 0 failed, exit 0; the review fix added `no_removed_surface_survives_anywhere_in_the_design`, which failed first on the `header counts` row and made the target 4 passed, 0 failed, exit 0. The docs were updated next and each changed document was checked with `validate_document.py` (exit 0). The capture harness was copied into `scratch/capture/`, its shot lists were rebuilt for the bot-tabs one screen, and the release binary was built (`cargo build --release --locked`). The desktop set ran 125 shots, but its first run stopped at shot 128 `run-detail-sheet` and exited 1; that shot was retaken alone in a fresh temp root and the retake's `run.tsv` then held all 125 rows. The phone run (16 shots) exited 0 with `--no-window`; the component gallery ran clean (`5 passed, 0 failed`) and its 30 current `.ans` files were rendered over the 30 current component PNGs, leaving the six archived renders of removed parts untouched. The capture tables fed `publish-sheet.py`, which rebuilt `contact-sheet.html`; the screenshot indexes were rewritten and bumped. `BOTS_FRAMES_ACCEPT=1 bash design/write-frames.sh` ran green and both packet copies compared equal. The before/after page was generated from the tabbed HEAD captures and the new one-screen captures. The final required gates ran from the final tree: `npm run typecheck` exit 0, `cargo fmt --check` exit 0, `cargo test --locked` in the crate 1192 passed, 0 failed, 0 ignored, exit 0, and `validate.sh --strict` printed `RESULT: PASSED` on this packet.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| DESIGN.md describes the per-bot open-bot tabs built by 009 rather than claiming the screen has no tabs | The built screen has open-bot tabs above the page; the old four-tab surface is gone and the `tab strip` grep stays empty |
| Capture shot lists rebuilt for the final bot-tabs layout under the same 125 desktop and 16 phone filenames | Keeps the published inventory names and counts while every picture is retaken headless from the finished screen |
| Before/after page embeds both before and after pictures as data URIs | Keeps the page self-contained and leaves the PNG inventory count at 177 for the contact sheet check |
| Component gallery renders all current component `.ans` files and adds `tab-strip.png` | The gallery now has the tab-strip component states; the 36 published component pictures all correspond to files on disk |
| Whole-suite and clippy checklist rows left unchecked with the required conductor note | The leaf worker's verification scope is the typecheck, crate `cargo test --locked`, doc validator and `validate.sh --strict`; the conductor runs the whole suite |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `cargo test --locked --test design_md` (crate) | 4 passed, 0 failed, exit 0 (each new test failed first: the structure test before the DESIGN.md rewrite, the removed-surface test on the `header counts` row) |
| `rg -c -i 'tab strip' design/DESIGN.md` | prints nothing, exit 1 |
| `npm run typecheck` (runtime) | exit 0 |
| `cargo fmt --check` (crate) | exit 0 |
| `cargo test --locked` (crate) | 1193 passed, 0 failed, 0 ignored, exit 0 (16 test binaries and the doctest target) |
| `BOTS_GALLERY_NERD_FONT=1 cargo test --locked --test gallery -- --nocapture` | 5 passed, 0 failed, exit 0; 30 `.ans` files rendered over the 30 current component PNGs, six archived renders kept, 36 on disk |
| Desktop capture `--no-window` | 125 shots published; run 1 stopped at shot 128 `run-detail-sheet` and exited 1, the retake ran in a fresh temp root (`capture-desktop-128.log`) and `out-desktop/run.tsv` then held all 125 rows; `harness.log` 141 `--no-window` shot lines |
| Phone capture `--no-window` | 16 shots, 0 failed, exit 0; `run-meta.txt` `window: skipped` |
| `grep -o '<img' contact-sheet.html \| wc -l` vs `find assets/screenshots -name '*.png' \| wc -l` | 177 vs 177 |
| `grep -c '<img' before-after.html` | 6 |
| `BOTS_FRAMES_ACCEPT=1 bash design/write-frames.sh` | exit 0 |
| `cmp` of both frame document packet copies | exit 0 for both pairs |
| `validate_document.py` on every changed `.md` | exit 0 for every file (packet docs with `--type spec`, other docs auto-detected) |
| `rg -c -i 'tab strip\|Alt\+[1-4]'` over updated READMEs, USER-GUIDE, terminal-screen reference | prints nothing, exit 1 |
| `bash .../validate.sh specs/.../008-docs-and-pictures --strict` | `RESULT: PASSED`, exit 0 |

## Tests Added

- `tests/design_md.rs::the_structure_section_matches_the_one_screen_as_built` (with its `design_section_five` and `sidebar_breakpoint` helpers) holds DESIGN.md section 5 to the 60-column breakpoint, the grouped panel, open-bot tabs, page timeline, pinned question card, composer, calm header line, selection band and stacked fallback, and rejects the removed list-over-detail and old tab-strip wording.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Whole-suite and clippy gates are left for the conductor.** `T010`, `CHK-010` and `CHK-021` remain unchecked with `pending: conductor runs the whole suite.` as required for the leaf worker; the crate `cargo test --locked`, runtime `npm run typecheck` and doc validator were run and passed.
2. **Shot filenames are retained from the published inventory.** The capture lists were rebuilt for the bot-tabs one screen under the same 125 desktop and 16 phone filenames; some old-surface filenames now show the closest one-screen state (for example activity, inbox and routine shots show the grouped panel, loading/error, stale header and empty first-run states), and the index tables record the exact steps each picture was taken with.
3. **Six historical component pictures remain in the published folder.** Deleting pre-existing pictures is out of bounds for this worker; the 30 current component pictures were rendered again, `tab-strip.png` among them, and `components/index.md` keeps the six renders of removed parts in an archive section outside the 30-row inventory, so the folder still holds 36 PNGs and the index still names every one.
4. **One desktop shot needed a second try.** Shot 128 `run-detail-sheet` failed its first run on `wait hello asks` and the shot was retaken alone; both logs are kept in `scratch/capture/` and the published picture comes from the retake.
5. **The packet copy of the chat design lives at `.../010-conversations/001-chat-ux-and-pane-map/design/mockups.md`.** `write-frames.sh` compares and copies that path; both `cmp` checks exit 0.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Spec wording says the docs name no tab | Docs describe the per-bot open-bot tabs built and completed in 009 (D013), while no old tab strip or `Alt+1..4` wording remains and `rg -c -i 'tab strip' DESIGN.md` prints nothing | The built screen has open-bot tabs; the phase spec predates 009 and the parent ordering runs 009 before 008 |
| T001 baseline says counts 116 and 16 in goal.md | goal.md records the planning baseline 116/16 and the checkout counts 125 desktop, 16 mobile, 35 component | Observed checkout already held 125 desktop pictures at phase start; both baseline references are recorded |
| Original shot steps pressed `Alt+1..4` and old tab routes | Shot lists rebuilt for `Alt+N`, the bots panel, `Alt+J/K`, open-bot tabs and the palette | The old tabs were removed by 005 and bot tabs added by 009 |
