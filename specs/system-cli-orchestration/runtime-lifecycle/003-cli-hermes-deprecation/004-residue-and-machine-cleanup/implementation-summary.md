---
title: "Implementation Summary"
description: "Hermes is gone from the Mac and from every live Skilled surface, and npm now runs on the same nvm Node as the node shim."
trigger_phrases:
  - "residue and machine cleanup implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/003-cli-hermes-deprecation/004-residue-and-machine-cleanup"
    last_updated_at: "2026-12-17T10:10:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Removed Hermes from the Mac and Skilled"
    next_safe_action: "None"
    blockers: []
    key_files:
      - ".skilled/commands/doctor/assets/agents-md-manifest.json"
      - ".skilled/hooks/decision-capture/lib/capture-core.test.mjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-residue-and-machine-cleanup"
      parent_session_id: null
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
| **Spec Folder** | 004-residue-and-machine-cleanup |
| **Completed** | 2026-12-17 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Hermes Agent is gone from the Mac. The 3.0 GB `~/.hermes` folder, its three launch wrappers and its PATH block are deleted, and `npm` and `npx` now run on nvm Node 26.13.0, the same Node the `node` shim uses. In Skilled, the last two live strings that named the runtime are rewritten.

### Remove the last Hermes residues

The doctor manifest no longer gives Hermes as a reason a `CLAUDE.md` copy drifts. A decision-capture test option no longer mentions syncing Hermes. On the Mac, the dangling `.hermes` link folders in two gitignored Barter clones, the Python cache for `~/.hermes` and the recent-documents list for `com.nousresearch.hermes` are also deleted.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modified | Reason without Hermes |
| `.skilled/hooks/decision-capture/lib/capture-core.test.mjs` | Modified | Neutral fixture option |
| `~/.hermes`, `~/.local/bin/hermes`, `hermes-acp`, `hermes-agent` | Deleted | User-level install, outside the repo |
| `~/.local/bin/npm`, `npx` | Repointed | nvm Node 26.13.0 |
| `~/.profile`, `~/.zshrc` | Modified | Hermes lines removed |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The inventory showed `npm` and `npx` linked into Hermes's Node, and Homebrew's `node` fails to load `libllhttp.9.4.dylib`. So the links were moved to nvm first and probed in an interactive zsh before any deletion. No process or launchd job used Hermes. The operator chose permanent deletion of `~/.hermes` and chose to keep `specs/` and changelog history.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Repoint npm to nvm instead of deleting the links | Homebrew's `node` cannot load `libllhttp.9.4.dylib`, so the fall-through `npm` would have broken |
| Keep third-party and model-family mentions | Aside's `--agent hermes`, `bladebro hermes`, the Nous Hermes cache label and Meta's `hermes-engine` are not the Hermes Agent runtime, and removing them would make docs wrong about those tools |
| Keep `derived/history/23` | It copies a released body, and the generator rebuilds it from tags |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `zsh -i -c 'npm --version; npx --version'` | PASS, 11.20.0 for both, via `~/.local/bin/npm` |
| `ls -d ~/.hermes`, `command -v hermes` | PASS, no such file, not found |
| `grep -ic hermes ~/.profile ~/.zshrc` | PASS, 0 and 0 |
| `agents-md-manifest.cjs --check` | PASS, 43 sections, 27 pins |
| agents-md manifest, check and embed suites | PASS, all three exit 0 |
| capture-core test | 22 passed, 2 failed, identical before and after. The 2 failures cannot find `zod` for the `.opencode` adapter in the clone |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The vendored Barter copy still carries Hermes text.** `barter/ai-speckit` vendors Skilled and picks these edits up on its next vendor pull.
2. **Homebrew's `node` is still broken.** It cannot load `libllhttp.9.4.dylib`. Nothing here depends on it now, but `brew reinstall node` would fix it.
<!-- /ANCHOR:limitations -->

---
