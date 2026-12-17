---
title: "Feature Specification: Add GPT-6.3 Astra and GPT-6.2 Sol to cli-codex, cli-opencode and cli-pi through the openai provider"
description: "The Codex, OpenCode and Pi catalogs ship GPT-6.3 Astra and GPT-6.2 Sol, but none of the three CLI skills lists them, and the Pi fan-out refuses both. This packet adds them on the openai provider in all three."
trigger_phrases:
  - "gpt 6 3 astra roster"
  - "gpt 6 2 sol roster"
  - "add gpt 6 3 astra to cli codex"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Add GPT-6.3 Astra and GPT-6.2 Sol to cli-codex, cli-opencode and cli-pi through the openai provider

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete, live smoke blocked by quota |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The live catalogs list `gpt-6.3-astra` and `gpt-6.2-sol`, the newest Astra and Sol, but none of the three openai-capable CLI skills names either one, and the deep-loop fan-out refuses both for cli-pi. The operator asked to "add astra 6.3 and sol (latest) and terra (latest) to cli codex roster, but also cli pi and opencode, but only through gpt provider". The newest Terra is `gpt-6.1-terra`, which packet 005 already added everywhere.

### Purpose
An operator can ask cli-codex, cli-opencode or cli-pi for GPT-6.3 Astra or GPT-6.2 Sol by name on the `openai` provider, and a deep-loop lineage can pin either one for cli-pi.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
~/.codex/models_cache.json (codex-cli 0.177.4), read 2026-12-17:
  gpt-6.3-astra  "GPT-6.3-Astra"  efforts low..ultra + persistent ("Keep working on long-running tasks")
  gpt-6.2-sol    "GPT-6.2-Sol"    efforts low..ultra
  gpt-6.1-terra  "GPT-6.1 Terra"  efforts low..ultra  (newest Terra, already on every roster)

opencode models (OpenCode 2.5.1):
  openai/gpt-6.3-astra  openai/gpt-6.3-astra-fast  openai/gpt-6.2-sol  openai/gpt-6.2-sol-fast

pi --list-models:
  openai gpt-6.3-astra  272K context, 128K output
  openai gpt-6.2-sol    272K context, 128K output
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `gpt-6.3-astra` and `gpt-6.2-sol` to the cli-codex roster, effort-ceiling tables, phrase map, prompt templates, CLI reference and roster smoke scenario.
- Add the base and `-fast` slugs of both to the cli-opencode GPT grid and `-m` override example.
- Add both to the cli-pi `openai` roster and effort map, `PI_SUPPORTED_MODELS`, `PI_ALLOWED_MODELS`, `PI_MODEL_PROVIDERS` and the allowlist smoke scenario.
- Add both as `openai` targets in the Pi fast-mode extension, so Pi dispatches on them run on the priority tier like every other GPT model.
- Bump each skill one patch version with one changelog entry.
- Add both models to the Pi picker (`.pi/settings.json` `enabledModels`) and price `gpt-6.3-astra` in `run-cost.ts` from the OpenAI pricing page (operator follow-up, 2026-12-17).

### Out of Scope
- Terra. The newest Terra, `gpt-6.1-terra`, is already on all three rosters.
- The `openai-codex` provider and any non-openai route. The request said "only through gpt provider".
- Removing `gpt-6-sol`, its `sol-verify` profile, or any older model. The request says add.
- `gpt-6.2-astra`, `gpt-6-astra` and `gpt-6.1-sol`. The request named the newest models only.
- The Hermes skill mirrors. Hermes is deprecated, and its remaining residues were removed under the Hermes deprecation packet.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-cli-orchestration/cli-codex/**` (SKILL.md, references, assets, playbook, changelog) | Modify/Create | Two roster rows and v1.9.17.0 |
| `.skilled/skills/system-cli-orchestration/cli-opencode/**` (SKILL.md, two references, changelog) | Modify/Create | Two GPT grid rows and v2.0.7.0 |
| `.skilled/skills/system-cli-orchestration/cli-pi/**` (SKILL.md, two references, playbook, changelog) | Modify/Create | Two openai roster rows and v1.5.26.0 |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts`, `scripts/fanout-run.cjs` and two unit tests | Modify | Fan-out allowlist and provider map |
| `.pi/extensions/pi-fast-mode-w-subagent-support/` src/config.ts, tests/config.test.ts, README.md | Modify | Two priority-tier targets |
| `.pi/settings.json`, `.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts` | Modify | Picker entries and the Astra price |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Each of the three skills documents GPT-6.3 Astra and GPT-6.2 Sol on the openai provider | `rg -l 'gpt-6.3-astra'` and `rg -l 'gpt-6.2-sol'` over the three skills each list every `providers-and-models.md` |
| REQ-002 | The cli-pi fan-out accepts both ids and routes them to `openai` | The executor-config, fanout-run and combo-matrix suites pass with the roster tests expecting both ids |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | Each skill carries one patch bump and one valid changelog entry | `validate_document.py` reports 0 issues for each new entry |
| REQ-004 | Pi dispatches on both models get the priority tier | The fast-mode extension suite passes with both targets in `DEFAULT_CONFIG` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A one-turn dispatch on each new model replies `OK` on Codex, OpenCode and Pi.
- **SC-002**: The deep-loop typechecks and every suite that reads the Pi allowlist pass after the change.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | OpenAI's catalog keeping both ids | Dispatches fail if either is withdrawn | The roster smoke scenarios dispatch every listed model |
| Risk | Astra's `persistent` effort value has no deep-loop or Pi equivalent | Low | The references call it a mode outside the depth ladder, and no code path admits it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
