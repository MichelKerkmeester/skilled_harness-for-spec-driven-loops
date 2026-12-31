---
title: "Feature Specification: Phase 2: watches"
description: "Bots run on every schedule slot even when the value they check is fine, so each operator writes lasting and cooling logic alone. This phase adds a watch rule checked as a precheck that records only at first and fires once when a value stays wrong."
trigger_phrases:
  - "watch rule precheck"
  - "phase 2 watches"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches"
    last_updated_at: "2026-12-30T09:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-watches"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: watches

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 13 |
| **Predecessor** | 001-research-rupert-upgrades-for-skilled |
| **Successor** | 003-quiet-hours |
| **Handoff Criteria** | The watch verb, its state file, its tests and the record-only recipe pass. Phase 003 quiet hours lands before a watch notice is enabled, as the parent handoff table requires. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Rupert upgrades for Skilled Bots specification.

**Scope Boundary**: One read verb `bots watch check <rule file>` used as a precheck, one JSON state file per rule under the state root and one record-only recipe that takes the command as a value to fill in. No scheduler change and no delivery change.

**Dependencies**:
- The existing precheck path in `.skilled/skills/system-skilled-bots/backend/lib/runner.ts:2742` (read).
- The state root and identity resolution in `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` and `.skilled/skills/system-skilled-bots/backend/lib/identity.ts` (read).
- The parent handoff in `../spec.md` puts phase 003-quiet-hours before a watch sends a notice (read).

**Deliverables**:
- `bots watch check <rule file>` with the states armed, lasting, fired and cooling.
- A `watches` folder inside the identity state folder.
- One record-only recipe `watch-check` that takes the command as a value the operator fills in.
- Tests on macOS and Linux, user guide, feature catalog, manual testing playbook and changelog updates.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot on a schedule runs every slot even when the number it checks is fine. Each operator must write the logic for lasting, cooling and missing readings alone. Read: `.skilled/skills/system-skilled-bots/USER-GUIDE.md:509` names only a non-zero precheck exit and the `[SILENT]` marker. Read: the research at `../001-research-rupert-upgrades-for-skilled/research/research.md:43` finds only the stranger reply cooldown in `backend/lib/channel-approval.ts:1462`.

### Purpose
The operator writes one watch rule and names it in a bot precheck. The bot stays quiet until the reading stays wrong, tells the operator once, then cools down before it can tell again.

<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "'watch'|watch check|bots watch" .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/USER-GUIDE.md
(no lines, exit 1)
$ rg -n "const CHILD_REFUSED_VERBS|function isBotChild|const precheckEnv = commonEnv|const EXECUTOR_COMMON_ENV_ALLOWLIST" .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/backend/lib/runner.ts .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
.skilled/bin/bots.cjs:627:const CHILD_REFUSED_VERBS = new Set(['answer', 'enable', 'skill', 'fixture', 'run', 'disable', 'pause', 'resume', 'stop', 'steer', 'enqueue', 'drain', 'schedule', 'intake', 'gateway', 'host', 'bridge', 'cloud']);
.skilled/bin/bots.cjs:784:function isBotChild(env) {
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:1217:    const precheckEnv = commonEnv(env);
.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:143:const EXECUTOR_COMMON_ENV_ALLOWLIST = new Set([
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `bots watch check <rule file>` in `.skilled/bin/bots.cjs`. It reads one rule file, runs one command of the operator and prints `[SILENT]` unless the rule fires.
- Keep the state of each rule (armed, lasting, fired, cooling) in one owner-only JSON file at `<state root>/<identity>/watches/<rule id>.json`.
- Keep the state as it is when a reading is missing.
- Use separate fire and clear thresholds, one lasting time and one cooling time.
- Allow record-only mode so the recipe starts by observing only.
- Keep the scheduler floor at 15 minutes and change no scheduler file.
- Add tests, the user guide, the feature catalog, the manual testing playbook and a changelog entry.

### Out of Scope
- A scheduler change or a schedule faster than 15 minutes - the research says a precheck is enough and the floor stays (research section 16 line 168).
- Quiet hours or notice dedupe - owned by phase 003-quiet-hours.
- Past-value notability with ten readings - the smallest build keeps one reading and one state (research section 4 line 42).
- A database service, an open port or a new skill mode - the skill rules forbid them.
- A new `BOT.md` key - the existing `precheck` key at `USER-GUIDE.md:509` carries it and bots of today change nothing unless they name it.
- Model calls or a model or provider choice in shared docs - the check is shell only.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/bin/bots.cjs` | Modify | Add the watch verb and its usage, dispatch and child write refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | Create | Rule validation, state transitions and state file read and write |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Modify | Name the `watches` folder under the identity state folder |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modify | Pass the resolved state root and identity to the precheck env, these two names only |
| `.skilled/skills/system-skilled-bots/backend/lib/README.md` | Modify | List the watch module and the state folder |
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | Create | Unit tests for rule checks, states, thresholds and missing readings |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-watch.vitest.ts` | Create | CLI, precheck, state root and child refusal tests |
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Modify | Assert the `watches` folder name under the identity |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Modify | Add `watch-check` to the shipped recipe list |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Modify | Seed a record-only rule for the watch recipe smoke run |
| `.skilled/skills/system-skilled-bots/assets/recipes/watch-check/bot.txt` | Create | Define the watch recipe bot with a watch precheck |
| `.skilled/skills/system-skilled-bots/assets/recipes/watch-check/recipe.json` | Create | Recipe parameters and commands, command value to fill in and record-only setup |
| `.skilled/skills/system-skilled-bots/assets/recipes/README.md` | Modify | List the watch recipe and its record-only start |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Document watch rules, precheck use, the state folder and the child refusal |
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Modify | Add the watch entry to the current inventory |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/feature-catalog/runs/watch-check.md` | Create | Feature catalogue entry for the watch check |
| `.skilled/skills/system-skilled-bots/feature-catalog/foundations/state-layout.md` | Modify | Name the `watches` state folder |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/manual-run/watch-check-gates-a-run.md` | Create | Manual scenario under the next free BOT number for a record-only and firing watch precheck |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Add the next free BOT number and the new count and tables |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | The changelog file of the next version for this phase |
| `.skilled/skills/system-skilled-bots/SKILL.md` | Modify | Version authority matches the new changelog entry |
| `.skilled/skills/system-skilled-bots/description.json` | Modify | Hub version matches the new changelog entry |
| `.skilled/skills/system-skilled-bots/hub-router.json` | Modify | Hub version matches the new changelog entry |
| `.skilled/skills/system-skilled-bots/mode-registry.json` | Modify | Hub version matches the new changelog entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

A rule file is one JSON object with these keys and no others: `id` (safe name), `command` (shell command), `direction` (`above` or `below`), `fire_at` (number), `clear_at` (number), `lasting_seconds` (whole number from 1 to 2592000), `cooling_seconds` (whole number from 1 to 2592000) and optional `record` (boolean, default false). With `direction: above`, the rule fires when the reading is at or above `fire_at` and clears when it is at or below `clear_at`, so `clear_at` must be less than `fire_at`. With `direction: below`, the rule fires when the reading is at or below `fire_at` and clears when it is at or above `clear_at`, so `clear_at` must be greater than `fire_at`. The reading command prints one JSON number. A non-zero exit, a timeout of 30 seconds, an empty output or a value that is not one JSON number is a missing reading. The state file holds `id`, `state`, `since`, `firedAt`, `coolingUntil`, `lastReading` and `observedAt`.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `bots watch check <rule file>` runs the rule command and keeps the rule state in `<state root>/<identity>/watches/<rule id>.json` with mode 0600. A missing path exits 2. A missing or invalid rule file exits 4 with `bots: watch-rule-missing: <path>` or `bots: watch-rule-invalid: <reason>` and writes no state. |
| REQ-002 | A quiet check prints `[SILENT]` and exits 0. The state is armed by default. With `direction: above`, a reading at or above `fire_at` moves armed to lasting and stores `since`. In lasting, the reading must be at or above `fire_at` again at a check whose time is at or after `since` plus `lasting_seconds` to fire. A reading at or below `clear_at` returns lasting to armed. A reading between the two thresholds keeps the state and keeps `since`. |
| REQ-003 | The fire and clear thresholds are separate. With `direction: below`, the comparison is reversed. Exactly at `fire_at` counts as fire and exactly at `clear_at` counts as clear. A rule with `clear_at` on the wrong side of `fire_at` exits 4 as invalid. |
| REQ-004 | When the rule fires, the check exits 0 and prints one line `watch <id> fired: <reading>` that holds no `[SILENT]`. The state becomes fired with `firedAt`. On the next check it becomes cooling with `coolingUntil` set to `firedAt` plus `cooling_seconds`. Cooling prints `[SILENT]`. After cooling ends a reading at or past `fire_at` starts a new lasting period and a reading at or past `clear_at` returns to armed. |
| REQ-005 | A missing reading prints `[SILENT]`, exits 0 and leaves the state file unchanged byte for byte. The reading command runs in the checkout with the precheck environment and its own process group, which a 30-second timeout ends. |
| REQ-006 | With `record: true`, every check prints `[SILENT]` and exits 0. The state stays armed, `lastReading` and `observedAt` are stored and no lasting or firing happens. |
| REQ-007 | A bot with `precheck: bots watch check <rule file>` runs the watch before its run. A `[SILENT]` check refuses the run as `precheck-silent` and tells nobody. A firing check lets the run continue. A bot child calling `bots watch check` gets `bots: child-write-refused` and exits 2. The precheck path of `bots run` itself is not refused. |
| REQ-008 | A watch run as precheck reads and writes the same state root and identity the runner resolved for that run, including a pinned state root, a pinned identity or a `SKILLED_BOTS_STATE_ROOT` shell pin. The runner passes its resolved state root and identity to the precheck environment under `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, these two names only. No secret and no other variable is added. |
| REQ-009 | No scheduler code changes. The 15-minute cron floor stays and no watch creates a schedule. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-010 | The recipe `assets/recipes/watch-check/` ships a bot whose precheck calls `bots watch check` and takes the command as a value the operator fills in. It starts in record-only mode. The recipe gate fills it, the checker passes and the recipe smoke run passes. |
| REQ-011 | The user guide, feature catalog, manual testing playbook scenario under the next free BOT number and the changelog file of the next version document the watch check, its record-only start, its state folder, its child refusal and the 15-minute limit. The new tests pass on macOS and Linux. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: In a record-only rule with a reading above `fire_at`, three checks print `[SILENT]` and the state file stays armed with the newest reading stored.
- **SC-002**: In a non-record rule above `fire_at`, the check at or after `lasting_seconds` prints `watch <id> fired: <reading>`, the next check prints `[SILENT]` in cooling and no second fire line appears during cooling. After cooling a reading still high starts a new lasting period.
- **SC-003**: A check whose reading command exits non-zero or prints invalid JSON prints `[SILENT]` and leaves the state file bytes and mtime unchanged.
- **SC-004**: A bot run whose precheck is `bots watch check <rule file>` records `precheck-silent` when quiet and dispatches when the rule fires.
- **SC-005**: `npm test` in `.skilled/skills/system-skilled-bots/backend` passes the watch tests on macOS and Linux, and the recipe gate and smoke tests pass.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The precheck path in `backend/lib/runner.ts` and the 15-minute scheduler floor | A watch cannot fire faster than the schedule and a slow precheck loses its run | Keep the floor and give the reading command a 30-second bound under the 60-second precheck timeout |
| Risk | The precheck env strips `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY` at `runner.ts:1217` | High: the watch writes to another state root or identity than the runner | Settled by the lead on 2026-12-30: the runner passes its resolved state root and identity to the precheck env under `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, these two names only. No secret and no other variable is added. |
| Risk | A noisy reading fires the bot on the first sample | Med: the operator gets a false notice | Recipe and user guide start in record-only mode and tell the operator to read some samples first |
| Risk | The reading command prints a secret value | Med: a secret could reach a screen or a state file | The check parses only one JSON number, prints only the id and number and never echoes raw output. The precheck env carries no vault secret |
| Risk | A damaged state file stops a bot | Med: a corrupt file could block runs | A missing or damaged state file reads as armed and is rewritten on the next good check |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: One check runs at most one reading command and ends it after 30 seconds, under the 60-second precheck timeout.
- **NFR-P02**: No service or port is opened. A check is one shell child and one file write.

### Security
- **NFR-S01**: The state file is written mode 0600 under the identity `watches` folder outside every checkout.
- **NFR-S02**: No raw reading output or secret value is printed or stored. Only the rule id, state and parsed number are written.

### Reliability
- **NFR-R01**: A missing reading leaves the state file unchanged.
- **NFR-R02**: A missing or damaged state file reads as armed and never stops a run by itself.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no rule path exits 2 with usage. A missing rule file exits 4 with `watch-rule-missing` and writes no state.
- Maximum input: durations up to 30 days are valid. A reading exactly at `fire_at` counts as fire and exactly at `clear_at` counts as clear.
- Failure path: a reading that exits non-zero, times out at 30 seconds or prints invalid JSON prints `[SILENT]` and keeps the state. A rule with an unknown key or unsafe id exits 4 with `watch-rule-invalid` and writes no state.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | One new module, one CLI verb, one state folder, one recipe and docs |
| Risk | 9/25 | The precheck env pin gap is settled by the lead and a reading command may hang |
| Research | 4/20 | The research gives the state machine shape and the precheck path is read |
| **Total** | **21/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:
- The runner passes its resolved state root and identity to the precheck environment, these two names only. No secret and no other variable is added.
- The first number to watch is no question for the operator. The recipe takes the command as a value to fill in and starts in record-only mode.
- After the cooling time a reading that is still high starts a new lasting period.
<!-- /ANCHOR:questions -->

---
