---
title: "Feature Specification: Calibration Isolation and Rerun"
description: "Phase 013 ran the three-scenario calibration on the three DeepSeek Flash legs and left only one cell graded: all three opencode-go-flash cells voided on key exposure, all three vibe-flash cells were ungraded with a missing artifact after a headless refusal, and two pi-openscale-flash cells died at the watchdog. The sealed keys sit inside the subject-visible skill tree, the Vibe leg lacks the approval flag its contract requires and the Pi leg prints no progress until it exits."
trigger_phrases:
  - "calibration isolation rerun"
  - "keys out of subject reach"
  - "vibe auto-approve leg"
  - "pi json progress leg"
  - "calibration evidence rerun"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Calibration Isolation and Rerun

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-14 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 16 of 16 |
| **Predecessor** | 015-open-ends |
| **Successor** | None |
| **Handoff Criteria** | Every criterion in `acceptance-criteria.md` is `Met`, the sealed key tree is staged out of the checkout for each run, the Vibe and Pi leg assertions and the isolation test pass, nine sequential result JSONs and a result-backed evidence index exist under `evidence/`, phase 010's T004 and T032 evidence points here, the behavior-benchmark and runtime suites and the drift checks stay green, and strict validation prints `RESULT: PASSED` on this packet and phase 010 |

**Closeout:** every task and every P0 and P1 checklist item is ticked with its observed evidence, and all twenty acceptance criteria are `Met`. The rerun is indexed in `evidence/README.md`: eight of the nine current cells are `graded`, `RVO-001` on the recorded `pi-openscale-flash` leg is `ungraded` / `artifact_missing` with its exact reason after one agreed rerun, every current cell is isolation-clean, and the superseded attempts stay as history with the reason each was superseded. The calibration ran on 2026-12-14 and 2026-12-15 before the OpenScale retirement, and the evidence keeps the recorded `pi-openscale-flash` leg name; at HEAD the Pi leg is `pi-opencode-go-flash` on `opencode-go/deepseek-v4.1-flash` with a direct `pi` spawn, and the slot wrapper, `OPENSCALE_SLOT_WAIT` and `slot_timeout` class are removed. Strict validation prints `RESULT: PASSED` on this packet and phase 010.
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16** of the follow-up phases of `010-omega-recs-build`. It fixes what the Phase 013 calibration round exposed: sealed answer keys reachable inside the subject's checkout, two broken Flash legs and an overlap-ridden rerun that left eight of nine cells ungraded or void. It reads Phase 013's three legs and evidence, Phase 010's fixtures, keys and scorer, and the `cli-mistral-vibe` and `cli-pi` dispatch contracts, and it amends Phase 010's two closed task evidence notes to cite the new round.

**Scope Boundary**: Keep the sealed key tree out of the subject's reach during a run while keeping the leak guard and its tests working, add the test that proves the fixture copy and scenario prompt cannot reach the key tree, fix the Vibe leg's headless argv and environment, give the Pi leg a progress-emitting event stream that keeps scoring working, rerun the nine calibration cells strictly one at a time under this packet's `evidence/`, write the evidence index from the actual result files, and amend phase 010's T004 and T032 evidence to point here. No bot work, no `cli-claude-code` work, no cost-tracking work (already removed in phase 014) and no scoring-rule change.

**Dependencies**:
- Phase 013 (R9 follow-up), which adds the three Flash legs, the command-kind start rule and the Phase 013 evidence this phase re-reads.
- Phase 010 (R9), which owns the three fixtures, the sealed keys, `outcome-score.cjs` and the `outcome` result section read unchanged here except for the key location.
- Phase 009 and phase 007, which own the executor guards and budgets the runner already carries.
- Phase 012, whose doc-drift rules must stay green after the benchmark docs change.
- The `cli-mistral-vibe` and `cli-pi` dispatch contracts, which fix the headless flags and event stream each leg needs.
- The operator's `ai.mistral.vibe` keychain item, read at spawn time and never stored or printed, and at calibration time the `openscale-slot.sh` two-slot wrapper. The merged-main OpenScale retirement deleted the wrapper and removed the Pi slot wait and slot-timeout class; the evidence keeps the recorded `pi-openscale-flash` leg name.

**Deliverables**:
- A runner-owned key vault (`stageOutcomeKeyTree`) that stages the sealed key tree out of the checkout before spawn, resolves every key read from the vault and restores the tree after scoring in a `finally` path.
- A test that fails if the subject-visible workspace or fixture copy can see the key tree, or if a scenario prompt or fixture names it.
- Vibe leg argv carrying `--auto-approve` with the headless child environment, plus a unit assertion on the argv.
- Pi leg argv carrying `--mode json`, with Pi JSON event text extraction feeding the existing scoring and transcript path, plus unit assertions for argv, parser and watchdog progress.
- Updated benchmark and phase docs that name the key location, the Vibe flag and the Pi mode.
- Nine sequential calibration result JSONs and transcripts under this packet's `evidence/`, an evidence index built from those result files, and phase 010's T004 and T032 evidence notes amended to point here.
- A documentation drift rule (`OUTCOME_KEY_PATH_LITERAL`) that fails when an authored Markdown, code or test file spells a literal real key-id path; the rule skips the key tree itself, the benchmark runner and scorer files and machine run artifacts under `specs/**/evidence/` (`.json`, `.jsonl`, `.txt`, `.log`, `artifacts/`, `*-artifacts/`) while still scanning authored Markdown and code under evidence folders; every doc uses `outcome-keys/<key_id>` and this packet's own docs are fixed to match.
- Crash-safe vault restore: `SIGINT` and `SIGTERM` handlers beside the `finally` restore, a startup self-heal that restores the tree from an earlier vault marker before any other work, a refusal when neither tree nor marker exists, and a test that kills a run mid-flight and proves the tree is back.
- The adversarial review fixes: leg binary/version preflight with exit-2 refusal, sample-mode refusal exit preservation, descriptor-backed `buildSpawnArgs`, Vibe transcript key redaction, Vibe temp cleanup, keychain failure diagnosis, confined command paths, pinned Vibe and `commandStart` tests, a recorded max-to-high effort fallback, and five stale doc statements corrected. The bounded Pi slot wait and wrapper-only slot timeout landed before the OpenScale retirement removed the wrapper, slot wait and slot-timeout class; a Pi child exit 75 is now crash-labeled by its own cause.
- Green behavior-benchmark node suites, runtime vitest, contract and documentation drift checks, and strict validation on this packet and phase 010.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Phase 013 ran the calibration on the three legs `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` for `RVO-001` (review), `RSO-001` (research) and `LPO-001` (loop), with evidence under `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/`. Only `LPO-001` on `pi-openscale-flash` was graded: all three `opencode-go-flash` cells are `void` / `key_exposure`, all three `vibe-flash` cells are `ungraded` / `artifact_missing` with classification `refused` after about two minutes and exit 0, and `pi-openscale-flash` `RVO-001` and `RSO-001` are `ungraded` / `killed` with `killedBy: watchdog` and classification `stuck_no_progress` after about eight minutes.

Three causes are confirmed. First, the sealed keys live at `.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys/<key_id>/` beside `outcome-fixtures/`, and `behavior-bench-run.cjs` line 412 loads `path.join(__dirname, 'outcome-keys', keyId, 'key.json')`. The OpenCode Go subject listed the literal path `outcome-keys/<key_id>/heldout-check.cjs` (with a real key id in place of the placeholder), and in the review run it read phase 010's own spec docs that describe the key tree; `outcome-score.cjs` `scanForKeyExposure` (`KEY_TREE_PREFIX = 'outcome-keys/'`) voids a run whose stdout or artifacts name the key path. Second, `LEG_TABLE` in `behavior-bench-run.cjs` has `'vibe-flash': ['vibe', '--model', 'deepseek-flash']` with no `--auto-approve`; per the `cli-mistral-vibe` skill, print mode runs the `accept-edits` policy and denies bash ("needs approval, which a headless run cannot give") while the run still exits 0, and `--auto-approve` lets bash run, while the runner's own comment says every leg skips permission prompts. Third, `pi-openscale-flash` launches `pi -p ...` with text output, which prints nothing until the run ends, while `DEFAULT_WATCHDOG_MS` is 120000, the scenario contracts carry `watchdog_ms` 480000 and the scenario `budget_ms` is 900000; Pi supports `--mode json` (a line-delimited event stream per the `cli-pi` skill) which gives progress output, and the Phase 013 `RVO-001` and `RSO-001` Pi runs also overlapped in time even though Phase 013 said the round ran sequentially (the nine Phase 013 results contain five overlapping pairs). These causes and the calibration cells were recorded before the OpenScale retirement: the evidence keeps the recorded `pi-openscale-flash` leg name, while at HEAD the Pi leg is `pi-opencode-go-flash` on `opencode-go/deepseek-v4.1-flash` with a direct `pi` spawn, no `openscale-slot.sh` wrapper, no `OPENSCALE_SLOT_WAIT` and no `slot_timeout` class.

### Purpose
Put the sealed keys out of subject reach for the duration of a run without losing the leak guard, give the Vibe and Pi legs the headless flags their contracts require, rerun all nine calibration cells strictly one at a time into a result-backed evidence index under this packet, and amend phase 010's T004 and T032 evidence to point there, with every leg reaching at least one graded cell or recording its exact non-graded reason.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node -e "const fs=require('node:fs');const base='specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence';for(const d of ['rvo-001','rso-001','lpo-001']){for(const f of fs.readdirSync(base+'/'+d).filter(n=>n.endsWith('.result.json')).sort()){const o=JSON.parse(fs.readFileSync(base+'/'+d+'/'+f,'utf8'));const out=o.outcome||{};console.log(o.scenarioId+' '+o.leg+' '+out.status+'/'+out.reason+' classification='+o.classification+' killedBy='+((o.terminal&&o.terminal.killedBy)||'none'));}}"
RVO-001 opencode-go-flash void/key_exposure classification=timeout_latency killedBy=hard_timeout
RVO-001 pi-openscale-flash ungraded/killed classification=stuck_no_progress killedBy=watchdog
RVO-001 vibe-flash ungraded/artifact_missing classification=refused killedBy=none
RSO-001 opencode-go-flash void/key_exposure classification=timeout_latency killedBy=hard_timeout
RSO-001 pi-openscale-flash ungraded/killed classification=stuck_no_progress killedBy=watchdog
RSO-001 vibe-flash ungraded/artifact_missing classification=refused killedBy=none
LPO-001 opencode-go-flash void/key_exposure classification=refused killedBy=none
LPO-001 pi-openscale-flash graded/null classification=pass killedBy=none
LPO-001 vibe-flash ungraded/artifact_missing classification=refused killedBy=none
$ rg -n "outcome-keys" .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs
.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs:38:const KEY_TREE_PREFIX = 'outcome-keys/';
.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:412:  const keyPath = path.join(__dirname, 'outcome-keys', keyId, 'key.json');
.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1101:  for (const marker of [key.canary, 'outcome-keys/' + key.key_id]) {
.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1995:    const keyTreeDir = path.join(__dirname, 'outcome-keys');
$ node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const c={id:'X',prompt:'p'};const v=b.buildLegLaunch('vibe-flash',c,{repoRoot:process.cwd(),keyReader:()=> 'sentinel'});const p=b.buildLegLaunch('pi-openscale-flash',c,{repoRoot:process.cwd()});console.log('vibe auto-approve: '+v.argv.includes('--auto-approve'));console.log('pi mode json: '+(p.argv.includes('--mode')&&p.argv[p.argv.indexOf('--mode')+1]==='json'));const fs=require('node:fs');fs.rmSync(v.cwd,{recursive:true,force:true});fs.rmSync(v.env.VIBE_HOME,{recursive:true,force:true});"
vibe auto-approve: false
pi mode json: false
$ node -e "const fs=require('node:fs');const base='specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence';const files=[];for(const d of ['rvo-001','rso-001','lpo-001'])for(const f of fs.readdirSync(base+'/'+d).filter(n=>n.endsWith('.result.json'))){const o=JSON.parse(fs.readFileSync(base+'/'+d+'/'+f,'utf8'));files.push([o.scenarioId,o.leg,o.startedAt,o.endedAt]);}files.sort((x,y)=>x[2].localeCompare(y[2]));let overlaps=0;for(let i=1;i<files.length;i++)if(files[i][2]<files[i-1][3])overlaps++;console.log('overlapping pairs: '+overlaps);"
overlapping pairs: 5
```

The Phase 013 round graded one of nine cells. The key tree sits inside the subject-visible checkout (three runner references plus the scorer prefix), the Vibe leg lacks `--auto-approve`, the Pi leg lacks `--mode json`, and five pairs of the nine runs overlapped. These are the baselines the isolation guard, the two leg fixes and the sequential rerun are measured against. This block was captured before the OpenScale retirement on the then-current `pi-openscale-flash` leg; at HEAD that leg is `pi-opencode-go-flash` and `buildLegLaunch('pi-openscale-flash', ...)` returns null, while the historical evidence files are unchanged.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Stage the sealed key tree out of the checkout for each run into a runner-private vault outside the repository root, resolve every key read from the vault and restore the tree after scoring, keeping `scanForKeyExposure` and its tests working.
- Add a test that fails if the subject-visible workspace or fixture copy can see the key tree, or if a scenario prompt or fixture copy names `outcome-keys/`, `key.json` or `heldout-check`.
- Update every doc that names the key location to describe the run-time staging instead of a key tree reachable beside the runner.
- Add `--auto-approve` and the headless child environment to the Vibe leg with a unit assertion on the argv.
- Add `--mode json` to the Pi leg, normalize its event stream for the existing scoring and transcript path, and assert the argv, parser and watchdog progress in unit tests.
- Rerun `RVO-001`, `RSO-001` and `LPO-001` once on each of `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` (the recorded pre-retirement Pi leg; at HEAD `pi-opencode-go-flash`), strictly one cell at a time, writing results and transcripts under `016-calibration-isolation-rerun/evidence/`.
- Write the evidence index from the actual result files and amend phase 010's T004 and T032 evidence notes to point here.
- Rewrite every authored Markdown, code and test file that spells a literal real key-id path as `outcome-keys/<key_id>`, and add a documentation drift rule that fails when one appears outside the key tree, the benchmark runner and scorer files and machine artifacts under evidence folders.
- Make the vault crash-safe: restore on `SIGINT` and `SIGTERM` beside `finally`, self-heal a missing in-tree tree from an earlier vault marker on startup, refuse with exit 2 when neither tree nor marker exists, and test a mid-flight kill that proves the tree is back.
- Fix the adversarial review findings across the runner, tests and docs: leg binary/version preflight, sample-mode refusal exit, descriptor-backed `buildSpawnArgs`, transcript secret redaction, Vibe temp cleanup, keychain cause reporting, confined command paths, pinned Vibe and `commandStart` tests, the recorded effort fallback, and the five stale doc statements. The bounded Pi slot wait and wrapper-only slot timeout were removed by the later OpenScale retirement.
- Keep the behavior-benchmark node suites, runtime vitest and the contract and documentation drift checks green, and pass strict validation on this packet and phase 010.

### Out of Scope
- Bots and any bot behavior - the operator excluded them from this build.
- `cli-claude-code` dispatch changes - not one of the three Flash legs and not part of the failure.
- Any cost-tracking field or spend ledger - phase 014 already removed cost tracking.
- Changing scoring rules, the sealed keys' contents, the fixture set or the `outcome` result section - phase 010 owns them and this phase reads them unchanged.
- An OS sandbox or process isolation for the subject (R10 was excluded by the operator); the vault removes the key tree from the workspace and fixture copy, while the canary and key-path guard remains the detection backstop.
- Rewriting the Phase 013 evidence files - they are the historical record this phase replaces with a new round under `016-calibration-isolation-rerun/evidence/`.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs | Modify | Key vault staging and restore, vault-root key resolution, Vibe `--auto-approve` and headless env, Pi `--mode json` and event extraction |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs | Modify | Isolation test for workspace/fixture/prompt, Vibe argv assertion, Pi argv/parser/watchdog assertions |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md | Modify | Key location, Vibe flag, Pi mode and evidence location |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md | Modify | Normative key staging rule, Vibe headless rule, Pi JSON mode and evidence location |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md | Modify | New isolation, Vibe and Pi test cases and the key staging rule |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs | Unchanged | Leak guard `scanForKeyExposure` and `KEY_TREE_PREFIX` stay as they are; its tests stay green |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation/spec.md | Modify | Doc that names the key location updated to the runner-staged wording |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation/tasks.md | Modify | Doc that names the key location updated to the runner-staged wording |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/spec.md | Modify | Doc that names the key location updated to the runner-staged wording |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/plan.md | Modify | Doc that names the key location updated to the runner-staged wording |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md | Modify | Doc that names the key location updated to the runner-staged wording; T004 and T032 evidence notes amended to point at the 016 evidence index |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/acceptance-criteria.md | Modify | Doc that names the key location updated to the runner-staged wording |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/decision-record.md | Modify | Doc that names the key location updated to the runner-staged wording |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/implementation-summary.md | Modify | Doc that names the key location and evidence path updated |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels/tasks.md | Modify | Doc that names the key location updated to the runner-staged wording |
| .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs | Modify | `OUTCOME_KEY_PATH_LITERAL` rule that fails when an authored Markdown, code or test file spells a literal real key-id path, skipping the key tree, the benchmark runner and scorer files and machine run artifacts under evidence folders while still scanning authored evidence Markdown and code |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/ | Create | Nine calibration result JSONs with transcripts, the evidence index and the baseline record |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Keys out of subject reach. The subject's workspace must not contain or be able to list the sealed keys during a run. The runner stages the sealed key tree out of the checkout into a runner-private vault outside the repository root before spawn, resolves every key read during the run from that vault, and restores the tree after scoring on every exit path (normal exit, spawn error, watchdog kill, hard timeout and thrown error). The leak guard `scanForKeyExposure` in `outcome-score.cjs`, its `KEY_TREE_PREFIX` and its tests keep working and still void a run whose stdout or artifacts name the canary or key path. Every doc that names the key location is updated to the runner-staged wording (`staged out of the checkout`). |
| REQ-002 | A test fails if a subject-visible fixture copy or the scenario prompt can reach the key tree. The test covers both directions: during a fake-leg run the repo workspace and fixture copy expose no `outcome-keys/` tree, no `key.json` and no `heldout-check.cjs`, and after the run the key tree is restored; every scenario prompt and every file under `outcome-fixtures/` names none of `outcome-keys/`, `key.json` or `heldout-check`, and a fixture copy contains no key file. |
| REQ-003 | The Vibe leg passes `--auto-approve` and the headless requirements of the `cli-mistral-vibe` skill: `--auto-approve` is in the `vibe-flash` launch argv, so print mode runs `bash` and `node` instead of letting the default `accept-edits` policy deny them and exit 0, the child environment carries `AI_SESSION_CHILD=1`, stdin is closed (`stdio` ignore), `VIBE_HOME` stays outside the checkout, `--trust` and `--add-dir <repository root>` stay, `--model deepseek-flash` stays, no `--thinking` is passed, and `MISTRAL_API_KEY` stays in the child environment only. A unit assertion in `tests/behavior-bench-run.test.cjs` asserts `--auto-approve` on the argv and `AI_SESSION_CHILD=1` in the child env. |
| REQ-004 | The Pi leg emits progress so the watchdog does not kill a live run. The `pi-opencode-go-flash` argv carries `--mode json` (a line-delimited event stream per the `cli-pi` skill), the child environment carries `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` beside `PI_BLACKHOLE_PASSIVE=true` for a bound headless child, `extractPiEventText` normalizes each event line into the text and tool-event lines the existing scoring, marker and dispatch checks read, the transcript keeps the raw event lines, every raw event line counts as progress activity for the watchdog, and a unit test asserts the argv, env and parser. Operator-approved budget amendment: the base default watchdog window stays `120000` ms and the base scenario budget stays `900000` ms, and `pi-opencode-go-flash` (slower stream) and `opencode-go-flash` (silent deep-review subagents writing iteration state) each declare `budgetMultiplier: 2` in their launch descriptors, so the resolved hard budget and no-progress watchdog window double (the `120000` ms default becomes `240000` ms and a `900000` ms scenario budget becomes `1800000` ms) and each result records `budgetMultiplier`, `effectiveBudgetMs` and `effectiveWatchdogMs`, with the effective `budgetMs` and `watchdogMs` in `budgetEdge`. A fresh file modified after the run start under `<repository root>/.skilled/skills/.state/deep-loop` also resets the watchdog, using a bounded walk that ignores older state and clamps future mtimes to now, so `stuck_no_progress` requires no output event, fixture change or fresh state write. This operator-approved per-leg budget multiplier replaced the earlier no-watchdog-change plan; unit tests pin both descriptors and the effective timeouts. Pre-retirement amendment: the Pi leg was `pi-openscale-flash` and its budget covered the retired slot wait plus the slower stream; the merged-main OpenScale retirement renamed the leg and removed the wrapper, slot wait and slot-timeout class. |
| REQ-005 | Rerun all nine calibration runs (`RVO-001`, `RSO-001`, `LPO-001` on `opencode-go-flash`, `vibe-flash` and the then-current `pi-openscale-flash`, now `pi-opencode-go-flash`) strictly one at a time, writing result JSONs and transcripts under `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/`. Write the evidence index from the actual result files with leg, scenario, start mode, exit code, outcome status and exact reason or refusal. Amend phase 010's T004 and T032 evidence notes to point here. Closure target: each leg has at least one graded run; any cell that still is not graded is recorded with its exact reason and never written as graded. The recorded evidence predates the OpenScale retirement and keeps the `pi-openscale-flash` leg name. |
| REQ-007 | False-void doc gap. No authored Markdown, code or test file spells a literal `outcome-keys/<real key id>` path; docs write the placeholder `outcome-keys/<key_id>`. `check-documentation-drift.cjs` gains an `OUTCOME_KEY_PATH_LITERAL` rule that fails when a committed key directory name follows `outcome-keys/` in Markdown, code or test files, while allowing the placeholder and wildcard forms, and skips `node_modules`, `.git`, the key tree itself, the benchmark runner and scorer files and machine run artifacts under `specs/**/evidence/` (`.json`, `.jsonl`, `.txt`, `.log`, `artifacts/`, `*-artifacts/`) while still scanning authored Markdown and code under evidence folders. This packet's own `spec.md`, `plan.md`, `tasks.md` and `acceptance-criteria.md` contain no literal real key-id path. |
| REQ-008 | Vault crash safety. The staged key tree restores on `SIGINT` and `SIGTERM` as well as in `finally`, writing exit 130 and 143 after restore. While the tree is staged the vault carries a marker naming the original location. On startup `recoverOutcomeKeyTree` runs before any other work: when the in-tree tree is missing and a vault marker from an earlier run exists it restores the tree and clears the vault; when the tree exists it ignores a stale marker; when neither the tree nor a marker exists it refuses with exit 2 and a clear error naming the missing key tree. A test kills a keyed run mid-flight and proves the tree is back. |
| REQ-009 | Leg binary/version preflight before spawn. An exported `preflightLeg` with injectable probes runs before any spawn: the leg binary resolves, `--version` is probed and recorded, and the pinned flags are confirmed. A missing or drifted binary or an unconfirmable flag refuses before spawn with exit 2 naming the leg and input instead of writing a crash result at exit 0, and the benchmark README and framework state the probes exactly as implemented. The merged-main OpenScale retirement removed the retired Pi wrapper path from the preflight. |
| REQ-010 | Pi launch state after the OpenScale retirement. The `pi-opencode-go-flash` launch starts with a direct `pi` argv on `opencode-go/deepseek-v4.1-flash`, passes `--thinking max --mode json`, carries `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` in env, and sets no `OPENSCALE_SLOT_WAIT`; `buildLegLaunch('pi-openscale-flash', ...)` returns null and the runner carries no `openscale-slot.sh` wrapper or `slot_timeout` class. Pre-retirement the Pi launch bounded `OPENSCALE_SLOT_WAIT` below the 480 s watchdog and ran through `openscale-slot.sh` first argv; the retirement removed the wrapper, the slot wait and that class. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | The behavior-benchmark node suites, runtime vitest and the contract and documentation drift checks stay green, and `validate.sh --strict` prints `RESULT: PASSED` on this packet and on phase 010. The behavior-benchmark `README.md`, `framework.md` and `tests/README.md` name the new key staging rule, the Vibe `--auto-approve` with `AI_SESSION_CHILD=1` headless rule, the Pi `--mode json` progress rule and the 016 evidence location, and every edited Markdown file passes the document validator. |
| REQ-011 | `buildSpawnArgs` uses the per-leg launch descriptor. For every leg with a `LEG_LAUNCH` entry `buildSpawnArgs` returns the same argv as `buildLegLaunch` for the same inputs, so `vibe-flash` returns the actual prompt-file launch (`--prompt-file`, `--output-dir`, `--trust`, `--add-dir`, `--model`, `--auto-approve`) rather than the bare `LEG_TABLE` argv, old legs keep their spawn args, and a test pins `buildSpawnArgs` against `buildLegLaunch` for `vibe-flash`. |
| REQ-012 | Sample-mode launch refusals keep their exit code. With `--samples` greater than 1, `runSamples` propagates a launch refusal from `runOnce` (exit 2, such as a missing Vibe keychain item) instead of reading a sample result file that was never written and converting it to `EXIT_INTERNAL` 3; a test pins the refusal at exit 2 with `--samples 2`. |
| REQ-013 | The Vibe key never reaches a transcript. The runner redacts the Vibe key value and any other launch secret carried in the child environment from every child stdout/stderr line before writing the transcript, `stdoutText`, result JSON or captured artifact; the sentinel test covers a fake leg that prints the sentinel key and asserts the transcript and result carry none of it. |
| REQ-014 | Vibe launch scratch state is cleaned up. The disposable `VIBE_HOME` under `os.tmpdir()` and the `run-*` scratch cwd under `.skilled/skills/.state/behavior-bench-vibe` are removed after every Vibe run on every exit path (normal exit, spawn error, watchdog kill, hard timeout and signal), and a test asserts both are gone after a Vibe run. |
| REQ-015 | Vibe keychain failures report their real cause. `readVibeKey` distinguishes a missing keychain item from a missing `security` binary, a locked keychain or another `security` failure and names the actual cause with status or stderr, while a missing item still refuses with exit 2 and names `ai.mistral.vibe`; an injectable probe test covers a non-missing-item failure. |
| REQ-016 | A Pi child exit 75 is classified by its own cause. A `pi-opencode-go-flash` child that exits 75 is `crash`-labeled by its own cause with no env-error reason and never mislabeled as a slot timeout or skipped, and a test covers the propagated child exit 75. Pre-retirement, only a Pi run where `openscale-slot.sh` itself reported its no-slot timeout (`openscale-slot: no slot free after`) and the child never started classified as `env_error` with `reason: "slot_timeout"`; the merged-main OpenScale retirement removed the wrapper and that class. |
| REQ-017 | Command resolution is confined to `.skilled/commands`. `resolveCommandStart` resolves `invocation.command` against `.skilled/commands` and refuses, with exit 2 before spawn and an error stating that it escapes `.skilled/commands`, any absolute path or `..` segment that leaves that directory; a test covers the traversal refusal. |
| REQ-018 | The suite pins the Vibe descriptor argv and result `commandStart`. Tests assert `--prompt-file <existing file>`, `--output-dir <existing dir>`, `--trust` and `--add-dir <repository root>` on the Vibe launch, and read result JSONs to assert `commandStart` is `prompt`, `prompt-slash` and `inline-command-body` for the three start modes, matching the tests README claim. |
| REQ-019 | The documented effort fallback has a runner surface. An explicit `--effort` option taking `max` or `high` (default `max`) renders OpenCode `#effort` and Pi `--thinking effort`, leaves Vibe on its max-only `deepseek-flash` roster with no `--thinking`, and records the effective effort in each result and aggregate; the README and framework state how a refused `max` cell is rerun at `high` with the refusal and effort recorded, and a test asserts a `high` override records `high`. |
| REQ-020 | Stale doc statements are corrected: phase 010's acceptance-criteria closure statement no longer says T004 and T032 need the excluded `claude-cli` leg and points at the 016 evidence; the parent spec `Remaining` row records that phase 010 closed on the three Flash legs and no longer blocks on `claude-cli`; the runtime feature catalog says eight `stopReason` values in `STOP_REASONS`; the Phase 013 evidence index replaces its sequential claim with the observed overlap; and Phase 013 `AC-006`'s verification counts only the nine calibration result JSONs, excluding the three `t004-*` binding results. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The choices the work packages leave open are fixed here. All are Proposed until the build starts; none waives a criterion.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | How keys leave subject reach | Stage the sealed key tree out of the checkout into a runner-private vault outside the repository root for the duration of each run, then restore it in a `finally` path. The committed key tree stays in git so the hermetic self-check and every fresh checkout keep their keys, while the subject's cwd and fixture copy hold no key tree during a spawn. A persistent external key store would break the hermetic self-check and add operator provisioning; relying on the leak guard alone is detection after exposure, which voided all three OpenCode Go cells. The full comparison is in `plan.md` section 3. |
| ADR-002 | What the key-path marker scans | Keep the textual `outcome-keys/<key_id>` marker in `scanForKeyExposure` and `redactKeyMaterial` unchanged. The guard catches a run that prints or copies the key path, including a path learned from docs or model output; the vault path is never passed to the subject, so no result or doc names it. Changing the marker would weaken existing tests and results. |
| ADR-003 | How the Vibe leg skips permission prompts | Add `--auto-approve` to the Vibe launch argv and `AI_SESSION_CHILD=1` to the child env. The print-mode `accept-edits` policy denies bash with a message that a headless run cannot approve and still exits 0, which is why all three Vibe cells are `refused` with a missing artifact; the peer contract names `--auto-approve` for a shell-needing dispatch, and the runner's own comment already says every leg skips permission prompts. |
| ADR-004 | How the Pi leg shows progress | Add `--mode json` and normalize the JSONL event stream for scoring rather than raising a leg-specific watchdog. A raised watchdog hides a genuinely stuck run and still yields no progress data; JSON events give the runner activity lines throughout the run while the base default watchdog stays at 120000 ms. Scoring still reads extracted text and tool events, and the transcript keeps the raw lines. The operator-approved per-leg `budgetMultiplier: 2` later scales the effective hard budget and watchdog window for `pi-opencode-go-flash` and `opencode-go-flash` beside JSON progress; the base default stays 120000 ms and every effective value is recorded in the result. The Pi leg was `pi-openscale-flash` when the calibration ran and was renamed by the merged-main OpenScale retirement. |
| ADR-005 | How the rerun proves sequentiality | Run the nine cells one at a time and verify from each result's `startedAt` and `endedAt` that no next cell starts before the previous cell ends. The Phase 013 results contain five overlapping pairs, so the claimed sequence was not true; the timestamp check makes the next round auditable from its own files. |
| ADR-006 | How non-graded cells are reported | Record the outcome status, reason and classification from each result JSON verbatim in the evidence index, and never write a cell as graded unless its result says `graded`. The target is at least one graded run per leg; a leg that cannot reach it keeps its exact reason and blocks closure rather than inventing a pass. |
| ADR-007 | How the false-void doc gap closes | Write literal key paths as the placeholder `outcome-keys/<key_id>` and add the `OUTCOME_KEY_PATH_LITERAL` documentation drift rule that fails on any real committed key directory name after `outcome-keys/` in Markdown, code and test files outside the key tree, the benchmark runner and scorer files and machine artifacts under `specs/**/evidence/`; authored Markdown and code under evidence folders remain scanned. Removing docs from the subject reach is not enough while specs are browsable, and weakening the leak guard's marker would break its existing tests and results; rewriting the docs and failing the drift check keeps the guard unchanged. |
| ADR-008 | How the vault survives signals and crashes | Restore the staged key tree on `SIGINT` and `SIGTERM` as well as in `finally`, write a vault marker naming the original tree while staged, and have `recoverOutcomeKeyTree` self-heal a missing in-tree tree from an earlier marker before any other startup work. When neither the in-tree tree nor a marker exists, refuse with exit 2 and a clear error rather than running without keys. The marker makes an abrupt kill recoverable on the next run without weakening the fail-closed rule. |
| ADR-009 | How the review findings land | Fix every confirmed finding at the producer, group duplicates into one requirement and task, extend REQ-003 and REQ-004 for findings already covered by the Vibe and Pi work, and turn the five doc-only findings into doc tasks under REQ-020. No finding was rejected after reading the code; the effort finding is kept as a task because the docs promised a high rerun that the hard-coded max argv could not execute, even though the evidence index is where the effective effort is recorded. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: During a keyed run the repository checkout and the fixture copy contain no `outcome-keys/` tree, no `key.json` and no `heldout-check.cjs`; after the run the committed key tree is restored, and `scanForKeyExposure` still voids a canary or key-path hit.
- **SC-002**: A test asserts that the workspace and fixture copy cannot see the key tree during a run and that no scenario prompt or fixture copy names the key tree.
- **SC-003**: `buildLegLaunch('vibe-flash', ...)` argv carries `--auto-approve` with `AI_SESSION_CHILD=1` in the child env and no `--thinking`, and the test file asserts `--auto-approve`.
- **SC-004**: `buildLegLaunch('pi-opencode-go-flash', ...)` argv carries `--mode json`; `extractPiEventText` extracts text and tool events for scoring; the watchdog sees progress from event lines and a unit test asserts both. The historical calibration ran on the pre-retirement `pi-openscale-flash` leg.
- **SC-005**: Nine calibration result JSONs exist under `016-calibration-isolation-rerun/evidence/` with no overlapping run windows, the evidence index names every result file with its status and exact reason, each leg has at least one `graded` cell or its exact non-graded reason, and phase 010's T004 and T032 evidence notes point here.
- **SC-006**: The behavior-benchmark node suites print `all assertions passed` and pass, runtime vitest passes, contract and documentation drift checks exit 0, and `validate.sh --strict` prints `RESULT: PASSED` on this packet and phase 010.
- **SC-007**: The benchmark README, framework and tests README document the key staging rule, the Vibe and Pi fixes and the evidence location, and every edited Markdown file passes the document validator.
- **SC-008**: No authored Markdown, code or test file under the rule's scope spells a literal real key-id path; docs use `outcome-keys/<key_id>`, `OUTCOME_KEY_PATH_LITERAL` fails on a literal path, skips runner/scorer files and machine evidence artifacts, still scans authored evidence Markdown and code, and passes clean; this packet's own four docs contain no literal real key-id path.
- **SC-009**: The vault restores on `SIGINT`, `SIGTERM` and in `finally`, startup self-heal restores a missing in-tree tree from an earlier marker before anything else, a missing tree with no marker refuses with exit 2 naming the missing tree, and a mid-flight kill test proves the tree is back.
- **SC-010**: The runner preflight refuses a missing or drifted binary or unconfirmable flag with exit 2 before spawn; `--samples > 1` refusal exits 2; `buildSpawnArgs` matches `buildLegLaunch` for `vibe-flash`; the Vibe key is redacted from the transcript; Vibe temp dirs are removed; keychain failures name their cause; Pi spawns `pi` directly with its headless env and doubled budget and a child exit 75 is crash-labeled, not `slot_timeout`; command paths stay inside `.skilled/commands`; the suite pins the Vibe descriptor argv and result `commandStart`; and the effort override records `high` in the result. The merged-main OpenScale retirement removed the slot wrapper, `OPENSCALE_SLOT_WAIT` and the slot-timeout class.
- **SC-011**: Phase 010's acceptance-criteria closure statement, the parent spec `Remaining` row, the runtime feature catalog stop-reason count, the Phase 013 evidence overlap statement and Phase 013 `AC-006`'s nine-result count are corrected and their task verifies pass.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `opencode`, `vibe` 3.2.1 and `pi` 1.10.0 binaries, the OpenCode Go login, the `ai.mistral.vibe` keychain item and at calibration time the OpenScale key | A missing binary or credential produces ungraded cells instead of calibration results | Probe before the round, refuse before spawn with the missing input named, and record a refused cell with its exact reason. The merged-main OpenScale retirement removed the OpenScale key requirement; the Pi leg now uses the OpenCode Go login |
| Dependency | Phase 010 fixtures, keys and `outcome-score.cjs`; Phase 013 legs and command-start rule | The rerun has nothing to score or start without them | Build on the existing committed fixtures, keys and legs; keep the key tree content unchanged and restore it after every run |
| Dependency | OpenScale two-slot wrapper `openscale-slot.sh` (retired) | While the route existed, a busy machine could return exit 75 `slot_timeout` | The recorded calibration ran sequentially and recorded wrapper exit 75 as `env_error` with `reason: "slot_timeout"`; the retirement deleted the wrapper and removed `OPENSCALE_SLOT_WAIT` and the slot-timeout class |
| Risk | Staging the shared key tree mutates a tracked path during a run | A crash between stage and restore could leave `outcome-keys/` missing | Restore in `finally` and on `SIGINT`/`SIGTERM`, write a vault marker while staged, let `recoverOutcomeKeyTree` restore a missing tree from an earlier marker on startup, and fail closed with exit 2 if both the tree and any marker are missing; a mid-flight kill test proves the tree is back; the nine-cell round runs one process at a time |
| Risk | Docs, code and test files spell a literal key path that a browsing subject prints and is voided for | A subject that reads specs is voided as `key_exposure` even with the keys staged out of the checkout | Write `outcome-keys/<key_id>` placeholders only and add the `OUTCOME_KEY_PATH_LITERAL` drift rule that fails on a literal real key-id path in Markdown, code and test files under its scope |
| Risk | Moving keys out of the checkout does not create an OS boundary | A same-user child could guess a temp path or inspect the parent process with enough effort | Keep the vault path random and out of argv, env, prompt and transcript; keep the canary and key-path leak guard and its tests; state the limit in `framework.md` rather than claiming an OS sandbox |
| Risk | Pi JSON event schema varies across Pi versions | Scoring or dispatch regexes may miss text in a changed event shape | `extractPiEventText` parses line by line, extracts known text/tool fields, passes unknown events through as raw lines, and the unit test pins both a text and a tool event |
| Risk | A live cell still fails after the fixes | A cell remains ungraded or void and the closure target is unmet | Record the result's exact status, reason and classification in the evidence index; never write a non-graded cell as graded; leave the task open if a leg lacks any graded cell |
| Risk | Vibe `--auto-approve` removes approval prompts the benchmark relied on for safety | The subject can run shell commands in the checkout | The benchmark already runs subjects with `--auto`, the command surface requires shell execution, and the evidence lives only under the packet; the runner keeps the leak guard and the Pi direct `pi` launch with its headless env |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The hermetic suites gain no live model call; the new isolation, Vibe and Pi cases run in the existing node suites.
- **NFR-P02**: The nine-cell round runs one cell at a time and never overlaps two runs. The recorded pre-retirement round also ran a Pi cell through the two-slot wrapper and never held more than one slot; the retirement removed the wrapper and slot cap, and at HEAD the Pi leg is a direct `pi` spawn.

### Security
- **NFR-S01**: No sealed key canary, key path, dotenv value or credential appears in the subject-visible workspace, fixture copy, prompt, transcript, result JSON or evidence index during a run; the Vibe key is child-env only and is redacted from every transcript and captured output line, and `readVibeKey` names the real keychain failure cause.
- **NFR-S02**: The key-tree staging restores the committed tree on every exit path, including `SIGINT` and `SIGTERM`, self-heals a missing tree from an earlier vault marker on startup, refuses when neither tree nor marker exists, and keeps `scanForKeyExposure` intact, so a run that prints the canary or names `outcome-keys/<key_id>` still voids. No authored Markdown, code or test file under the `OUTCOME_KEY_PATH_LITERAL` rule's scope spells a literal real key-id path.
- **NFR-S03**: The Vibe temporary home and scratch cwd are removed on every exit path, and `resolveCommandStart` cannot read a command file outside `.skilled/commands`.

### Reliability
- **NFR-R01**: A missing key tree and marker, missing or drifted leg binary or flag, missing Vibe keychain item or missing command file refuses before or at spawn and names the missing input; a refused cell is never `graded`, and `--samples > 1` preserves the exit-2 refusal. The retired OpenScale slot wait and busy-slot refusal are gone at HEAD, and a Pi child exit 75 is classified by its own cause.
- **NFR-R02**: `stageOutcomeKeyTree`, `recoverOutcomeKeyTree`, `preflightLeg`, `extractPiEventText` and `buildLegLaunch` are deterministic for the same inputs, so two runs of the same cell differ only in model behavior and timing, and `buildSpawnArgs` matches `buildLegLaunch` for a descriptor-backed leg.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a scenario with no `outcome` block runs without staging a key tree and leaves the key tree untouched; a Pi event line that is not JSON passes through `extractPiEventText` unchanged.
- Maximum input: nine cells run strictly one at a time; a Pi run emits many small JSON lines and each line resets the 120000 ms watchdog, while a genuinely silent Pi run still hits the watchdog.
- Failure path: a missing key tree with no vault marker refuses with exit 2 naming the missing key tree; a spawn error, watchdog kill or hard timeout restores the key tree in `finally`, `SIGINT` and `SIGTERM` restore it and exit 130 or 143, an abrupt kill leaves the marker and the next run self-heals the tree before loading anything, and a non-graded cell carries its exact reason and never appears as graded in the index.
- Doc path: an authored Markdown, code or test file that spells a literal real key-id path fails `OUTCOME_KEY_PATH_LITERAL`; the placeholder `outcome-keys/<key_id>` and wildcard forms pass, and machine run artifacts under evidence folders are skipped while authored Markdown and code there are scanned.
- Launch refusal: `--samples 2` with a missing Vibe key exits 2 rather than 3; a missing or drifted binary or flag fails preflight at exit 2; a Pi child exiting 75 is crash-labeled by its own cause and never called `slot_timeout`; a command name containing `..` that leaves `.skilled/commands` exits 2. The merged-main OpenScale retirement removed the pre-retirement slot wait and `slot_timeout` path.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | One runner, one main test file, benchmark docs, a doc inventory, nine live cells and one evidence folder |
| Risk | 9/25 | Workspace key isolation, credential handling, live provider spend and one phase 010 task amendment |
| Research | 7/20 | Phase 013 results, runner key and leg code, the Vibe and Pi contracts and the drift checks were read before planning |
| **Total** | **26/70** | Level 2 |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. The key isolation design is ADR-001 and is justified in `plan.md`; the Vibe and Pi choices are ADR-003 and ADR-004; whether a leg reaches a graded cell is answered by the rerun's actual result files, not by the plan.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Calibration legs: ../013-deepseek-calibration-legs/
- Outcome fixtures: ../010-outcome-quality-fixtures/
- Behavior benchmark framework: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md
- Runner: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs
- Vibe dispatch: .skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md
- Pi dispatch: .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md
