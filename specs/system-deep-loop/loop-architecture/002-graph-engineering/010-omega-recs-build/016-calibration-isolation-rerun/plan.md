---
title: "Implementation Plan: Calibration Isolation and Rerun"
description: "This phase moves the sealed key tree out of the subject's checkout for the duration of each run, fixes the Vibe and Pi benchmark legs so headless runs can complete, reruns the nine DeepSeek Flash calibration cells strictly one at a time under the packet's evidence folder, and points phase 010's T004 and T032 evidence at that new round."
trigger_phrases:
  - "calibration isolation rerun plan"
  - "keys out of subject reach plan"
  - "vibe auto-approve leg plan"
  - "pi json progress leg plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Calibration Isolation and Rerun

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS for the behavior benchmark runner and tests, Markdown for the benchmark docs and evidence index (the retired OpenScale slot wrapper was Bash and was removed by the merged-main retirement) |
| **Framework** | Node's built-in assertion script for the runner suite and `node:test` for the other benchmark suites, plus the existing runtime vitest suite |
| **Storage** | Result JSON, transcripts and the evidence index under `016-calibration-isolation-rerun/evidence/`; the committed key tree restored at rest |
| **Testing** | The behavior-benchmark node suites, runtime vitest, contract and documentation drift checks, strict validation on 016 and 010, and the nine live cells |

### Overview
The runner stages the sealed `outcome-keys/` tree out of the checkout into a runner-private temporary vault before spawning a subject and restores it after scoring, so the workspace and fixture copy hold no key material during a run while the leak guard stays unchanged. The Vibe leg gains `--auto-approve` and `AI_SESSION_CHILD=1`, and the Pi leg gains `--mode json` with an event-text normalizer that keeps scoring and the watchdog honest. The operator-approved per-leg `budgetMultiplier: 2` scales the resolved hard budget and watchdog window for `pi-opencode-go-flash` and `opencode-go-flash`, and a fresh deep-loop state write counts as watchdog progress, replacing the earlier no-watchdog-change plan. The nine calibration cells then run strictly one at a time into `016-calibration-isolation-rerun/evidence/`, an evidence index is derived from the actual result files, and phase 010's T004 and T032 evidence notes are amended to cite that index. The calibration ran before the OpenScale retirement on the then-current `pi-openscale-flash` leg; the merged-main retirement renamed it to `pi-opencode-go-flash` on `opencode-go/deepseek-v4.1-flash`, removed the wrapper, `OPENSCALE_SLOT_WAIT` and the `slot_timeout` class, and left the evidence files with their recorded leg name unchanged. A follow-up amendment closes the false-void doc gap (no authored Markdown, code or test file spells a literal real key-id path, enforced by `OUTCOME_KEY_PATH_LITERAL`), makes the vault crash-safe across `SIGINT`, `SIGTERM` and an abrupt kill with startup self-heal, and lands the adversarial review findings as REQ-009 to REQ-020 with tasks T026 to T045.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Baseline before any edit

```text
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
behavior-bench-run.test.cjs: all assertions passed
$ rg -c 'assert\.' .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
275
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs
[CONTRACT DRIFT] OK commands=2
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs
{"errors": []} (exit 0)
$ npm --prefix .skilled/skills/system-deep-loop/runtime test
Test Files  246 passed | 1 skipped (247)
     Tests  4443 passed | 32 skipped (4475)
```

The Phase 013 evidence has one graded cell of nine (`LPO-001` on the pre-retirement `pi-openscale-flash` leg), three `void` / `key_exposure` cells on `opencode-go-flash`, three `ungraded` / `artifact_missing` cells on `vibe-flash`, two `ungraded` / `killed` watchdog cells on `pi-openscale-flash`, five overlapping run pairs, and both new flags absent from the leg launch. The runner has 275 assertion lines, the contract drift check passes with two commands, the documentation drift check exits 0 with no errors, and runtime vitest passes 246 files and 4443 tests. These baselines were recorded before the OpenScale retirement, which renamed the Pi leg to `pi-opencode-go-flash` and removed the slot wrapper, slot wait and slot-timeout class.

### Definition of Ready
- [ ] The baseline above reproduces: the runner suite prints `all assertions passed` with 275 assertion lines, both drift checks pass, and runtime vitest reports 246 passed files and 4443 passed tests.
- [ ] The Phase 013 evidence has nine result JSONs with the statuses summarized in `spec.md` measured behavior, and the measured overlap count is 5.
- [ ] The Vibe and Pi launch probes print `vibe auto-approve: false` and `pi mode json: false`, and the key tree references are at `behavior-bench-run.cjs` lines 412, 1101 and 1995 plus `outcome-score.cjs` line 38.
- [ ] The `ai.mistral.vibe` keychain item resolves without printing its value; `opencode`, `vibe` and `pi` binaries resolve.
- [ ] Phase 010's T004 and T032 evidence points at `../013-deepseek-calibration-legs/evidence/README.md` and both lines are `[x]`.

### Definition of Done
- [ ] Every criterion in `acceptance-criteria.md` is `Met`.
- [ ] The key tree is absent from the checkout and fixture copy during a keyed spawn and restored after it; `scanForKeyExposure` tests still pass.
- [ ] The isolation test, the Vibe `--auto-approve` argv assertion and the Pi `--mode json` argv and parser assertions exist and pass.
- [ ] Nine calibration result JSONs and an evidence index derived from them exist under `016-calibration-isolation-rerun/evidence/`, with no overlapping start and end times and at least one graded run per leg or an exact recorded non-graded reason.
- [ ] Phase 010's T004 and T032 evidence notes point at `../016-calibration-isolation-rerun/evidence/README.md`.
- [ ] No authored Markdown, code or test file under the rule's scope spells a literal real key-id path; `OUTCOME_KEY_PATH_LITERAL` passes while skipping the key tree, the benchmark runner and scorer files and machine artifacts under evidence folders, and this packet's own docs use `outcome-keys/<key_id>`.
- [ ] The vault restores on `SIGINT`, `SIGTERM` and in `finally`, startup self-heal restores a missing tree from an earlier vault marker before anything else, a missing tree with no marker refuses with exit 2, and a mid-flight kill test proves the tree is back.
- [ ] The adversarial review findings are fixed: leg binary/version preflight exit 2, descriptor-backed `buildSpawnArgs`, sample-mode refusal exit 2, transcript secret redaction, Vibe temp cleanup, keychain cause reporting, child-exit-75 crash classification, confined command paths, pinned Vibe and `commandStart` tests, the recorded effort fallback, and the five stale doc statements corrected. The bounded Pi slot wait and wrapper-only slot timeout were removed by the later OpenScale retirement.
- [ ] The behavior-benchmark node suites, runtime vitest and both drift checks pass, and strict validation prints `RESULT: PASSED` on this packet and phase 010.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Runner-staged key vault plus per-leg launch fixes.

### Key Design: Keys Out of Subject Reach (REQ-001)

The sealed key tree stays committed at `.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys/<key_id>/` at rest, because the `outcome-fixtures-selfcheck.test.cjs` suite and every fresh checkout need to verify and hold the keys. During a keyed run the runner moves the tree out of the checkout:

1. `runOnce` validates the scenario contract and loads the key before spawn, as it does today, through a new helper `stageOutcomeKeyTree` that creates a random runner-private directory under `os.tmpdir()` outside the repository root, copies the whole `outcome-keys/` tree into it, and removes `outcome-keys/` from the skill tree while the run is live. The helper returns `{ root, keyPathFor, restore }`, where `root` is the vault's key-tree root and `keyPathFor(keyId)` points at the vault's `key.json`.
2. Every key read and key-tree containment check for that run resolves against the vault root: the contract key lookup, the artifact copy guard `artifactResolvesIntoKeyTree`, and the scorer's `keyDir` for heldout assets. The textual leak markers stay `outcome-keys/<key_id>` and the canary, so `scanForKeyExposure` and `redactKeyMaterial` keep their current contract and tests.
3. After the child ends and the outcome is scored and copied, `restore` copies the tree back into the skill tree and removes the vault, in a `finally` path that also runs after a spawn error, watchdog kill, hard timeout or thrown error, and in `SIGINT` and `SIGTERM` handlers that restore before exiting 130 and 143. While the tree is staged the vault carries a marker naming the original location; `recoverOutcomeKeyTree` runs before any other startup work and restores the tree from an earlier marker when the in-tree tree is missing, clears the vault, ignores a stale marker when the tree exists, and refuses with exit 2 and a clear error when neither the tree nor a marker exists. Restore skips copying when the in-tree `outcome-keys/` already exists, so a repeated restore is harmless.

**Why this design and not the alternatives:**

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| **Runtime vault outside the checkout (chosen)** | The committed keys stay in git for the hermetic self-check and fresh checkouts; the subject's cwd and fixture copy contain no key tree during a run; the leak guard is unchanged | A tracked directory is briefly moved, so restore must be reliable and two keyed runs cannot overlap | Chosen: the nine-cell round is sequential and restore runs in `finally` |
| Persistent external key store outside the repo | Keys never sit in the checkout | Breaks the hermetic self-check and every fresh checkout; adds operator provisioning; phase 010 ADR-002 rejected it | Rejected |
| Move the subject to a temp copy outside the repo | Real path separation | Breaks the command surface, which needs the repo `.skilled` tree; phase 010 ADR-004 rejected it | Rejected |
| Keep keys in place and rely only on `scanForKeyExposure` | Already built | It detects exposure after it happens and voided all three OpenCode Go cells; the subject listed the literal `outcome-keys/<key_id>/heldout-check.cjs` path (real key id in place of the placeholder) and read docs naming the tree | Rejected as the only defense; retained as the guard |
| Raise the Pi watchdog per leg instead of adding `--mode json` | One-line change | Hides a genuinely stuck run and gives no progress data; the Pi contract already provides a JSONL event stream | Rejected as a replacement for JSON mode; JSON mode chosen, and the operator later approved a per-leg `budgetMultiplier` scaling both budget and watchdog beside it |

The vault removes the key tree from the workspace and fixture copy; it is not an OS sandbox (R10 is out of scope). The vault path is random and never reaches argv, env, prompt, transcript or result, and the leak guard still voids any run that prints the canary or names `outcome-keys/<key_id>`.

### Key Design: False-Void Doc Gap (REQ-007)
A subject that browses specs prints any literal key path it reads, and the leak guard voids the run as `key_exposure` even when the key tree is staged out of the checkout. Authored Markdown, code and test files therefore write `outcome-keys/<key_id>` and never a literal committed key directory name. `check-documentation-drift.cjs` gains the `OUTCOME_KEY_PATH_LITERAL` rule, which scans Markdown, code and test files (`.md`, `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.cjs`, `.mjs`, `.sh`, `.py`) and fails when a committed key directory name follows `outcome-keys/`, while allowing the placeholder and wildcard forms. It skips `node_modules`, `.git`, the key tree itself, the benchmark runner and scorer files (`behavior-bench-run.cjs`, `outcome-score.cjs`) and machine run artifacts under `specs/**/evidence/` (`.json`, `.jsonl`, `.txt`, `.log`, `artifacts/`, `*-artifacts/`), while still scanning authored Markdown and code under evidence folders. This packet's own `spec.md`, `plan.md`, `tasks.md` and `acceptance-criteria.md` are fixed in the same edit.

### Key Design: Vault Crash Safety (REQ-008)
The vault restore covers `SIGINT` and `SIGTERM` handlers beside the `finally` path, exiting 130 and 143 after the tree is back. The vault marker written while staged names the original tree location. On startup `recoverOutcomeKeyTree` runs before any other work: missing tree plus marker restores the tree before loading anything; missing tree with no marker refuses with exit 2 and a clear error; an existing tree ignores a stale marker. The hermetic suite kills a keyed run mid-flight with `SIGTERM`, `SIGINT` and `SIGKILL` and proves the tree is back (signal restore for the handled signals, next-run self-heal after the abrupt kill), and proves the missing-both case refuses.

### Key Design: Per-leg Budget Multiplier and Watchdog Activity (REQ-004)
The earlier plan kept the base `120000` ms default watchdog window and `900000` ms scenario budget unchanged and relied on JSON progress alone. The operator approved a per-leg `budgetMultiplier: 2` for `pi-opencode-go-flash` and `opencode-go-flash`, replacing that no-watchdog-change plan: the runner scales both the resolved hard budget and the no-progress watchdog window by the descriptor's multiplier (the `120000` ms default becomes `240000` ms and a `900000` ms scenario budget becomes `1800000` ms), keeps the base contract values unchanged, and records `budgetMultiplier`, `effectiveBudgetMs` and `effectiveWatchdogMs` in the result with the effective `budgetMs` and `watchdogMs` in `budgetEdge`. The reasons are route-specific: Pi streams slower than the OpenCode route (and, before the OpenScale retirement, waited behind its machine-wide lock), while OpenCode Go deep-review subagents write iteration state without emitting on the parent event stream. For that same silence, a file modified after the run start under `<repository root>/.skilled/skills/.state/deep-loop` also resets the watchdog through a bounded walk (depth 6, 2000 entries) that ignores older state and clamps future mtimes to now, so `stuck_no_progress` requires no output event, fixture change or fresh state write.

### Review Findings Resolution (REQ-009 to REQ-020)
All findings were checked against the runner, tests, docs and evidence; none was judged wrong. Duplicates are grouped into one requirement and task, and the findings already covered by the Vibe and Pi work extend REQ-003 and REQ-004 instead of adding duplicates.

| Findings | Root cause | Resolution | Requirement and tasks |
|----------|------------|------------|-----------------------|
| 1, 13, 23 | No binary/version preflight despite the framework and README preflight table | Add exported `preflightLeg` with injectable probes for binary, `--version` and pinned flags; refuse before spawn at exit 2 naming the leg and input; align docs. The later OpenScale retirement removed the retired Pi wrapper path from the probe | REQ-009, T030 |
| 14, 22 | Pi launch omits `OPENSCALE_SLOT_WAIT`, so the wrapper waits 3600 s while the watchdog is 480 s | Historical: the pre-retirement fix set a whole-number `OPENSCALE_SLOT_WAIT` below 480 s on the Pi env; the merged-main OpenScale retirement removed the wrapper, variable and slot-timeout class, and the current verify checks the direct `pi` launch state instead | REQ-010, T031 |
| 4, 17, 24 | `buildSpawnArgs` bypasses `LEG_LAUNCH` and returns the short `LEG_TABLE` Vibe argv | Route `buildSpawnArgs` through the per-leg descriptor so its argv matches `buildLegLaunch` | REQ-011, T032 |
| 2 | `runSamples` reads a sample result file that a launch refusal never wrote and returns `EXIT_INTERNAL` 3 | Propagate `runOnce`'s exit 2 before reading the sample result | REQ-012, T033 |
| 6 | Child stdout/stderr lines go to the transcript without redacting the Vibe key | Redact launch secret values from every output line and extend the sentinel test to the transcript | REQ-013, T034 |
| 16 | Disposable `VIBE_HOME` and scratch cwd are never removed by the runner | Remove both on every Vibe exit path and assert it in the suite | REQ-014, T035 |
| 18 | `readVibeKey` turns every `security` failure into a missing item | Distinguish missing item, missing binary, locked keychain and other failures, naming the cause | REQ-015, T036 |
| 9 | `isSlotTimeout` treats any Pi exit 75 as a slot timeout | Historical: the pre-retirement fix classified `slot_timeout` only for the wrapper's no-slot stderr with no child start. The merged-main OpenScale retirement removed the wrapper and `isSlotTimeout`; at HEAD a Pi child exit 75 is `crash`-labeled by its own cause | REQ-016, T037 |
| 15 | `resolveCommandStart` joins `invocation.command` without confining it under `.skilled/commands` | Resolve under `.skilled/commands` and refuse escapes with exit 2 and a clear error | REQ-017, T038 |
| 8, 25 | Suite never pins the Vibe descriptor flags or reads `commandStart` from a result while tests README claims it | Pin the four Vibe flags and assert result `commandStart` for the three start modes | REQ-018, T039 |
| 26 | Docs promise a max-to-high rerun but argv hard-codes max and there is no effort option or result field | Add `--effort` taking `max` or `high` for OpenCode/Pi, record effective effort in result and aggregate, keep Vibe max-only and align docs | REQ-019, T040 |
| 3, 12, 20 | Vibe argv lacks `--auto-approve` and `AI_SESSION_CHILD=1` | Already covered by REQ-003 and T007/T008; wording extended to name the headless bash/node effect | REQ-003, T007, T008 |
| 21 | Pi child env lacks the bound headless envelope variables | Extend REQ-004 and T009/T011 with `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` | REQ-004, T009, T011 |
| 5, 7, 10, 11, 19, 27, 28 | Stale doc statements in phase 010, parent spec, feature catalog and Phase 013 evidence/criteria | Doc tasks under REQ-020 | REQ-020, T041 to T045 |

### Key Components
- **`behavior-bench-run.cjs` `stageOutcomeKeyTree`**: creates a runner-private vault under `os.tmpdir()`, copies `outcome-keys/` there, removes the in-tree copy while active, exposes `keyPathFor(keyId)` and restores the tree idempotently.
- **`behavior-bench-run.cjs` key resolution**: `loadContractOutcomeKey` takes the vault root, `artifactResolvesIntoKeyTree` compares against the vault root, and `scoreOutcome` receives the vault `keyDir`. `outcome-score.cjs` and its `KEY_TREE_PREFIX = 'outcome-keys/'` stay unchanged.
- **`behavior-bench-run.cjs` Vibe leg**: `LEG_LAUNCH['vibe-flash']` argv gains `--auto-approve`; the child env gains `AI_SESSION_CHILD=1`; existing `--prompt-file`, `--output-dir`, `--trust`, `--add-dir <repository root>`, `--model deepseek-flash`, disposable `VIBE_HOME`, closed stdin and child-only `MISTRAL_API_KEY` stay; no `--thinking` is passed.
- **`behavior-bench-run.cjs` Pi leg and `extractPiEventText`**: `LEG_TABLE['pi-opencode-go-flash']` gains `--mode json` after `--thinking max`; `extractPiEventText` parses one JSON event per line and extracts assistant text and tool execution events for the existing marker, refusal, dispatch and scoring regexes, passing unknown or non-JSON lines through. Each raw event line still updates `progressTimestampsMs` and `lastDataActivityMs`, and the Pi and OpenCode Go launch descriptors declare `budgetMultiplier: 2` so the resolver scales both the hard budget and watchdog window and records the effective values; a fresh file under `.skilled/skills/.state/deep-loop` also resets the watchdog, so a live run is not killed while the transcript keeps the raw event lines. The calibration ran on the then-current `pi-openscale-flash` leg before the OpenScale retirement renamed it to `pi-opencode-go-flash`.
- **`tests/behavior-bench-run.test.cjs`**: adds the REQ-002 isolation test, the Vibe argv and env assertion, the Pi argv, parser and watchdog-progress assertions, the vault signal/crash-recovery cases, the preflight, sample-refusal, descriptor, redaction, cleanup, keychain, child-exit-75 crash classification, command-confinement, Vibe-argv/commandStart and effort cases. The OpenScale retirement removed the slot-wait and wrapper-timeout assertions.
- **`behavior-bench-run.cjs` vault and launch hardening**: `recoverOutcomeKeyTree` plus the vault marker and signal handlers; exported `preflightLeg` with injectable probes; descriptor-backed `buildSpawnArgs`; exit-code propagation in `runSamples`; secret redaction in `emitLine`; Vibe home and scratch cleanup; keychain failure diagnosis; Pi direct launch with its headless env (`PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0`, `AI_SESSION_CHILD=1`); confined `resolveCommandStart`; and the `--effort` option with effective effort in results. The merged-main OpenScale retirement removed the pre-retirement bounded `OPENSCALE_SLOT_WAIT` and wrapper-only `isSlotTimeout`.
- **`runtime/scripts/check-documentation-drift.cjs`**: `OUTCOME_KEY_PATH_LITERAL` rule with tests for literal rejection, placeholder and wildcard pass, runner/scorer and machine evidence-artifact exclusions, and authored Markdown and code scanning under evidence folders.
- **`behavior-benchmark` docs**: `README.md`, `framework.md` and `tests/README.md` state the runner-staged key rule (`staged out of the checkout`), the Vibe and Pi fixes, the preflight probes, the Pi JSON progress rule with its doubled budget, the effort rerun and the evidence location; the phase docs that name the key location are updated in the same pass. The OpenScale retirement removed the bounded slot wait from the current docs.
- **Doc truth fixes**: phase 010 acceptance-criteria closure, the parent spec `Remaining` row, the runtime feature catalog stop-reason count, the Phase 013 evidence overlap statement and Phase 013 `AC-006`'s nine-result count.
- **`evidence/`**: one folder per scenario (`rvo-001`, `rso-001`, `lpo-001`) holding the three result JSONs and transcripts, plus `README.md` derived from the actual result files and the baseline record.

### Data Flow
A scenario and leg enter `runOnce`. `recoverOutcomeKeyTree` first restores any missing in-tree tree from an earlier vault marker or refuses when neither tree nor marker exists. The runner validates the contract and key, runs `preflightLeg` so a missing or drifted binary or flag exits 2 before spawn, then stages the key tree into the vault before spawn; `gitBefore` and the fixture snapshot are taken while the tree is staged, so the move is not reported as an isolation violation. The child spawns with its leg argv (`--auto-approve` on Vibe, a direct `pi` spawn with `--mode json` on `pi-opencode-go-flash`; Pi env adds `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1`, with no `OPENSCALE_SLOT_WAIT` after the retirement) and runs. The resolved hard budget and watchdog window scale by each leg descriptor's `budgetMultiplier` (2 for Pi and OpenCode Go), and a fresh `.skilled/skills/.state/deep-loop` write also resets watchdog activity. Every stdout/stderr line is redacted of launch secrets before it reaches the transcript or result. For Pi, each raw event line updates progress activity and its extracted text and tool lines feed `stdoutLines`, `stdoutText`, markers, refusal and task events while the raw line stays in the transcript. The child ends naturally or is killed by the watchdog or hard timer; `SIGINT` and `SIGTERM` restore the tree and exit 130/143. The runner scores the outcome against the vault key, copies artifacts only when the exposure scan clears, writes the result JSON, and restores the key tree in `finally`; Vibe removes its temp home and scratch cwd on every exit path. The live round writes one result and transcript per cell under `evidence/`, and the evidence index reports each result's leg, scenario, start mode, exit code, outcome status and reason.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `behavior-bench-run.cjs` key loading and outcome scoring | Loads `outcome-keys/<key_id>/key.json` beside the runner and scans artifacts against that tree | Update: stage the key tree into a runner-private vault before spawn and resolve every key read from the vault | Isolation test plus `stageOutcomeKeyTree` behavior check |
| `outcome-score.cjs` `KEY_TREE_PREFIX` and `scanForKeyExposure` | Voids a run whose stdout or artifacts name the canary or `outcome-keys/<key_id>` | Unchanged | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` stays green |
| `outcome-fixtures-selfcheck.test.cjs` | Checks every fixture against its sealed key at rest | Unchanged | `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs` stays green |
| `behavior-bench-run.cjs` `LEG_LAUNCH['vibe-flash']` | Launches `vibe` headless without `--auto-approve` | Update: add `--auto-approve` and `AI_SESSION_CHILD=1`, keep headless shape and no `--thinking` | Unit assertion on argv and child env |
| `behavior-bench-run.cjs` `LEG_TABLE['pi-opencode-go-flash']` and stdout handling | Runs `pi -p` text mode with no progress until exit | Update: add `--mode json`, extract event text for scoring and keep per-line progress activity; the retirement moved the Pi leg to `opencode-go/deepseek-v4.1-flash` with a direct `pi` spawn | Unit assertions on argv, `extractPiEventText` and watchdog progress |
| `behavior-benchmark/README.md`, `framework.md`, `tests/README.md` | Name the key location and the leg launch shapes | Update: crash-safe runner-staged key rule with accepted git-history limitation, Vibe `--auto-approve` and keychain failures, Pi `--mode json` rule and doubled budget, per-leg budget multiplier, watchdog state-write activity, command confinement, `OUTCOME_KEY_PATH_LITERAL` scope, new test cases, evidence location. The retirement removed the Pi wrapper and slot wait from the current docs | `rg -l 'staged out of the checkout'` over the three files prints three paths |
| Every Markdown doc in `rg -l 'outcome-keys' --glob '*.md'` | Name the key location as a path beside the runner | Update: state the key tree is staged out of the checkout for a run | `rg -l 'outcome-keys' --glob '*.md'` inventory reviewed against the updated wording |
| `tests/behavior-bench-run.test.cjs` | Covers leg argv, launch descriptors, command start and outcome | Update: add isolation, Vibe and Pi cases | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` |
| `010-outcome-quality-fixtures/tasks.md` | T004 and T032 evidence cites Phase 013 | Update: point T004 and T032 evidence at `../016-calibration-isolation-rerun/evidence/README.md` | `rg -c '016-calibration-isolation-rerun/evidence'` prints 2 or more |
| `behavior-bench-run.cjs` vault signals and self-heal | Restores only in `finally`; no startup recovery | Update: `SIGINT`/`SIGTERM` restore, vault marker, `recoverOutcomeKeyTree` self-heal or refusal | Mid-flight kill test and startup self-heal test |
| `behavior-bench-run.cjs` preflight and launch hardening | No binary/version preflight; `buildSpawnArgs` bypasses descriptors; Vibe key unredacted in transcript; temp dirs leak; exit 75 ambiguous; command path unconfined; effort hard-coded | Update: `preflightLeg`, descriptor-backed `buildSpawnArgs`, sample refusal propagation, transcript redaction, temp cleanup, keychain cause, child-exit-75 crash classification, confined `resolveCommandStart`, `--effort` recorded. The merged-main OpenScale retirement removed the pre-retirement bounded `OPENSCALE_SLOT_WAIT` and wrapper-only `isSlotTimeout` | Runner suite new cases T030 to T040 |
| `runtime/scripts/check-documentation-drift.cjs` and its test | Checks doc drift without a key-path rule | Update: add `OUTCOME_KEY_PATH_LITERAL` rule rejecting literal real key-id paths in Markdown, code and test files while skipping the key tree, runner/scorer files and machine artifacts under evidence folders and still scanning authored evidence Markdown and code | T027 prints `key-path-doc-rule` |
| `016-calibration-isolation-rerun/*.md` | Described a literal key path in spec and plan; lacked REQ-007 onward and review tasks | Update: placeholder `outcome-keys/<key_id>` everywhere, new requirements, criteria, plan sections, tasks T026 to T045 | T026 verify, `validate.sh --strict` on 016 |
| `010-outcome-quality-fixtures/tasks.md` (CHK-030) and `acceptance-criteria.md` | Spells a literal key path in CHK-030 evidence; closure statement says T004/T032 need `claude-cli` | Update: placeholder path in CHK-030; closure statement records three Flash legs and 016 evidence | T026 prints `docs-use-key-placeholder`, T041 prints `phase-010-ac-current` |
| Parent `spec.md` `Remaining` row | Says phase 010 waits on the excluded `claude-cli` calibration round | Update: record closure on the three Flash legs with 016 evidence | T042 prints `parent-remaining-current` |
| `runtime/feature-catalog/feature-catalog.md` | Says `STOP_REASONS` holds nine values | Update: eight `stopReason` values | T043 prints `stop-reason-count-eight` |
| `013-deepseek-calibration-legs/evidence/README.md` and `acceptance-criteria.md` | Claims the nine cells ran sequentially; `AC-006` counts 12 result JSONs including three `t004-*` | Update: record the observed overlap; `AC-006` counts only the nine calibration result JSONs | T044 prints `evidence-overlap-recorded`, T045 prints `ac-006-counts-nine-calibration` |
| Deep-loop runtime executors | Dispatch the same providers for fan-out | Not a consumer; no runtime code changes | `npm --prefix .skilled/skills/system-deep-loop/runtime test` stays green |

Required inventories:
- Key-location producers: `rg -n "outcome-keys|stageOutcomeKeyTree" .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs` covers every runner key path and the scorer prefix.
- Key-location consumers: `rg -n "loadContractOutcomeKey|artifactResolvesIntoKeyTree|redactKeyMaterial|loadOutcomeKey|KEYS_DIR|REVIEW_KEY" .skilled/skills/system-deep-loop/shared/behavior-benchmark` lists the runner and every test that reads the tree.
- Key-location docs: `rg -l 'outcome-keys' --glob '*.md'` names the benchmark README and framework plus phase 003, 010 and 011 Markdown docs.
- Leg argv consumers: `rg -n "LEG_TABLE|buildLegLaunch|LEG_LAUNCH" .skilled/skills/system-deep-loop/shared/behavior-benchmark` resolves to the runner and its test file.
- Matrix axes: leg (`opencode-go-flash`, `vibe-flash`, `pi-opencode-go-flash`; the recorded calibration names `pi-openscale-flash`), scenario (`RVO-001`, `RSO-001`, `LPO-001`), key state (staged, restored, absent), Vibe flag (`--auto-approve` present, missing), Pi mode (`--mode json` line, non-JSON line, silent run), outcome status (`graded`, `ungraded`, `void`, `env_error`).
- Algorithm invariant: during a keyed spawn no `outcome-keys/` path exists anywhere under the repository root or the fixture copy; the committed key tree is restored after every exit path, on `SIGINT` and `SIGTERM` with exit 130/143, and is self-healed from its vault marker on startup or fails closed with exit 2; no scenario prompt or fixture copy names the key tree; the leak guard still voids on a canary or key-path hit; every Pi JSON event line and fresh `.skilled/skills/.state/deep-loop` write resets watchdog activity while extracted Pi text reaches scoring; effective timeouts scale by the leg's `budgetMultiplier` and are recorded; no credential or canary enters an evidence file.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline: the Phase 013 nine-cell statuses and overlap count, the key path references, the absent Vibe and Pi flags, and the suite and drift baselines in `evidence/README.md`.

Implementation follows `tasks.md`. WP1 adds `stageOutcomeKeyTree`, routes key reads through the vault, adds the isolation test and updates the docs that name the key location (T003 to T006). WP2 adds `--auto-approve` and `AI_SESSION_CHILD=1` to the Vibe leg with its unit assertion (T007, T008). WP3 adds `--mode json`, the Pi headless env, `extractPiEventText` and the benchmark leg docs (T009 to T012). WP4 reruns the nine cells strictly one at a time into `evidence/`, checks no overlap, writes the evidence index from the result files and verifies the per-leg graded closure target (T013 to T018). WP5 amends phase 010's T004 and T032 evidence to point here (T019). WP6 adds the false-void doc rule and vault crash safety (T026 to T029, REQ-007 to REQ-008). WP7 lands the runner launch, credential and leg review fixes (T030 to T040, REQ-009 to REQ-019). WP8 corrects the five stale doc statements (T041 to T045, REQ-020).

Verification reruns the behavior-benchmark node suites, runtime vitest, contract and documentation drift checks (including `OUTCOME_KEY_PATH_LITERAL`), the credential and canary scan, the new task verifies T026 to T045, and strict validation on this packet and phase 010.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Key vault staging and restore, isolation of workspace and fixture copy from the key tree, prompt and fixture key-name scan | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` |
| Unit | Vibe `--auto-approve` argv and headless env; Pi `--mode json` argv, event text extraction and watchdog progress | The same suite |
| Unit regression | Outcome scoring and leak guard, fixture self-check, compare variants, runner git timeout and marker validation | The other five commands in `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md` section 3 |
| Integration | Runtime vitest regression baseline | `npm --prefix .skilled/skills/system-deep-loop/runtime test` |
| Live calibration | `RVO-001`, `RSO-001`, `LPO-001` once each on each of the three legs, strictly one at a time | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs --scenario <scenario file> --leg <leg> --out-dir <scenario evidence folder>` |
| Docs and drift | Benchmark docs, phase docs naming the key location, contract and documentation drift checks | `rg -n` and `check-contract-drift.cjs` / `check-documentation-drift.cjs` |
| Packet | This packet and phase 010 | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <folder> --strict` |

Tests to add, each with a happy path and one failure path:
- `stageOutcomeKeyTree`: while active, the checkout has no `outcome-keys/` directory and the vault holds `keyPathFor('ofx-review-001')`; after `restore`, the committed tree is back and the vault is gone. A second `restore` leaves the existing in-tree tree intact.
- Isolation test (REQ-002): a fake-leg run records that neither its cwd nor its fixture copy contains `outcome-keys/`, `key.json` or `heldout-check.cjs` while the child runs, and the key tree is restored after the runner exits; every scenario prompt and every file under `outcome-fixtures/` contains no `outcome-keys/`, `key.json` or `heldout-check`, and a fixture copy contains no key file.
- Vibe launch: argv includes `--auto-approve`, env has `AI_SESSION_CHILD=1`, no `--thinking` is present, and the existing sentinel-key, disposable-home, scratch-cwd and missing-key assertions still hold.
- Pi launch: argv includes `--mode`, `json`; `extractPiEventText` extracts assistant text and a tool event from synthetic JSONL lines and passes a non-JSON line through; periodic Pi event lines keep a fake leg alive inside the watchdog window.
- Evidence and closure: nine result JSONs exist, no cell starts before the previous cell ends, the index names every result file with its exact status and reason, and any non-graded cell never appears as graded.
- False-void doc rule (REQ-007): `OUTCOME_KEY_PATH_LITERAL` fails on a Markdown, code or test file carrying a literal committed key directory name after `outcome-keys/`, passes on `outcome-keys/<key_id>` and wildcard forms, skips the key tree, runner/scorer files and machine evidence artifacts while scanning authored evidence Markdown and code, and passes clean on the repository after the doc rewrites.
- Vault crash safety (REQ-008): a keyed run killed mid-flight with `SIGTERM` and `SIGINT` restores the tree and removes the vault; a `SIGKILL` leaves the marker and the next run self-heals the tree before anything else; missing tree with no marker exits 2; a repeated restore stays idempotent.
- Leg preflight (REQ-009): injectable probes accept a matching binary, version and pinned flags; a missing or drifted binary or unconfirmable flag refuses exit 2 naming the leg and input before spawn, and no crash result at exit 0 is written. The retirement removed the retired Pi wrapper probe.
- Runner review cases (REQ-010 to REQ-019): `pi-opencode-go-flash` starts with a direct `pi` argv and headless env (`PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0`, `AI_SESSION_CHILD=1`) with no `OPENSCALE_SLOT_WAIT` and `buildLegLaunch('pi-openscale-flash', ...)` returns null; `buildSpawnArgs` matches `buildLegLaunch` for `vibe-flash`; `--samples 2` missing Vibe key exits 2 not 3; a fake leg printing the Vibe key leaves no sentinel in transcript or result; Vibe temp home and scratch cwd are gone after a run; non-missing-item keychain failure names its cause; a child exit 75 is crash-labeled and not `slot_timeout`; a `..` command escaping `.skilled/commands` exits 2; the suite pins the four Vibe descriptor flags and result `commandStart` for the three start modes; `--effort high` records `high` and leaves Vibe max-only; both Flash budget descriptors declare `budgetMultiplier: 2` and results record effective timeouts, while fresh deep-loop state writes count as watchdog activity and older or future state does not.
- Doc truth (REQ-020): the five doc task verifies T041 to T045 fail before their doc edits and pass after.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `opencode` binary and the OpenCode Go login | External | Probe at setup | The `opencode-go-flash` cells are refused and recorded with the refusal |
| `vibe` 3.2.1 and the `ai.mistral.vibe` keychain item | External | Probe at setup | The `vibe-flash` cells are refused and recorded with the refusal |
| `pi` binary and the OpenCode Go login (the OpenScale key and `openscale-slot.sh` were removed by the OpenScale retirement; the calibration ran before it on `pi-openscale-flash`) | External | Probe at setup | The `pi-opencode-go-flash` cells record a refusal |
| Phase 010 fixtures, keys, scorer and `npx` runtime tests | Internal | Built before this phase | There is nothing to score and no regression baseline |
| Phase 013 three legs and command-kind start | Internal | Built before this phase | The rerun cannot start the command-kind scenarios |
| Phase 001 `--no-review` opt-out | Internal | Built before this phase | `LPO-001` stops before round one |
| `node_modules` under `runtime` | Internal | Installed | Runtime vitest and the document validator cannot run |

No new package dependency is planned. The runner keeps its `node:` built-ins; the retired Pi wrapper was removed by the OpenScale retirement.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A keyed run leaves `outcome-keys/` missing or exposed, the Vibe or Pi launch regresses an existing argv assertion, the leak guard tests fail, an evidence file carries a credential or canary, or a suite/drift check drops below its baseline.
- **Procedure**: Revert the work package's commit. The runner key staging, the Vibe/Pi launch changes, the doc updates and the phase 010 evidence amendment are separate commits, so each can be reverted alone. The committed key tree must be present at rest; if a failed run left it in a temp vault, restore it from `outcome-keys/` backup or the vault before rerunning. Live evidence is removed only with its task line reverted to open; the frozen fixtures and Phase 013 evidence are never edited. Rerun the suites in section 5 after a revert.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

This phase starts after phases 010, 013 and 015 are green. The parent spec (`../spec.md`, phase map) holds the order.

```
Phases 010, 013, 015 ──► Setup ──► WP1 key vault ──► WP2 Vibe ──► WP3 Pi
                                      │
                                      ├──► WP4 rerun nine cells ──► WP5 phase 010 evidence ──► Verification
                                      ├──► WP6 false-void doc rule and vault crash safety ──► WP7 review fixes ──► Verification
                                      └──► WP8 doc truth corrections ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 010, 013 and 015 green | WP1 |
| WP1 key vault and isolation test | Setup | WP4, WP7 |
| WP2 Vibe leg | Setup | WP4, WP7 |
| WP3 Pi leg and benchmark docs | Setup | WP4, WP7 |
| WP4 rerun and evidence index | WP1 to WP3 | WP5 |
| WP5 phase 010 evidence amendment | WP4 | Verification |
| WP6 false-void doc rule and vault crash safety | Review findings read | WP7 |
| WP7 runner launch, credential and leg review fixes | WP1 to WP3, WP6 | Verification |
| WP8 doc truth corrections | Review findings read | Verification |
| Verification | WP5, WP7, WP8 | Phase handoff |
<!-- /ANCHOR:phase-deps -->

---
