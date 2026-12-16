---
title: "Implementation Summary"
description: "OpenScale, llmgateway (DevPass) and GLM 5.3 can no longer be dispatched from any CLI runtime in Skilled. opencode-go/deepseek-v4.1-flash, the 1214 release, is now the single opencode-go model and the default wherever OpenScale was."
trigger_phrases:
  - "retire openscale llmgateway glm implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/opencode-platform/002-opencode-v1-v2-dual-compat/072-retire-openscale-llmgateway-glm"
    last_updated_at: "2026-12-15T12:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Retired the three routes in code, config, tests and docs, regenerated the indexes and mirrors"
    next_safe_action: "Get the operator's go-ahead to commit 071 and 072 in Skilled, then re-vendor Barter from the commit"
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
      - "opencode.json"
      - ".skilled/skills/system-cli-orchestration/cli-opencode/references/providers-and-models.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "f179c7f7-00b9-4d63-b248-ce351259a11f"
      parent_session_id: "2c859605-2055-4063-b80d-a8eb1c82a2bc"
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
| **Spec Folder** | 072-retire-openscale-llmgateway-glm |
| **Completed** | 2026-12-15 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

No runtime in Skilled can dispatch to OpenScale, llmgateway or GLM 5.3 any more. Every place that defaulted to OpenScale now defaults to `opencode-go/deepseek-v4.1-flash`, which serves the DeepSeek V4.1 Flash 1214 release and is the only model opencode-go carries.

### Retire OpenScale, llmgateway and GLM 5.3 routes; opencode-go keeps DeepSeek V4.1 Flash only

A direct cli-opencode or cli-pi dispatch and an unpinned fan-out lineage all land on the same opencode-go route, with no slot script in front of it. Vibe keeps `deepseek-flash` (1017) as its route and `deepseek-flash-1214` as an advance row, because Mistral still answers 400 for 1214. The deep-loop runner refuses any retired id before spawn, because the allowlists no longer hold them.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts`, `executor-audit.ts` | Modified | Allowlists, Flash pin, Vibe set, cli-pi env prefix |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`, `bench-fanout-overhead.cjs` | Modified | Mirror lists, provider and selector maps, opencode default |
| `opencode.json`, `.pi/models.json`, `.pi/settings.json`, `.vibe/config.toml`, `.env.example` | Modified | Provider and model rows |
| `.skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh` | Deleted | Slot lock for a retired provider |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` | Modified | Leg renamed to `pi-opencode-go-flash`, slot code removed |
| Runtime, hook and script tests | Modified | Fixtures and roster assertions follow the new roster |
| `.skilled/agents/orchestrate.md` and its runtime mirrors | Modified | Vibe roster wording |
| cli-opencode, cli-pi, cli-mistral-vibe, deep-loop, skilled-bots and other skill docs | Modified | Current docs off the retired routes |
| `graph-metadata.json`, `skill-graph.json`, trigger index and its sidecars | Modified | Routing data and regenerated indexes |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Code, config and tests changed first, so the suites pinned the new roster before any doc moved. Scripted swaps replaced the old default ids across docs. Five DeepSeek V4.1 Flash workers through cli-opencode then rewrote the prose that needed judgment, each held to an explicit file list, and every diff was read before it was kept. The trigger index, its sidecars, the advisor skill graph and the orchestrate agent mirrors were regenerated from their sources.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Workers ran in the shared tree with a file allowlist, not in a fresh worktree | The 071 and 072 work is uncommitted, so a fresh worktree would not hold it. Each worker diff was checked against its list |
| Keep Vibe's built-in catalog rows in the docs as catalog facts | Vibe still lists `zai-glm-*` rows on its own, and the closed-roster rule depends on knowing they exist |
| Keep the `glm-max` benchmark leg | It runs `zai-coding-plan/glm-5.2`, which is not one of the retired models |
| Retarget advisor regression case P1-CLI-004 to an opencode-go login prompt | Its OpenScale prompt no longer has a route, so the case would test a dead phrase |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Deep-loop runtime `npx vitest run` | PASS, 4469 passed, 0 failed, 9 skipped |
| Deep-loop `npm run -s typecheck` | PASS, exit 0 |
| Dispatch-rule checks, behavior benchmark, cli-opencode scripts, session-handover | PASS, 58, 65, 23 and 61 passed, 0 failed |
| Skilled-bots and advisor runtime vitest | PASS, 2895 and 3595 passed, 0 failed |
| Advisor regression set | 86 of 88 pass. P1-PHRASE-008 (browser checklist to local-webflow) fails and is unrelated to this change |
| Touched playbook packages | PASS, except a spec-kit index orphan that HEAD already had |
| `generate-trigger-index.mjs --check` | PASS, exit 0 |
| Agent mirror sync | PASS, 11 agents in sync |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Provider catalogs still list GLM.** `pi --list-models` and `opencode models` print `zai-glm-*` and `glm-5.x` rows from each tool's built-in catalog. No repo config enables them, and the closed rosters refuse them.
2. **Barter is not done yet.** Its vendored `.skilled` re-vendors from the Skilled commit, and its own `.pi/custom-providers.md`, `.pi/models.json` and `.index/*` need the same change by hand.
<!-- /ANCHOR:limitations -->

---
