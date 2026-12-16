---
title: "Implementation Summary: Phase 14: screen-grants-and-runs"
description: "The bots screen's command menu now revokes a standing grant behind a confirm line and opens one run's detail on the health sheet, and the bot page folds its expired questions into one line with their count."
trigger_phrases:
  - "screen grants and runs summary"
  - "screen grant revoke built"
  - "screen run detail sheet"
  - "expired questions folded group"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/014-screen-grants-and-runs"
    last_updated_at: "2026-12-13T09:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the grant revoke, the run detail and the folded expired group and recorded the evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/palette.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/timeline.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/shell.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 014-screen-grants-and-runs |
| **Completed** | 2026-12-13 |
| **Level** | 1 |
| **Base** | `6113862f93b` (integration head with the one-screen redesign merged) |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

**Grant revoke.** The command menu reads `bots grants list --json` each time it opens and lists every live standing grant under `revoke`, as `<bot>: <kind> without asking until <time>`. Enter opens a confirm line, `Revoke grant <grant-id>, which lets <bot> <kind> without asking? Nothing is revoked before Enter or y.`, and only a second Enter or `y` runs `bots grants revoke <grant-id>`. Esc steps back to the list. A landed revoke drops the grant from the menu at once, says `Revoked grant <id>; <bot> asks again` and reads the grants again, so the next read decides what the menu offers. A refusal such as `bots: grant-unknown: <id>` takes the status row and keeps the grant listed. A revoke confirmed just before quit still runs detached, as a verb does.

**Run detail.** The menu lists the shown bot's newest ten runs under `run detail`, read from the timeline itself so a run that wrote a reply is listed too. One opens on the sheet the health page and settings already share, titled `Run <run-id>`, from `bots runs show <run-id> --json`: the bot, the exit reason and class with what it rests on, when it started with its age, how long it ran and what it cost, its steps (where it started from, each delivery, a tree it kept, how it ended), its answer and its evidence folder. A read still out or one that failed says so on the sheet, and a reply for another run is dropped.

**Folded expired group.** A question the read calls expired, or an open one whose time has run out on the screen's clock, no longer draws as a card of its own. All of them fold into one line where the newest was asked, `▸ 30 expired questions · Ctrl+P expired shows them`, and the parked `needs you:` turn that asked each one folds with it. The `expired` command opens the group into resting cards under a `▾` line and folds it again. A card the operator reached with Alt+N stays its own card while the cursor is on it.

**Sheet paging.** A page step on the shared sheet now moves by the rows the sheet draws. Before, it moved by the whole body, so at 70x16 a PgDn passed two of a run's steps that no frame showed.

### Files Changed

All paths are under `.skilled/skills/system-skilled-bots/`.

| File | Action | Purpose |
|------|--------|---------|
| `runtime/bots-tui/src/model.rs` | Modified | `GrantsPayload`, `StandingGrant`, `RunShowPayload`, `RunDetail` and its parts |
| `runtime/bots-tui/src/cli/argv.rs`, `parse.rs`, `read.rs`, `write.rs`, `mod.rs` | Modified | The grants list, revoke and run show calls, with ids after `--`, and their parsers |
| `runtime/bots-tui/src/data.rs`, `src/app.rs` | Modified | The three jobs on the read worker, the revoke first among writes and detached at quit |
| `runtime/bots-tui/src/state/messages.rs`, `mod.rs` | Modified | The effects, messages and payloads; `State::grants` |
| `runtime/bots-tui/src/state/palette.rs` | Modified | The `revoke`, `run detail` and `expired` commands and the revoke confirm field |
| `runtime/bots-tui/src/state/health.rs` | Modified | `RunRead` and the run detail rows |
| `runtime/bots-tui/src/state/timeline.rs`, `src/layout/chat.rs` | Modified | The expired group as a page item and its one line |
| `runtime/bots-tui/src/state/context.rs`, `src/update/mod.rs` | Modified | Either confirm line holds the menu's keys, wheel and paste |
| `runtime/bots-tui/src/update/shell.rs` | Modified | The menu actions, the three replies and the sheet's page step |
| `runtime/bots-tui/src/layout/palette.rs`, `src/components/palette_panel.rs`, `palette_confirm.rs` | Modified | One confirm line text for a verb or a revoke |
| `runtime/bots-tui/src/components/health_page.rs`, `timeline_event.rs`, `src/screens/bot_page.rs` | Modified | The `Run <run-id>` title and the expired group line |
| `runtime/bots-tui/tests/render_keys.rs`, `tests/cli_client.rs`, `tests/panes.rs`, `tests/panes/support.rs` | Modified | Revoke, CLI call and parser cases |
| `runtime/bots-tui/tests/panes/timeline.rs` | Created | Run detail and expired group cases at 80x24, 70x16 and 60x14 |
| `runtime/bots-tui/tests/fixtures/bots` | Modified | The fake CLI answers `grants list`, `grants revoke` and `runs show` |
| `runtime/bots-tui/tests/fixtures/payloads/grants.json`, `run-show.json`, `show-hello-expired.json` | Created | The samples the tests and pictures read |
| `USER-GUIDE.md`, `runtime/bots-tui/design/DESIGN.md` | Modified | The three commands, the folded group and the confirm line |
| `runtime/bots-tui/src/*/README.md`, `tests/panes/README.md`, `tests/fixtures/README.md`, `tests/fixtures/payloads/README.md` | Modified | The new functions, files and fake CLI verbs |
| `assets/screenshots/terminal-screen/desktop/127-page-expired-group.png`, `128-run-detail-sheet.png`, `129-revoke-confirm.png`, `index.md`, `contact-sheet.html` | Created, Modified | The three new pictures and their run record |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `733-r020-014` on branch `worktrees/733-r020-014`, fast-forwarded to the integration head `6113862f93b` first. Commits: `f98c526b3d3` (the feature), `58610f9818e` (the revoke confirm wording and the expired sample's open question) and a third with the pictures and these docs.

Pictures, all new and all taken headless with `capture.sh --no-window` from the release build of `58610f9818e` (sha256 `9e2bfd3b…bc3756e47`), each read by eye:

- 127 `page-expired-group`: the folded line beside the live card at 80x24.
- 128 `run-detail-sheet`: the failed run's detail on the sheet at 80x24.
- 129 `revoke-confirm`: the revoke confirm line in the menu at 80x24.

No published picture was retaken, because none draws differently. Shots 52, 114, 121 and 123, taken from this build and from the base build with the same harness, came out with the same text and the same colour codes once the read age is set aside.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The group folds on the bot page, not an Inbox screen | The redesign removed `screens/inbox.rs`; on the page each expired question drew one card |
| The run detail opens on the health sheet | It inherits that sheet's keys, rule, title row and paging, so no new context, tab or footer row is added |
| The grants are read when the menu opens, not on every poll | They change only on an answer or a revoke, and the menu is where they are offered |
| A separate `revoke` field beside the verb confirm | Keeps the verb confirm's type, which many tests build, while both lines share one text function and one fact for the keys |
| Open-but-past-expiry questions fold too | They take no answer, which the card already said; the read only marks them expired later |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `cargo fmt --check` | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | exit 0 (baseline exit 0) |
| `cargo test --locked --no-fail-fast` | 1153 passed, 0 failed, 0 ignored on the final state (baseline 1143 passed, 0 failed: ten new tests); two earlier full runs failed only the pty flake below |
| `cargo test --locked --test render_keys -- revoke` | 2 passed, 0 failed |
| `cargo test --locked --test panes -- run_detail` | 2 passed, 0 failed |
| `cargo test --locked --test panes -- expired` | 3 passed, 0 failed |
| `cargo test --locked --test golden` | 8 passed, 0 failed; no frame changed |
| `cargo test --locked --test design_md` | 2 passed, 0 failed |
| `npx vitest run --no-coverage tests/payload-contract.vitest.ts` | 3 passed, 0 failed; it reads every crate payload sample, the new ones included |
| `npm run typecheck` | exit 0 |
| `pty_smoke::interposer_passes_a_paste_with_escapes_whole` alone | 10 of 10 passed on this tree; 9 of 10 on the unchanged base, so the flake predates this change |

The whole vitest suite was not run, by the build brief's rule; this phase changes no TypeScript and no CLI output.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Keyboard route only.** A run's detail and the expired group open from the command menu; a click on a run line or the group line does nothing yet.
2. **Ten runs in the menu.** The menu lists the shown bot's newest ten runs; an older one opens with `bots runs show <run-id>` in a shell.
3. **An open group shows its newest cards.** Opening thirty questions keeps the window at the page's end, so the group's own line scrolls above it; PgUp reaches it.
<!-- /ANCHOR:limitations -->

---

## Seams for the merge

- `src/state/palette.rs`, `src/update/shell.rs` and `src/state/messages.rs` gain match arms and enum variants; a sibling that adds a menu command, an effect or a message conflicts there textually only.
- `tests/fixtures/bots` gains the `grants` and `runs` verbs; a sibling that answers either verb in the fake CLI should keep `grants list` printing no grant, so the published menu pictures stay unchanged.
- `USER-GUIDE.md` section 6.2 still describes the tabbed screen around the new paragraph; the redesign's docs phase rewrites that section.
