---
title: "Implementation Summary"
description: "A Vibe run on Linux shares the home that holds the plan sign-in. Built and reviewed, the live proof waits for the login."
trigger_phrases:
  - "vibe plan login implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/023-vibe-plan-login"
    last_updated_at: "2026-12-29T17:02:18Z"
    last_updated_by: "claude"
    recent_action: "Recorded the green whole suites for T007"
    next_safe_action: "Run T008 and T009 on the server after the operator logged in to Vibe"
    packet_purpose: "Purpose: A scheduled Vibe bot on a Linux host runs on the Vibe plan of the operator."
    blockers:
      - "Vibe login and allowance are open"
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-023-vibe-plan-login"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "d720715e-8685-49c1-9f96-611a121dcf25"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T11:11:46Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 90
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
| **Spec Folder** | 023-vibe-plan-login |
| **Completed** | Open, the live proof waits for the login |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A Vibe run on a Linux host now uses the plan sign-in of the operator. The runner points `VIBE_HOME` at the home that holds the sign-in and puts the settings and guards of the run into `.vibe/` in its own run folder. It never opens the token file. An inherited API key no longer wins over the sign-in, also on macOS.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/scripts/lib/vibe-account-home.cjs` | Modified | Chooses the sign-in by platform |
| `runtime/scripts/fanout-run.cjs`, `dispatch-iteration.cjs` | Modified | Place the run settings and drop an inherited key |
| `runtime/scripts/review-archive-retention.cjs`, `.gitignore` | Modified | Keep `.vibe/` out of git and out of the archive |
| `backend/lib/sandbox.ts`, `browser-run.ts`, `run-cost.ts`, `dispatch.ts` | Modified | Refuse the sign-in in a remote sandbox and count the run as plan use |
| Guides, tests and three changelogs | Modified | Describe and check the new path |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Committed on `main` as e71baa03fc8. The server update of 2026-12-29 built 3f4f7d54b6e, which holds this commit.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A shared home instead of a home per run | Vibe refuses a link to its token file, and a copy is revoked by the first renewal |
| Run settings in the run folder | Vibe loads them there with `--trust`, so the home of the host stays untouched |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Trial of the run settings on Vibe 3.2.9 | Model row, allowed list and hook load with `--trust` |
| Review | Round 2 on 2026-12-29 ends with 0 P0, 0 P1 and 0 P2 open, `scratch/review.md` |
| Earlier Mac suite | Bots 6847 passed and 2 failed, both in bridge and lease tests and repaired in a24b27e17e3 |
| Whole bots suite on macOS and Linux | GitHub run 52562227889 (Bots Runtime Tests) on 3f4f7d54b6e: the three macos-latest shards 6965 passed, 40 skipped, 0 failed, the three ubuntu-latest shards 6957 passed, 48 skipped, 0 failed |
| Whole deep-loop suite | Run 52536594745 on ed589273dcb passed both parts on Linux. No whole run on macOS is on record |
| GitHub | All 22 GitHub runs passed on 3f4f7d54b6e, `Bots Image` (52562227937, amd64 and arm64) included. |
| Live runs on the plan | Not run, they need the login and the weekly allowance |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A remote sandbox still needs a metered key.** The token file never leaves the host.
2. **Hooks in a remote sandbox keep host paths.** `uploadLineageTree` in `backend/lib/sandbox.ts` rewrites only the trusted folders. This is older than this phase and needs its own follow-up.
<!-- /ANCHOR:limitations -->

---


