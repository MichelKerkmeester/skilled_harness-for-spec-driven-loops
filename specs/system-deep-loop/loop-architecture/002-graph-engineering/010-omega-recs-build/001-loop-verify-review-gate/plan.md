---
title: "Implementation Plan: Phase 1: loop-verify-review-gate"
description: "This phase adds a second-executor review of every mutating verify to /deep:loop. The runner gains review-prompt, review and rebind --require-review, the workflow gains step_verify_review before the :auto pin and on every verify swap, and every rule lands with a node test."
trigger_phrases:
  - "loop verify review gate plan"
  - "verify review rebind require review plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: loop-verify-review-gate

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
| **Testing** | `node --test` over the deep-loop script tests, then the drift, mirror, playbook and strict spec checks |

### Overview
The runner gains one row kind, two subcommands and two `rebind` flags. `review-prompt` prints the rubric and the answer format, `review` parses the reviewer's own output into a `verify_review` row, `rebind --require-review` refuses a pin that no passing review of the current contract backs and `rebind --no-review` records an explicit operator opt-out on the pin row. The workflow calls them before the `:auto` pin and on every verify swap, and the loop still never launches an executor itself.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `ℹ tests 113` and `ℹ fail 0` before the first edit.
- [ ] The R5 detail resolves: `rg -n '^### R5 ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints one line.
- [ ] `step_auto_ready` still pins after `check` alone: `rg -n 'step_auto_ready' -A 2 .skilled/commands/deep/assets/deep-loop.yaml` prints the action line.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` exits 0 with `ℹ fail 0` and `ℹ tests` at or above 125.
- [ ] `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK` as a no-regression check for /deep:review and /deep:research. It compiles only those two commands and does not cover /deep:loop.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Runner-enforced review gate.

### Key Components
- **`loop.cjs` `review-prompt`**: Builds the prompt from `checkPacket` output. The answer format and the parser live in one file, so they cannot drift. `review-prompt` reads no state file. Like `check`, it runs `checkPacket` only, so it works on an edited, unpinned contract.
- **`loop.cjs` `review`**: New `parseVerifyReview(text, mutatingIds)` reads one `ITEM <id> independent=yes|no covers=yes|no fails_on_wrong=yes|no` line per mutating item and one `FLAW <id>: <text>` line per `no`. A missing item, an unknown id, a duplicate or an unreadable line makes the verdict `fail`. `runRunner` appends the row through the same `assertRegularStateFile`, `ensureTrailingNewline` and append path the rebind row uses [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1355-1366]. Like `rebind`, it skips the changed-contract and swap refusals [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1324-1339], because it reviews an edited contract before the pin, and it keeps the binding check.
- **`loop.cjs` `rebind --require-review`**: New `latestPassingReview(rows, digests)`. Every `rebind` row also stores `loop_shape_sha256`, the sha256 of the JSON checkPacket result with every item's `verify` removed. When an approved contract exists, the flag refuses with `verify review authorizes only a verify cell change; run rebind after operator approval` if the approved row's `loop_shape_sha256` is missing or differs from the current one, so a baseline skip, failure cap, evidence bar, item or after cell edited beside a verify swap needs the operator. The first pin has no approved contract and skips this check. A contract with no mutating item needs no review row. The flag is added to `parseRunnerArgs` for `rebind` only [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:667-675]. The shape covers every key checkPacket returns, so a later optional line counts only if its parser returns it there, set only when the line is present, as protectedFiles and baselineSkips are today.
- **`loop.cjs` `rebind --no-review`**: Appends the same pin row as plain `rebind` plus `review_opt_out: true`, so an operator opt-out is in the state log. It is added to `parseRunnerArgs` for `rebind` only and refused with exit 2 beside `--require-review`.
- **`isWorkRow(row)`**: Returns true only for a row with no `kind`. It replaces the six enumerated filters at `loop.cjs:858`, `867`, `892`, `911`, `985-986` and `1209`. This phase owns the base helper. Sibling 002 later adds one not-superseded check inside it, which reads the superseded mark its readState sets on each row. It keeps the one-argument isWorkRow(row) signature and the six call sites this phase writes.
- **The review row stores its digests under `reviewed`, never `contract`**: the runner treats the last row that carries `contract` as the approved contract [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1325-1330], so a review row with `contract` would approve an unpinned edit.
- **`deep-loop.yaml` `step_verify_review`**: Resolves the reviewer from `--review-executor` and `--review-model`, runs `review-prompt`, dispatches the reviewer read-only through the matching `system-cli-orchestration` cli mode, saves its full answer under the packet's `scratch/` folder and runs `review --output`. With neither `--review-executor` nor `--no-review`, or a dispatch that fails or times out, it runs `review --unavailable --reason`. With no mutating item it dispatches nothing and writes no row. With `--no-review` it dispatches nothing, writes no row and the pin is `rebind --no-review`.
- **`deep-loop.yaml` `step_resume_check`**: Gains a fourth condition, that `loop-state.jsonl` holds a row carrying `contract`. A state file that holds only `verify_review` rows is not a resume, so the run goes to `step_check_contract` on the existing `loop.md` and the review and the pin run again.

### Data Flow
A rerun counts as a resume only when `loop-state.jsonl` holds a row carrying `contract`, so a rerun after a failed or unavailable review goes back through `check`, the review and the pin. A new loop is drafted and `check` exits 0. `step_verify_review` prints the prompt, the second executor answers and `review` appends a `verify_review` row whose `reviewed` digests are the current contract. In `:auto`, `step_auto_ready` proceeds only on `verdict: pass`, and `rebind --require-review` compares that row with the current digests before it writes the pin. In `:confirm`, the verdict joins the approval display and plain `rebind` pins after approval. In `:auto` with `--no-review` no review runs, the pin is `rebind --no-review` and a verify swap stops with `verify change needs approval`. Mid-run, a wrong bar leads the agent to edit the verify cell, which makes every runner command refuse the changed contract. `gate_rebind_approval` runs `check`, then `step_verify_review` again. In `:auto` a pass leads to `rebind --require-review`, the repaired record and `record --run`. A fail or unavailable verdict stops with `verify change needs approval`.

Code comments in the changed files carry no task ids, finding ids or spec paths. They state the reason a rule exists.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `deep-loop/scripts/loop.cjs` | Owns the contract digest, the rows and the pin | Update | Node tests cover `review`, `review-prompt`, `--require-review` and `isWorkRow` |
| `commands/deep/assets/deep-loop.yaml` | Owns when the pin and rebind run | Update | Workflow text test in `loop.test.cjs` |
| `commands/deep/loop.md` and `deep-loop-presentation.txt` | Route the mode and present results | Update | `rg -n 'review-executor|no-review' .skilled/commands/deep/loop.md` prints the hint and the start rule, `rg -n 'Verify Review' .skilled/commands/deep/assets/deep-loop-presentation.txt` prints both headings and the mirror check prints PASS |
| `deep-loop/references/loop-contract.md` | Declares row kinds, commands and refusals | Update | `rg -n 'verify_review'` prints the kind row and the command section |
| `deep-loop/feature-catalog` | Indexes every command and guard | Update | Both new entries are linked from `feature-catalog.md` |
| `deep-loop/manual-testing-playbook` | Holds the scenarios | Update | Package validator reports no violations |
| `runtime/lib/deep-loop/executor-config.ts` | Lists executor kinds | Not a consumer | The runner keeps its own literal kind list, as `dispatch-iteration.cjs` does before it loads TypeScript |

Required inventories:
- Same-class producers of a pin: `rg -n "kind: 'rebind'|command === 'rebind'" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Every path that writes a contract row is either `rebind` or a record, and only `rebind` gains the flag.
- Consumers of row kinds: `rg -n "row.kind|\.kind ===|\.kind !==" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Every filter moves to `isWorkRow`, and the two rebind boundaries at `loop.cjs:646` and `loop.cjs:830` stay as they are.
- Consumers of the approved contract: `rg -n "row.contract" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. The review row must not match.
- Matrix axes: mode (`:auto`, `:confirm`), trigger (new contract, verify swap, resume, rerun after a failed review), reviewer (named, missing, failed dispatch, `native`, no-review opt-out), answer (all yes, one no, missing item, unknown item, duplicate, empty), digest (matches, older `loop.md`, changed goal, changed protected file, changed loop shape beside a verify swap), mutating items (none, one or more).
- Algorithm invariant: an `:auto` pin of a contract with a mutating item exists only after a `verify_review` row with `verdict: pass` whose `reviewed` digests equal the digests that pin writes, or the pin row carries `review_opt_out: true` from an explicit `--no-review`.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the suite count, the six filter lines and the current pin path.

Implementation follows `tasks.md` in five work packages. WP1 adds `isWorkRow` with no behavior change. WP2 adds `review-prompt` and `review`. WP3 adds `rebind --require-review`. WP4 changes the workflow, the command doc and assets, the contract doc, the catalog and the playbook after the runner behavior is settled. WP5 adds the `--no-review` opt-out of REQ-009 to `rebind` and to the workflow.

This phase depends on no other phase. Phases 002 and 010 start once it is built, and 012 starts after every other phase. The parent spec `../spec.md` holds the full build order.

Verification reruns the node suite, the contract drift check as a no-regression check for /deep:review and /deep:research, the mirror check and the playbook validator, then validates this packet strictly.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Verdict parsing, the native refusal, the rebind gate and the prompt round trip | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` |
| Regression | A review row leaves `status`, `next` and the failure count unchanged, and every existing refusal keeps its message and exit code | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` |
| Contract | Runtime mirrors agree, and /deep:review and /deep:research show no drift. The drift checker compiles only those two commands and does not cover /deep:loop | `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` |
| Scenario | The new and changed playbook scenarios parse and link | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` |
| Manual | One live `:auto` run with `--review-executor=cli-codex` on a fixture whose mutating item has the evidence bar `out.txt lists the three input words in sorted order` and the verify `test -f out.txt`, which should fail the third question | The playbook scenario `command-flow/auto-verify-review-gate.md` |
| Packet | This folder passes its own gates | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/001-loop-verify-review-gate --strict` |

Twelve tests are added, each failing for one reason no current test catches: an all-yes answer records `pass` with current digests, one `no` records `fail` with its flaw, a missing, unknown, duplicate or echoed-template item and an empty answer each record `fail`, `--executor native` is refused with no row, `rebind --require-review` refuses with no review and with a stale review, refuses a changed protected file under an approved contract and accepts a current pass, `rebind --require-review` refuses a baseline-skip edit under an approved contract even with a passing review, `rebind --require-review` accepts a contract with no mutating item without a review row, a kinded row that carries `item` and `status` leaves status unchanged, the printed prompt round-trips through the parser and the workflow text names the new step and the pin flag. rebind --no-review writes review_opt_out on the pin row and rebind --no-review --require-review exits 2.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js and the deep-loop node suite | Internal | Green, 113 of 113 at HEAD | No rule closes without its test |
| R1 to R4 in `loop.cjs` | Internal | Built | The gate compares the same digests R1 pins |
| `system-cli-orchestration` cli modes | Internal | Available | The review records `unavailable` and `:auto` stops |
| Contract drift, mirror and playbook checks | Internal | Available | Command and doc edits stay unverified |

No new package is planned. The parser uses string handling and `node:crypto` for `output_sha256`.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A valid `:auto` loop with a passing review is refused. An existing refusal changes its message or exit code. `status` changes for a log that holds a review row.
- **Procedure**: Revert the phase commit for `loop.cjs`, `loop.test.cjs` and `deep-loop.yaml`, rerun the node suite and the drift check. Old logs need nothing, because a `verify_review` row is additive and `rebind` without the flag is unchanged. Keep the doc edits out of the revert only when they still describe the runner that remains.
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
| WP1 `isWorkRow` | Setup | WP2, and sibling 002 which extends the helper |
| WP2 `review-prompt` and `review` | WP1 | WP3 |
| WP3 `rebind --require-review` | WP2 | WP4, WP5 |
| WP4 workflow and docs | WP1 to WP3 | WP5, and sibling 002's `deep-loop.yaml` edits |
| WP5 `--no-review` opt-out (REQ-009) | WP3, and T013 in WP4 for its workflow branch | Verification |
| Verification | WP5 | Phases 002 and 010, which start once this phase is built (full order in `../spec.md`) |
<!-- /ANCHOR:phase-deps -->

---
