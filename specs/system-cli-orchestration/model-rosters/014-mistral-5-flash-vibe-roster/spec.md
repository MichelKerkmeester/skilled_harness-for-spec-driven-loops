---
title: "Feature Specification: Add Mistral 5 Flash to the cli-mistral-vibe roster at max thinking"
description: "Mistral launched Mistral 5 Flash, but the closed cli-mistral-vibe roster held only deepseek-flash, so every dispatch and deep-loop lineage on mistral-5-flash was refused. This packet adds a second roster row pinned at thinking max and widens the four allowlists, the hard rule and the docs to match."
trigger_phrases:
  - "mistral 5 flash vibe roster"
  - "add mistral 5 flash to the cli mistral"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Add Mistral 5 Flash to the cli-mistral-vibe roster at max thinking

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-18 |
| **Branch** | `worktrees/778-mistral-5-flash-vibe-roster` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Mistral launched Mistral 5 Flash, and the operator wants the next alignment run on it through Vibe. The cli-mistral-vibe roster was closed at the single alias `deepseek-flash`, so the dispatch hook, the deep-loop allowlist and the fan-out mirror all refused `mistral-5-flash`.

### Purpose
A dispatch or a deep-loop lineage can name `--model mistral-5-flash` and runs on a repository row pinned at `thinking` `max`, while every other alias stays refused.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Run on `main` at `8b1c14dfd6b`, before any change:

```text
$ grep -n "VIBE_ROSTER_ALIASES = " .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs
356:export const VIBE_ROSTER_ALIASES = new Set(['deepseek-flash']);
$ grep -n "^allowed_models" .vibe/config.toml
7:allowed_models = ["deepseek-v4-1-flash-1017"]
$ grep -n "VIBE_SUPPORTED_MODELS = " .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts
352:export const VIBE_SUPPORTED_MODELS = ['deepseek-flash'] as const;
$ vibe --version
vibe 3.2.4
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `mistral-5-flash` row at `thinking = "max"` to `.vibe/config.toml` and name it in `allowed_models`.
- Admit `mistral-5-flash` in the dispatch hook alias set, the deep-loop allowlist and the fan-out mirror, with tests.
- Rewrite the cli-mistral-vibe docs and the `vibe-closed-roster` rule from one alias to two.
- Update the hub, sk-prompt and deep-loop command lines that named the single alias.
- Add changelog entries for cli-mistral-vibe and system-deep-loop.

### Out of Scope
- The catalog alias `mistral-5-0-flash` - its row runs at `high`, so it stays refused.
- The stress-test contract in `tests/stress/cli-adapter/live-contracts.json` - adding a model there would add a live run, which needs its own decision.
- Historical playbooks, benchmark reports and changelogs - they record past runs on `deepseek-flash`.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.vibe/config.toml` | Modify | New row and `allowed_models` entry |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Modify | `VIBE_ROSTER_ALIASES` gains the alias |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Modify | Accept and refuse cases |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modify | `VIBE_SUPPORTED_MODELS` gains the alias |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | `VIBE_ALLOWED_MODELS` mirror |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-config.vitest.ts` | Modify | Allowlist messages and new cases |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Modify | Off-roster message |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/` | Modify | SKILL, README, ROUTER, two references, hard rules, new changelog |
| `.skilled/skills/system-cli-orchestration/SKILL.md`, `ROUTER.md` | Modify | Hub roster line |
| `.skilled/skills/sk-prompt/SKILL.md` | Modify | Executor table row |
| `.skilled/commands/deep/assets/deep-research.yaml`, `deep-review.yaml` | Modify | Fail-closed line |
| `.skilled/skills/system-deep-loop/SKILL.md`, `changelog/v2.3.5.0.md` | Modify, Create | Version and changelog |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The dispatch hook accepts `--model mistral-5-flash` and refuses `mistral-5-0-flash` and `mistral-5-flash --thinking high`. |
| REQ-002 | The deep-loop allowlist and fan-out mirror admit `mistral-5-flash` and refuse `mistral-5-0-flash`. |
| REQ-003 | A live Vibe 3.2.4 run with the repository config on `--model mistral-5-flash` finishes at `thinking` `max`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The providers reference TOML block lists both aliases, so the parity test passes. |
| REQ-005 | No doc outside history still says the roster is a single alias. |
| REQ-006 | Changelogs validate and the derived-metadata checks stay at their baseline. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` passes every test.
- **SC-002**: The executor-config, fanout-run and combo-matrix vitest files pass every test.
- **SC-003**: The smoke run's `export.json` records `exit_code` 0, `outcome` `finished` and `active_model` `mistral-5-flash`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Mistral API serving `mistral-5-flash` at `max` | A refused level would fail every run | The API lists `low`, `high` and `max`, and the smoke run finished at `max` |
| Risk | A dispatch names the catalog alias `mistral-5-0-flash` and runs at `high` | Med | The closed-roster rule and both allowlists refuse it, with tests |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

N/A. The change adds a config row and allowlist entries and runs no service.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a dispatch with no `--model` is still refused by the closed-roster rule, unchanged.
- Maximum input: `--thinking max` on the new alias is accepted, and any other level is refused.
- Failure path: `--model mistral-5-0-flash` is refused before launch by the hook and throws in the deep-loop allowlist.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | About 20 files, small edits, no new module |
| Risk | 6/25 | A wrong allowlist would admit a `high` row |
| Research | 4/20 | One API probe and one smoke run |
| **Total** | **18/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
