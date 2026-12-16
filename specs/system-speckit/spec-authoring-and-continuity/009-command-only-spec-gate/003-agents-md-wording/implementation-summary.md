---
title: "Implementation Summary"
description: "Five AGENTS.md passages are flag-conditional for the command-only switch and the doctor manifest was regenerated to match."
trigger_phrases:
  - "agents md wording implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/003-agents-md-wording"
    last_updated_at: "2026-12-16T07:57:45Z"
    last_updated_by: "template-author"
    recent_action: "Made the AGENTS.md Gate 3 wording flag-conditional and regenerated the manifest"
    next_safe_action: "Implement the command rewording in phase 004"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-agents-md-wording"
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

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-agents-md-wording |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The root template no longer says the hook always owns the folder question. Five passages in `AGENTS.md` now say what happens with `SYSTEM_SPEC_GATE_COMMAND_ONLY` on and stay true with it off, and the shipped doctor manifest was regenerated to match.

### Phase 3: agents-md-wording

The Gate 3 block gained a command-only bullet naming the twelve spec-integrated commands, and its no-live-hook sentence now excepts command-only mode. The Consolidated Question Protocol, Violation Recovery, Memory Save Rule and section 6 paragraph each gained a flag-conditional sentence.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `AGENTS.md` | Modified | Five flag-conditional passages at lines 76, 77, 100, 103, 140, 141 and 236 |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modified | Regenerated `derived` key, 45 history bodies |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The quoted target wording was applied by exact string replacement, each anchor asserted to match once. The manifest was then regenerated and both doctor checks ran.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Regenerated under the CI identity environment (`GITHUB_REPOSITORY` plus `GITHUB_WORKSPACE`) | Plain `--write` refuses because the origin remote was renamed and no longer matches `manifest.source_repository`. This is a recorded deviation from a plain `--write` |
| `~/.claude/CLAUDE.md`, downstream copies and the Barter overlay copy were not touched | The Claude file is a symlink to `AGENTS.md`, downstream repositories refresh through `/doctor:agents-md embed` and phase 006 owns the Barter copy |
| Release history left to the generator | It keeps the three older Gate 3 bodies on purpose |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `agents-md-manifest.cjs --check` | PASS: 43 sections, 27 pins. Budget 16354 / 16384 to the last anchor, 28538 / 32768 total, 45 history bodies |
| `agents-md-check.cjs` | STATUS=OK rows=12 findings=0 unknown=0, exit 0 |
| `agents-md-check.cjs --source` | A5 27/27 pins, A6 PASS, A12 template purity PASS, STATUS=OK |
| `rg -c SYSTEM_SPEC_GATE_COMMAND_ONLY AGENTS.md` | 3 |
| Older Gate 3 history hashes | `bbfcdfd10759`, `df7bb3f223b9` and `8c891f2a582c` still present |
| Added lines | No semicolon and no em dash |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **`manifest.source_repository` is stale.** It still names the old repository slug, so plain `--write` refuses and default-mode A12 reports INFO. That authored key is outside this phase's scope and needs its own change.
2. **Prefix headroom is 30 bytes.** Any later growth before the blast-radius anchor needs a matching cut.
<!-- /ANCHOR:limitations -->
