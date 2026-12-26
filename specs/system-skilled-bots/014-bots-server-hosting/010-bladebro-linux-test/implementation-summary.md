---
title: "Implementation Summary: Bladebro with Chromium on Linux"
description: "Bladebro and Chromium measured in four container settings, with a recommendation for a later browser build."
trigger_phrases:
  - "bladebro linux test implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/010-bladebro-linux-test"
    last_updated_at: "2026-12-26T11:12:10Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase with every row measured and reviewed"
    next_safe_action: "None, the browser build is work of its own"
    packet_purpose: "Purpose: The operator knows which browser a bot on Linux can use, which container setting it needs and what that setting costs in safety."
    blockers: []
    key_files:
      - "scratch/report.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-bladebro-linux-test"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "08c3bad2-6276-40a3-9dae-9eb1dbf55a5a"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-26T11:12:10Z"
      locatorKind: "transcript_path"
      version: 1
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
| **Spec Folder** | 010-bladebro-linux-test |
| **Completed** | 2026-12-26 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

No product change. `scratch/report.md` holds the measured rows and the recommendation, with the scripts that make them again beside it.

- Chromium starts with its own sandbox in a container only when the call filter allows `chroot`.
- In the shipped setting Bladebro seems to work, but it switches that sandbox off by itself, so it does not count.
- With `chroot` allowed Bladebro 4.11.0 passed its whole walk on arm64. On amd64 under emulation the sandbox of the page processes is not proven.
- `agent-browser` 0.45.1 always starts Chromium without the sandbox in a container. A small start script keeps the sandbox on.
- The one failed capture case was a fault in the test, repaired in phase 007.

### Files Changed

None.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Every run took place in a throwaway container as a normal user, with every capability dropped and a call filter on. A second model checked the report against the logs in three rounds and read the `agent-browser` part once. Its six findings there were repaired and not read again.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Planned as its own phase | It measures only, so the build loop and its pinned files stay as they are |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Rows of `scratch/report.md` | Measured, `scratch/review.md` ends with 0 P0, 0 P1 and 0 P2 |
| `agent-browser` part | `scratch/review-agent-browser.md`: 0 P0, 2 P1 and 4 P2, all repaired by the lead |
| Containers and images of the test | Removed, the listings print nothing |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No plain Linux server.** All rows come from Docker Desktop on a Mac. The plain host and a real amd64 machine wait for the server of the operator.
2. **No file holds the container call of the first `agent-browser` runs.** It was typed by hand, as the report says.
<!-- /ANCHOR:limitations -->

---
