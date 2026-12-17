---
title: "Implementation Summary"
description: "Muse Ember 1.1 is now a named model on cli-opencode and cli-pi at all six effort levels, Pi can reach its live id, and a cli-pi lineage can pin it."
trigger_phrases:
  - "muse ember 1 1 roster implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/model-rosters/013-muse-ember-1-1-roster"
    last_updated_at: "2026-12-17T11:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Added Muse Ember 1.1 to two CLI rosters, the Pi config and the cli-pi fan-out"
    next_safe_action: "Pull the main checkout so Pi reads the new model block"
    blockers: []
    key_files:
      - ".skilled/skills/system-cli-orchestration/cli-opencode/references/providers-and-models.md"
      - ".skilled/skills/system-cli-orchestration/cli-pi/references/providers-and-models.md"
      - ".pi/models.json"
      - ".pi/settings.json"
      - ".skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
    session_dedup:
      fingerprint: "sha256:7d0eb60399b7c6bb67b71daa22ab665c0b0a936176c35aa65eff6d996ea636ad"
      session_id: "scaffold-013-muse-ember-1-1-roster"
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
| **Spec Folder** | 013-muse-ember-1-1-roster |
| **Completed** | 2026-12-17 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now ask cli-opencode or cli-pi for Meta's Muse Ember 1.1 by name, at any effort level from `minimal` to `max`. OpenCode takes `-m opencode-go/muse-ember-1.1#<level>`. Pi takes `--model opencode-go/muse-ember-1.1 --thinking <level>`, the model shows in the Pi picker, and a deep-loop lineage can pin it on either executor.

### Make the live id reachable from Pi

The two CLIs disagreed. OpenCode lists `opencode-go/muse-ember-1.1`, while Pi 1.10.0 lists only `muse-ember-1.1-free`. A live probe settled it. The gateway refuses the opencode-go `-free` id with `410 ModelDeprecated ... Use muse-ember-1.1 instead`, and it refuses the Zen `-free` id from Pi with `429 FreeUsageLimitError`. Asking Pi for the bare `muse-ember-1.1` resolved to the deprecated row. So `.pi/models.json` now declares `muse-ember-1.1` under the builtin `opencode-go` block, with the thinking map, context and output that Pi's catalog gives the `-free` row.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `cli-opencode/` SKILL.md and two references | Modified | Second opencode-go roster id, effort row and `-m` example |
| `cli-pi/` SKILL.md, two references, allowlist playbook | Modified | Roster row, effort section, tool line and a nine-id allowlist |
| `executor-config.ts`, `fanout-run.cjs` and two unit tests | Modified | Allowlist, provider map, selector map and an effort case |
| `system-deep-loop/SKILL.md` | Modified | Version 2.3.3.0 |
| Three `changelog/` entries | Created | v2.0.8.0, v1.5.27.0 and v2.3.3.0 |
| `.pi/models.json` and `.pi/settings.json` | Modified | Model block and picker entry |
| `.pi/custom-providers.md` and `.pi/SYNC.md` | Modified | No longer claim `models.json` holds only compat overrides |
| `~/.pi/agent/settings.json`, outside the repository | Modified | Picker entry, backed up first |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The ids came from `opencode models`, `pi --list-models`, OpenCode's model cache and Pi's model store, all read on 2026-12-17. Every candidate id was dispatched once before any roster changed. The Pi model block was proven in an isolated agent directory that linked the real credentials, before the same block went into the clone's `.pi/models.json`. The deep-loop typechecks and every suite that reads the Pi allowlist ran after the edits.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Roster only `opencode-go/muse-ember-1.1` | It is the only id both CLIs can dispatch. The free ids are refused, deprecated or unavailable outside OpenCode |
| Declare the model in `.pi/models.json` rather than wait for a Pi release | Pi's shipped catalog has no live row, and the block merges into the builtin provider with no new key |
| Price the Pi block at Meta's list rate | OpenCode's cache prices only the deprecated free id, at zero. Meta's own rate is the one figure on record |
| Leave the cli-opencode deep-loop lane unchanged | It passes any model through with its `#<level>` suffix, so it already admits the id |
| Give system-deep-loop its own changelog | Packet 012 folded the deep-loop change into cli-pi's entry. The handoff asked for one entry per touched skill |
| No OpenCode settings change | Neither the repository nor the user config keeps a model allowlist, so OpenCode already shows the model |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Live OpenCode turns at `#minimal`, `#low`, `#medium`, `#high`, `#xhigh` and `#max` | PASS, each printed `build · muse-ember-1.1` and `OK`, exit 0. `#ultra` printed `Variant unavailable` |
| Live Pi turns at `off` and `minimal` through `max` | PASS, each replied `OK`, exit 0, with the clone's `models.json` |
| Deep-loop `npm run typecheck` and `typecheck:tests` | PASS, exit 0 each |
| executor-config, fanout-run and combo-matrix suites | PASS, 3 files, 366 of 366 tests, up from 365 with the new effort case |
| Changelog entries | PASS, `validate_document.py` reports 0 issues for each |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Pi on this machine needs the main checkout to carry the commit.** `~/.pi/agent/models.json` links to the main checkout's `.pi/models.json`. Until that checkout pulls, a Pi dispatch on the id resolves to the deprecated row and fails with the 410.
2. **The Pi cost line uses Meta's list rate.** What an OpenCode Go subscription bills for the model is not on record.
<!-- /ANCHOR:limitations -->
