---
title: "Implementation Summary"
description: "What this phase changed and how far it is."
trigger_phrases:
  - "pi bolt for bots implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/025-pi-bolt-for-bots"
    last_updated_at: "2026-12-29T17:03:43Z"
    last_updated_by: "claude"
    recent_action: "Met AC-005 with the look in agents"
    next_safe_action: "Run one cli-pi bot after the operator logged in"
    packet_purpose: "Purpose: Pi-Bolt is the only Pi in the containers, and every `cli-pi` bot runs on it without a change to the bot."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs"
      - ".skilled/skills/system-skilled-bots/docker/Dockerfile"
      - ".skilled/skills/system-skilled-bots/docker/check-image.sh"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-025-pi-bolt-for-bots"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "58d5a6ac-108f-4cd5-909b-32755aa5bc16"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T15:44:00Z"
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
| **Spec Folder** | 025-pi-bolt-for-bots |
| **Completed** | Open, a completed `cli-pi` bot is missing |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Pi-Bolt is the only Pi in the image, at a fixed version with a checksum, and it answers to the name `pi`. The `tools` service brings its newer releases to the bots each day. In `agents`, `pi` leads to the Pi-Bolt that updates itself there, and a regular file named `pi` moves aside.

The updater picks only releases of Pi-Bolt, because its repository also releases phone apps. The image check reads `pi` in both containers and fails when plain Pi is in the image. The server runs this image since the update of 2026-12-29.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker built it in its own copy and a second model reviewed it twice. The lead repaired the findings and committed the change on `main` as 6e7f1a06bb2. No third round read the repairs of round 2.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The name `pi` stays | The runner starts `pi`, and an installed schedule keeps that path |
| The checked download instead of the own update for the bots | The own update replaces its folder in place, also under a run that is busy |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Trial in a throwaway container on the server | `pi --version` prints Pi-Bolt 1.7.3 as the user `bots` |
| `docker/check-image.sh` on the server | Exit 0 on 6e7f1a06bb2, with `pi` as Pi-Bolt in both containers |
| `agent-tools-update.vitest.ts` and `docker-agents.vitest.ts` on Linux | 41 passed, 4 skipped, before the repairs of round 2 |
| Review by a second model | Two rounds, no open P0 and no open P1 |
| Whole bots suite on the final commit | GitHub run 52562227889 (Bots Runtime Tests) on 3f4f7d54b6e: the three macos-latest shards 6965 passed, 40 skipped, 0 failed, the three ubuntu-latest shards 6957 passed, 48 skipped, 0 failed |
| Suites on a Linux box | On a Linux box the test shards 1 to 3 on 56188c38ff4 ended with five cases that failed under load and passed one by one afterwards. On c08e682dab3 the type check passed and both cloud test files passed 152 of 152. The four Docker cases of `docker-agents.vitest.ts` have no proof from that box, their proof is from GitHub |
| GitHub | All 22 GitHub runs passed on 3f4f7d54b6e, `Bots Image` (52562227937, amd64 and arm64) included. |
| Server update on 2026-12-29 | `pi --version` names Pi-Bolt 1.7.3 in `bots` and `agents`, `scratch/server.txt` |
| `cli-pi` bot on the server | Not run, it waits for the login in `bots`. T009 and AC-002 stay open |
| `pi` and `pi-bolt` in `agents` on the server | Both resolve to `/home/bots/.pi-bolt/pi-bolt-linux-x64.start` and print Pi-Bolt 1.7.3, `scratch/server.txt` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Pi-Bolt follows Pi with a delay.** Release 1.7.3 builds on Pi 1.11.0, one minor version behind the plain Pi of the old image.
2. **The run record names the starter.** The runner stores a hash of the program it starts. For each tool that updates daily that is the starter script, so the record does not tell which release ran.
<!-- /ANCHOR:limitations -->

---


