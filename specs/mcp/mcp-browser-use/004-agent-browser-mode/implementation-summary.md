---
title: "Implementation Summary"
description: "Open with a hook: what changed and why it matters. One paragraph, impact first."
trigger_phrases:
  - "agent browser mode implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/004-agent-browser-mode"
    last_updated_at: "2026-12-26T21:21:00Z"
    last_updated_by: "generate-context"
    recent_action: "Installed the program and its job, closed the packet"
    next_safe_action: "Run the way back on the Mac after the first real update"
    packet_purpose: "Purpose: An AI agent can drive `agent-browser` by command and by eye and hand, as a mode of its own that comes right after Aside, on a version that stays current by itself on this Mac."
    blockers: []
    key_files:
      - "tasks.md"
      - "goal.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-agent-browser-mode"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "9e01aca0-666c-4e3b-9996-318b9ad24c72"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-26T21:21:00Z"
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
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-agent-browser-mode |
| **Completed** | 2026-12-26 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can name `agent-browser` and the browser hub sends the request to a mode of its own. It stands second, after Aside and before Bladebro and Chrome DevTools.

### Agent browser mode

The mode starts every browser without a window and with its sandbox on, also when a project file asks for a window. It clicks by element or by a position in a picture.

One updater now serves this program and Bladebro. It proves a new release, tests it on a local page before and after the move and goes back when a test fails.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `mcp-agent-browser/` | Created | The mode with its scripts, references, catalog and playbook |
| `shared/scripts/browser-auto-update.sh` | Created | One updater for both browsers |
| `mcp-bladebro/scripts/auto-update.sh` | Modified | Calls the shared updater |
| `mode-registry.json`, `hub-router.json`, `ROUTER.md` and the hub metadata | Modified | The fourth mode and the new order |
| `mcp-mutation-class-manifest.yaml` | Modified | Names the two scripts of the mode |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Muse workers wrote parts of the mode and reviewed the scripts. The lead repaired each finding and ran all trials again in one Linux container with throwaway folders.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One shared updater | Two copies of the same swap and way back would drift apart |
| A version without a record is refused | Nobody proved it, so it may not become the version to go back to |
| The start script drops weakening switches | A project file or an argument could else open a window or end the sandbox |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Update trials | 42 of 42 cases end with the exit code and version their case expects |
| `parent-skill-check.cjs` | Exit 0, 0 warnings |
| Routing replay | Six requests reach the expected mode |
| `shellcheck` and `bash -n` | Print nothing |
| Install on the Mac | Version 0.45.1, health check and job exit 0 |
| Examples | All three exit 0 in a Linux container |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The checks prove the publisher, not the content.** A harmful release that its publisher signed would pass. `rollback` and `remove-job` are the way out.
2. **A session that starts in the two seconds of a repair install is not seen.** When `install.sh` replaces a version without a record and a session opens while npm removes it, the session keeps running on the old program. Close it and open a new one.
3. **The way back has not run on the Mac.** A first install has no previous version. It passed in a Linux container.
<!-- /ANCHOR:limitations -->

---


