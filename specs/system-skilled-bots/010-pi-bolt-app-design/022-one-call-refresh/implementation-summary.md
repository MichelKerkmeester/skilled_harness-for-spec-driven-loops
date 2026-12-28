---
title: "Implementation Summary"
description: "What phase 22 built and how it was checked."
trigger_phrases:
  - "one call refresh implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/022-one-call-refresh"
    last_updated_at: "2026-12-28T06:20:00Z"
    last_updated_by: "generate-context"
    recent_action: "Landed the phase on origin/main"
    next_safe_action: "Review the P2 of a run that ends while a poll is out"
    packet_purpose: "Purpose: An operator can leave the app open on a small server without loading it."
    blockers: []
    key_files:
      - "goal.md"
    session_dedup:
      fingerprint: "sha256:9e7a99d81e821133bd937b2f506bd15246011205d405868fca49c68870c3a7ed"
      session_id: "e7761023-7844-476c-bb65-7a3c7ea2dbe6"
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
| **Spec Folder** | 022-one-call-refresh |
| **Completed** | 2026-12-28 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

With a bot open, a refresh of the app started four `bots` processes. Now one process answers all of it, and the page draws the same. A screen that nobody touched for five minutes refreshes every 30 seconds while nothing changes, and the first key or click reads at once.

Two small faults went with it. The page of another repository says "Answer them" for more than one question, and long settings keep their indent on every line.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs` | Modified | `inbox --with` takes `list`, `show` and `chat` |
| `.skilled/skills/system-skilled-bots/app/src/cli/read.rs` | Modified | The merged read and the way back for an older command |
| `.skilled/skills/system-skilled-bots/app/src/update/reads.rs` | Modified | One job for each poll and the slower poll |
| `.skilled/skills/system-skilled-bots/app/src/components/elsewhere_page.rs` | Modified | The words for more than one question |
| `.skilled/skills/system-skilled-bots/app/src/layout/palette.rs` | Modified | The indent of long settings |
| `.skilled/skills/system-skilled-bots/app/design-system/` | Modified | Six pictures and one page |
| `.skilled/skills/system-skilled-bots/changelog/v1.8.0.0.md` | Created | Release entry |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The change was built in a work copy on the Mac. A second model read it before it landed and found one P1, which is repaired. It is on origin/main as 203c8dd8a78. The rented server was not touched.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The decisions stand in `goal.md` | They bind the build and are not repeated here |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| App suite on macOS and on Linux | 2,010 passed, 0 failed on each, commit 2d38933244b of the work copy |
| Backend suite on macOS | 6,699 passed, 19 skipped, 0 failed, commit 63cf36b6b89 of the work copy |
| Backend suite on Linux | 6,683 passed, 35 skipped, 0 failed, the same commit. The first start failed on a read fault of Docker's file sharing, and the rerun passed |
| `cargo clippy` with warnings denied and `cargo fmt --check` | exit 0 on both systems |
| Processor time of an open screen in 12 minutes | 279.7 s before, 66.8 s after |
| Second review | PASS, no open P0 or P1 |

Only backend tests changed after 2d38933244b, so the app numbers hold for the final code.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A late ring.** On a screen that nobody touched for five minutes, a new question can ring up to 30 seconds late.
2. **An older command costs more.** With a `bots` command from before this version, each refresh tries the merged call first and then starts one process for each read.
3. **A run can look busy for a moment.** A run that ends while a poll is out shows as working for about five seconds more. This is the open P2 of the review.
<!-- /ANCHOR:limitations -->

---


