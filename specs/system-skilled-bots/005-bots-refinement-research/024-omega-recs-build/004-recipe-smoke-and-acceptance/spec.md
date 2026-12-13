---
title: "Feature Specification: Phase 4: recipe-smoke-and-acceptance"
description: "The recipe gate fills and checks every shipped recipe but never runs one, so a recipe that parses can still fail its first real run. This phase runs each recipe once through the codex stub with the network off, and adds an optional per-bot acceptance stub that runs only when the operator asks."
trigger_phrases:
  - "recipe smoke and acceptance"
  - "phase 4 recipe smoke and acceptance"
  - "recipe smoke run codex stub"
  - "bot acceptance stub"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: recipe-smoke-and-acceptance

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 12 |
| **Predecessor** | 003-memory-proposal-sightings |
| **Successor** | 005-seatbelt-nesting-spike |
| **Handoff Criteria** | Every recipe folder runs once through the codex stub with the network off and ends `completed` with a run record, and `bots run <id> --acceptance --yes` runs a bot's acceptance stub once and prints `ACCEPTANCE: PASS` or `ACCEPTANCE: FAIL`, all against fakes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Omega recommendations build. It builds Omega research ranks 12 and 13 (research sections 2.12 and 2.13, adoption phase 3, "authoring tests"). Rank 12 is effort M and risk Low. Rank 13 is effort M and risk Medium, because a live acceptance run can bill.

**Scope Boundary**: A test-only recipe smoke run, and an acceptance stub that runs once on request through `bots run`. No schedule, drain, chain or checker ever runs a stub.

**Dependencies**:
- None inside this packet. The phase starts at once.
- The codex stub at `runtime/tests/fixtures/stub-executor/codex-stub.cjs`, already shipped.
- 012-regression-fixture-candidates waits on this phase (research rank 17 is gated on rank 13).

**Deliverables**:
- `runtime/tests/recipe-smoke.vitest.ts`, one smoke run per recipe folder with the network off
- An optional `bots/<id>/acceptance.json` stub, its parser in `runtime/lib/acceptance.ts`, and its shape check in `scripts/bot-check.cjs`
- `bots run <id> --acceptance [--yes]`, which names the run's cost and runs the stub once
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The recipe gate fills every shipped recipe with its samples and runs the definition checker on the result, and it never runs a recipe (`runtime/tests/recipe-gate.vitest.ts:4-7`, `:86`). A recipe whose definition parses can still be refused at run time by a missing secret, a skill reference that does not resolve, a precheck that fails or a worktree that will not start, and today the operator finds that on the first fire. Separately, an author has no way to state what a bot's run should produce and check it once. The template only suggests a commented `postcheck` (`assets/bot-template.txt:60-61`), and the create mode cannot run anything (`skilled-bot-creation/SKILL.md:4`, `:68`).

### Purpose
Every shipped recipe is run once through the codex stub with the network denied, and an author can keep an optional acceptance stub beside `BOT.md` that `bots run <id> --acceptance` runs once, only when asked, with its cost named first.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Read at HEAD `3dde91c9091`, from the worktree root, with `B=.skilled/skills/system-skilled-bots`.
```text
$ rg -n 'runBot|STUB_DIR|stub-executor' $B/runtime/tests/recipe-gate.vitest.ts; echo "exit $?"
exit 1
$ grep -h '^runtime:' $B/assets/recipes/*/bot.txt | sort | uniq -c
   7 runtime: {kind: cli-codex}
$ find $B/assets/recipes -name 'acceptance*' | wc -l
       0
```
The recipe gate never reaches the runner or the stub. All seven shipped recipes declare `cli-codex`, so the codex stub covers every one. No acceptance stub exists anywhere.

### Evidence at HEAD

| Claim | Evidence |
|-------|----------|
| The gate fills and checks, and never runs | `runtime/tests/recipe-gate.vitest.ts:4-7` (header), `:86` (fill and check case) |
| The gate hard-codes seven recipe names | `runtime/tests/recipe-gate.vitest.ts:28` (`SHIPPED`) |
| The gate already knows which recipes start a deep-loop workflow | `runtime/tests/recipe-gate.vitest.ts:38` (`SPEC_FOLDER_WORKFLOW`) |
| The stub seam exists: stub folder first on `PATH` | `runtime/tests/runner-support.ts:26`, `:57` |
| A run can be driven in its own process | `runtime/tests/fixtures/run-bot-child.ts:14-16` |
| Worktree runs in tests take a temp base | `runtime/tests/apps.vitest.ts:94` (`SPECKIT_WORKTREE_BASE`) |
| Two recipes pin a skill by reference, one names a secret | `assets/recipes/commit-reviewer/bot.txt:9-10`, `assets/recipes/review-then-fix/bot.txt:9` |
| A manual run carries no prompt today | `runtime/lib/runner.ts:209` (`{ kind: 'manual' }`) |
| Only a queued prompt reaches the child and the secret-literal scan | `runtime/lib/runner.ts:1991-1992`, `:2134` |
| The CLI refuses an option it does not know | `.skilled/bin/bots.cjs:888` (`unknown option`), option sets at `:303` and `:408` |
| The run verb builds its request here | `.skilled/bin/bots.cjs:4909-4931` |
| The billing basis of a kind is already computed | `runtime/lib/run-cost.ts:447` (`billingBasis`) |
| The checker loads runtime modules through one tsx namespace | `scripts/bot-check.cjs:135-160` |
| The checker test pins the exact fixture folder set | `runtime/tests/bot-check.vitest.ts:167-168` |
| The usage text has a golden | `runtime/tests/fixtures/golden/cli-plain-output.txt:58`, `:278` |
| Network deny worked once before on this host | `specs/system-skilled-bots/001-headless-bots-first-build/006-launchd-installer/scratch/network-denied.txt` (REPORTED, an earlier macOS) |

### Omega Reference
Research `023-omega-research/research/research.md` sections 2.12 and 2.13 (REPORTED there). Omega's `hub/README.md:28` runs static rules R1 to R13, then R14, a keyless test under sign-in and network guards, then R15, a recorded-demo compare. Omega's `packages/cli/src/init-command.ts:166-172` generates a smoke eval from the brief, and `:233-250` writes `omega.eval.json` beside the agent spec. Bots takes the R14 idea (one keyless run under a network guard) and the per-agent eval file idea. It leaves out R15, because agent output is not deterministic.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `runtime/tests/recipe-smoke.vitest.ts`. It reads the recipe folders from disk, fills each with its samples in a temp bot world, and runs each once as a manual run through the codex stub, inside a run child whose network is denied.
- Probe the network-off mode before the smoke and print the mode used: `sandbox-exec` on macOS, `unshare -rn` on Linux, else a Node preload guard on the run child, labelled weaker.
- Treat a recipe whose body starts a `/deep:*` workflow as admission-only: record written, posture admitted, workflow line delivered, no claim about its output.
- Add an optional `bots/<id>/acceptance.json` with a strict shape, parsed by a new `runtime/lib/acceptance.ts` and checked, never run, by `scripts/bot-check.cjs`.
- Add `bots run <id> --acceptance [--yes]`. Without `--yes` it prints the cost line and stops. With `--yes` it runs the bot once as a manual run carrying the stub's prompt, then compares the outcome with the stub's expectation.

### Out of Scope
- Comparing a recipe's output with a recorded demo (Omega R15) - agent output is not deterministic.
- Running a stub from `/doctor:bots`, a schedule, the drain or a chain - rank 13 is on request only, and `/doctor:bots` stays read-only.
- Writing or running a stub from the create mode - the mode grants no Bash (`skilled-bot-creation/SKILL.md:4`). It may write `acceptance.json` and must say `bots run <id> --acceptance` runs it.
- Editing `recipe-gate.vitest.ts` - 010/012 in the deep-loop track edits that file's `SHIPPED` list, so the smoke lives in its own file.
- A product stub executor, so `--acceptance` without a real executor - the stub stays a test fixture. Tests reach the acceptance path through the stub on `PATH`.
- Approving `acceptance.json` bytes or scanning its prompt for injection rules - an acceptance run is a manual run the operator types, which already approves what it runs.

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$B/runtime/tests/recipe-smoke.vitest.ts` | Create | Network-off probe, one stub run per recipe folder, the deep-loop rule, the secret-leak check |
| `$B/runtime/tests/fixtures/network-off/deny-net.cjs` | Create | The fallback Node preload guard that refuses every socket that is not loopback |
| `$B/runtime/lib/acceptance.ts` | Create | Read and validate `acceptance.json`, compare an outcome with its expectation |
| `$B/runtime/lib/runner.ts` | Modify | An optional `prompt` on the manual request, fed in at the queued-prompt seam at `:1991` |
| `.skilled/bin/bots.cjs` | Modify | `--acceptance` and `--yes` on `run`, the cost line, the verdict line, the usage text |
| `$B/runtime/tests/fixtures/golden/cli-plain-output.txt` | Modify | The run usage line gains the two options |
| `$B/scripts/bot-check.cjs` | Modify | Load `acceptance`, print `PASS: acceptance` or `FAIL: acceptance-invalid` |
| `$B/scripts/fixtures/acceptance-invalid/` | Create | One defect fixture: a stub with an unknown key |
| `$B/runtime/tests/bot-check.vitest.ts` | Modify | Register the new defect fixture |
| `$B/runtime/tests/acceptance.vitest.ts` | Create | Parser, CLI preview, run, verdict, refusals, never-automatic guard |
| `$B/skilled-bot-creation/references/bot-definition.md` | Modify | The `acceptance.json` shape and who runs it |
| `$B/USER-GUIDE.md` | Modify | The acceptance run and its cost line |
| `$B/runtime/tests/README.md` | Modify | Rows for the two new test files |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Each folder under `assets/recipes/` that holds `bot.txt` and `recipe.json`, read from disk and never from a hard-coded list, is filled with its samples in a temp bot world and run once as a manual run through the codex stub. Each run ends `completed`, its run record exists at `recordPath` with `posture.executorKind` `cli-codex`, and a stub receipt exists for its run id. |
| REQ-002 | Every smoke run happens in a run child under a network-off mode. Before the runs, a probe in that same mode fails to connect to a listener the test opens on 127.0.0.1, and the same connect without the mode succeeds. The test prints `network-off: <mode>`. It never skips: when no stronger mode passes its probe it uses the Node preload guard and prints `network-off: node-guard (node children only)`. |
| REQ-003 | A recipe whose filled body matches the gate's deep-loop pattern (`.skilled/commands/deep/` or `/deep:review`, `/deep:research`, `/deep:loop`) is smoked for admission only: the record is written, the posture is admitted, and the stub receipt's prompt holds the workflow line. No assertion is made on its answer. |
| REQ-004 | The fake `github-token` value the smoke stores for `commit-reviewer` appears in no file under the state root's run folders, in no run record and in no line the smoke or the CLI prints. |
| REQ-005 | `bots run <id> --acceptance` with no `--yes` prints one cost line naming the executor kind and its billing basis from `billingBasis` (`subscription`, `metered` or `unknown`), prints `REFUSED: acceptance-needs-yes`, exits 2 and starts no executor (stub receipt count 0). |
| REQ-006 | `bots run <id> --acceptance --yes` runs the bot once as a manual run whose prompt carries the stub's `prompt`. When the outcome kind equals `expect.outcome` and the answer holds every `expect.answerContains` string, it prints `ACCEPTANCE: PASS <id>` and exits 0. Otherwise it prints `ACCEPTANCE: FAIL <id>: <cause>` naming the expected and observed values and exits 1. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | A missing stub is refused `acceptance-missing` and an invalid one `acceptance-invalid: <detail>` (not JSON, an unknown key, an `expect.outcome` outside `completed`, `awaiting-decision` and `refused`, a `prompt` over 4096 bytes), each with exit 2 and no executor started. The checker prints `FAIL: acceptance-invalid: bots/<id>/acceptance.json: <detail>` for the same file and `PASS: acceptance: bots/<id>/acceptance.json` for a valid one, and never starts an executor. |
| REQ-008 | A stub is never run automatically. For a bot with an `acceptance.json` whose prompt holds a marker line, a scheduled run, a drained queued request and a checker pass each leave no stub receipt holding the marker. Only the on-request run does. |
| REQ-009 | `skilled-bot-creation/references/bot-definition.md` and `USER-GUIDE.md` describe the `acceptance.json` keys, the `--acceptance` and `--yes` options and the cost line, and say the create mode may write the file and never runs it. `runtime/tests/README.md` has one row for each new test file. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd $B/runtime && npx vitest run tests/recipe-smoke.vitest.ts)` prints 0 failed, with one passing case per recipe folder, matching the research's phase 3 exit ("every shipped recipe runs once through the stub with the network denied").
- **SC-002**: `(cd $B/runtime && npx vitest run tests/acceptance.vitest.ts)` prints 0 failed, with a PASS verdict, a FAIL verdict and a no-`--yes` preview each pinned.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `sandbox-exec` network deny on macOS 27 (research open question 5) | Without it the strongest mode is gone on the dev Mac | The builder runs the loopback probe first (T002). The fallback chain is `unshare -rn`, then the Node preload guard, and the printed mode says which ran |
| Dependency | 010/012 in the deep-loop track adds a `deep-loop-sweep` recipe and edits `recipe-gate.vitest.ts` (research open question 7) | A new recipe could break the smoke on merge | The smoke reads the folder, so the new recipe is smoked with no edit. Its `/deep:` body falls under REQ-003. This phase never edits `recipe-gate.vitest.ts` |
| Risk | Sibling phases edit `runner.ts`, `bots.cjs`, the usage golden and `tests/README.md` | Med | Each edit here is additive and small. `plan.md` names the seams and the merge order |
| Risk | A live acceptance run bills | Med | The run needs `--yes`, the cost line comes first, and tests use only the stub on `PATH` |
| Risk | The Node guard only covers Node processes | Low | It is labelled weaker in the output. The codex stub and the run child are Node, so the smoke itself stays covered |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `tests/recipe-smoke.vitest.ts` finishes under 120 s on the dev Mac with seven recipes, measured by vitest's own duration line.
- **NFR-P02**: An acceptance run adds under 50 ms to a manual run before dispatch, the stub read and validation, measured over 20 runs against the stub.

### Security
- **NFR-S01**: No secret value, stored or fake, is written to a run record, a log line or CLI output by the smoke or the acceptance path. A stub prompt that holds a stored secret's literal is refused `body-secret` by the existing scan at `runner.ts:1993-1996`, because the prompt joins that scan.
- **NFR-S02**: No test reaches a real host, a paid API, a real credential or a real message. Every executor is the stub on `PATH`, and every network check targets a listener on 127.0.0.1.
- **NFR-S03**: No executor command line gains a bypass or skip-permission flag.

### Reliability
- **NFR-R01**: The smoke is order independent: each recipe gets its own temp world, state root and `HOME`, and a failure names the recipe.
- **NFR-R02**: Ten repeated runs of the smoke file give the same result, with no flake.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an `acceptance.json` of `{}` is refused `acceptance-invalid: expect is required`, and a stub with no `prompt` runs a plain manual run.
- Maximum input: a `prompt` of 4097 bytes is refused `acceptance-invalid: prompt over 4096 bytes` before any dispatch.
- Failure path: a stub expecting `completed` against a run the stub parks with `STUB:decide=...` prints `ACCEPTANCE: FAIL <id>: expected completed, got awaiting-decision` and exits 1.
- A recipe whose trigger kind refuses a manual run: the smoke drives it as a queued request with a sample prompt instead, and records why in the test name.
- A recipe that pins `sk-code/sk-code-review` by reference: the temp Skilled tree gets a small fake file at that reference path, so the reference resolves without the real skill.
- A worktree recipe (`clickup-code-review`, `review-then-fix`, `scheduled-deep-review`): the world sets `SPECKIT_WORKTREE_BASE` to a temp folder, as `apps.vitest.ts:94` does.
- A recipe with a precheck (`artifact-hand-off`): the sample artifact path is written into the temp checkout first, so the precheck passes.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 13/25 | 13 files, about 450 LOC, most in two new test files |
| Risk | 10/25 | A new CLI option and a manual-request field. No auth change. A live run bills only with `--yes` |
| Research | 8/20 | The network-off probe on macOS 27 and the per-recipe run requirements |
| **Total** | **31/70** | **Level 2** (recommend-level: 48/100, Level 2) |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does `sandbox-exec` still deny network on this macOS (research open question 5)? Not settled in planning. T002 answers it with the loopback probe, and the fallback chain keeps the smoke running either way.
- Will 010/012's recipe-gate edit keep the bots suite green (research open question 7)? The seam is `recipe-gate.vitest.ts:28` (`SHIPPED`), the count in the case title at `:78`, a new `assets/recipes/deep-loop-sweep/` folder and the recipe count in `runtime/tests/README.md:137`. This phase edits none of the first three, adds rows near the fourth, and smokes the new folder with no edit. The coordinator runs the bots suite after both merge.
- Should the run record mark an acceptance run? Decision: no. It records `source: manual` like any typed run, and the verdict lives in the CLI output only.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Research**: See `../../023-omega-research/research/research.md` sections 2.12, 2.13, 4 and 5
