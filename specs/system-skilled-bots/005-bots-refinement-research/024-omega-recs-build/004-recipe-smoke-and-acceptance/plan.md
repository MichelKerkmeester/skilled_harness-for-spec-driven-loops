---
title: "Implementation Plan: Phase 4: recipe-smoke-and-acceptance"
description: "A test-only smoke run of every recipe through the codex stub with the network off, and an optional per-bot acceptance stub that bots run executes once on request after naming its cost."
trigger_phrases:
  - "recipe smoke and acceptance plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: recipe-smoke-and-acceptance

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, the CommonJS CLI `.skilled/bin/bots.cjs` and checker `scripts/bot-check.cjs` |
| **Framework** | The runner's manual request, the run verb, the checker's tsx module loader |
| **Storage** | One optional `bots/<id>/acceptance.json` per bot in the operator's repository. Nothing new under the state root |
| **Testing** | vitest with the codex stub first on `PATH`, temp bot worlds, a loopback listener for the network probe |

### Overview
The smoke reuses the stub harness: `botWorld` puts the codex stub first on `PATH` (`runtime/tests/runner-support.ts:57`), and `fixtures/run-bot-child.ts` runs one bot in its own process. The smoke fills each recipe folder into a fresh world and starts that child under the strongest network-off mode the probe admits. The acceptance stub is a small JSON file read by a new `lib/acceptance.ts`. The run verb hands its prompt to the runner through an optional `prompt` on the manual request, at the same seam a queued prompt uses (`runtime/lib/runner.ts:1991`), then compares the outcome.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The build runs in this phase's own worktree, `*-r024-004`, branched off `worktrees/679-bots-claude-code-dark-match`
- [x] The baseline vitest count and typecheck exit are in `goal.md` section 4
- [x] The network-off probe result (T002) is in `goal.md` section 4

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met
- [x] `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts tests/recipe-gate.vitest.ts)` prints 0 failed
- [x] `npm --prefix $R run typecheck` exits 0
- [x] The full suite is left to the coordinator's merge gate
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A test harness over the real runner, plus one on-request CLI path.

### Key Components
- **`recipe-smoke.vitest.ts`**: Lists recipe folders, fills each with `scripts/recipe-instantiate.cjs <name> <checkout> --samples`, approves the world, then runs the bot in `run-bot-child.ts` wrapped by the network-off mode. Fails today without it: no test ever runs a recipe.
- **Network-off mode**: `sandbox-exec -p '(version 1)(allow default)(deny network-outbound (remote ip))'` on macOS, `unshare -rn` on Linux, else `node --require fixtures/network-off/deny-net.cjs`. A probe picks the first mode that refuses a connect to a 127.0.0.1 listener the test owns.
- **`lib/acceptance.ts`**: `readAcceptance(botDir)` returns the parsed stub or a named refusal. `judgeAcceptance(stub, outcome)` returns pass or a cause. Fails today without it: no per-bot expected outcome exists.
- **Manual `prompt`**: `RunRequest`'s manual arm gains `prompt?: string`. The line at `runner.ts:1991` accepts it, so the prompt joins the secret-literal scan and the child prompt with no second path.
- **Run verb**: `--acceptance` and `--yes` join `FLAG_OPTIONS` (`bots.cjs:303`). The run branch (`bots.cjs:4909`) reads the stub, prints the cost line from `billingBasis` (`run-cost.ts:447`), stops without `--yes`, else runs and prints the verdict.
- **Checker**: `bot-check.cjs` loads `acceptance` with the other modules (`:141-158`) and checks a stub's shape when the file exists. It runs nothing.

### Data Flow
Smoke: recipe folder to fill to temp world to approve to sandboxed run child to runner to codex stub to run record and stub receipt to assertions. Acceptance: `acceptance.json` to `readAcceptance` to cost line to `--yes` gate to `runBot` with the manual prompt to outcome to `judgeAcceptance` to verdict line and exit code.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding. The table lists the surfaces that read what it changes, and the shared files where in-flight siblings also edit.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runtime/lib/runner.ts` `RunRequest` and `:1991` | Only a queued prompt reaches the child | update: optional manual `prompt` | `rg -n "kind: 'manual'" $L/runner.ts` shows the new field, and the acceptance run case passes |
| Other `RunRequest` producers (`request-drain.ts`, `answer.ts`, `chain.ts`, `bots.cjs`) | Build queued, resume and manual requests | unchanged: the field is optional | `rg -n "kind: 'manual'" $L $B` lists no site that now fails typecheck |
| `.skilled/bin/bots.cjs` usage and run branch | The usage golden pins the run line | update, and update the golden | `(cd $R && npx vitest run tests/cli-golden-output.vitest.ts)` prints 0 failed |
| `scripts/bot-check.cjs` | Checks every bot folder | update: one optional file check | `(cd $R && npx vitest run tests/bot-check.vitest.ts)` prints 0 failed |
| `runtime/tests/recipe-gate.vitest.ts` | Fills and checks recipes | unchanged, so 010/012 keeps sole ownership of its `SHIPPED` list | `git diff --stat` does not list it |
| Status, list and show | Read run records | not a consumer: an acceptance run is a manual run | No change |

### Seams with in-flight siblings

Sibling specs in this packet are still scaffolds at HEAD, so the touch list below is INFERRED from each sibling's research rank and build home.

| Shared file | This phase | Siblings that likely touch it | Merge note |
|-------------|------------|-------------------------------|------------|
| `runtime/lib/runner.ts` | `RunRequest` manual arm (`:209`) and `:1991` | 003 memory sightings (near `:584-591`), 006 tool-result scan (post-run, near `:2306`), 008 end-time prompt line and output ceiling (prompt build near `:2134`) | Additive. The rebase conflict risk is at `:2134` with 008, since both shape the child prompt. Keep the change to the one `requestPrompt` line |
| `.skilled/bin/bots.cjs` | `FLAG_OPTIONS`, `USAGE` run line, run branch | 001 pull request wording, 007 withdrawn line, 009 readiness report | Additive. Options lists conflict textually only |
| `fixtures/golden/cli-plain-output.txt` | Two run usage lines | Any sibling that changes the usage text | Regenerate after rebase, never hand-merge |
| `scripts/bot-check.cjs`, `tests/bot-check.vitest.ts` | One module in the loader, one defect fixture | 009 readiness report may reuse the checker | The fixture set assertion at `bot-check.vitest.ts:168` needs both new names after both merge |
| `runtime/tests/README.md`, `USER-GUIDE.md` | New rows and one section | Nearly every sibling. 010/012 changes the recipe count at `runtime/tests/README.md:137` | Append rows. Leave the recipe count line to 010/012 |
| `recipe-gate.vitest.ts`, `assets/recipes/` | Read only | 010/012 (deep-loop track, worktree 726) adds `deep-loop-sweep` and edits `SHIPPED` | The smoke reads the folder, so no edit is needed here after their merge |
| `sandbox-exec` probe knowledge | The network-off probe | 005 seatbelt nesting spike probes seatbelt per executor kind | Record T002's result in `goal.md` so 005 can read it |

012-regression-fixture-candidates is gated on this phase and starts after it merges.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baselines and runs the network-off probe. Implementation adds the smoke, the acceptance parser, the manual prompt, the run options and the checker rule. Verification runs the targeted files, typecheck, the leak and bypass greps, and the docs checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `USER-GUIDE.md` | 024/001, 024/003, 024/006, 024/007, 024/008, 024/009, 024/010, 024/011, 024/012 |
| `bot-definition.md` | 024/008 |
| `bots.cjs` | 024/003, 024/007, 024/009, 024/010, 024/012 |
| `cli-plain-output.txt` | 024/009, 024/012 |
| `runner.ts` | 024/003, 024/005, 024/006, 024/007, 024/008, 024/010 |
| `runtime/tests/README.md` | 024/002, 024/011 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `readAcceptance` refusals, `judgeAcceptance` pass and each fail cause | vitest |
| Integration | One stub run per recipe folder under the network-off mode, the deep-loop admission rule, the fake-secret leak scan | vitest, the codex stub, `run-bot-child.ts` |
| CLI | `bots run --acceptance` preview, pass, fail, missing and invalid, through `runCli` against a `botWorld` | vitest, `runner-support.ts:127` |
| Guard | A scheduled run, a drained request and a checker pass never deliver the stub's marker | vitest and stub receipts |
| Golden | The run usage lines | `tests/cli-golden-output.vitest.ts` |

Each new case must fail on HEAD before the change. The smoke and acceptance files do not exist there, the CLI refuses `--acceptance` as `unknown option` (`bots.cjs:888`), and the checker has no acceptance rule.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The codex stub and `run-bot-child.ts` | Internal | Green | None, both ship at HEAD |
| `sandbox-exec` network deny | External, macOS | Yellow, unprobed on macOS 27 | The smoke falls back to `unshare -rn` or the Node guard and says so |
| `unshare -rn` | External, Linux | Yellow, unprivileged user namespaces may be off | The Node guard covers it |
| 010/012 recipe-gate edit | Cross-track | Draft in worktree 726 | No block. The coordinator reruns the bots suite after both merge |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A run without `--acceptance` changes behavior, the usage golden drifts in a way not covered here, or the smoke flakes on the coordinator's gate.
- **Procedure**: Revert the phase's merge commit with `git revert -m 1 <sha>`. The smoke and acceptance test files go with it. An `acceptance.json` an operator already wrote is ignored again, because nothing else reads it.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing, the phase starts at once | Implementation |
| Implementation | The baselines and the probe result | Verification |
| Verification | Implementation | 012-regression-fixture-candidates |
<!-- /ANCHOR:phase-deps -->

---

## AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own worktree, `*-r024-004`, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm no task needs a paid API, a real credential, a real message or a real host. Each external surface is the stub on `PATH` or a 127.0.0.1 listener.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change. Note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-SAFE | Never add a bypass or skip-permission flag to any executor command |
| TASK-SUITE | Run targeted test files and typecheck. The full suite is the coordinator's merge gate |

### Blocked Task Protocol
A task that cannot finish against fakes is marked `[B]` with its cause in `goal.md` section 4. Its fake-backed part is finished, and the phase reports the block instead of working around it.
