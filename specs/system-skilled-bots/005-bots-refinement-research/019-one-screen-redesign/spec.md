---
title: "Feature Specification: One-screen redesign of the bots terminal screen"
description: "The bots terminal screen splits one picture of seven bots across four tabs, so a question, a run or a bot shows up in several places. A grouped bots panel on the left and one timeline per bot on the right replace the tabs, with the CLI and the four /bots commands simplified to match."
trigger_phrases:
  - "one screen redesign phase parent spec"
  - "bots one screen redesign"
  - "grouped bots panel and bot timeline"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Planned the eight phases of the one-screen redesign"
    next_safe_action: "Build phase 001-runtime-reads"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: One-screen redesign of the bots terminal screen

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-skilled-bots/005-bots-refinement-research |
| **Predecessor** | 013-claude-dark-theme |
| **Successor** | None |
| **Handoff Criteria** | Every child passes `validate.sh --strict`, and the last child leaves `cargo test`, the runtime vitest suite and clippy green with the screenshots retaken |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots terminal screen shows one picture of the operator's bots through four tabs. Activity, Inbox, Routines and Chat all slice the same bots, so one question, one run or one bot appears on several tabs, and reading what one bot did means visiting all four. The runtime has no read that lists each bot once or returns one bot's history, and the CLI offers 25 verbs in one flat 181-line help.

### Purpose
One screen: every bot once on the left in the group of its most urgent state, and the selected bot's whole story on the right as one timeline, with a CLI and four commands that match it.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level besides the operator decision record. All detailed planning, task breakdowns, checklists and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Two runtime reads, `bots list` and `bots show <bot>`, with answered questions readable.
- A grouped bots panel and a slim header line in place of the bots column, the Activity list and the tab strip.
- The selected bot's page as one timeline: schedule line, messages, replies, run events and open questions as inline cards, with the composer at the bottom.
- Answering in place with two presses, a receipt and Alt+N; the tabs, dead screens and their keys removed; Tab moves focus.
- The stacked layout under 100 columns, the CLI short help and aliases, the four /bots:* commands re-pointed, and the docs and pictures retaken.

### Out of Scope
- A new colour or look: the Orca-style dark sheet from 013 stays. The light theme is removed, not restyled (decision D009, which amends D007).
- Removing any old CLI verb: they stay as aliases.
- Merging /bots:run and /bots:schedule.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/bin/bots.cjs`, `runtime/lib/board.ts`, `runtime/lib/timeline.ts` | Modify, Create | 001, 007 | The two reads, then short help, aliases and bare `bots` |
| `runtime/bots-tui/src/state/`, `screens/`, `components/` | Modify, Create, Delete | 002 to 006 | Panel, page, card, keymap, stacked layout |
| `runtime/bots-tui/tests/` and `tests/golden/` | Modify, Create, Delete | 002 to 006 | Light frames and light-only tests removed in 002, rewritten key and pane tests, re-recorded frames |
| `runtime/bots-tui/design/write-frames.sh` | Modify | 002 | The frame-writer guard |
| `runtime/bots-tui/src/style/`, theme list, `--theme`, light pictures and light passages in every bots doc | Modify, Delete | 002 | The light theme removed first, before any new screen work (D009) |
| `.skilled/commands/bots/`, `mode-registry.json`, `hub-router.json`, routing fixtures | Modify | 007 | Commands and routing re-pointed |
| `runtime/bots-tui/design/DESIGN.md`, READMEs, USER-GUIDE, `assets/screenshots/` | Modify, Create | 008 | Docs and pictures for the one screen |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-runtime-reads/ | `bots list` and `bots show <bot>`, answered items readable, the timeline joined on item id, the payload contract bump plan | Pending |
| 2 | 002-grouped-panel/ | The grouped panel and header line in place of the bots column, Activity list and tab strip; reverse-video selection at low colour; the light theme removed first, and the frame-writer guard | Pending |
| 3 | 003-bot-page-timeline/ | The bot page as one timeline: schedule line, messages, run events, read-only cards, composer | Pending |
| 4 | 004-inline-answer/ | Answering on the card: first Enter arms the least-granting answer, second sends, receipt, Alt+N | Pending |
| 5 | 005-remove-tabs-keymap/ | Tabs and dead screens removed, Tab focus, Ctrl+P everywhere and `/` from the panel and page, palette and help homes for orphaned features | Pending |
| 6 | 006-narrow-layout/ | The stacked layout under 100 columns and its height rules | Pending |
| 7 | 007-cli-commands/ | Short help, aliases with stderr notices, bare `bots`, `bots setup channel`, contract 2, the four /bots:* commands and routing | Pending |
| 8 | 008-docs-and-pictures/ | DESIGN.md, READMEs, headless pictures with `--no-window`, mockups and a before and after page | Pending |
| 9 | 009-bot-tabs/ | Bot tabs above the right column, one conversation per tab, the question card shown once, duplicated lines removed, the `b` picker replaced (D013 to D015); runs after 007 and before 008 | Pending |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Each phase leaves `cargo test`, the runtime vitest suite and clippy green
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-runtime-reads | 002-grouped-panel | `bots list --json` and `bots show <bot> --json` work and the four old reads keep their bytes | The 001 acceptance rows are Met and both suites report 0 failed |
| 002-grouped-panel | 003-bot-page-timeline | The panel draws each bot once; no light theme path is left and the frame-writer guard exists | 002's light sweep (AC-003) prints nothing and `write-frames.sh` refuses an 11-frame change |
| 003-bot-page-timeline | 004-inline-answer | The page draws one timeline from `bots show` and chat sends are unchanged | `cargo test --locked --test chat` prints 0 failed |
| 004-inline-answer | 005-remove-tabs-keymap | The card answers with two presses and all 46 answer_flow tests pass on it | `cargo test --locked --test answer_flow` prints at least 46 passed |
| 005-remove-tabs-keymap | 006-narrow-layout | No `Tab::` reference is left and the key table holds no tab row | `rg -c 'Tab::'` prints nothing and every suite passes |
| 006-narrow-layout | 007-cli-commands | The stacked layout draws at every size from 24x8 | The size sweep and the column tests pass |
| 007-cli-commands | 008-docs-and-pictures | Short help, aliases and the commands route to the new verbs; contract is 2 | The canaries show no regression and vitest reports 0 failed |
| 007-cli-commands | 009-bot-tabs | Contract 2 is live and the one-screen layout is green, so the tabs build on it | 007's acceptance rows are Met and `cargo test --locked --no-fail-fast` reports 0 failed |
| 009-bot-tabs | 008-docs-and-pictures | Bot tabs draw and switch at desktop width, 80x24, 70x16 and 60x14 and every removed-line test is rewritten; 008 then retakes the whole picture set | 009's acceptance rows are Met and the crate suite and clippy report 0 failures |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Answered 2026-12-12: the question of whether the one-screen layout applies to the light theme is moot. The operator dropped the light theme (D009, amending D007), so 002 removes it first and no later phase builds a light path.
- How many past runs can one bot's timeline show? UNKNOWN until 001 reads the activity snapshot depth in `runtime/lib/status-index.ts`; 001 names the fallback to run records if the depth is under 20 runs.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md, acceptance-criteria.md and goal.md
- **Operator decisions**: See `decision-record.md`
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
