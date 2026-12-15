---
title: "Feature Specification: Retire OpenScale, llmgateway and GLM 5.3 routes; opencode-go keeps DeepSeek V4.1 Flash only"
description: "OpenScale, llmgateway (DevPass) and GLM 5.3 were still wired as live routes across every CLI runtime, and opencode-go listed five models. This retires the three routes in code, config, tests and docs, makes opencode-go/deepseek-v4.1-flash (the 1214 release) the default wherever OpenScale was, and leaves Vibe on 1017 plus the 1214 advance row."
trigger_phrases:
  - "retire openscale llmgateway glm"
  - "retire openscale llmgateway and glm 5 3 routes"
  - "opencode-go single model deepseek v4.1 flash"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Retire OpenScale, llmgateway and GLM 5.3 routes; opencode-go keeps DeepSeek V4.1 Flash only

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-15 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The operator dropped OpenScale, llmgateway (DevPass) and GLM 5.3 and GLM 5.3 Flash, but every CLI runtime still routed to them. The cli-opencode default was `openscale/deepseek/deepseek-v4.1-flash` behind a two-slot lock script, cli-pi allowlisted llmgateway and GLM ids, Vibe kept a `glm-flash` alias, and opencode-go listed GLM and Qwen ids beside DeepSeek.

### Purpose
No runtime can dispatch to a retired route, every former OpenScale default is `opencode-go/deepseek-v4.1-flash`, and opencode-go carries that one model.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
cli-opencode roster default            -> openscale/deepseek/deepseek-v4.1-flash (via openscale-slot.sh)
opencode.json model and agents         -> openscale/deepseek/deepseek-v4.1-flash, providers.openscale declared
PI_SUPPORTED_MODELS                    -> llmgateway, openscale and opencode-go GLM/Qwen ids
.vibe/config.toml                      -> deepseek-flash, deepseek-flash-1214, glm-flash rows
POST llmgateway deepseek-v4.1-flash-1214 -> 402 billing_error (DevPass account out of credits)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Remove the OpenScale, llmgateway and GLM 5.3 ids from the deep-loop executor allowlists, provider maps, env pass-through and the fan-out runner, and default unpinned cli-opencode lineages to `opencode-go/deepseek-v4.1-flash`.
- Drop the OpenScale provider and the extra opencode-go ids from `opencode.json`, the repo and global pi configs and the Vibe configs, and delete `openscale-slot.sh`.
- Rename the behavior-benchmark `pi-openscale-flash` leg to `pi-opencode-go-flash` and remove its slot wrapper.
- Move every test fixture, hard rule, hook and agent mirror off the retired ids.
- Rewrite the current docs in Skilled that name a retired route, keeping historical records unchanged.

### Out of Scope
- Specs, changelogs, benchmark reports, logs and handoff notes - they are dated records.
- The nested Barter repo - it re-vendors `.skilled` from Skilled after the Skilled commit and gets its own change.
- Vibe's 1017 default - Mistral still answers 400 for 1214, so Vibe keeps 1017 and the 1214 advance row.
- Provider catalog rows that `pi --list-models` and `opencode models` print on their own - they are built into each tool, not repo config.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modify | Allowlists, Flash pin and Vibe set |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | Drop the cli-pi `LLMGATEWAY_` prefix |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Mirror lists, provider maps, opencode default |
| `opencode.json`, `.pi/models.json`, `.pi/settings.json`, `.vibe/config.toml` | Modify | Provider and model rows |
| `.skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh` | Delete | Slot lock for a retired provider |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` | Modify | Leg rename, slot code removed |
| Runtime tests, hook tests, cli-opencode script tests | Modify | Fixtures and roster assertions |
| cli-opencode, cli-pi, cli-mistral-vibe, deep-loop and spec-kit docs | Modify | Current docs off the retired routes |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | No code or config path routes to OpenScale, llmgateway or GLM 5.3 | The retired-route search over code and config, excluding history, returns no live route |
| REQ-002 | Every former OpenScale default is `opencode-go/deepseek-v4.1-flash` | `opencode.json`, the cli-opencode roster and SKILL.md name it, and `default-model-id.test.cjs` passes |
| REQ-003 | The affected suites stay green | Deep-loop runtime vitest, dispatch-rule checks, behavior benchmark, cli-opencode script tests and typecheck pass |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | Current docs name no retired route | The retired-route search over docs, excluding history, returns only intended mentions |
| REQ-005 | Generated indexes and agent mirrors match their sources | The mirror check reports in sync and the regenerated indexes carry no retired id |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The full deep-loop runtime vitest run reports zero failures.
- **SC-002**: The docs search for the retired providers returns no current doc outside history.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | opencode-go quota | All default dispatch now shares one provider | Vibe `deepseek-flash` stays available as a second DeepSeek route |
| Risk | A bulk fixture swap collapses two deliberately different ids into one | Med | Tests that compare a changed model keep distinct ids, checked by rerunning each suite |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
