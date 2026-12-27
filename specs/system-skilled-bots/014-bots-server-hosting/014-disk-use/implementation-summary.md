---
title: "Implementation Summary: Disk use on the server"
description: "The state of the phase disk use on the server: built, tested and on local main."
trigger_phrases:
  - "disk use on the server implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/014-disk-use"
    last_updated_at: "2026-12-27T12:38:30Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase on local main"
    next_safe_action: "None"
    packet_purpose: "Purpose: A server that runs bots for months does not fill its disk, and no unsaved work of a bot is lost to win that space."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/014-bots-server-hosting/014-disk-use/tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-014-disk-use"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "420cee8a-6dda-45a2-aad1-24aad63bde35"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-27T12:38:30Z"
      locatorKind: "transcript_path"
      version: 1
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
|---|---|
| **Spec Folder** | 014-disk-use |
| **Completed** | 2026-12-27 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A bot copy can leave out folders that the repository names in `bots/config.json`. A copy of this repository without `specs` takes 266 MB where a whole one takes 3.4 GB. A change to a left-out file still keeps its copy.

Once a day a run clears finished bot copies, and a run on a nearly full disk is refused `disk-low`. `bots host trees` lists each copy that stays, with its size and the reason.

### Files Changed

Paths are under `.skilled/skills/system-skilled-bots/` unless they start with a dot.

| File | Change |
|------|--------|
| `runtime/lib/disk-space.ts` | New: free space, the clean-up and the list of kept copies |
| `runtime/lib/isolation.ts`, `runtime/lib/repo-config.ts` | Lean copies and the two new keys |
| `runtime/lib/runner.ts`, `runtime/lib/run-context.ts`, `runtime/lib/request-drain.ts` | The check before a run and the cause `disk-low`, which waits |
| `runtime/lib/pull-request.ts`, `runtime/lib/run-steps-diff.ts`, `runtime/lib/run-changes.ts`, `runtime/factory/commit-build.ts` | See left-out files as they are, never as deleted |
| `.skilled/bin/worktree-reaper.sh`, `.skilled/skills/sk-git/scripts/worktree-naming.sh` | `--only` and `create --no-checkout` |
| `.skilled/bin/bots.cjs` | `bots host trees` |
| `INSTALL-GUIDE.md`, `USER-GUIDE.md`, `docker/README.md`, `changelog/v1.6.0.0.md` | The keys, the list, the build cache and the release note |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Two workers built the parts in their own clones and the lead merged them in one integration copy. Second runs reviewed it until no P0 and no P1 was left. The code landed on local `main` as cbedd128d3b and was not pushed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| Index marks and no `git sparse-checkout` | The command changes the git config that all copies share |
| The clean-up runs at the start of a run | A server without systemd then needs no second scheduler |
| The reaper judges | Its rules are tested and already know when a copy may go |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Whole suite on macOS, 7a204689952 | 6696 passed, 0 failed, 19 skipped |
| Whole suite on Linux, 7a204689952 | 6680 passed, 0 failed, 35 skipped |
| `worktree-reaper.test.sh` and `worktree-naming.test.sh` | 190 and 199 passed, 0 failed |
| Run on a 3 GB disk | Refused `disk-low`, no copy made, `scratch/disk-trial.txt` |
| Last review | `COUNTS p0=0 p1=0`, `scratch/review.md` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Whole copies stay the default.** A repository names the folders to leave out by itself.
2. **A hard kill can leave a part of a copy.** `bots host trees` names it, and only the operator removes it.
3. **Rare cases are left as they are.** The log of `goal.md` names each of them.
<!-- /ANCHOR:limitations -->
