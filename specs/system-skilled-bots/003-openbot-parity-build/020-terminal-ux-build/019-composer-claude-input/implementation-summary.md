---
title: "Implementation Summary: Phase 19: composer-claude-input"
description: "The bots screen's composer now reads like Claude Code's input: the bot's name in capitals ends the top rule and the input row holds only the prompt and the text."
trigger_phrases:
  - "composer claude input implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/019-composer-claude-input"
    last_updated_at: "2026-12-20T16:32:08Z"
    last_updated_by: "generate-context"
    recent_action: "Merged 019 to main as c59dc3fcb49 and pushed"
    next_safe_action: "Verify the pairs-page colours with the operator"
    packet_purpose: "Purpose: The composer reads like Claude Code's input: a top rule that ends on the bot's name in capitals (`──── ARCHIVE ─`), then a row that holds only `❯ ` and the text, closed by the screen's own rule."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/design/mockups.md"
    session_dedup:
      fingerprint: "sha256:1274e048014950724eb8ed71bc69b098a87df1fd0013c6e2192550a6cc3f6819"
      session_id: "scaffold-019-composer-claude-input"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "4dbbc19f-a526-4e1a-a38c-a9f2c49567f8"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-20T16:32:08Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Phase 19: composer-claude-input

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 019-composer-claude-input |
| **Completed** | 2026-12-20 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The composer no longer spends columns on labels before your text. The bot's name now stands in capitals at the right end of the composer's top rule, `──── ARCHIVE ──`, and the row under it holds only `❯ ` and what you type.

### Phase 19: composer-claude-input

You asked for an input that reads like Claude Code's: the chat's name on the rule and nothing in the input row that blocks the text. Before this change the first row opened on `WRITE  <bot>`, which took 15 columns at the bot `hello`. Now the draft starts two columns in, a wrapped row starts at the same place, and a click on the draft lands on the character under the pointer. The footer's `WRITE` mode chip stays, so the mode is still named.

When the rule is too narrow for every field it drops the stash mark first and the name last, so a narrow page keeps the name. While an open card holds the keys, the rule does not draw and the notice row carries no prompt, as 018 left it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/bots-tui/src/components/composer.rs` | Modified | Name as the rule's last field, bare input rows, new tests |
| `runtime/bots-tui/src/layout/chat.rs` | Modified | `composer_label` replaces the chip helpers, the draft width loses the lead |
| `runtime/bots-tui/src/screens/bot_page.rs` | Modified | The click column subtracts the prompt's two columns only |
| `runtime/bots-tui/tests/chat.rs`, `tests/panes.rs` | Modified | Composer assertions follow the new row |
| `runtime/bots-tui/tests/golden/*.txt`, `design/*.md`, `DESIGN.md`, `README.md` | Modified | Re-recorded frames and the composer's description |
| `003-terminal-screen/001-ux-and-component-map/design/mockups.md` | Modified | The packet copy of the frames |
| `008-docs-and-pictures/scratch/capture/shots-phone.tsv` | Modified | Shot 11 waits on `cache bump.` instead of a racy early match |
| `assets/screenshots/terminal-screen/**` | Modified | Retaken shots, `index.md` and `contact-sheet.html` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

One crate commit, `fda0db47c39`, carries the drawing, the tests and the re-recorded frames. The crate gate passed at 1,256 tests against the 1,255 baseline. The release binary then drove both capture sets: desktop exited 0 with 129 PNGs and phone exited 0 with 16, after shot 11's wait was fixed. The shots were published into `assets/screenshots/terminal-screen/`, `retake.sh` found none older than the crate commit, and the pairs page went out as Version 3.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The name alone in capitals, no queue count beside it | The operator chose "Uppercase, like Claude" |
| The name is the tail's last field and drops last | A narrow page should still say which bot you write to |
| Mockups 1 and 2 keep the old chip | They are the approved record of the earlier design, so the pairs page names the gap instead of redrawing them |
| Shot 11's wait moved to `cache bump.` | A frame-recording replay showed the old wait matched a frame drawn before the card loaded, so main passed it only by luck |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Crate gate | PASS, `passed 1256 failed 0 test_rc=0` |
| Removed helpers | PASS, `rg` for `composer_lead`, `composer_chip` and the `CHIP_*` constants prints nothing |
| Captures | PASS, desktop exit 0 (125 run rows, 129 PNGs), phone exit 0 (16), no composer reads `WRITE  <bot>` |
| `retake.sh` | PASS, `checked 147 files, 0 older than the last crate commit` |
| `validate.sh --strict` | PASS, `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Mockups 1 and 2 still draw the old chip.** The pairs page lists it as the Composer gap row. Redraw the mockups only if the operator wants the approved record changed.
<!-- /ANCHOR:limitations -->

---
