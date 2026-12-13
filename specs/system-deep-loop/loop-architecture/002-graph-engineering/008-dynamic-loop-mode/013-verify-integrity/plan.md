---
title: "Implementation Plan: Verify Integrity"
description: "This phase adds four integrity rules to the dynamic loop runner. It pins protected files into the contract digest, refuses a verify swap or an always-true verify, baselines a mutating verify before the first run and caps failures per unit, with the docs and command flow following."
trigger_phrases:
  - "verify integrity plan"
  - "protected file digest plan"
  - "baseline and failure cap plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Verify Integrity

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS, YAML and Markdown |
| **Framework** | Node test runner |
| **Storage** | `loop-state.jsonl`, one append-only JSON line per row |
| **Testing** | `node --test` over the deep-loop script tests, then strict spec validation |

### Overview
The runner gains one contract field, one row kind and one stop rule. `loop.cjs` hashes each protected file into the row contract, refuses a repaired row that swaps the verify, captures a baseline row before the first mutating run and counts failed rows per unit. A new small module holds the always-true detector so `loop.cjs` does not grow a second parser, and every rule lands with a happy path and a failure case in the existing suite.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `ℹ tests 93` and `ℹ fail 0` before the first edit.
- [ ] The omega research headings R1 to R4 resolve: `rg -c '^### R[1-4] ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints `4`.
- [ ] `record --run` is the only path to a `verified` row, confirmed at `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1037`.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` exits 0 with `fail 0` and a count at or above 93.
- [ ] `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK`.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Contract-enforced runner with one digest, one row kind and one stop rule.

### Key Components
- **`loop.cjs`**: Owns `parseLoop`, `checkPacket`, `contractDigests`, `runRunner`, `validateRecordOptions`, `getStatus` and the record path. It gains the `protected` line, the baseline row, the swap refusal and the cap.
- **`loop-verify-command.cjs`**: Decides whether a verify command could ever fail. `loop.cjs` calls it at check and at repair, so the rule has one home and one test file.
- **Cancellation of the old repair path**: today a repaired row's `new_cmd` becomes the executed verify [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:901]. It stops being a usable swap and becomes a way to keep a unit recoverable while the operator edits `loop.md`.

### Data Flow
`check` parses `protected` and refuses a missing file, an empty verify or an always-true verify. `rebind` writes the goal, loop and protected digests after approval. `next` runs the verify of the first ready mutating unit once when no baseline row exists and appends a `kind: "baseline"` row. A writer changes the tree and `record --run` runs the declared verify. The runner reads the unit's baseline, refuses `verified` when that baseline exited zero and the unit carries no skip, otherwise appends `verified` or `failed`. `getStatus` counts failed rows per unit before it decides `blocked`, so a unit at the cap reports `no_progress` and the record guard refuses further writes.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `deep-loop/scripts/loop.cjs` | Owns the contract digest, the record path and the stop values | Update | Node tests cover the protected digest, the swap refusal, the baseline and the cap |
| `deep-loop/scripts/loop-verify-command.cjs` | Does not exist | Create | Its test file proves every accepted and refused form |
| `deep-loop/references/loop-contract.md` | Declares the three contract parts | Update | `rg -n 'protected|baseline|failure cap'` prints each rule |
| `commands/deep/loop.md` and its assets | Route the mode and present its results | Update | Contract drift check prints `OK` and the mirrors are in sync |
| `deep-loop/feature-catalog` | Indexes every feature and guard | Update | The new entry is linked from the catalog table |
| `deep-loop/manual-testing-playbook` | Holds the single-prompt scenarios | Update | Package validator reports no violations |

Required inventories:
- Same-class producers of a pass: `rg -n 'status: .verified.|recordedStatus' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Every path that can append a verified row has to read the baseline.
- Consumers of the row contract: `rg -n 'goal_sha256|loop_sha256|\.contract\b' .skilled/skills/system-deep-loop .skilled/commands/deep`. Update the digest comparison, the rebind row, the contract doc and every test that builds a contract object.
- Consumers of a stop value: `rg -n 'no_progress|blocked|capped' .skilled/skills/system-deep-loop/deep-loop .skilled/commands/deep/assets`. Update the status doc, the stop values entry and the command close step.
- Matrix axes: loop shape (list, graph, rotation), item (mutating, read-only, repeat over areas), row state (no row, failed, repaired, verified), contract state (matching digest, changed loop, changed protected, missing protected), verify form (real, empty, whitespace, always-true), baseline state (missing, passed, failed, skipped).
- Algorithm invariant: a verified row exists only when a verify that can fail, that the approved contract pinned and that the unit's baseline did not already pass, returned exit zero to the runner.

One existing test changes on purpose. `a failed item stays recoverable through repaired until its verify passes` records `--new-cmd 'true'` and expects the repair to be accepted `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1259-1289`. Under REQ-003 that command is refused, so the test is rewritten with a command that can fail and its `true` case moves to the new refusal test. The plan records this because a deleted or weakened test is otherwise indistinguishable from a rule that fits.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the four research recommendations and the runner functions they cite, records the current suite count and captures the omega lines each rule rests on.

Implementation follows `tasks.md`. WP1 to WP4 change `loop.cjs` and are ordered, because each edits a different function and the later ones read the earlier rule. WP5 rewrites the docs, command assets, catalog entries and playbook scenarios after the runner behavior is settled.

Verification reruns the node suite, the contract drift check, the runtime mirror check and the playbook package validator, then closes the packet with a strict validation run.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Protected digests, the swap rule, the always-true detector, the baseline and the cap | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` |
| Unit | Command forms the detector accepts and refuses | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop-verify-command.test.cjs` |
| Regression | Every existing runner rule keeps its refusal message and exit code | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` |
| Contract | Command source, workflow asset and runtime mirrors agree | `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` and `sync-runtime-mirrors.cjs --check` |
| Scenario | The four new playbook scenarios parse and link | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` |
| Packet | This folder passes its own gates | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` |

Each rule lands with one happy path and one failure case. WP1 proves a matching protected file records and a changed one refuses. WP2 proves a real verify is accepted and a swap or an always-true form is refused. WP3 proves a failing baseline allows a verified record and a passing baseline refuses it. WP4 proves two failures stay `blocked` and the third stops the loop with `no_progress`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js and the deep-loop node suite | Internal | Available | No rule can be closed without its tests |
| Phase 012 runner guards | Internal | On this branch | The swap and baseline rules read `record --run` and `validateRecordOptions` |
| Contract drift and mirror checks | Internal | Available | Command and asset edits stay unverified |
| Playbook package validator | Internal | Available | The new scenarios stay unverified |

No new package dependency is planned. The detector uses `node:crypto` and string parsing only.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A valid loop is refused for a reason the new rules did not intend, or an existing runner rule changes its message or exit code.
- **Procedure**: Revert the `loop.cjs` and `loop-verify-command.cjs` edits in one commit, regenerate the runtime mirrors and rerun the node suite and the contract drift check. Keep the doc edits out of that revert only when they still describe the runner that remains.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 ──► WP2 ──► WP3 ──► WP4 ──► WP5 ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | WP1 |
| WP1 protected files | Setup | WP2 |
| WP2 verify swaps | WP1 | WP3 |
| WP3 baseline | WP2 | WP4 |
| WP4 failure cap | WP3 | WP5 |
| WP5 docs and command flow | WP1 to WP4 | Verification |
| Verification | WP5 | Phase handoff |
<!-- /ANCHOR:phase-deps -->
