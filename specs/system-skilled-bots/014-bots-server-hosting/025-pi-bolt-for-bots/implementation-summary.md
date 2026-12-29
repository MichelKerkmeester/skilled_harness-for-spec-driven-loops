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
    last_updated_at: "2026-12-29T15:10:07Z"
    last_updated_by: "generate-context"
    recent_action: "Committed Pi-Bolt and passed the image check"
    next_safe_action: "Verify the suite results on the server, then push and update the server"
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
      sessionId: "73685d18-9e22-4f37-81b4-7c6fee780339"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T15:10:07Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 75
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
| **Completed** | Open, the server is missing |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Pi-Bolt is the only Pi in the image, at a fixed version with a checksum, and it answers to the name `pi`. The `tools` service brings its newer releases to the bots each day. In `agents`, `pi` leads to the Pi-Bolt that updates itself there, and a regular file named `pi` moves aside.

The updater picks only releases of Pi-Bolt, because its repository also releases phone apps. The image check reads `pi` in both containers and fails when plain Pi is in the image. The live server does not run this image yet.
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
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Pi-Bolt follows Pi with a delay.** Release 1.7.3 builds on Pi 1.11.0, one minor version behind the plain Pi of the old image.
2. **The run record names the starter.** The runner stores a hash of the program it starts. For each tool that updates daily that is the starter script, so the record does not tell which release ran.
<!-- /ANCHOR:limitations -->

---


