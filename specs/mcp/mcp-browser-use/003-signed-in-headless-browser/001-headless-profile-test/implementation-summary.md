---
title: "Implementation Summary: Phase 1: headless-profile-test"
description: "A new script starts a signed-in browser with no window, so agent browsing leaves the user's screens alone. Live probes ruled out every route that moves a visible window."
trigger_phrases:
  - "headless profile test implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser/001-headless-profile-test"
    last_updated_at: "2026-12-16T13:30:00Z"
    last_updated_by: "claude"
    recent_action: "Closed phase 1: headless route proven live and wrapped in headless-profile.sh"
    next_safe_action: "Phase 2 documents the route in the hub and its three modes"
    blockers: []
    key_files:
      - ".skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-headless-profile-test"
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
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-headless-profile-test |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built
<!-- FILL: Open with the user-visible change in two sentences, then list each changed file. GOOD: `--keep 3` leaves three archives in `logs/archive`. A plain run leaves all ten. WEAK: Implemented the feature. -->

You can now run a signed-in browser that never shows a window. `headless-profile.sh start --browser aside` copies your Aside profile and runs it headless on `127.0.0.1:9333`, so every login you have in Aside works at once.

### Phase 1: headless-profile-test

Before writing anything, each route that could keep an agent window off your screens was tried live. Moving a window to another Desktop fails silently with System Integrity Protection on, and switching Desktops is visible. A headless browser was the one route that touched no screen.

Chrome needed a different model. A copied branded Chrome profile arrives signed out, so the script keeps a dedicated Chrome agent profile that you sign in once with `login`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh` | Created | Start, status, stop, refresh, login and wipe a headless signed-in browser |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered
<!-- FILL: Name the commands that proved it and the order they ran. GOOD: Ran `--keep 3` and a plain run, then the suite. All three passed. WEAK: Tested and shipped. -->

The probes ran first, on 2026-12-16 on macOS 27.2.1. The script followed, then shellcheck, then a live cycle of status, start, a busy-port start, stop, wipe and status. A final run found that `--help` failed as the first argument. That was fixed, and the cycle was run again from the fixed file.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions
<!-- FILL: Write one decision per row. Give the reason, not the label. GOOD: Option over environment variable: one run can pick a different count without editing config. WEAK: Used the best approach. -->

| Decision | Why |
|----------|-----|
| Clone the Aside profile, keep an agent profile for Chrome | A copied Aside profile kept its logins. A copied Chrome profile exposed 1 cookie, because Chrome uses a different cookie key for a non-default data folder. |
| Drop the Desktop-switching route | The operator ruled that no visible screen may change, and a silent window move is refused with SIP on. |
| Read DEV-4976 and skip an edit | A signed-in read proves the session without changing a real task. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification
<!-- FILL: Write one check per row with the exact output. GOOD: `ls logs/archive | wc -l` after `--keep 3`: 3. After a plain run: 10. Suite: PASSED. WEAK: All tests pass. -->

| Check | Result |
|-------|--------|
| `shellcheck headless-profile.sh` | PASS, exit 0 |
| `--help` first and later, `bogus`, no argument | exit 0, 0, 2, 2 |
| Live cycle | status 3, start 0 in 6 s, busy-port start 1, stop 0, wipe 0, status 3 |
| State root mode | `700` |
| Signed-in read with no window | DEV-4976 title read, `activeSpace=false` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations
<!-- FILL: Name one real limit and the workaround. GOOD: `--keep` deletes the older archives for good. Copy `logs/archive/` aside first when a run may cut too deep. WEAK: No limitations. -->

1. **The Chrome agent profile starts signed out.** The user runs `login --browser chrome --url <site>` once, which opens a window.
2. **Bladebro's default agent lane placement on macOS is UNKNOWN.** Use its `rb` clone lane with `rb visible off` for no-window work.
<!-- /ANCHOR:limitations -->

---


