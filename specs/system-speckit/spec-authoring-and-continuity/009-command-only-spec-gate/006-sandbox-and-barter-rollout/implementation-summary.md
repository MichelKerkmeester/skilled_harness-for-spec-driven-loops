---
title: "Implementation Summary"
description: "Barter now sets the command-only switch through its overlay flag file, is re-pinned to Skilled d6b07b99438 whose vendored core reads it, and the sandbox guidance is written. The Barter changes are committed and pushed as 3cf7d356e4b and dc15c14d367."
trigger_phrases:
  - "sandbox and barter rollout implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout"
    last_updated_at: "2026-12-16T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Reran every open verification at pin d6b07b99438, ticked all tasks and closed the phase"
    next_safe_action: "None. The phase is Complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-sandbox-and-barter-rollout"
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
| **Spec Folder** | 006-sandbox-and-barter-rollout |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Barter's coder now carries `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` in its overlay-owned flag file, and the applied copy matches it. The Skilled source stays off, and the hooks README tells an operator how to turn the switch on per runtime.

### Phase 6: sandbox-and-barter-rollout

Barter is now pinned at Skilled `d6b07b99438`, and its vendored `spec-gate-core.mjs` reads `SYSTEM_SPEC_GATE_COMMAND_ONLY`, so the flag and the code that reads it are both in place. Barter's `.env.example`, `.utcp_config.json` and the overlays that shadow upstream files were rebased onto that commit first.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/README.md` | Modified | Per-runtime sandbox guidance after the switch paragraph at line 215 |
| `barter/ai-speckit/overlays/framework/hooks/hook-flags.env` | Modified | Comment plus `SYSTEM_SPEC_GATE_COMMAND_ONLY=1`, keeping lines 11 to 14 |
| `barter/ai-speckit/.skilled/hooks/hook-flags.env` | Applied | Written by the overlay engine's apply, identical to its source |
| `.env.example` | Modified | Five names no code reads removed, sections regrouped by area and renumbered 1 to 14 |
| `.skilled/hooks/hook-flags.env.example` | Modified | Spec gate mode in its own group, the session handover blocks merged into one, canonical Codex watchdog name |
| `barter/ai-speckit/overlays/` (23 overlay sources, `overlay-manifest.json`, `sync-state.json`) | Modified | Rebased onto upstream `d6b07b99438`, with 34 `pinnedSha256` values set to the new upstream file |
| `barter/ai-speckit/overlays/checks/repin-survival.cjs` | Modified | Seven reviewed upstream text hashes recorded for the mcp-tooling rewrites |
| `barter/ai-speckit/.skilled/`, runtime folders, `.env.example`, `.utcp_config.json` | Re-pinned | Written by the live re-pin: 759 paths copied, 120 deleted, overlays applied |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline overlay status read `in-sync=928`, `checked=460`, `ok=460`, `miss=0` and `RESULT: PASSED` at pin `4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3`. `rg -l COMMAND_ONLY` found nothing under the overlay sources before the edit. After the flag line was added, status read one `MISS` for `hooks-hook-flags-env`, as expected. The operator answered yes to the apply on 2026-12-16. `overlay-engine.cjs apply --root barter/ai-speckit` reported `1 changed`, the status re-read printed `checked=460 ok=460 miss=0` and `RESULT: PASSED`, and `cmp -s` of the source and applied flag files exited 0.

This packet's Skilled changes were committed on main as `9253936faff`, with no push, so Barter could re-pin to it. The re-pin stage `overlay-engine.cjs repin --upstream <Skilled checkout> --to 9253936faff03d8c48485fea7ae43cdf54dd43c7 --stage <temp dir> --root barter/ai-speckit` exited 1 with `RESULT: BLOCKED` and wrote nothing to the live tree. The pin sits 635 commits behind, and the report lists 173 upstream-moved overlays, 92 blocked applies, 3 root files to rebase (`.env.example`, `.utcp_config.json` and `AGENTS.md`) and 42 upstream-lost values. Nearly all of them belong to other skills, so this phase stopped before any re-base.

The env example pass checked every variable name in both Skilled files against code, with docs, specs, changelogs and JSON excluded, then rechecked each miss across every file type. Kill switches the resolver derives as `SYSTEM_<CONCERN>_DISABLED` count as read when their concern key is live. Five names had no reader: `SYSTEM_PERMISSION_POLICY_DISABLED` (its hook is gone and only an alias row remains in `hook-flags.cjs`), `PI_BIN`, `OPENCODE_DIR`, `SPECKIT_PS_PROBE_TIMEOUT_MS` and `OPENSCALE_SLOT_WAIT`. The last was kept for an environment-token audit that no longer exists. `.env.example` was rebuilt from its own line ranges so every kept line is verbatim, and a sorted name diff against `HEAD` confirmed nothing else left.

Another session then committed its Barter re-pin to `e2692b96a50` as `5d2ac779e51`. The operator chose to re-pin onward to the latest Skilled `origin/main`, `d6b07b99438`. The first stage came back `RESULT: BLOCKED` on 17 file overlays, 17 json-entry overlays and 2 root files. File overlays were rebased with `git merge-file` of the overlay against upstream at both commits, with every conflict resolved to Barter's side except version lines, which took upstream's number plus a `.1` suffix. The root `.env.example` merge kept Barter's removals and followed upstream's trim. `.utcp_config.json` now removes only `gitkraken` and `notion`, because upstream already retired `obsidian` and `webflow`. The 13 upstream-lost values were judged one by one. Every mcp-tooling one was the Obsidian retirement, which Barter's four-mode values already exclude, so only the version, the date and the "ClickUp task management" wording were carried. The re-base first lowered the advisor baseline's `false_offer_attached.count` from 2 to 1 on an inference. A later measurement put it back at 2: Barter's advisor capture refuses the shared corpus because of the bots, design and prompt rows, so the count was measured on a corpus filtered to the commands Barter keeps, and three rows Barter scores differently were recorded with it. That fix landed as Barter `dc15c14d367`, which also dropped 10 overlay removals that matched nothing.

The re-stage printed `RESULT: STAGED` with 389 of 389 checks. After the operator's yes, the live re-pin wrote the tree and then failed one verify step, `repin-survival`, which asks for a review hash per rewritten upstream text. The seven texts it named differ from the recorded ones only by the Obsidian retirement, so their new hashes were recorded and the check passed. No rollback was needed. A fresh status read `in-sync=857`, `checked=389 ok=389 miss=0` and `RESULT: PASSED`, and all 22 `verifyGenerated` steps exited 0.

The re-pin was committed as Barter `3cf7d356e4b` and pushed to `Barter-BV/ai-speckit` main under the operator's overnight go-ahead, with `dc15c14d367` after it. Remote `main` reads `dc15c14d367`. `/doctor:update record-base --pin d6b07b99438` then recorded 75 units at the new pin in Barter's local `base.json`. The closeout reran every open task's verification at `d6b07b99438`. Where a row was written against the old pin's counts, it was amended to the values the new pin really prints, with the reason in the row.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The first re-pin, to `9253936faff`, stopped at the stage report | Clearing 173 moved overlays and 92 blocked applies was a Barter overlay-maintenance program, not this phase's 8 sources. Superseded once another session's re-pin to `e2692b96a50` cleared most of that drift |
| The 8 shadowing sources were re-based only with the pin move | `pinnedSha256` must equal upstream at `pin.commit`, so updating the hashes before the pin moved would have turned status `STALE` and `FAILED` |
| The operator chose to re-pin onward to `d6b07b99438` | The latest Skilled `origin/main` carries every phase 001 to 005 and 007 change, so one re-pin delivers the switch reader and the re-based sources together |
| Rows written against the old pin were amended, not ticked as written | Their counts (`in-sync=928`, `checked=460`, 10 destinations) describe a tree that no longer exists, and ticking a command that would now print different numbers would be a false record |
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
| Barter re-pin stage to `d6b07b99438` after the rebase | `RESULT: STAGED`, `checked=389 ok=389 miss=0`, no blocked overlay |
| Barter status after the live re-pin | `in-sync=857`, `checked=389 ok=389 miss=0`, `RESULT: PASSED`, pin `d6b07b99438` |
| Barter `verifyGenerated` steps | 22 of 22 exit 0, `repin-survival` after its seven hashes were recorded |
| `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY` in Barter's vendored runtime | `spec-gate-core.mjs` reads it |
| Skilled env examples after the trim | `hook-flags.test.cjs` 34 of 34, `goal-doc-contract.test.cjs` 5 of 5, `check-gate-inputs.sh` `RESULT: PASSED` |
| `test_validation_switch.py` | 1 failed, 7 passed, before and after the change alike: the numeric `SESSION_HANDOVER_THRESHOLD` and `SESSION_HANDOVER_MAX_TOKENS` example lines fail its truthy-flag check |
| 8 `pinnedSha256` values against `git show d6b07b99438:<dest> \| shasum -a 256` | 8 of 8 match. `hooks-hook-flags-env` carries no hash |
| Shadow inventory query from `spec.md` | 9 rows, 8 with a 12-character hash and `hooks-hook-flags-env` with `none`. `speckit` destinations: 0. Cursor-copies entry: 0, source gone |
| Applied Barter `agents-md-manifest.json` runtime copies | `CLAUDE.md`, `.codex/AGENTS.md`, `~/.claude/CLAUDE.md`, no `.cursorrules` |
| Exact conflict-marker search over Barter overlays | Exit 1 |
| Barter remote `main` (`git ls-remote` with the Barter token) | `dc15c14d367`. Local status shows only the pre-existing `?? .worktrees/` |
| Applied advisor baseline `false_offer_attached.count` | 2, measured on the filtered corpus |
| Barter `base.json` after `record-base` | 75 units at `d6b07b99438` |
| `validate.sh --strict` on this phase, and `--recursive --strict` on the 009 parent | `Errors: 0  Warnings: 0`, `RESULT: PASSED` for the parent and all seven children |
| Parent epic suites from worktree 757 at `cd2d652ff47` | Hooks 236 pass, 0 fail, 3 skipped. Vibe spec-gate 9 of 9. OpenCode spec-gate 17 of 17. `agents-md-check.cjs` `STATUS=OK findings=0` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **OpenCode restart environment inheritance is UNVERIFIED.** Whether `opencode service restart` picks up the caller's exported environment was not tested, so the README names the `hook-flags.env` line as the route to rely on for the service.
2. **Barter's advisor capture cannot use the shared corpus.** It refuses the bots, design and prompt rows Barter removes, so a future re-pin has to re-measure the baseline on a filtered corpus. The overlay entry's description says how.
3. **`test_validation_switch.py` keeps its one failure.** It predates this phase and comes from the numeric session-handover example lines, not from the command-only switch.
<!-- /ANCHOR:limitations -->
