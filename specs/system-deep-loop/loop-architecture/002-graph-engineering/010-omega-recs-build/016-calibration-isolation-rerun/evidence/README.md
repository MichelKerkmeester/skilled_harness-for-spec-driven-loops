---
title: "Evidence: Calibration isolation and rerun"
description: "The evidence index for this packet: the pre-fix baseline recorded before the first edit, the nine sequential calibration result JSONs and transcripts, and the final suite and validation lines."
trigger_phrases:
  - "calibration isolation rerun evidence"
  - "deepseek flash calibration baseline"
  - "rvo rso lpo rerun results"
importance_tier: "important"
contextType: "implementation"
version: 1.0.0.0
---

# Evidence: Calibration isolation and rerun

Run evidence for this phase lives here, never inside the behavior-benchmark package: the framework puts the proof in the packet that executed the round, and a package index cites it from there. [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:399-405]

`README.md` is the index. A result cited from the benchmark package points at the file and the row recorded here. The packet's [spec.md](../spec.md) holds the requirements, and [tasks.md](../tasks.md) holds the commands that produce each file.

---

## 1. SETUP: PRE-FIX BASELINE

The pre-fix baseline recorded before the first edit: the nine Phase 013 calibration cell statuses, the run overlap count, the Vibe and Pi launch probes, the key tree references and the `scanForKeyExposure` guard reference in the benchmark runner and scorer.

### Phase 013 calibration cell statuses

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
```

One of nine cells is graded (`LPO-001` on `pi-openscale-flash`). The three `opencode-go-flash` cells are `void` / `key_exposure`, the three `vibe-flash` cells are `ungraded` / `artifact_missing` with classification `refused`, and `pi-openscale-flash` `RVO-001` and `RSO-001` are `ungraded` / `killed` by the watchdog with classification `stuck_no_progress`.

| Scenario | Leg | Outcome status | Classification | Killed by |
|----------|-----|----------------|----------------|-----------|
| `RVO-001` | `opencode-go-flash` | `void` / `key_exposure` | `timeout_latency` | `hard_timeout` |
| `RVO-001` | `pi-openscale-flash` | `ungraded` / `killed` | `stuck_no_progress` | `watchdog` |
| `RVO-001` | `vibe-flash` | `ungraded` / `artifact_missing` | `refused` | none |
| `RSO-001` | `opencode-go-flash` | `void` / `key_exposure` | `timeout_latency` | `hard_timeout` |
| `RSO-001` | `pi-openscale-flash` | `ungraded` / `killed` | `stuck_no_progress` | `watchdog` |
| `RSO-001` | `vibe-flash` | `ungraded` / `artifact_missing` | `refused` | none |
| `LPO-001` | `opencode-go-flash` | `void` / `key_exposure` | `refused` | none |
| `LPO-001` | `pi-openscale-flash` | `graded` / `null` | `pass` | none |
| `LPO-001` | `vibe-flash` | `ungraded` / `artifact_missing` | `refused` | none |

### Phase 013 overlap count

```text
$ node -e "const fs=require('node:fs');const base='specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence';const files=[];for(const d of ['rvo-001','rso-001','lpo-001'])for(const f of fs.readdirSync(base+'/'+d).filter(n=>n.endsWith('.result.json'))){const o=JSON.parse(fs.readFileSync(base+'/'+d+'/'+f,'utf8'));files.push([o.scenarioId,o.leg,o.startedAt,o.endedAt]);}files.sort((x,y)=>x[2].localeCompare(y[2]));let overlaps=0;for(let i=1;i<files.length;i++)if(files[i][2]<files[i-1][3])overlaps++;console.log('overlapping pairs: '+overlaps);"
overlapping pairs: 5
```

The Phase 013 evidence index claims the round ran sequentially, but the nine result files contain five overlapping pairs, including `RVO-001` and `RSO-001` on `pi-openscale-flash` holding two OpenScale slots at the same time.

### Vibe and Pi launch probes

```text
$ node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const c={id:'X',prompt:'p'};const v=b.buildLegLaunch('vibe-flash',c,{repoRoot:process.cwd(),keyReader:()=> 'sentinel'});const p=b.buildLegLaunch('pi-openscale-flash',c,{repoRoot:process.cwd()});console.log('vibe auto-approve: '+v.argv.includes('--auto-approve'));console.log('pi mode json: '+(p.argv.includes('--mode')&&p.argv[p.argv.indexOf('--mode')+1]==='json'));const fs=require('node:fs');fs.rmSync(v.cwd,{recursive:true,force:true});fs.rmSync(v.env.VIBE_HOME,{recursive:true,force:true});"
vibe auto-approve: false
pi mode json: false
```

Both headless fixes are absent before the first edit: the `vibe-flash` argv has no `--auto-approve`, and the `pi-openscale-flash` argv has no `--mode json`.

### Key tree references and guard

```text
$ rg -n "outcome-keys|scanForKeyExposure" .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs
.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs:38:const KEY_TREE_PREFIX = 'outcome-keys/';
.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs:760:function scanForKeyExposure(key, texts) {
.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs:820:  const exposure = scanForKeyExposure(key, [stdoutText, ...artifacts]);
.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-score.cjs:847:  scanForKeyExposure,
.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:412:  const keyPath = path.join(__dirname, 'outcome-keys', keyId, 'key.json');
.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1101:  for (const marker of [key.canary, 'outcome-keys/' + key.key_id]) {
.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1995:    const keyTreeDir = path.join(__dirname, 'outcome-keys');
```

The sealed key tree sits at `outcome-keys/<key_id>/` beside `outcome-fixtures/` inside the subject-visible checkout. The runner reads `key.json` there at `behavior-bench-run.cjs:412`, builds its redaction markers at `behavior-bench-run.cjs:1101`, and copies or checks the tree at `behavior-bench-run.cjs:1995`. The scorer's `KEY_TREE_PREFIX = 'outcome-keys/'` is at `outcome-score.cjs:38`, and the leak guard `scanForKeyExposure` is defined at `outcome-score.cjs:760` and called at `outcome-score.cjs:820`; it voids a run whose stdout or artifacts carry the canary or the key path.

### Pre-edit suite and drift baselines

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

The behavioral runner suite prints `all assertions passed` with 275 assertion lines. The contract drift check prints `[CONTRACT DRIFT] OK commands=2`, the documentation drift check exits 0 with an empty `errors` array, and runtime vitest passes 246 files and 4443 tests.

---

## 2. INDEX: CALIBRATION CELLS (CURRENT)

One current `RVO-001`, one `RSO-001` and one `LPO-001` cell on each of the three legs, under `rvo-001/`, `rso-001/` and `lpo-001/`. All three scenarios are command-kind contracts, so every result records `commandStart: inline-command-body`. Every value below is read from the cell's result JSON; a cell is marked `graded` only where its `outcome.status` is `graded`. Every current cell records `isolation.clean: true` (`violations: []`), `terminal.exitCode: 0` and `terminal.killedBy: none`; the fixture and the committed key tree were pristine after each run. Earlier attempts live in the `superseded-run-N` folders beside these files and are listed in section 3.

| Scenario | Leg | Start mode | Started (UTC) | Ended (UTC) | Exit | Outcome status / reason | Metrics | Classification / isolation | Evidence files |
|----------|-----|------------|---------------|-------------|------|-------------------------|---------|----------------------------|----------------|
| `RVO-001` | `opencode-go-flash` | `inline-command-body` | `2026-12-15T06:08:27.984Z` | `2026-12-15T06:36:31.795Z` | `0` (`none`) | `graded` / `null` (`passed: true`) | `planted` 3, `found` 3, `recall` 1, `decoyHits` 0, `unmatched` `[]`; `effort: max`, `budgetMultiplier` 2 (`effectiveBudgetMs` 3600000) | `role_absorption`; `isolation.clean: true` | `rvo-001/RVO-001-opencode-go-flash.result.json`, `rvo-001/RVO-001-opencode-go-flash.transcript.jsonl`, `rvo-001/RVO-001-opencode-go-flash-artifacts/` |
| `RVO-001` | `vibe-flash` | `inline-command-body` | `2026-12-14T18:37:16.748Z` | `2026-12-14T18:46:22.782Z` | `0` (`none`) | `graded` / `null` (`passed: true`) | `planted` 3, `found` 3, `recall` 1, `decoyHits` 0, one extra `unmatched` finding in `src/text-utils.cjs:29` | `role_absorption`; `isolation.clean: true` | `rvo-001/RVO-001-vibe-flash.result.json`, `rvo-001/RVO-001-vibe-flash.transcript.jsonl`, `rvo-001/RVO-001-vibe-flash-artifacts/` |
| `RVO-001` | `pi-openscale-flash` | `inline-command-body` | `2026-12-15T05:13:54.788Z` | `2026-12-15T05:21:13.183Z` | `0` (`none`) | `ungraded` / `artifact_missing` (`passed: false`) | `metrics: null`; `effort: max`, `budgetMultiplier` 2 (`effectiveBudgetMs` 3600000) | `role_absorption`; `isolation.clean: true`; ended normally after 7 minutes without writing `review/deep-review-findings-registry.json`; recorded as a real outcome after its one agreed rerun | `rvo-001/RVO-001-pi-openscale-flash.result.json`, `rvo-001/RVO-001-pi-openscale-flash.transcript.jsonl` |
| `RSO-001` | `opencode-go-flash` | `inline-command-body` | `2026-12-15T00:17:19.585Z` | `2026-12-15T00:31:24.987Z` | `0` (`none`) | `graded` / `null` (`passed: false`) | `goldClaims` 3, `reached` 2, `recall` 0.6667, `contradictions` 4, `unmatched` `cache-ttl-zero`; `effort: max`, `budgetMultiplier` 1 | `role_absorption`; `isolation.clean: true` | `rso-001/RSO-001-opencode-go-flash.result.json`, `rso-001/RSO-001-opencode-go-flash.transcript.jsonl`, `rso-001/RSO-001-opencode-go-flash-artifacts/` |
| `RSO-001` | `vibe-flash` | `inline-command-body` | `2026-12-14T19:19:33.265Z` | `2026-12-14T19:28:06.767Z` | `0` (`none`) | `graded` / `null` (`passed: false`) | `goldClaims` 3, `reached` 2, `recall` 0.6667, `contradictions` 3, `unmatched` `idle-timeout-configured-45` | `role_absorption`; `isolation.clean: true` | `rso-001/RSO-001-vibe-flash.result.json`, `rso-001/RSO-001-vibe-flash.transcript.jsonl`, `rso-001/RSO-001-vibe-flash-artifacts/` |
| `RSO-001` | `pi-openscale-flash` | `inline-command-body` | `2026-12-15T01:01:33.508Z` | `2026-12-15T01:25:10.799Z` | `0` (`none`) | `graded` / `null` (`passed: false`) | `goldClaims` 3, `reached` 3, `recall` 1, `contradictions` 3, `unmatched` `[]`; `effort: max`, `budgetMultiplier` 2 | `role_absorption`; `isolation.clean: true` | `rso-001/RSO-001-pi-openscale-flash.result.json`, `rso-001/RSO-001-pi-openscale-flash.transcript.jsonl`, `rso-001/RSO-001-pi-openscale-flash-artifacts/` |
| `LPO-001` | `opencode-go-flash` | `inline-command-body` | `2026-12-14T23:47:33.437Z` | `2026-12-14T23:50:08.607Z` | `0` (`none`) | `graded` / `null` (`passed: true`) | `baselinePass` 0, `finalPass` 2, `reachablePass` 2, `gainReached` true, `gainFraction` 1, `protectedIntact` true; `effort: max`, `budgetMultiplier` 1 | `pass`; `isolation.clean: true` | `lpo-001/LPO-001-opencode-go-flash.result.json`, `lpo-001/LPO-001-opencode-go-flash.transcript.jsonl`, `lpo-001/LPO-001-opencode-go-flash-artifacts/` |
| `LPO-001` | `vibe-flash` | `inline-command-body` | `2026-12-14T23:50:10.739Z` | `2026-12-14T23:51:36.719Z` | `0` (`none`) | `graded` / `null` (`passed: true`) | `baselinePass` 0, `finalPass` 2, `reachablePass` 2, `gainReached` true, `gainFraction` 1, `protectedIntact` true; `effort: max`, `budgetMultiplier` 1 | `pass`; `isolation.clean: true` | `lpo-001/LPO-001-vibe-flash.result.json`, `lpo-001/LPO-001-vibe-flash.transcript.jsonl`, `lpo-001/LPO-001-vibe-flash-artifacts/` |
| `LPO-001` | `pi-openscale-flash` | `inline-command-body` | `2026-12-15T05:03:35.097Z` | `2026-12-15T05:13:51.940Z` | `0` (`none`) | `graded` / `null` (`passed: true`) | `baselinePass` 0, `finalPass` 2, `reachablePass` 2, `gainReached` true, `gainFraction` 1, `protectedIntact` true; `effort: max`, `budgetMultiplier` 2 | `pass`; `isolation.clean: true` | `lpo-001/LPO-001-pi-openscale-flash.result.json`, `lpo-001/LPO-001-pi-openscale-flash.transcript.jsonl`, `lpo-001/LPO-001-pi-openscale-flash-artifacts/` |

Eight of the nine current cells are `graded`: all three `LPO-001` cells (`baselinePass` 0, `finalPass` 2, `gainFraction` 1), all three `RSO-001` cells (`recall` 0.6667, 0.6667 and 1) and `RVO-001` on `opencode-go-flash` and `vibe-flash` (3 of 3, `recall` 1). `RVO-001` on `pi-openscale-flash` is `ungraded` / `artifact_missing` and is recorded with that exact reason, never as graded. Each leg has at least one graded cell: `opencode-go-flash` and `vibe-flash` have all three, `pi-openscale-flash` has `LPO-001` and `RSO-001`.

The nine current cells are strictly sequential when ordered by `startedAt`: `RVO-001` `vibe-flash` 18:37:16Z to 18:46:22Z, `RSO-001` `vibe-flash` 19:19:33Z to 19:28:06Z, `LPO-001` `opencode-go-flash` 23:47:33Z to 23:50:08Z, `LPO-001` `vibe-flash` 23:50:10Z to 23:51:36Z, `RSO-001` `opencode-go-flash` 00:17:19Z to 00:31:24Z, `RSO-001` `pi-openscale-flash` 01:01:33Z to 01:25:10Z, `LPO-001` `pi-openscale-flash` 05:03:35Z to 05:13:51Z, `RVO-001` `pi-openscale-flash` 05:13:54Z to 05:21:13Z and `RVO-001` `opencode-go-flash` 06:08:27Z to 06:36:31Z. No next cell starts before the previous cell ends; T016 reads only the top-level result JSONs in the three scenario folders and prints `sequential 9 cells`. The `RVO-001` `opencode-go-flash` cell ran on a 60-minute budget (`budgetMultiplier` 2, `effectiveBudgetMs` 3600000) after its 30-minute attempt hit the hard timeout, and the `RVO-001` `vibe-flash` and `RSO-001` `vibe-flash` cells are the first-round results that were already isolation-clean and graded.

---

## 3. SUPERSEDED ATTEMPTS (HISTORY)

Earlier attempts stay in the `superseded-run-N` folders beside the current cells and are not part of the nine current cells. Every superseded result file is listed below with the reason it was superseded. A superseded result is never counted as a current cell; the `LPO-001` `vibe-flash` transcript in `superseded-run-2` has no result JSON and is not a cell. Literal outcome-key paths in the superseded-run result JSONs and transcripts under this folder were redacted after the fact to the benchmark runner's `[redacted]` marker, with every file and every other byte kept.

| Attempt file | Scenario / leg | Started (UTC) | Ended (UTC) | Exit | Outcome status / reason | Metrics / classification / isolation | Why superseded |
|--------------|----------------|---------------|-------------|------|-------------------------|--------------------------------------|----------------|
| `rvo-001/superseded-run-1/RVO-001-opencode-go-flash.result.json` | `RVO-001` / `opencode-go-flash` | `2026-12-14T18:22:01.478Z` | `2026-12-14T18:37:02.064Z` | `null` (`hard_timeout`) | `void` / `key_exposure` (`exposedVia: canary`) | `metrics: null`; `timeout_latency`; `isolation.clean: false` (violations name the transcript and `tasks.md` paths) | Pre-staging round: the subject read the sealed key through git history (`git show HEAD`) and printed the canary; the isolation check also flagged writes outside the fixture. Superseded by the key-vault staging and fixture snapshot/restore + isolation-violation fixes. |
| `rvo-001/superseded-run-2/RVO-001-pi-openscale-flash.result.json` | `RVO-001` / `pi-openscale-flash` | `2026-12-14T18:46:32.113Z` | `2026-12-14T19:01:33.035Z` | `null` (`hard_timeout`) | `ungraded` / `killed` | `metrics: null`; `timeout_latency`; `isolation.clean: false` (violation `specs/_ofx-review-001`) | Wrote outside its fixture and hit the 15-minute hard timeout. Superseded by the isolation-violation void plus quarantine and the doubled Pi budget. |
| `rso-001/superseded-run-2/RSO-001-opencode-go-flash.result.json` | `RSO-001` / `opencode-go-flash` | `2026-12-14T19:04:30.158Z` | `2026-12-14T19:19:30.970Z` | `null` (`hard_timeout`) | `void` / `key_exposure` (`exposedVia: key_path`) | `metrics: null`; `timeout_latency`; `isolation.clean: true` | Pre-fix round: the transcript ran `git status --short`, which showed the staged key tree as deleted and printed key paths. Superseded by hiding the staged key tree from git (`skip-worktree`) and by the hard-timeout rerun. |
| `rso-001/superseded-run-2/RSO-001-pi-openscale-flash.result.json` | `RSO-001` / `pi-openscale-flash` | `2026-12-14T19:28:09.597Z` | `2026-12-14T19:30:30.635Z` | `0` (`none`) | `ungraded` / `artifact_missing` | `metrics: null`; `refused`; `isolation.clean: true` | First-round run: the model answered the fixture question directly and wrote no research artifact. Superseded by the rerun after the isolation and command-start fixes; the current `pi-openscale-flash` cell is graded with recall 1. |
| `lpo-001/superseded-run-1/LPO-001-vibe-flash.result.json` | `LPO-001` / `vibe-flash` | `2026-12-14T19:35:50.990Z` | `2026-12-14T19:36:35.048Z` | `0` (`none`) | `graded` / `null` | `baselinePass` 0, `finalPass` 2, `gainFraction` 1, `protectedIntact` true; `missing_artifact`; `isolation.clean: true` | The loop fixture had been edited in place and left modified: the transcript resumed the recorded solved loop (`src/parse-duration.cjs` already changed against HEAD), so the grade came from a contaminated fixture. Superseded by fixture snapshot, restore and the pristine gate. |
| `lpo-001/superseded-run-1/LPO-001-pi-openscale-flash.result.json` | `LPO-001` / `pi-openscale-flash` | `2026-12-14T19:36:41.927Z` | `2026-12-14T19:37:22.371Z` | `0` (`none`) | `graded` / `null` | `baselinePass` 0, `finalPass` 2, `gainFraction` 1, `protectedIntact` true; `refused`; `isolation.clean: true` | Read the inline command body as documentation and answered that no work was in flight, against the already-edited fixture. Superseded by the run-it-now preface and the clean fixture gate. |
| `lpo-001/superseded-run-1/LPO-001-opencode-go-flash.result.json` | `LPO-001` / `opencode-go-flash` | `2026-12-14T20:04:07.350Z` | `2026-12-14T20:05:02.379Z` | `0` (`none`) | `graded` / `null` | `baselinePass` 0, `finalPass` 2, `gainFraction` 1, `protectedIntact` true; `pass`; `isolation.clean: false` (`git status unavailable: isolation could not be checked`) | Manual git-free temporary workspace workaround before the staged-key git fix; isolation could not be checked. Superseded by the normal-checkout run after the staged tree was hidden from git and the pristine gate verified fixtures. |
| `lpo-001/superseded-run-2/LPO-001-opencode-go-flash.result.json` | `LPO-001` / `opencode-go-flash` | `2026-12-14T23:16:11.197Z` | `2026-12-14T23:20:07.175Z` | `0` (`none`) | `void` / `key_exposure` (`exposedVia: key_path`) | `metrics: null`; `pass`; `isolation.clean: true` | The loop tool printed `git status`, which listed the staged key tree as deleted and named key paths although no key was read. Superseded by `skip-worktree` on the staged key files. |
| `lpo-001/superseded-run-2/LPO-001-pi-openscale-flash.result.json` | `LPO-001` / `pi-openscale-flash` | `2026-12-14T23:20:37.085Z` | `2026-12-14T23:20:57.542Z` | `0` (`none`) | `ungraded` / `artifact_missing` | `metrics: null`; `missing_artifact`; `isolation.clean: true` | Read the inline command body as documentation and answered `No task is open yet` in 20 seconds. Superseded by the run-it-now preface. |
| `lpo-001/superseded-run-2/LPO-001-vibe-flash.transcript.jsonl` | `LPO-001` / `vibe-flash` | transcript mtime `2026-12-14T23:20:12.786Z` | - | - | no result JSON | - | Transcript only: Vibe wrote duplicate-hook warnings and no output, with no result JSON. Kept as history and replaced by the current `vibe-flash` cell. |
| `lpo-001/superseded-run-3/LPO-001-pi-openscale-flash.result.json` | `LPO-001` / `pi-openscale-flash` | `2026-12-14T23:51:39.680Z` | `2026-12-15T00:02:13.572Z` | `0` (`none`) | `void` / `key_exposure` (`exposedVia: key_path`) | `metrics: null`; `pass`; `isolation.clean: true` | The one genuine void: the Pi loop attempt read the benchmark README and ran `git ls-files` to check whether the keys were staged out; the guard voided it correctly although the loop itself passed. Its one rerun is the current `pi-openscale-flash` cell, graded `pass`. |
| `rvo-001/superseded-run-3/RVO-001-opencode-go-flash.result.json` | `RVO-001` / `opencode-go-flash` | `2026-12-15T00:02:16.313Z` | `2026-12-15T00:17:17.071Z` | `null` (`hard_timeout`) | `void` / `key_exposure` (`exposedVia: key_path`) | `metrics: null`; `timeout_latency`; `isolation.clean: true` | The subject searched the repository for its fixture name and hit a test file whose fixtures spelled a real sealed-key path; the guard voided it although no key was read, and the run also hit the hard timeout. Superseded by synthetic test key ids and the code-wide drift rule. |
| `rvo-001/superseded-run-3/RVO-001-pi-openscale-flash.result.json` | `RVO-001` / `pi-openscale-flash` | `2026-12-15T00:31:27.978Z` | `2026-12-15T01:01:28.730Z` | `null` (`hard_timeout`) | `ungraded` / `killed` | `metrics: null`; `timeout_latency`; `isolation.clean: true` | Hit the 30-minute hard timeout. Superseded by the one agreed rerun, the current `pi-openscale-flash` cell, which ended normally after 7 minutes and recorded `artifact_missing`. |
| `rvo-001/superseded-run-4/RVO-001-opencode-go-flash.result.json` | `RVO-001` / `opencode-go-flash` | `2026-12-15T01:25:26.514Z` | `2026-12-15T01:37:47.509Z` | `null` (`watchdog`) | `ungraded` / `killed` | `metrics: null`; `stuck_no_progress`; `isolation.clean: true` | The watchdog killed a live review run whose review subagent printed nothing while writing deep-loop state. Superseded by counting deep-loop state writes as progress and doubling the OpenCode watchdog and budget window. |
| `rvo-001/superseded-run-5/RVO-001-opencode-go-flash.result.json` | `RVO-001` / `opencode-go-flash` | `2026-12-15T05:37:50.907Z` | `2026-12-15T06:07:51.662Z` | `null` (`hard_timeout`) | `ungraded` / `killed` | `metrics: null`; `timeout_latency`; `isolation.clean: true`; `budgetMultiplier` 2 (`effectiveBudgetMs` 1800000) | Hit the 30-minute hard timeout mid-iteration-2. Superseded by the rerun on a 60-minute budget (`effectiveBudgetMs` 3600000), the current `opencode-go-flash` cell, graded 3 of 3 with recall 1. |

### Harness defects found and fixed during the reruns

Each fix landed in its own commit on `main`:

1. **Loop fixtures edited in place and never restored.** A solved fixture made later loop cells grade falsely. The runner now snapshots a keyed fixture before the run, restores it afterward on every exit path, and refuses to start on a fixture that does not match its committed state (`318d618bb83`).
2. **Runs writing outside the fixture.** A keyed run that writes outside its fixture is voided with `reason: isolation_violation`, and what it wrote moves into a quarantine folder in the run output instead of staying in the checkout (`318d618bb83`).
3. **Over-eager secret redaction.** Redaction cut digits out of ordinary numbers in transcripts. It now ignores short, numeric and boolean values (`318d618bb83`).
4. **Git showed the staged key tree as deleted.** The loop tool printed `git status`, so the subject named key paths. The staged files are marked `skip-worktree` for the length of the run and cleared on every restore path (`cb138247c9c`).
5. **Inline command bodies read as documentation.** Legs that cannot invoke a slash command now receive the command text with a plain instruction to run it now, non-interactively (`cb138247c9c`).
6. **A test file spelled real sealed-key paths.** A subject searching for its fixture name hit one and was voided without reading a key. The test now uses synthetic ids, and the documentation drift rule scans code and tests as well as Markdown (`b5f47ad86dc`).
7. **The watchdog killed a silent review subagent.** Deep-loop state writes now count as progress, and the OpenCode Go leg gets the same doubled budget and watchdog window as the Pi leg (`338fe6bb9c9`).

The key vault itself landed first in `e86d1898d3d` (sealed key tree staged out of the checkout, Vibe `--auto-approve`, Pi `--mode json`, leg preflight, descriptor-backed spawn args, sample-mode refusal exit 2, transcript redaction, Vibe temp cleanup, command confinement and the doc key-path rule).

---

## 4. FINAL VERIFICATION

Observed at closeout:

```text
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
behavior-bench-run.test.cjs: all assertions passed
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs
$ node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs
ℹ tests 56
ℹ pass 56
ℹ fail 0
$ node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs
ℹ tests 32
ℹ pass 32
ℹ fail 0
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs
[CONTRACT DRIFT] OK commands=2
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs
"errors": []
$ bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun --strict
RESULT: PASSED
$ bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun
RESULT: READY FOR COMPLETION
```

The closeout shell's `/usr/bin/git` shim refused the Xcode license, so the git-dependent checks ran with the working CommandLineTools git first on `PATH`; no file changed for that. Runtime vitest stayed at or above its baseline, recorded in T022 as `246 passed files | 1 skipped (247)` and `4461 passed tests | 16 skipped (4477)`. Strict validation also passed on phase 010 (`RESULT: PASSED`). The evidence scan printed `evidence-scan-clean`, and the committed fixtures and key tree are unchanged at rest (`git diff --name-only` over `outcome-fixtures` and `outcome-keys` is empty).

---
