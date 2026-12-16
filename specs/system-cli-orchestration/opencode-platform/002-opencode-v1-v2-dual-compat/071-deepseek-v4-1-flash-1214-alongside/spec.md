---
title: "Feature Specification: Add DeepSeek V4.1 Flash 1214 beside 1017"
description: "DeepSeek released V4.1 Flash 1214 on 2026-12-14, and only opencode-go serves it, under the plain id. The repo named 1017 everywhere, so no route could reach 1214 the day OpenScale, Mistral or a funded DevPass account serves it. This adds 1214 beside every live 1017 entry without moving any default."
trigger_phrases:
  - "deepseek v4 1 flash 1214 alongside"
  - "add deepseek v4 1 flash 1214 beside 1017"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Add DeepSeek V4.1 Flash 1214 beside 1017

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-14 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
DeepSeek V4.1 Flash 1214 shipped on 2026-12-14. Only opencode-go serves it, under the plain `deepseek-v4.1-flash` id. Every roster in this repo (the cli-pi and Vibe allowlists, the pi, OpenCode and Vibe configs and the roster docs) names 1017 alone, so no route can reach 1214 when OpenScale, Mistral or a funded DevPass account starts serving it.

### Purpose
Register 1214 beside every live 1017 entry now, keep 1017 and every default unchanged, and record which provider serves which version.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
GET https://api.openscale.so/v1/models          -> 1017 and 0910 dated ids, no 1214
POST openscale  deepseek/deepseek-v4.1-flash-1214 -> 404 Unknown model
GET https://api.llmgateway.io/v1/models          -> lists deepseek-v4.1-flash-1214
POST llmgateway deepseek-v4.1-flash-1214         -> 402 billing_error (account out of credits)
GET opencode-go /v1/models                       -> deepseek-v4.1-flash only
models.dev opencode-go/deepseek-v4.1-flash       -> name "DeepSeek V4.1 Flash 1214", updated 2026-12-14
vibe -p ... --model deepseek-v4-1-flash-1214     -> Unknown model. Available: deepseek-v4-1-flash-1017, ...
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `deepseek-v4.1-flash-1214` (DevPass) and `openscale/deepseek/deepseek-v4.1-flash-1214` to both cli-pi allowlists, their provider and selector maps and the max-thinking pin.
- Add a `deepseek-flash-1214` Vibe roster row and alias to the config, the hard rule, the dispatch guard and both Vibe allowlists.
- Add the OpenScale 1214 model to `.pi/models.json`, `opencode.json` and pi `enabledModels`, plus `mistral/deepseek-v4-1-flash-1214`.
- Update the tests that pin those rosters and the roster docs.

### Out of Scope
- Moving any default or removing 1017. No provider but opencode-go has served 1214 yet.
- The OpenCode `llmgateway/...-1017` default and playbook commands. models.dev listed the llmgateway 1214 id later on 2026-12-14, so OpenCode now resolves it, but no dispatch has proven it while the DevPass account is out of credits.
- Historical benchmark runs, receipts and other specs. They record what actually ran.
- The stale pi llmgateway docs. Pi registers no llmgateway provider now, and that predates this change.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modify | Pi and Vibe allowlists, Flash pin |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Mirrored allowlists, provider and selector maps, Flash pin |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Modify | Vibe roster aliases |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/hard-rules.json` | Modify | Closed-roster message |
| `.vibe/config.toml`, `.pi/models.json`, `.pi/settings.json`, `opencode.json` | Modify | Runtime rosters |
| Three test files and ten roster docs | Modify | Pins and roster rows |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | 1214 ids are allowed beside 1017 and no default moves | The roster tests pass with both ids listed, and `PI_DEFAULT_MODEL` stays `opencode-go/deepseek-v4.1-flash` |
| REQ-002 | Existing routes keep working | A `deepseek-flash` Vibe run with the new config exits 0 with outcome `finished` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | Runtimes list the new rows | `pi --list-models` and `opencode models --standalone` show `openscale/deepseek/deepseek-v4.1-flash-1214` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The four deep-loop suites pass 419 of 419 and the dispatch-rule suite passes 58 of 58, the same counts as the baseline.
- **SC-002**: A 1214 dispatch fails with the provider's own not-found answer, not a local roster refusal.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Providers shipping 1214 | 1214 entries fail until then | 1017 stays the default, and the docs say to run one live turn before naming 1214 |
| Risk | Pi prints `No models match pattern` for the Mistral 1214 entry | Low | The warning goes to stderr and clears when pi's catalog adds the id |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
