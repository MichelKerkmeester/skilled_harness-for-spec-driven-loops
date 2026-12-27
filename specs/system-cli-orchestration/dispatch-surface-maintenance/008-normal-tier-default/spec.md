---
title: "Feature Specification: The fast service tier runs only on request in Codex, Pi and OpenCode"
description: "Skilled told every Codex dispatch to use the fast tier and shipped Pi Fast Mode switched on. Both now use the normal tier until someone asks for fast."
trigger_phrases:
  - "normal tier default"
  - "the fast service tier runs only on request"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: The fast service tier runs only on request in Codex, Pi and OpenCode

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-27 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The cli-codex skill told every agent to pass `service_tier="fast"`, and the Pi Fast Mode extension started switched on. Fast spends a usage allowance quicker. On 2026-12-27 six Codex sessions on fast emptied a five hour allowance in about 95 seconds.

### Purpose
Codex, Pi and OpenCode use the normal tier until someone asks for fast.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ git show c5238e89ae7:.pi/extensions/pi-fast-mode-w-subagent-support/src/config.ts | sed -n 54p
  enabled: true,
$ git show c5238e89ae7:.skilled/skills/system-deep-loop/runtime/scripts/codex-dispatch.cjs | sed -n 44p
const DEFAULT_TIER = process.env.SKILL_BENCH_CODEX_TIER || 'fast';
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Pass `service_tier="default"` in the cli-codex skill, its templates and its playbook.
- Use the default tier in `codex-dispatch.cjs` and the repo-rule experiment.
- Ship the Pi Fast Mode extension switched off.
- Tell OpenCode agents to use the base model names.

### Out of Scope
- Saved Pi settings of existing users - the extension cannot tell a choice from an old default.
- The benchmark legs `gpt-fast-med` and `gpt-fast-high` - they name fast on purpose.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-cli-orchestration/cli-codex/` | Modify | Default tier in every example, rule and scenario |
| `.skilled/skills/system-deep-loop/runtime/scripts/codex-dispatch.cjs` | Modify | Default tier of the helper |
| `.pi/extensions/pi-fast-mode-w-subagent-support/src/config.ts` | Modify | Fast Mode starts off |
| `.skilled/skills/system-cli-orchestration/cli-opencode/references/providers-and-models.md` | Modify | Base slug is the one to dispatch |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | No default dispatch uses the fast tier | The only `service_tier="fast"` lines left in the skill are the ones for an explicit request |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Fast stays available on request | The phrase map row for "fast" passes `fast`, and `/fast on` still works in Pi |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `DEFAULT_CONFIG.enabled` is `false` and the Pi tests pass.
- **SC-002**: `codex-dispatch.cjs` falls back to `default`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Codex accepts `default` as a tier value | Dispatches would fail | The Codex CLI names `default` in its own tier help |
| Risk | A saved Pi setting keeps Fast Mode on | Med | The release note says to run `/fast off` once |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


