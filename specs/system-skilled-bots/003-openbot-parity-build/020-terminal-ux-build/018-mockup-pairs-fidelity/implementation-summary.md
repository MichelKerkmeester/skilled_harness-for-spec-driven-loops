---
title: "Implementation Summary"
description: "Shots 130 to 133 now read as their approved mockups side by side: the decision card sits at the bottom, the header keeps its age, a panel walk leaves no stray tabs, Done stands open, the capture world carries the mockups' data and the PNGs draw in a heavier face."
trigger_phrases:
  - "mockup pairs fidelity implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/018-mockup-pairs-fidelity"
    last_updated_at: "2026-12-20T15:20:00Z"
    last_updated_by: "claude-code"
    recent_action: "Retook and published the shots, republished the pairs page"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/tabs.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2340bbfd-9e53-4d64-b0c7-bbd26687569e"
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
| **Spec Folder** | 018-mockup-pairs-fidelity |
| **Completed** | 2026-12-20 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The four published mockup shots now match the approved mockups when you set them side by side. The decision card is pinned to the bottom of the page, and the colours no longer look washed out.

### Phase 18: mockup-pairs-fidelity

On the screen, an open decision card now stands directly above the draft notice, with the spare rows above it. While the card holds the keys the composer draws no rule between the card and the notice. The header keeps its `Updated` age on a page that has no chat read, because it falls back to the status read. Walking the bots panel previews a bot without opening a tab, and the bot gains its tab when its page takes the keys. Quiet groups such as Done stand open while the whole panel fits and fold on a crowded panel, and a fold or open you click holds.

In the capture kit, a `world=mockup` scenario serves payloads built from the crate's own golden mockup builders, re-timed against the fixture evening. Shots 130 to 133 use it, so they carry the mockups' ages, tabs, failure wording, schedule, run steps, conversation and draft. The renderer draws plain text in JetBrains Mono Medium, keeps the Nerd Font for bold and icons, and draws box lines three pixels thick.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/layout/chat.rs`, `src/components/composer.rs` | Modified | The pinned card and `chat_composer_ruled` |
| `bots-tui/src/components/header.rs` | Modified | The status-read age fallback |
| `bots-tui/src/update/tabs.rs`, `src/update/mod.rs`, `src/components/tab_strip.rs` | Modified | No tab on a panel walk, a tab on focus |
| `bots-tui/src/screens/bot_panel.rs`, `src/state/mod.rs` | Modified | The fold default and `panel_folded` |
| `bots-tui/tests/**`, `design/*.md`, `tests/golden/*.txt` | Modified | Four new tests and re-recorded frames |
| `capture/capture.sh`, `shots-desktop.tsv` | Modified | The `world=` key, time tokens and key scripts |
| `capture/build-mockup-world.py`, `payloads/mockup-*.json` | Created | The mockup capture world |
| `capture/render_wide.py`, `publish-sheet.py` | Modified | The Medium text face, thicker lines and the font line |
| `assets/screenshots/terminal-screen/**` | Modified | Retaken shots, index tables and contact sheet |

The crate paths sit under `.skilled/skills/system-skilled-bots/runtime/`. The capture paths sit under `005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/scratch/`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The screen fixes landed first as one crate commit, `d23ec60e4e3`, with a test for each and re-recorded goldens. Next came the capture world, the renderer and trial captures of shots 130 to 133. The full retake then failed on shot 122 alone: `Escape` and `Alt+J` reached the app together, so the walk never reached digest. A one-second pause fixed it. Trial runs showed that the crate behaves as intended. Both sets were published, `retake.sh` confirmed they were fresh, and the pairs page was rebuilt to its artifact URL. The evidence folder keeps its frames and run records in git without its PNGs, which are byte-identical to the published copies under `assets/screenshots/terminal-screen/`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Quiet groups stand open while the whole panel fits | All three mockups that show Done draw it open, and a crowded panel still needs the fold |
| A separate capture world, not changed crate fixtures | The crate's tests share `tests/fixtures/payloads`, so the mockup data lives in the kit |
| JetBrains Mono Medium for plain text | It removed the faded look and kept the bold hierarchy, where SemiBold flattened it |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Crate gate (fmt, clippy, `cargo test --locked`) | PASS: `passed 1255 failed 0 test_rc=0`, baseline 1251 plus 4 new |
| Desktop and phone retake | PASS: phone exit 0, desktop clean after the shot 122 fix |
| `retake.sh` | PASS: `checked 147 files, 0 older than the last crate commit` |
| Shots 130 to 133 against the mockups | Match, apart from the residuals below |
| Pairs page | Republished as Version 2 at head `d23ec60e4e3` |
| `validate.sh --strict` | PASS: `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Mockup 4's failure wording has no data path.** The mockup reads `Git rejected the push`, `Push rejected: remote branch moved` and `executor-failed (git)`. The screen maps `postcheck-failed` to `Postcheck failed` in `src/state/health.rs`, and the crate's own golden draws the same.
2. **Clock times follow the moment of capture.** They differ from the mockups' fixed times.
3. **The schedule line depends on the capture day.** Taken on a Sunday, it reads `Next Tomorrow 09:00` where the mockup has `Next Mon 09:00`, and the longer text drops the `e Edit  p Pause` hint.
4. **The header age reads 0 to 2 seconds** where the mockup shows 4 seconds.
<!-- /ANCHOR:limitations -->
