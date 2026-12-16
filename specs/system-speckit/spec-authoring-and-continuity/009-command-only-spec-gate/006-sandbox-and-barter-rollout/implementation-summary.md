---
title: "Implementation Summary"
description: "Barter now sets the command-only switch through its overlay flag file and the sandbox guidance is written, but the overlay re-base waits on a Barter re-pin that 635 commits of upstream drift block."
trigger_phrases:
  - "sandbox and barter rollout implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout"
    last_updated_at: "2026-12-16T07:57:48Z"
    last_updated_by: "template-author"
    recent_action: "Set the Barter flag, applied the overlay and staged a re-pin that came back blocked"
    next_safe_action: "Re-pin Barter once its drifted overlays are re-based, then finish T008 to T011 and T013 to T016"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-sandbox-and-barter-rollout"
      parent_session_id: null
    completion_pct: 50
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
| **Spec Folder** | 006-sandbox-and-barter-rollout |
| **Completed** | Not yet. In progress on 2026-12-16 |
| **Level** | 2 |
| **Status** | In Progress |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Barter's coder now carries `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` in its overlay-owned flag file, and the applied copy matches it. The Skilled source stays off, and the hooks README tells an operator how to turn the switch on per runtime.

### Phase 6: sandbox-and-barter-rollout

The switch only takes effect in Barter once Barter's vendored hook core carries the feature, which needs a re-pin to a Skilled commit that has it. That re-pin is blocked, so Barter has the flag but not yet the code that reads it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/README.md` | Modified | Per-runtime sandbox guidance after the switch paragraph at line 215 |
| `barter/ai-speckit/overlays/framework/hooks/hook-flags.env` | Modified | Comment plus `SYSTEM_SPEC_GATE_COMMAND_ONLY=1`, keeping lines 11 to 14 |
| `barter/ai-speckit/.skilled/hooks/hook-flags.env` | Applied | Written by the overlay engine's apply, identical to its source |
| `.env.example` | Modified | Five names no code reads removed, sections regrouped by area and renumbered 1 to 14 |
| `.skilled/hooks/hook-flags.env.example` | Modified | Spec gate mode in its own group, the session handover blocks merged into one, canonical Codex watchdog name |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline overlay status read `in-sync=928`, `checked=460`, `ok=460`, `miss=0` and `RESULT: PASSED` at pin `4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3`. `rg -l COMMAND_ONLY` found nothing under the overlay sources before the edit. After the flag line was added, status read one `MISS` for `hooks-hook-flags-env`, as expected. The operator answered yes to the apply on 2026-12-16. `overlay-engine.cjs apply --root barter/ai-speckit` reported `1 changed`, the status re-read printed `checked=460 ok=460 miss=0` and `RESULT: PASSED`, and `cmp -s` of the source and applied flag files exited 0.

This packet's Skilled changes were committed on main as `9253936faff`, with no push, so Barter could re-pin to it. The re-pin stage `overlay-engine.cjs repin --upstream <Skilled checkout> --to 9253936faff03d8c48485fea7ae43cdf54dd43c7 --stage <temp dir> --root barter/ai-speckit` exited 1 with `RESULT: BLOCKED` and wrote nothing to the live tree. The pin sits 635 commits behind, and the report lists 173 upstream-moved overlays, 92 blocked applies, 3 root files to rebase (`.env.example`, `.utcp_config.json` and `AGENTS.md`) and 42 upstream-lost values. Nearly all of them belong to other skills, so this phase stopped before any re-base.

The env example pass checked every variable name in both Skilled files against code, with docs, specs, changelogs and JSON excluded, then rechecked each miss across every file type. Kill switches the resolver derives as `SYSTEM_<CONCERN>_DISABLED` count as read when their concern key is live. Five names had no reader: `SYSTEM_PERMISSION_POLICY_DISABLED` (its hook is gone and only an alias row remains in `hook-flags.cjs`), `PI_BIN`, `OPENCODE_DIR`, `SPECKIT_PS_PROBE_TIMEOUT_MS` and `OPENSCALE_SLOT_WAIT`. The last was kept for an environment-token audit that no longer exists. `.env.example` was rebuilt from its own line ranges so every kept line is verbatim, and a sorted name diff against `HEAD` confirmed nothing else left. The Barter half waits, because another session is re-pinning Barter to `e2692b96a50` with 2,837 uncommitted files.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The re-pin stopped at the stage report | Clearing 173 moved overlays and 92 blocked applies is a Barter overlay-maintenance program, not this phase's 8 sources |
| The 8 shadowing sources were not re-based | `pinnedSha256` must equal upstream at `pin.commit`, so updating the hashes before the pin moves would turn status `STALE` and `FAILED` |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `rg -n SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks/hook-flags.env.example` | One commented line, at 56 after the env example regroup |
| `git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'` | No output, exit 1 |
| `rg -n COMMAND_ONLY .skilled/hooks/hook-flags.env` | No output, exit 1. `.gitignore:391` ignores the file |
| `rg -c SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | 1 |
| `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=1' barter/ai-speckit/overlays/framework/hooks/hook-flags.env` | Line 17 |
| Barter overlay status after apply | `checked=460 ok=460 miss=0`, `RESULT: PASSED` |
| Barter re-pin stage to `9253936faff` | `RESULT: BLOCKED`, nothing written |
| Skilled env examples after the trim | `hook-flags.test.cjs` 34 of 34, `goal-doc-contract.test.cjs` 5 of 5, `check-gate-inputs.sh` `RESULT: PASSED` |
| `test_validation_switch.py` | 1 failed, 7 passed, before and after the change alike: the numeric `SESSION_HANDOVER_THRESHOLD` and `SESSION_HANDOVER_MAX_TOKENS` example lines fail its truthy-flag check |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Barter's vendored core does not read the switch yet.** It is pinned at `4b271f747ef`, before the feature. Re-base the drifted overlays the stage report names, then run `/doctor:overlay repin` to a commit at or after `9253936faff`.
2. **T008 to T011 and T013 to T016 wait on that re-pin.** The 8 shadowing sources, their hashes and the dropped `agents-md-manifest-no-cursor-copies` entry follow the pin move.
3. **T020 and T021 wait on another session.** On 2026-12-16 that session held 2,837 uncommitted Barter files at pin `e2692b96a50`, with status `RESULT: FAILED` on 3 misses.
4. **No Barter commit was made.** The flag-file edit and the applied copy sit uncommitted in `barter/ai-speckit` beside another session's uncommitted edits.
<!-- /ANCHOR:limitations -->
