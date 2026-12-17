---
title: "Implementation Plan: Phase 1: phase-map-status-drift"
description: "Adds one validator rule that dry-runs the existing phase-map sync over a phase parent, compares status buckets and reports drift, then calls the same sync in write mode at closeout."
trigger_phrases:
  - "phase map status drift plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: phase-map-status-drift

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash 3.2+ rule script, Node 22+ running an existing TypeScript module read-only |
| **Framework** | system-spec-kit validator registry, vitest 5 with `--project cli` |
| **Storage** | None; markdown and JSON files only |
| **Testing** | `npx vitest run` for the rule contract, plus a direct `bash` run of the rule against two fixture parents |

### Overview

One new rule, `rules/check-phase-map-status-drift.sh`, shells out to `spec/sync-phase-map-status.ts` in dry-run on a phase parent and turns the rows that differ into a verdict. The rule writes nothing itself, reuses `lib/status-classifier.sh` so `Complete` and `Done` land in the same bucket, and copies the stale-dist guard and the flag-only shape of the two sibling rules. `/speckit:complete` then calls the same module without `--dry-run` at closeout, so the map is repaired at the moment a child is marked complete instead of by hand later.

<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift --strict` prints `RESULT: PASSED`
- [ ] `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts` prints `Test Files  1 passed`
- [ ] The whole-tree census counts and their command are recorded in `goal.md` before the `--strict` escalation is enabled
- [ ] Docs updated (spec/plan/tasks), and the two `<N>-rule registry` claims in `.skilled/skills/system-spec-kit/README.md` name the new count
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Thin shell adapter over one existing module.

### Key Components
- **`rules/check-phase-map-status-drift.sh`** (new): decides applicability, guards for a stale dist, runs the dry-run, classifies both statuses, sets `RULE_*`. Owns no phase-map parsing of its own.
- **`spec/sync-phase-map-status.ts`** (unchanged, read-only reuse): owns the map table parse (`:229`), the row comparison (`:114`) and the child status resolution (`:144`, `:149`).
- **`lib/status-classifier.sh`** (unchanged): owns the bucket words, so `Complete`, `Completed`, `Done`, `Shipped` all classify `complete` (`:26`), and reads a Status row (`:98`).
- **`lib/dist-freshness.cjs`** (unchanged): the stale-dist guard the rule calls with `--entry sync-phase-map-status`, mirroring `check-graph-metadata-child-drift.sh:66`.
- **`assets/speckit-complete.yaml` `step_12_completion`** (modified, `:1020`): calls the module in write mode on the parent of the child being completed.

### Data Flow
`validate.sh` spawns the orchestrator, which spawns one wrapper per registry rule with `STRICT_MODE` set (`runtime/lib/validation/orchestrator.ts:140`). The wrapper sources the rule and calls `run_check(folder level)`. The rule checks the three applicability facts, guards the dist, runs `node dist/spec/sync-phase-map-status.js --dry-run <folder>`, parses `phaseMapRowsCorrected:` and each `phaseMapChanges:` line, re-classifies the map cell and the child's own `spec.md` Status with `status-classifier.sh`, and sets `RULE_STATUS`. The orchestrator maps `warn` to a warning and `fail` to an error, and `passed` follows `summary.errors === 0` (`:1429`).

<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runtime/cli/spec/sync-phase-map-status.ts` | Producer: the only phase-map parser and the only status resolution | unchanged, called read-only | `rg -n 'export function runSyncPhaseMapStatus' .../sync-phase-map-status.ts` prints `:365` |
| `runtime/cli/rules/check-phase-map-status-drift.sh` | New consumer of that producer | create | `bash -n` on the rule exits 0 |
| `runtime/cli/lib/validator-registry.json` | Dispatch list read by the orchestrator | update, one row `PHASE_MAP_STATUS_DRIFT` at severity `error` | `bash validate.sh --help \| rg PHASE_MAP_STATUS_DRIFT` prints one line |
| `runtime/cli/lib/status-classifier.sh` | Bucket authority shared with two rules | unchanged, sourced | `rg -n 'classify_status\(\)' .../status-classifier.sh` prints `:26` |
| `runtime/cli/lib/dist-freshness.cjs` | Stale-build detector keyed by `--entry` | unchanged, called | `node .../dist-freshness.cjs check --package system-spec-kit/runtime/cli --entry sync-phase-map-status` exits 0 on a fresh build |
| `.skilled/skills/system-spec-kit/README.md` | States the registry size twice as `43-rule registry` | update to the new count | `npx vitest run ... tests/validator-registry-doc-count.vitest.ts` exits 0 |
| `.skilled/commands/speckit/assets/speckit-complete.yaml` | Owns the closeout step | update `step_12_completion` with the write-mode call | `rg -n 'sync-phase-map-status' .../speckit-complete.yaml` prints one line |
| `.skilled/commands/speckit/complete.md` | Router; delegates behavior to the YAML | update the workflow summary line that names step 12 | `rg -n 'phase map' .../complete.md` prints one line |
| `runtime/cli/tests/sync-phase-map-status.vitest.ts` | Contract owner of the module | not a consumer of the rule; unchanged | `npx vitest run ... tests/sync-phase-map-status.vitest.ts` still prints `10 passed` |

Required inventories:
- Same-class producers: `rg -n -uu 'PHASE DOCUMENTATION MAP' .skilled/skills/system-spec-kit/runtime --glob '!**/dist/**'` returns only `spec/sync-phase-map-status.ts` and `spec/create.sh` (a comment at `:1962`), so no second parser exists to keep in step.
- Consumers of the changed symbols: `rg -n -uu 'classify_status|extract_status_table_value' .skilled/skills/system-spec-kit/runtime/cli --glob '!**/dist/**'` names `check-status-cross-doc-consistency.sh:16`, `check-scaffold-never-touched.sh`, `check-measured-behavior.sh` and the new rule; none of them change.
- Matrix axes: folder kind (phase parent with a map table, phase parent without one, leaf); status pair (planned vs complete, complete vs done, complete vs complete, unknown either side); `SPECKIT_PHASE_MAP_STATUS_ENFORCE` (unset, `true`, `false`, an unrecognized word); `STRICT_MODE` (`true`, `false`); dist state (fresh, stale, missing); child `spec.md` (present, absent).
- Algorithm invariant: a row is drift if and only if the map cell and the child's own `spec.md` Status classify to different buckets. The classification is total (every input lands in one of four buckets), so an empty or unrecognized status is `unknown` and never counts as drift in either direction.

<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup reads `sync-phase-map-status.ts`, the two sibling rules and `status-classifier.sh`, then runs the whole-tree census. Implementation writes the rule, registers it and adds the closeout call. Verification runs the rule against a drifted fixture, a clean fixture and one real parent, then reruns the census and the registry doc-count suite.

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The rule's verdict on six folder shapes, driven by `run_check` directly | `bash`, `tests/phase-map-status-drift.vitest.ts` |
| Integration | The registry row firing through `validate.sh --strict` on a fixture parent | `validate.sh`, `--json` entries |
| Manual | One real parent dry-run, then the write-mode closeout call | `node dist/spec/sync-phase-map-status.js` |

The one command that decides the packet is `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts`, and it must print `Test Files  1 passed (1)`.

<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `dist/spec/sync-phase-map-status.js` built from the TypeScript source | Internal | Green, present today | The rule reports a stale-dist warning and never a false clean; `npm --prefix .skilled/skills/system-spec-kit run build` restores it |
| `lib/status-classifier.sh` bucket words | Internal | Green | Without it the rule would compare raw strings and `Complete` vs `Done` would false-fire |
| vitest 5 with the `cli` project | Internal | Green | The rule's contract has no test runner, so the packet cannot close |

<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The rule fires on a parent whose rows genuinely agree under the bucket comparison, or the census shows a class of false fire that the bucket filter cannot separate.
- **Procedure**: Delete `rules/check-phase-map-status-drift.sh`, remove its `validator-registry.json` row and restore the two rule-count claims to the previous number. Nothing else reads the rule, so the write-mode closeout call is independent and stays. Setting `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false` silences the rule without touching either file.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup (read + census) ──► Implementation (rule + registry + closeout) ──► Verification (fixtures + real parent + rerun)
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation, because the census decides whether enforcement ships on |
| Implementation | Setup's census | Verification, because there is nothing to run before the rule exists |
| Verification | Implementation | Close, because the acceptance criteria name its output |

<!-- /ANCHOR:phase-deps -->

---
