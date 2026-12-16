---
title: "Implementation Summary"
description: "A hard token ceiling clamps the session handover context window before the threshold ratio in every runtime adapter. Pi handover and the 0.70 threshold with 500000 ceiling are built-in defaults, nested Barter repos stay opted out, and plain-language setting changes route to /doctor:env."
trigger_phrases:
  - "handover max tokens implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/059-handover-max-tokens"
    last_updated_at: "2026-12-16T05:06:00Z"
    last_updated_by: "implementer"
    recent_action: "Recorded OpenCode default-on nudge check"
    next_safe_action: "Carry the Barter opt-out and the pinned-overlay merges into the next Barter re-pin"
    packet_purpose: "Purpose: Clamp the session handover context window at a hard token ceiling so the percentage threshold nudges large-window models on time."
    blockers: []
    key_files:
      - ".skilled/hooks/shared/hook-flags.cjs"
      - ".skilled/hooks/session-handover/lib/context-usage.cjs"
      - ".skilled/hooks/session-handover/lib/nudge.cjs"
      - ".skilled/commands/doctor/_routes.yaml"
      - "barter/ai-speckit/overlays/framework/hooks/hook-flags.env"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-059-handover-max-tokens"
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
| **Spec Folder** | 059-handover-max-tokens |
| **Completed** | 2026-12-15 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Session handover now takes a hard token ceiling as well as a percentage. The defaults are a 500000 token ceiling and a 0.70 threshold, so a session on a 1M-window model is nudged at 350000 tokens instead of 700000, while a model whose real window is smaller than the ceiling is measured against its own window. Pi handover is on by default with Claude Code and OpenCode, nested Barter repos keep Pi off through a documented flag, and plain-language requests to change a setting route to `/doctor:env`.

### Phase 59: handover-max-tokens

`capWindow` in `lib/context-usage.cjs` resolves `SESSION_HANDOVER_MAX_TOKENS` from the process environment and then the flags file, the same order `SESSION_HANDOVER_THRESHOLD` resolves in, and returns `Math.min(window, ceiling)`. The built-in ceiling is 500000, so unset, non-numeric or non-positive values use that default. Every adapter computes its fill ratio against that capped window, so the existing threshold logic and the five-point reminder need no change, and `DEFAULT_THRESHOLD` in `nudge.cjs` is now 0.70.

The live `.skilled/hooks/hook-flags.env` also replaced its retired `SYSTEM_SESSION_RELAUNCH_*` enable and notice names with the current `SYSTEM_SESSION_HANDOVER_*` and `SESSION_HANDOVER_NOTIFY_HOPS` names, enabled Pi handover, and set both the 0.70 threshold and the 500000 ceiling.

`DEFAULT_ON_RUNTIMES` in `hook-flags.cjs` and `hook-flags.sh` now lists `pi` with `claude` and `opencode`, so a clone with no flags file gets Pi handover on. The docs across the README, hook READMEs, flags example, `.env.example`, ENV-REFERENCE, feature catalogs and playbooks state the three default-on runtimes and the 0.70/500000 defaults. The manual playbooks now record the built-in defaults and token ceiling, add a Pi CLI headless default-on nudge check verified with both `pi` and `pi-bolt` and the token-ceiling cases, and fix the Vibe default from 0.80 to 0.70. README, ENV-REFERENCE, the doctor README and the `/doctor:env` router now use working live-hook examples (`change my setting`, `change session handover threshold to 0.70`), while the doctor playbook adds the plain-language change-setting routing probe DOC-411 and the change-setting conversation DOC-412. The Barter overlay keeps Pi off through `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0`, documented in Barter's overlay READMEs and manifest, and the Barter overlay status passes. Plain-language change-setting prompts now reach `/doctor:env` through added route trigger phrases, scorer projections and user docs, with the detailed routing packet in 015-doctor-env-change-setting-routing.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/session-handover/lib/context-usage.cjs` | Modified | Add and export `capWindow`. |
| `.skilled/hooks/session-handover/claude/handover-context-nudge.mjs` | Modified | Clamp the window before `fillRatio`. |
| `.skilled/hooks/session-handover/codex/shared.mjs` | Modified | Clamp the window before `fillRatio`. |
| `.opencode/plugins/session-handover.js` | Modified | Clamp the window in `queueNudge`. |
| `.skilled/hooks/session-handover/pi/session-handover.ts` | Modified | Clamp the window in `message_end` and extend the module interface. |
| `.skilled/hooks/session-handover/vibe/handover-parts.mjs` | Modified | Clamp the window in `buildHandoverContextPart`. |
| `.skilled/hooks/session-handover/tests/context-usage.test.cjs` | Modified | Helper happy path and edge cases. |
| `.skilled/hooks/session-handover/tests/claude-adapters.test.cjs` | Modified | 349999 quiet, 350000 nudges under the cap. |
| `.skilled/hooks/session-handover/tests/codex-adapters.test.cjs` | Modified | Same capped nudge case for Codex. |
| `.skilled/hooks/session-handover/tests/vibe-adapters.test.cjs` | Modified | Same capped nudge case for Vibe. |
| `.opencode/plugins/tests/session-handover.test.cjs` | Modified | Same capped nudge case for OpenCode. |
| `.skilled/hooks/session-handover/pi/session-handover.test.ts` | Modified | Same capped nudge case for Pi. |
| `.skilled/hooks/session-handover/tests/fixtures/relaunch-env.cjs` | Modified | Drop inherited `SESSION_HANDOVER_MAX_TOKENS` from sandboxes. |
| `.skilled/hooks/session-handover/README.md`, `runtime-behavior.md` | Modified | Document the switch and combined example. |
| `.skilled/hooks/hook-flags.env.example`, `.env.example`, `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Modified | Document the switch. |
| `.skilled/hooks/hook-flags.env` | Modified | Enable Pi handover, current names, threshold 0.7, ceiling 500000 (gitignored). |
| `.skilled/hooks/shared/hook-flags.cjs`, `hook-flags.sh`, `hook-flags.test.cjs` | Modified | Add `pi` to the default-on runtimes and cover the default answer. |
| `.skilled/hooks/session-handover/lib/nudge.cjs`, `tests/nudge.test.cjs`, `tests/context-usage.test.cjs`, `tests/session-handover-cli.test.cjs` | Modified | Default threshold 0.70, default ceiling 500000, Pi default-on CLI cases. |
| `README.md`, `.skilled/hooks/README.md`, `shared/README.md`, `injection-contract.md`, `.pi/extensions/README.md`, feature catalogs and manual playbooks | Modified | State the three default-on runtimes and the new defaults, and add the built-in defaults, token ceiling and Pi CLI default-on nudge checks. |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/manual-testing-playbook.md`, handover playbooks and feature catalog | Modified | Index the new Pi checks, fix the Vibe threshold default, and name the token-ceiling cases. |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/` (`DOC-411`, `DOC-412`, README, root) and `system-skilled-advisor/feature-catalog/scorer-fusion/doctor-command-routing.md` | Modified | Cover plain-language setting-change routing and the conversation path. |
| `README.md`, `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`, `.skilled/skills/system-skilled-doctor/README.md`, `.skilled/commands/doctor/env.md` | Modified | Use live-hook working example phrases for the plain-language route. |
| `.skilled/commands/doctor/_routes.yaml`, advisor projections and routing prompts | Modified | Route plain-language change-setting prompts to `/doctor:env` (015 packet). |
| `barter/ai-speckit/overlays/framework/hooks/hook-flags.env`, `.skilled/hooks/hook-flags.env`, `overlays/sync-state.json`, Barter READMEs and `overlay-manifest.json` | Modified | Keep Pi handover off across Barter and record the opt-out. |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Ran the Node handover suite, the hook-flags suite and the Pi Vitest suite, then the targeted cap tests per adapter. Resolved the live flags and the empty-config defaults with Node probes to confirm Pi handover returns `reason: "default"`, threshold defaults to 0.7 and the capped window to 500000. Ran the new resolver against Barter's flags to confirm Pi resolves off with `SYSTEM_SESSION_HANDOVER_PI_ENABLED`, ran the Barter overlay status, and checked the `/doctor:env` route and phrase reach. Refreshed the manual playbooks and docs, confirmed the built-in defaults probe and the named Pi and OpenCode token-ceiling cases, verified the OpenCode default-on nudge in a two-turn OpenCode 2.5.1 TUI run with empty flags, and ran DOC-411's hook brief and recommend command. Validated the packet strict.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Clamp the window with `Math.min` before the ratio instead of lowering the threshold | A percentage cannot hold at a fixed token budget across window sizes, and a lower threshold would nudge small-window models far too early. |
| Put the ceiling helper in `context-usage.cjs` and call it per adapter | Every adapter already imports that module and holds the config, so no new module or plumbing was needed. |
| Read the environment before the flags file | Matches `SESSION_HANDOVER_THRESHOLD`, so an operator can override one session from the shell. |
| Ship 0.70 and 500000 as built-in defaults | The operator chose those values for large-window models, so every clone gets the 350000-token nudge without a local flags file; a larger value still raises the ceiling. |
| Enable Pi handover by fixing the live flags file and adding `pi` to `DEFAULT_ON_RUNTIMES` | The live file still carried retired `SYSTEM_SESSION_RELAUNCH_*` names, and repo users need Pi on without editing their gitignored file. |
| Keep nested Barter repos off with an explicit per-runtime flag | Barter keeps handover on Claude Code only; a per-runtime `0` beats the upstream default even when the global flag is unset. |
| Route plain-language setting changes through the doctor route phrases | A repo user should not need to know `/doctor:env` or the variable name to ask the AI for a change. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Node handover suite baseline | PASS, `tests 1123`, `pass 1123`, `fail 0` |
| Pi Vitest baseline | PASS, `Tests 69 passed (69)` |
| Node handover suite after the change | PASS, `tests 1130`, `pass 1130`, `fail 0` |
| Hook-flags suite after the change | PASS, `tests 32`, `pass 32`, `fail 0` |
| Pi Vitest suite after the change | PASS, `Tests 70 passed (70)` |
| Claude and Codex cap cases | PASS, `tests 2`, `pass 2`, `fail 0` |
| Vibe and OpenCode cap cases | PASS, `tests 2`, `pass 2`, `fail 0` |
| Helper probe | `capWindow(1000000, {}, {})` returns `500000` |
| Defaults probe | `default_threshold=0.7`, `default_capped_window=500000`, `pi_default={"enabled":true,"key":null,"reason":"default"}` |
| Live flags probe | `{"enabled":true,"key":"SYSTEM_SESSION_HANDOVER_PI_ENABLED","reason":"runtime"}` and `{"pi":true,"threshold":0.7,"capped":500000,"nudgeAt":350000}` |
| Barter resolver with its flags | `{"enabled":false,"key":"SYSTEM_SESSION_HANDOVER_PI_ENABLED","reason":"runtime"}` |
| Barter overlay status | PASS, `in-sync=928`, `RESULT: PASSED` |
| Doctor phrase reach | PASS, `STATUS=OK phrases=280 bridges=36` |
| Built-in defaults playbook probe | PASS, `default_pi={"enabled":true,"key":null,"reason":"default"}`, `threshold=0.7`, `cap_1m=500000`, `cap_200k=200000` |
| Pi CLI default-on nudge (`pi` and `pi-bolt`) | PASS, both exited 0 and each session JSONL contained `[session-handover]` |
| OpenCode CLI default-on nudge | PASS, two-turn OpenCode 2.5.1 TUI with empty flags and no enable variable quoted `[session-handover] Context is past the configured window (over 100% full).` on the second turn (driven directly in tmux because the conversation runner's pre-launch `specs/` snapshot timed out on this checkout's 23GB tree) |
| Pi token-ceiling case | PASS, `1 passed` (`nudges at the threshold of the hard token ceiling, not of the model window`) |
| OpenCode token-ceiling case | PASS, `pass 1`, `fail 0` |
| DOC-411 hook brief and recommend | PASS, brief first line `Advisor: live; use system-skilled-doctor → /doctor:env list (run) 0.92/0.12 pass.`, recommend first hit `command-doctor-env` `/doctor:env list` |
| `validate.sh ... --strict --quiet` | PASS, `RESULT: PASSED (errors=0 warnings=0)` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The ceiling does not block work.** It only moves the nudge earlier; a session that ignores the nudge keeps working until its real window fills and auto-compaction runs. Raising the threshold or lowering the ceiling brings the nudge sooner; no enforcement path exists.
2. **The cap applies to every runtime.** The 500000 built-in ceiling also moves Codex, Vibe, OpenCode and Claude nudges earlier whenever their window is larger than the ceiling.
3. **Barter needs a re-pin merge.** The Barter opt-out is in its overlay source and live flags, but several pinned Barter overlays (`_routes.yaml`, `hooks/README.md`, `.env.example`, `hook-flags.env.example`, ENV-REFERENCE) name older upstream files, so the next Barter re-pin reports them `upstream-moved` until their source and `pinnedSha256` are merged.
<!-- /ANCHOR:limitations -->

---
