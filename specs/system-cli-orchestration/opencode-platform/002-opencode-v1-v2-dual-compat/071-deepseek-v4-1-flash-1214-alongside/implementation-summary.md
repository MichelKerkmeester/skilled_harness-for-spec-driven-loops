---
title: "Implementation Summary"
description: "Every live DeepSeek 1017 roster now carries a 1214 sibling, so OpenScale, Mistral and DevPass routes work the day each provider serves the new release, while 1017 and every default stay put."
trigger_phrases:
  - "deepseek v4 1 flash 1214 alongside implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/opencode-platform/002-opencode-v1-v2-dual-compat/071-deepseek-v4-1-flash-1214-alongside"
    last_updated_at: "2026-12-14T17:22:08Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Added 1214 beside 1017 across rosters, configs, tests and docs"
    next_safe_action: "When a provider lists 1214, run one live max turn, then consider moving the default"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-071-deepseek-v4-1-flash-1214-alongside"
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
| **Spec Folder** | 071-deepseek-v4-1-flash-1214-alongside |
| **Completed** | 2026-12-14 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now name DeepSeek V4.1 Flash 1214 on every route that names 1017. 1017 stays registered and every default is unchanged, so nothing that runs today changes behavior.

### Add DeepSeek V4.1 Flash 1214 beside 1017

Only opencode-go serves 1214 today, and it does so under the plain `deepseek-v4.1-flash` id, which the fan-out default already uses. OpenScale and Mistral do not serve it yet. llmgateway lists it, but its DevPass account is out of credits. Each of those routes now carries a 1214 entry, so a lineage can switch the moment a provider ships it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `executor-config.ts`, `fanout-run.cjs` | Modified | 1214 in both cli-pi allowlists, the provider and selector maps, the Vibe allowlist and the Flash pin |
| `dispatch-rule-checks.mjs`, `cli-mistral-vibe/hard-rules.json` | Modified | `deepseek-flash-1214` joins the closed Vibe roster |
| `.vibe/config.toml`, `.pi/models.json`, `.pi/settings.json`, `opencode.json` | Modified | Runtime rows for Vibe, pi OpenScale, pi Mistral and OpenCode OpenScale |
| `executor-config.vitest.ts`, `fanout-run.vitest.ts` | Modified | Roster pins plus 1214 pin assertions |
| cli-pi, cli-opencode, cli-mistral-vibe and `.pi` docs | Modified | 1214 rows with each one's live status |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The providers were checked live first, then a baseline ran, then the edits went in and every suite ran again. The 1214 Vibe alias and the existing one were each run live.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Add 1214 beside 1017 instead of replacing it | No provider except opencode-go has served 1214, and the operator asked for side-by-side where nothing confirmed a full replacement |
| Leave the OpenCode llmgateway lines on 1017 | OpenCode resolves the 1214 id since models.dev added it later on 2026-12-14, but no dispatch has proven it while DevPass is out of credits |
| Keep historical runs on 1017 | They record what ran |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Deep-loop suites (four files) | PASS, 419 of 419, same as the baseline |
| `node --test lib/dispatch-rule-checks.test.mjs` | PASS, 58 of 58, same as the baseline |
| `npm run typecheck` in the runtime | PASS, no output |
| Vibe `deepseek-flash` with the new config | PASS, exit 0, outcome finished |
| Vibe `deepseek-flash-1214` | Expected failure, Mistral answers `400 Invalid model` |
| `pi --list-models`, `opencode models --standalone` | Both list `openscale/deepseek/deepseek-v4.1-flash-1214` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No 1214 entry has completed a dispatch.** OpenScale returns 404, Mistral returns 400, and llmgateway returns 402 until credits are added. Run one live max turn per route before naming 1214 in a lineage.
2. **Pi has no llmgateway provider.** The bare 1017 and 1214 DevPass literals in the cli-pi allowlist cannot run through pi until that provider block comes back. This predates the change.
3. **Pi warns about `mistral/deepseek-v4-1-flash-1214`.** It prints `No models match pattern` until its built-in Mistral catalog adds the id.
<!-- /ANCHOR:limitations -->

---
