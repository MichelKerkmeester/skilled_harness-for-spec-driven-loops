---
title: "Implementation Summary"
description: "The bots screen now draws the surfaces, bands, inks and wording of the four approved Astra mockups in the Claude palette, at the mockup size and in the published captures."
trigger_phrases:
  - "astra mockup fidelity implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/016-astra-mockup-fidelity"
    last_updated_at: "2026-12-20T12:20:00Z"
    last_updated_by: "claude-code"
    recent_action: "Retook every picture, published the pairs page and closed the packet"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs"
      - ".skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "5cb52809-45d6-46b6-a8db-2f7c2276cfe8"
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
| **Spec Folder** | 016-astra-mockup-fidelity |
| **Completed** | 2026-12-20 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Set the bots screen beside the four approved Astra mockups and you now see the same surfaces, bands, inks and density in the Claude palette. The published captures show it too, retaken at the mockup size from the final code.

### Phase 16: astra-mockup-fidelity

The decision card stands on its own `#211e1d` surface and stops at 64 columns, so a wide pane no longer stretches it. A failed run's diagnosis sits inside one `#221a1a` band from the headline to the last consequence, with the delivery value in done green and the sheet rules in rule grey. The bot page timeline starts under the schedule line. Panel heading counts take their group's ink and an open group drops its `▾`. Footer keys read in text ink and schedule values in secondary ink. A finished run reads `Scheduled run finished in 12s`, and the run detail steps read as short sentences with the raw reason kept in `Reason`.

The capture world now reads like the mockups, with ages in minutes or hours, run summaries as previews and a question due within the hour. Four 100-column shots, 130 to 133, show the four mockup states.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/components/question_card.rs` | Modified | 64-column cap on the card surface |
| `bots-tui/src/state/health.rs` | Modified | Diagnosis band, delivery ink, rule ink, step sentences, Reason row |
| `bots-tui/src/screens/bot_page.rs` | Modified | Timeline from the top |
| `bots-tui/src/components/group_heading.rs` | Modified | Count ink, no open mark |
| `bots-tui/src/components/footer_keys.rs`, `schedule_line.rs` | Modified | Key and schedule value inks |
| `bots-tui/src/components/timeline_event.rs` | Modified | Finished run sentence |
| `bots-tui/tests/golden.rs`, `tests/golden/*.txt` | Modified | `mockup_pictures` page and refreshed goldens |
| `bots-tui/design/DESIGN.md` | Modified | The card surface and its 64-column cap |
| `005/019/008-docs-and-pictures/scratch/capture/` | Modified | Mockup-like capture data, shots 130 to 133, nested-quote rewrite fix |
| `assets/screenshots/terminal-screen/` | Modified | Every picture retaken, index tables, contact sheet |

Paths under `bots-tui/` and `assets/` sit in `.skilled/skills/system-skilled-bots/`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Each drawing fix landed as its own commit with a unit or golden test, measured against the `mockup_pictures` picture page: `b733a5f561a`, `88900ae8f85`, `432b2bf272b`, `f2689a6e29c`, `39c9a2d58d5`, `fcfc43f140f` and `c5cdc06fc7e`. The capture data and the four mockup shots followed in `15f04b55d58`. The crate gate ran from the final code state. Both capture sets were then retaken, the pictures copied into the published folders, the tables regenerated and the retake check run. Last, the approved frames and shots 130 to 133 were set side by side on one page for the operator.

The first retake surfaced a capture-kit bug. The shim rewrote fixture times, far expiries and placeholder reasons only beside a bare quote, but the combined inbox read nests each surface as a JSON string with escaped quotes. So the poll after five seconds put the raw November data back: shots 42, 47, 50 and 122 read 24-day ages, and shot 122 failed. `ef7adeef131` fixed the three rewrites, and both sets were retaken from that commit.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Measure against a rendered picture page, not the eye alone | The page samples real cells, so a colour or width claim has a number behind it |
| Keep the raw exit reason in `Reason` and the plain phrase in the headline | The headline reads for a person, and `Reason` keeps the word a log search finds |
| Move the capture data rather than the fixture files | The crate fixtures stay pinned for the tests, while the shim shifts what the pictures show |
| Retake the pictures after the last crate commit instead of touching file times | The retake check then proves the pictures came from the final code |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Crate gate from the final code state | PASS: `passed 1251 failed 0 test_rc=0`, baseline 1241. `ef7adeef131` later touched only DESIGN.md in the crate, and `design_md` passed 4 of 4 |
| Card width, shots 131 and 118 | PASS: `#211e1d` spans 64 columns over 11 rows at 100 and at 140 columns |
| Inks, shot 130 | PASS: counts `#d77757`, `#ff6568`, `#10b981` like their titles, no `▾` on the open DONE heading, footer keys `#f0f0f0`, schedule values `#acacac` |
| Capture sets | PASS: desktop 129 shots and phone 16, each exit 0, no frame reads a 20-plus-day age |
| Retake check | PASS: `checked 147 files, 0 older than the last crate commit`, exit 0 |
| Pairs page | Shown to the operator at https://claude.ai/artifact/CwJD8ruVXB1mbvSbjmnddR |
| `validate.sh --strict` | PASS: `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Three data and wording gaps remain.** The panel's failed preview and Mockup 3's outcome read the raw `timeout` where the mockup reads `Upload timed out`. Mockup 3 says `No retry in progress`, but the capture data marks nightly-report `Retry in progress`. Shot 132's header carries no `Updated` age. None is a surface, band or ink gap, and the pairs page lists all three.
2. **No test covers a bot with no conversation.** Capture 122 shows one, digest's empty page drawn under the schedule line, but that is a picture, not a test.
<!-- /ANCHOR:limitations -->

---
