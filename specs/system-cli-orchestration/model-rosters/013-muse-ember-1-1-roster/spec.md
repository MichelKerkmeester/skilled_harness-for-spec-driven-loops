---
title: "Feature Specification: Add Muse Ember 1.1 to cli-opencode, cli-pi and the deep loop at every effort level"
description: "OpenCode and Pi both reach Meta's Muse Ember 1.1 through opencode-go, but neither roster names it, Pi's catalog carries only a deprecated id for it, and the Pi fan-out refuses it. This packet adds it with all six effort levels."
trigger_phrases:
  - "muse ember 1 1 roster"
  - "muse ember 1 1 roster on cli opencode"
  - "add muse ember to cli pi"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Add Muse Ember 1.1 to cli-opencode, cli-pi and the deep loop at every effort level

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
OpenCode 2.5.1 lists `opencode-go/muse-ember-1.1`, Meta's Muse Ember 1.1, but the closed cli-opencode roster forbids it. Pi 1.10.0 lists only `muse-ember-1.1-free`, which the gateway now refuses as deprecated, so Pi cannot reach the live id at all. The deep-loop Pi allowlist refuses it too. The operator asked to "also update cli pi and cli opencode rosters and settings to include Muse Ember 1.1 at all effort levels", then to "also integrate in deep loop and other skills that need setting up".

### Purpose
An operator can dispatch Muse Ember 1.1 by name on cli-opencode and cli-pi at any of its six effort levels, pick it in the Pi model picker, and pin it on a deep-loop lineage for either executor.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
opencode models (OpenCode 2.5.1), 2026-12-17:
  opencode-go/muse-ember-1.1      run: OK
  opencode/muse-ember-1.1-free    run: OK (Zen provider, not on the roster)
  opencode-go/muse-ember-1.1-free run: "Model unavailable"
  #minimal #low #medium #high #xhigh #max: each OK.  #ultra: "Variant unavailable"

pi --list-models (Pi 1.10.0), stock catalog:
  opencode-go muse-ember-1.1-free  -> 410 ModelDeprecated "Use muse-ember-1.1 instead"
  opencode    muse-ember-1.1-free  -> 429 FreeUsageLimitError "Free models work in OpenCode"
  --model opencode-go/muse-ember-1.1 resolves to the deprecated -free row
With muse-ember-1.1 declared in .pi/models.json:
  --thinking off minimal low medium high xhigh max: each OK
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `opencode-go/muse-ember-1.1` to the cli-opencode roster, its effort table and the `-m` override example.
- Add it to the cli-pi roster, effort section, tool guidance and allowlist smoke scenario.
- Declare the model under the builtin `opencode-go` block of `.pi/models.json`, and add it to `enabledModels` in `.pi/settings.json` and `~/.pi/agent/settings.json`.
- Add it to `PI_SUPPORTED_MODELS`, `PI_ALLOWED_MODELS`, `PI_MODEL_PROVIDERS` and `PI_MODEL_SELECTORS`, with unit tests.
- Correct the `.pi` docs and the cli-pi SKILL.md that said `models.json` holds only compat overrides.
- Bump cli-opencode, cli-pi and system-deep-loop one patch version each with one changelog entry.

### Out of Scope
- The free ids `opencode/muse-ember-1.1-free` and `opencode-go/muse-ember-1.1-free`. One is refused outside OpenCode and the other is unavailable or deprecated.
- An OpenCode settings change. Neither `opencode.json` nor the user config keeps a model allowlist, so the picker already shows the model.
- A cli-opencode deep-loop allowlist. That lane passes any model through, so it already admits the id.
- `run-cost.ts`. It prices only OpenAI models for the kinds that print tokens without a cost.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-cli-orchestration/cli-opencode/**` (SKILL.md, two references, changelog) | Modify/Create | Roster row, effort row and v2.0.8.0 |
| `.skilled/skills/system-cli-orchestration/cli-pi/**` (SKILL.md, two references, playbook, changelog) | Modify/Create | Roster row, effort section and v1.5.27.0 |
| `.skilled/skills/system-deep-loop/` executor-config.ts, fanout-run.cjs, two unit tests, SKILL.md, changelog | Modify/Create | Pi allowlist, maps, effort test and v2.3.3.0 |
| `.pi/models.json`, `.pi/settings.json`, `.pi/custom-providers.md`, `.pi/SYNC.md` | Modify | Model block, picker entry and corrected docs |
| `~/.pi/agent/settings.json` (outside the repository) | Modify | Picker entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Both skills document `opencode-go/muse-ember-1.1` with all six effort levels | `rg -l 'muse-ember-1.1'` lists both `providers-and-models.md` files, each naming `minimal` through `max` |
| REQ-002 | Pi dispatches the live id | `pi -p --offline --model opencode-go/muse-ember-1.1` replies `OK` at every `--thinking` level |
| REQ-003 | The cli-pi fan-out accepts the id and keeps its requested effort | The executor-config, fanout-run and combo-matrix suites pass, including a case for `minimal`, `xhigh` and `ultra` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | Each touched skill carries one patch bump and one valid changelog entry | `validate_document.py` reports 0 issues for each new entry |
| REQ-005 | The model shows in the Pi picker | Both `enabledModels` lists name `opencode-go/muse-ember-1.1` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: One turn at each of the six levels replies `OK` on both OpenCode and Pi.
- **SC-002**: The deep-loop typechecks and every suite that reads the Pi allowlist pass after the change.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `~/.pi/agent/models.json` links to the main checkout's `.pi/models.json` | Pi on this machine sees the model only once the main checkout carries the commit | Pull the main checkout after the push |
| Risk | A later Pi release ships its own `muse-ember-1.1` row | Low. The declared block would duplicate it | Drop the block when `pi --list-models` lists the id without it |
| Risk | The Pi price is Meta's list rate, not an OpenCode Go rate | Pi's cost line may differ from what the subscription bills | The roster row names the source of the price |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
