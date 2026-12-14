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
