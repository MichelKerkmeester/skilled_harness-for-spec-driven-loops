---
title: "Implementation Summary"
description: "An update of a board takes no lookup, and an unchanged board ends after one call."
trigger_phrases:
  - "cheap updates implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/018-cheap-updates"
    last_updated_at: "2027-01-01T10:00:00Z"
    last_updated_by: "generate-context"
    recent_action: "Cheap updates built and checked"
    next_safe_action: "None in this phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-018-cheap-updates"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 018-cheap-updates |
| **Completed** | 2027-01-01 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`show` compares the page with the one online and prints one next step with its command. An unchanged board ends there. `published` needs only the version for an update. `note --file` takes many notes in one call, and `story` lists what a before and after still has to tell. With `--out`, a board keeps its notes, address and version beside its page.

The loop driver and the spec commands no longer ask for a note per item. Every question that offers a board names the five views it has today.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Modified | The commands |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/` | Modified | Rules, reference, writing guide and catalog |
| `.skilled/commands/` | Modified | `/design:board`, the spec, goal and loop commands |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` | Modified | No note per item |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The lead did it in one session without workers.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The hash covers the whole page | A new design has to reach a live board too |
| The generator writes no before and after | A spec describes the work for its builder, and the page needs plain words for its user |
| `--out` is the home of its board | A packet in another repository can have a board without a change to it |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `board.test.cjs`, `guard.test.cjs`, `records.test.cjs` | PASS, 140 of 140 |
| `build-previews.cjs --check` | PASS, `previews: current` |
| Fresh agent, new board of 160 phases | PASS, 1,234 and 1,967 tokens with the command typed |
| Fresh agent, unchanged live board | PASS, 961 and 1,293 tokens with the command typed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The page can change between build and `published`.** A loop may build again in that time. The next `show` then compares with the newer page, so publish right after `show`.
2. **An agent that opens the command file by itself may list the packet folder first.** That took five of six such runs over 3,000 tokens. A typed command does not have this. The counts stand in `scratch/token-count.md`.
<!-- /ANCHOR:limitations -->

---


