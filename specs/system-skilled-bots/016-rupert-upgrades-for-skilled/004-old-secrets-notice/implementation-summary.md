---
title: "Implementation Summary: Old secrets notice"
description: "The readiness report names a stored secret that is older than the limit of the bot and never its value."
trigger_phrases:
  - "old secrets notice implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/004-old-secrets-notice"
    last_updated_at: "2026-12-31T00:30:31Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase on GitHub run 52888568263"
    next_safe_action: "Review the parent spec for the next open phase"
    packet_purpose: "Purpose: The readiness report names a stored secret that is older than the bot's limit, with the name and age and never the value."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-004-old-secrets-notice"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "e2b5a53a-3ef8-45c2-b409-c2234183d10e"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-31T00:30:31Z"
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
|-------|-------|
| **Spec Folder** | 004-old-secrets-notice |
| **Completed** | 2026-12-31 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A bot can set `secret_max_age`, as a number of days or `true` for one year. `bots status --ready` then prints a note with the name, the age and the command that replaces the secret. The bot stays ready.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Modified | Reads and refuses the key |
| `.skilled/skills/system-skilled-bots/backend/lib/readiness.ts` | Modified | Writes the note |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Modified | Shows the optional key |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it, a second run reviewed it and the lead repaired, cut and landed it as `8d4a71cd045`. Version 1.20.0.0 names it. No release and no tag was made.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| An old secret is a note and no gap | A working bot must not turn to not ready on the birthday of its secret |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52888568263 |
| BOT-364 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Only declared secrets.** A secret that no bot names is not checked.
2. **No notice is sent.** The note stands in the readiness report only.
<!-- /ANCHOR:limitations -->

---
