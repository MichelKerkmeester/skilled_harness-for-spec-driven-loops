---
title: "Implementation Summary: Phase 2: hub-and-mode-rules"
description: "The browser hub and its three modes now teach the headless signed-in route, with a rule against touching the user's screens."
trigger_phrases:
  - "hub and mode rules implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser/002-hub-and-mode-rules"
    last_updated_at: "2026-12-16T13:30:00Z"
    last_updated_by: "claude"
    recent_action: "Closed phase 2: hub and three modes document the headless route, hub checks pass"
    next_safe_action: "Phase 3 ships the Peekaboo manual and doctor check"
    blockers: []
    key_files:
      - ".skilled/skills/mcp-browser-use/SKILL.md"
      - ".skilled/skills/mcp-browser-use/mcp-aside-devtools/SKILL.md"
      - ".skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md"
      - ".skilled/skills/mcp-browser-use/mcp-chrome-devtools/SKILL.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-hub-and-mode-rules"
      parent_session_id: null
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
| **Spec Folder** | 002-hub-and-mode-rules |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built
<!-- FILL: Open with the user-visible change in two sentences, then list each changed file. GOOD: `--keep 3` leaves three archives in `logs/archive`. A plain run leaves all ten. WEAK: Implemented the feature. -->

An agent that opens the browser hub now finds a route for signed-in work that never touches your screens. The hub names the script, each mode says how its tools reach the headless browser, and a NEVER rule forbids switching Desktops, moving the pointer or focusing a window.

### Phase 2: hub-and-mode-rules

The hub carries the shared part: the clone model for Aside, the agent model for Chrome, the `chrome_devtools_headless` manual and cleanup. Each mode carries its own part. Aside's copy loses memory, history and Vault. Bladebro uses its `rb` clone lane with `rb visible off` and cannot drive Aside. Chrome DevTools gets a fourth manual.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/mcp-browser-use/SKILL.md` | Modified | Headless subsection, capability row, two rules, 1.2.2.0 |
| `.skilled/skills/mcp-browser-use/mode-registry.json`, `hub-router.json`, `description.json` | Modified | Version 1.2.2.0 |
| `.skilled/skills/mcp-browser-use/shared/README.md` | Modified | HELPERS table, 1.0.1.0 |
| `.skilled/skills/mcp-browser-use/mcp-aside-devtools/SKILL.md` | Modified | Headless Signed-In Runs, 2.0.2.0 |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Modified | No-Window Runs, 1.2.3.0 |
| `.skilled/skills/mcp-browser-use/mcp-chrome-devtools/SKILL.md`, `INSTALL-GUIDE.md`, `assets/utcp-chrome-devtools-manuals.md` | Modified | Headless instance and manual entry |
| `changelog/v1.2.2.0.md` in the hub, `v2.0.2.0.md`, `v1.2.3.0.md` and `v1.0.30.0.md` in the modes | Created | One entry per changed skill |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/mcp-browser-use/manifest.json` | Modified | Regenerated policy hash |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered
<!-- FILL: Name the commands that proved it and the order they ran. GOOD: Ran `--keep 3` and a plain run, then the suite. All three passed. WEAK: Tested and shipped. -->

The sections were written from the phase 1 evidence. The changelog entries were rewritten once to meet the sentence-length ceiling. The activation manifest read stale after the version bump, so it was regenerated with `compiled-route-manifest.cjs refresh`. Then the parent-skill, admission, signal, drift and document checks ran on the final files.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions
<!-- FILL: Write one decision per row. Give the reason, not the label. GOOD: Option over environment variable: one run can pick a different count without editing config. WEAK: Used the best approach. -->

| Decision | Why |
|----------|-----|
| Put the shared route in the hub and the tool detail in each mode | The hub stays thin and each mode keeps its own contract. |
| Leave routing signals alone | The headless route is a way to run a mode, not a new mode, so no request should route differently. |
| Regenerate the activation manifest | The last release did the same after its version bump, and a hand edit would break the hash. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification
<!-- FILL: Write one check per row with the exact output. GOOD: `ls logs/archive | wc -l` after `--keep 3`: 3. After a plain run: 10. Suite: PASSED. WEAK: All tests pass. -->

| Check | Result |
|-------|--------|
| `parent-skill-check.cjs .skilled/skills/mcp-browser-use` | PASS, `OK: parent-skill-check` |
| `compiled-route-admission.cjs --hub mcp-browser-use` | PASS, `8 pass, 0 drift, 0 stale, 0 n/a` |
| `compiled-route-manifest.cjs freshness` | PASS, `"fresh":true` |
| `generate-router-intent-signals.cjs --check --hub mcp-browser-use` | PASS, `missing=0, orphans=0` |
| `verify_alignment_drift.py --root .skilled/skills/mcp-browser-use` | PASS, `Findings: 0` |
| `validate_document.py --blocking-only` on changed docs | PASS, `Total issues: 0` each |
| `check_changelog_shape.py` on four entries | PASS each |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations
<!-- FILL: Name one real limit and the workaround. GOOD: `--keep` deletes the older archives for good. Copy `logs/archive/` aside first when a run may cut too deep. WEAK: No limitations. -->

1. **`compiled-route-sync.cjs --check` cannot run in the sparse scratch clone.** It needs an archived resolver under `specs/sk-doc/z_archive`, which the sparse checkout leaves out. The admission check and manifest freshness cover the same hub.
<!-- /ANCHOR:limitations -->

---


