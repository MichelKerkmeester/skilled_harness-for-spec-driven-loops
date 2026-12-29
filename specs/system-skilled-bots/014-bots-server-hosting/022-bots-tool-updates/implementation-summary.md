---
title: "Implementation Summary"
description: "The bots container starts the newest release of three AI tools, fetched each day by a service it can only read from."
trigger_phrases:
  - "bots tool updates implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/022-bots-tool-updates"
    last_updated_at: "2026-12-29T17:02:18Z"
    last_updated_by: "claude"
    recent_action: "Updated the server and saw the newest tools in bots"
    next_safe_action: "Run a scheduled bot with a real tool after the operator logged in"
    packet_purpose: "Purpose: A scheduled bot runs on the newest release of its AI tool without a person building an image."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/docker/start-tool.sh"
      - ".skilled/skills/system-skilled-bots/docker/compose.yaml"
      - ".skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-022-bots-tool-updates"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "6145fa83-f7bb-436f-8994-419cd753b2c3"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T09:45:06Z"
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
| **Spec Folder** | 022-bots-tool-updates |
| **Completed** | Open, a scheduled bot with a real tool waits for the logins |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A scheduled bot starts the newest release of Claude Code, Codex or OpenCode. Before, it ran the version of the image until a person built a new one.

### The daily update for bots

A service named `tools` looks for new releases when it starts and then once a day. It writes them into a volume that `bots` can only read. The path of each tool stays the same, so installed schedules need no change. With an empty volume the tools of the image answer.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `docker/start-tool.sh` | Created | Starts the release in the volume, or the one of the image |
| `docker/compose.yaml`, `docker/Dockerfile` | Modified | The service, its volume and the starter |
| `docker/update-agent-tools.cjs` | Modified | Tool names and two days for a replaced release |
| `docker/check-image.sh` and two test files | Modified | The checks |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The lead wrote it and ran the targeted cases. The image check, a trial with real downloads and a second model followed. The server got the update on 2026-12-29. A scheduled bot with a real tool is the last step.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A service of its own instead of an updater inside `bots` | A bot with full access can write the home of `bots`, so it could replace the program of the next run |
| A starter at the old path | A schedule keeps the folder its tool was found in, so a new folder on `PATH` would reach new schedules only |
| Two days for a replaced release | The service cannot see the processes of `bots`, and a run lasts at most an hour |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Targeted cases of both test files | 10 passed, 0 failed |
| `npx tsc --noEmit`, `sh -n`, `shellcheck` | No error |
| `docker/check-image.sh` | Exit 0 on 08b555de761, `scratch/image-check.txt` |
| Whole suites on a24b05d234a | Mac 6846 tests on d357c77769a, then the 48 connection cases on a24b27e17e3, Linux 6901 tests on d357c77769a in four parts, then the 48 connection cases on a24b27e17e3 and the capture case eight times on a24b05d234a, 0 failed |
| Review | 0 P0, 0 P1, 3 P2 accepted, `scratch/review.md` |
| GitHub | All 22 GitHub runs passed on 3f4f7d54b6e, `Bots Image` (52562227937, amd64 and arm64) included. |
| Server update on 2026-12-29 | `claude` 2.1.358, `codex` 0.180.0 and `opencode` 2.7.0 in `bots`, all three containers up, `scratch/server.txt` |
| Scheduled bot with a real tool on the server | Not run, it waits for the logins in `bots`. AC-004 and T010 stay open |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Pi and Vibe do not update.** They move with a new image.
2. **A new release is not tried on a bot first.** It must print its version. When it breaks a bot, go back to the fixed versions as `docker/README.md` shows.
<!-- /ANCHOR:limitations -->

---


