---
title: "Implementation Summary"
description: "A bot starts only when a number stays past a line, through one check that costs no model call."
trigger_phrases:
  - "watches implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches"
    last_updated_at: "2026-12-31T00:30:37Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase on GitHub run 52888568263"
    next_safe_action: "Review the parent spec for the next open phase"
    packet_purpose: "Purpose: The operator writes one watch rule and names it in a bot precheck."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-watches"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "e2b5a53a-3ef8-45c2-b409-c2234183d10e"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-31T00:30:37Z"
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
| **Spec Folder** | 002-watches |
| **Completed** | 2026-12-31 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`bots watch check <rule file>` reads one number with a command and compares it with a fire and a clear line. A quiet, recording or cooling watch prints `[SILENT]`, so the run is refused before any model call. The recipe `watch-check` makes such a bot and starts in record-only mode.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs` | Modified | The verb and its child refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | Created | Rule check, states and state file |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modified | Hands the state root and identity to a precheck |
| `.skilled/skills/system-skilled-bots/assets/recipes/watch-check/` | Created | The recipe |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it, a second run reviewed it and the lead repaired, cut and landed it as `771c8b5271a`. Version 1.20.0.0 names it. No release and no tag was made.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Use a precheck verb instead of a scheduler change | A precheck already skips a quiet run and the 15-minute floor stays |
| Keep rule state in one file under the identity `watches` folder | State is files under the state root and no database service is needed |
| Start the recipe in record-only mode | Limits are guesses until the operator reads some samples |
| The runner passes its resolved state root and identity to the precheck environment, these two names only | The watch precheck reads and writes the same state root and identity as the runner, with no secret and no other variable added |
| The recipe takes the command as a value to fill in | The first number to watch is no question for the operator because the operator names the command in the recipe |
| After the cooling time a reading that is still high starts a new lasting period | A lasting problem stays visible after the cooling time |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52888568263 |
| BOT-363 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Fifteen minutes.** A check runs no more often than a schedule allows.
2. **No real model run.** BOT-363 uses a stand-in.
<!-- /ANCHOR:limitations -->

---
