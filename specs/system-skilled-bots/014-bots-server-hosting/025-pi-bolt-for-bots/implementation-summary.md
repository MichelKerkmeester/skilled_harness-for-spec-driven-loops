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
    last_updated_at: "2026-12-29T13:50:07Z"
    last_updated_by: "generate-context"
    recent_action: "Wrote the plan after a trial of Pi-Bolt"
    next_safe_action: "Build the image change with a worker"
    packet_purpose: "Purpose: Pi-Bolt is the only Pi in the containers, and every `cli-pi` bot runs on it without a change to the bot."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/docker/Dockerfile"
      - ".skilled/skills/system-skilled-bots/docker/versions.env"
      - ".skilled/skills/system-skilled-bots/docker/update-agent-tools.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-025-pi-bolt-for-bots"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "9536728d-f11a-4d55-bc1e-0a03477c3332"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-29T13:50:07Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 10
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

Nothing yet. The release of Pi-Bolt was tried under the name `pi` in a container, and it takes every flag of plain Pi.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered yet.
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
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Pi-Bolt follows Pi with a delay.** Release 1.7.3 builds on Pi 1.11.0, one minor version behind the plain Pi of the old image.
<!-- /ANCHOR:limitations -->

---


