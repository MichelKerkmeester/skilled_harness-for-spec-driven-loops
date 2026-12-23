---
title: "Implementation Summary"
description: "A Vibe bot on macOS uses the Vibe sign-in even when the shell exports a Mistral key."
trigger_phrases:
  - "vibe bot sign in implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/012-vibe-bot-sign-in"
    last_updated_at: "2026-12-23T17:50:53Z"
    last_updated_by: "generate-context"
    recent_action: "Committed the fix and closed the packet documents"
    next_safe_action: "Run the sk-git finish flow for the branch"
    packet_purpose: "Purpose: On macOS a Vibe bot runs on the Vibe sign-in unless its `BOT.md` sets `metered: true`."
    blockers: []
    key_files:
      - "spec.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:b3e808111e7a04893f8cf8486c5a629505ce3708cf973de2d6811d6c4c5cb2ff"
      session_id: "scaffold-012-vibe-bot-sign-in"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "f54b8409-c5c4-4e96-82cb-e9ad48e1f5e3"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/816-vibe-bot-sign-in"
      savedAt: "2026-12-23T17:50:53Z"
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
| **Spec Folder** | 012-vibe-bot-sign-in |
| **Completed** | 2026-12-23 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A Vibe bot on macOS now runs on your Vibe sign-in even when your shell exports a `MISTRAL_API_KEY`. A stale key in the shell no longer fails the run, and a valid one no longer bills the Mistral API budget unless the bot sets `metered: true`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/dispatch.ts` | Modified | Removes the key from the macOS Vibe child of an unmetered bot |
| `runtime/tests/executor-login.vitest.ts` | Modified | Reads what the child received, with and without `metered` |
| `INSTALL-GUIDE.md`, `USER-GUIDE.md` | Modified | Name the macOS case |
| `assets/bot-template.txt`, `skilled-bot-creation/references/bot-definition.md` | Modified | Explain `metered` for Vibe on macOS |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The new test failed first. After the change its file passed, then one real run completed in a shell with the rejected key, then the whole bots suite ran.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Remove the key instead of refusing the run | The keychain sign-in can answer the run, so a refusal would stop a bot that works |
| Leave other hosts as they are | They have no keychain, and the existing refusal already stops an unmetered key |
| Hold the fix in this packet | The operator answered "New small packet (Recommended)" |
| Prove it with one real Vibe run | The operator answered "Yes, one run (Recommended)" |
| Work in a separate worktree | The operator answered "A) Create a git worktree (Recommended)" for this packet |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `executor-login.vitest.ts` | 1 failed before the change, 20 passed after it |
| Real Vibe run with the rejected key exported | exit 1 before the change, `completed` and exit 0 after it |
| Whole bots suite | 6,104 passed, 0 failed, 10 skipped, exit 0 in every part (6,103 passed before the change) |
| Type check | exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The exported key stays invalid.** Other programs in that shell still read it. Remove or replace it in the shell profile.
<!-- /ANCHOR:limitations -->

---


