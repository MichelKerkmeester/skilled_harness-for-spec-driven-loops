---
title: "Implementation Plan: Phase 2: watches"
description: "Add a watch check verb, a rule state module under the state root and a record-only recipe. Prove it with unit tests, CLI precheck tests on macOS and Linux and one manual scenario."
trigger_phrases:
  - "watches plan"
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
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: watches

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript in the backend runtime and Node CJS in the bots CLI |
| **Framework** | The bots runtime and its existing precheck path in the deep-loop runner |
| **Storage** | One owner-only JSON state file per rule under `<state root>/<identity>/watches/<rule id>.json` |
| **Testing** | Vitest in `.skilled/skills/system-skilled-bots/backend/tests` on macOS and Linux |

### Overview
Add `bots watch check <rule file>` as one read verb that owns one rule state file under the state root. Reuse the existing precheck path and its 60-second bound. Prove the states, missing readings and precheck path with new vitest suites on macOS and Linux and one manual playbook scenario.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented. Verify: `rg -n "Problem Statement|In Scope|Out of Scope" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/spec.md` prints the headings and rows.
- [x] Success criteria measurable. Verify: `rg -n "SC-00" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/spec.md` and `rg -n "Unmet" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/acceptance-criteria.md` both print rows.
- [x] Dependencies identified. Verify: `rg -n "precheckEnv = commonEnv|EXECUTOR_COMMON_ENV_ALLOWLIST" .skilled/skills/system-skilled-bots/backend/lib/runner.ts .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` prints the two lines.
- [x] Lead decisions recorded in `spec.md` section 10. Verify: `rg -n "Settled by the lead on 2026-12-30" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/002-watches/spec.md` prints the settled line and the three decisions.

### Definition of Done
- [x] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met` with evidence.
- [x] The new watch suites and the recipe gate pass on macOS and Linux. Verify: `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/watch.vitest.ts tests/cli-watch.vitest.ts tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0 on both systems.
- [x] Docs updated (user guide, feature catalog, manual playbook, changelog and packet docs). Verify: `rg -n "watch" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/manual-testing-playbook .skilled/skills/system-skilled-bots/changelog` prints lines from the guide, the playbook folder and the changelog folder.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Precheck threshold state machine.

### Key Components
- **`backend/lib/watch.ts`**: new module that validates one rule file, runs the reading command, owns the state transition for armed, lasting, fired and cooling and writes the state file. Without it no state lasts between schedule slots.
- **`backend/lib/state-root.ts`**: names the `watches` folder under the identity state folder. Without it no caller can name the state path through the one state module.
- **`.skilled/bin/bots.cjs`**: adds the `watch check` verb, its usage line and its child write refusal. Without it an operator cannot call the watch from a precheck.
- **`backend/lib/runner.ts`**: passes its resolved state root and identity to the precheck env under `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, these two names only. No secret and no other variable is added. Without it a pinned schedule writes to another state root or identity.
- **`assets/recipes/watch-check/`**: one recipe that takes the command as a value the operator fills in and starts in record-only mode with a watch precheck. Without it no operator sees the flow from the gallery.
- **`backend/lib/watch.ts` reads and writes through `writeStateFile`** in `backend/lib/state-root.ts:520`, so the file is atomic and owner-only and needs no new write helper.

### Data Flow
The bot's precheck runs `bots watch check <rule file>` in the checkout. The runner passes its resolved state root and identity to the precheck env under `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, these two names only. No secret and no other variable is added. The verb loads the rule, resolves the state root and identity like any other verb and reads `<identity>/watches/<rule id>.json`. It runs the reading command once, parses one JSON number and applies the state transition. After cooling ends a reading that is still high starts a new lasting period. On quiet, missing or record-only checks it prints `[SILENT]`. On fire it writes fired and prints one line. The runner sees `[SILENT]` and refuses the run as `precheck-silent`, or sees the fire line and continues to dispatch the bot. The recipe takes the command as a value to fill in and starts in record-only mode.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | New state owner for rule checks | create | `npx vitest run tests/watch.vitest.ts` passes |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Policy for every state path | update | `rg -n "watches" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts` prints the path |
| `.skilled/bin/bots.cjs` | CLI front door and child write guard | update | `rg -n "watch" .skilled/bin/bots.cjs` prints the verb, usage, dispatch and refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Producer of the precheck environment | update | sets `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY` from its resolved values, these two names only, and `cli-watch.vitest.ts` shows a pinned precheck writes the runner state root |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Producer of `commonEnv` | unchanged | `rg -n "function commonEnv" .skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Shared executor env allowlist | not a consumer | no diff in this file and no secret and no other variable added |
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | New unit suite | create | runs on macOS and Linux |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-watch.vitest.ts` | New CLI and precheck suite | create | runs on macOS and Linux |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Recipe gallery gate and shipped list | update | test name lists nine general recipes and passes |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Fills and runs each recipe through the stub | update | new recipe seeds a record-only rule and passes |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Operator documentation | update | `rg -n "bots watch check|watches/" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints lines |
| `.skilled/skills/system-skilled-bots/app/src` | Terminal screen reads bots, status, inbox and routines | not a consumer | no watch state is read through `bots list`, `bots show` or `bots routines` |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Schedule renderer and floor | not a consumer | `git diff --name-only` shows no change |
| `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts` | Job renderer | not a consumer | `git diff --name-only` shows no change |

Required inventories:
- Same-class producers: `rg -n "armed|lasting|fired|cooling|watch-rule" .skilled/skills/system-skilled-bots/backend/lib` finds no existing watcher state before the build and only `watch.ts` after it.
- Consumers of changed symbols: `rg -n "identityStatePaths|CHILD_REFUSED_VERBS|commonEnv|precheckEnv" .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/backend/lib` finds the callers that must keep working.
- Matrix axes: direction (above, below) x state (armed, lasting, fired, cooling) x reading (present, missing, invalid, timeout) x record (true, false) x caller (precheck, bot child). Required rows are fire at exact threshold, clear at exact threshold, between thresholds holds state, missing reading leaves bytes unchanged, record mode stays silent, bot child is refused and precheck is allowed.
- Algorithm invariant: comparisons are inclusive at both thresholds. A missing reading writes nothing. The state path stays inside the canonical identity `watches` folder and the rule id passes `isSafeSegment`. The file mode is 0600. Raw reading output is never printed or stored.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state. Setup reads the precheck env and state pin code. Implementation adds the watch module, the state folder, the verb, the runner pin fix and the recipe. Verification runs the new tests on macOS and Linux and updates the docs.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Rule validation, threshold comparisons, states, missing readings, record mode and state file mode | Vitest in `backend/tests/watch.vitest.ts` |
| Integration | `bots watch check` through the CLI, precheck skip and dispatch, pinned state root and bot child refusal | Vitest in `backend/tests/cli-watch.vitest.ts` with `runner-support` bot world and stub executor |
| Manual | The scenario under the next free BOT number builds a throwaway world, runs a record-only rule and a firing rule through `bots run` | Terminal on macOS and Linux per `skilled-bot-execution/manual-testing-playbook/manual-run/watch-check-gates-a-run.md` |

The proof command is `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/watch.vitest.ts tests/cli-watch.vitest.ts tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts`. It must exit 0 on macOS and Linux and print no failed test.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node per `backend/package.json` engines | Internal | Green | The backend suite cannot run |
| Existing vitest and runner test support | Internal | Green | No new package is needed |
| Lead decision on the precheck env recorded 2026-12-30 | Internal | Green | The runner passes its resolved state root and identity under `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, these two names only |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A watch check writes state outside the resolved state root, blocks a bot run with a false refusal or breaks the recipe gate.
- **Procedure**: Revert the phase commits on `main` with `git revert <commit>` in reverse order. State files under `<identity>/watches/` are inert after the revert and can be removed by hand. No data migration runs.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---
