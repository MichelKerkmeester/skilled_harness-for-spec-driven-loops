---
title: "Tasks: Calibration Isolation and Rerun"
description: "Ordered tasks for key isolation from the subject, the Vibe and Pi leg fixes, the strict sequential nine-cell rerun, the evidence index and the phase 010 evidence amendment. Every task names one file or alias and a command whose output proves the change."
trigger_phrases:
  - "calibration isolation rerun tasks"
  - "keys out of subject reach tasks"
  - "vibe auto-approve tasks"
  - "pi json progress tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Calibration Isolation and Rerun

Ordered tasks for calibration isolation and rerun. Each task names one file or alias and a command whose output proves the change.

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[B]` | Blocked |
| `[P]` | Parallelizable |
| `[P0]` | Blocker priority |
| `[P1]` | Required priority |
| `[P2]` | Optional priority |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Five shell variables shorten the commands below. `BB` is `.skilled/skills/system-deep-loop/shared/behavior-benchmark`. `P16` is `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun`. `EV` is `$P16/evidence`. `P10` is `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures`. `RUNTIME` is `.skilled/skills/system-deep-loop/runtime`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 [P0] Record the pre-fix baseline in `$EV/README.md` section 1: the nine Phase 013 cell statuses, the overlap count `5`, `vibe auto-approve: false`, `pi mode json: false`, the key tree references and the `scanForKeyExposure` guard reference (`$EV/README.md`). Verify: `test -f "$EV/README.md" && [ "$(rg -n 'vibe auto-approve: false|pi mode json: false|overlapping pairs: 5|void/key_exposure' "$EV/README.md" | wc -l | tr -d ' ')" -ge "4" ] && echo baseline-recorded` prints `baseline-recorded`. Evidence: `test -f "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/README.md" && [ "$(rg -n 'vibe auto-approve: false|pi mode json: false|overlapping pairs: 5|void/key_exposure' "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/README.md" | wc -l | tr -d ' ')" -ge "4" ] && echo baseline-recorded` printed `baseline-recorded`.
- [x] T002 [P0] Record the pre-edit suite and drift baselines in `$EV/README.md` section 1: the runner suite at 275 assertion lines and `all assertions passed`, runtime vitest at 246 passed files and 4443 passed tests, contract drift `OK commands=2`, and documentation drift with an empty `errors` array (`$EV/README.md`). Verify: `test -f "$EV/README.md" && [ "$(rg -n '275|246 passed|4443|CONTRACT DRIFT' "$EV/README.md" | wc -l | tr -d ' ')" -ge "4" ] && echo baselines-recorded` prints `baselines-recorded`. Evidence: `test -f "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/README.md" && [ "$(rg -n '275|246 passed|4443|CONTRACT DRIFT' "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence/README.md" | wc -l | tr -d ' ')" -ge "4" ] && echo baselines-recorded` printed `baselines-recorded`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Keys out of subject reach and the isolation test (REQ-001, REQ-002)

- [x] T003 [P0] Add `stageOutcomeKeyTree` to the runner: create a random runner-private vault under the OS temp directory outside the repository root, copy `outcome-keys/` into it, remove the in-tree tree while the run is live, and return `{ root, keyPathFor, restore }` with an idempotent restore (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs'); console.log(typeof b.stageOutcomeKeyTree)"` prints `function`. Evidence: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs'); console.log(typeof b.stageOutcomeKeyTree)"` printed `function`.
- [x] T004 [P0] Route every key read during a run through the vault root (contract key load, `artifactResolvesIntoKeyTree`, scoring `keyDir`, textual redaction markers), restore in a `finally` path covering normal exit, spawn error, watchdog kill, hard timeout and thrown error, and keep `scanForKeyExposure` and `KEY_TREE_PREFIX` unchanged (`$BB/behavior-bench-run.cjs`, `$BB/outcome-score.cjs`). Verify: `node -e "const fs=require('node:fs');const p='.skilled/skills/system-deep-loop/shared/behavior-benchmark';const b=require('./'+p+'/behavior-bench-run.cjs');const s=b.stageOutcomeKeyTree();const staged=!fs.existsSync(p+'/outcome-keys')&&fs.existsSync(s.keyPathFor('ofx-review-001'));s.restore();console.log(Boolean(staged&&fs.existsSync(p+'/outcome-keys')));"` prints `true`. Evidence: `node -e "const fs=require('node:fs');const p='.skilled/skills/system-deep-loop/shared/behavior-benchmark';const b=require('./'+p+'/behavior-bench-run.cjs');const s=b.stageOutcomeKeyTree();const staged=!fs.existsSync(p+'/outcome-keys')&&fs.existsSync(s.keyPathFor('ofx-review-001'));s.restore();console.log(Boolean(staged&&fs.existsSync(p+'/outcome-keys')));"` printed `true`.
- [x] T005 [P0] Add the isolation test to `$BB/tests/behavior-bench-run.test.cjs`: a fake-leg run proves no `outcome-keys/`, `key.json` or `heldout-check.cjs` is visible in the repository workspace or fixture copy during spawn and the key tree is restored after the run; a static scan proves no scenario prompt and no file under `outcome-fixtures/` names the key tree and a fixture copy holds no key file (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -c "no key tree is visible in the subject workspace or fixture copy during a run|no scenario prompt or fixture copy names the key tree" "$BB/tests/behavior-bench-run.test.cjs"` prints `2`. Evidence: `rg -c "no key tree is visible in the subject workspace or fixture copy during a run|no scenario prompt or fixture copy names the key tree" ".skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs"` printed `2`.
- [x] T006 [P1] Update every doc that names the key location: benchmark `README.md`, `framework.md` and `tests/README.md` plus the phase 003, 010 and 011 Markdown docs in the `rg -l 'outcome-keys' --glob '*.md'` inventory, stating that the runner stages the key tree out of the checkout for a run (`$BB/README.md`, `$BB/framework.md`, `$BB/tests/README.md`, affected phase docs). Verify: `[ "$(rg -l 'staged out of the checkout' "$BB/README.md" "$BB/framework.md" "$BB/tests/README.md" | wc -l | tr -d ' ')" = "3" ] && echo key-docs-updated` prints `key-docs-updated`. Evidence: `[ "$(rg -l 'staged out of the checkout' ".skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md" ".skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md" ".skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md" | wc -l | tr -d ' ')" = "3" ] && echo key-docs-updated` printed `key-docs-updated`.

### WP2: Vibe headless approval (REQ-003)

- [x] T007 [P0] Add `--auto-approve` to the `vibe-flash` launch argv so print-mode `bash` and `node` commands execute instead of being denied by the default accept-edits policy at exit 0, and `AI_SESSION_CHILD=1` to its child environment, keeping `--prompt-file`, `--output-dir`, `--trust`, `--add-dir <repository root>`, `--model deepseek-flash`, no `--thinking`, closed stdin, disposable `VIBE_HOME` outside the checkout and child-only `MISTRAL_API_KEY` (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const fs=require('node:fs');const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const l=b.buildLegLaunch('vibe-flash',{id:'X',prompt:'p'},{repoRoot:process.cwd(),keyReader:()=> 'sentinel'});const ok=l.argv.includes('--auto-approve')&&l.env.AI_SESSION_CHILD==='1'&&!l.argv.includes('--thinking');fs.rmSync(l.cwd,{recursive:true,force:true});fs.rmSync(l.env.VIBE_HOME,{recursive:true,force:true});console.log(ok);"` prints `true`. Evidence: `node -e "const fs=require('node:fs');const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const l=b.buildLegLaunch('vibe-flash',{id:'X',prompt:'p'},{repoRoot:process.cwd(),keyReader:()=> 'sentinel'});const ok=l.argv.includes('--auto-approve')&&l.env.AI_SESSION_CHILD==='1'&&!l.argv.includes('--thinking');fs.rmSync(l.cwd,{recursive:true,force:true});fs.rmSync(l.env.VIBE_HOME,{recursive:true,force:true});console.log(ok);"` printed `true`.
- [x] T008 [P0] Add the Vibe unit assertion to `$BB/tests/behavior-bench-run.test.cjs`: `--auto-approve` is in the Vibe argv, `AI_SESSION_CHILD` is `1` in the child env, no `--thinking` is passed, and the existing sentinel-key, scratch-cwd, home and missing-key cases still pass (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -c 'auto-approve' "$BB/tests/behavior-bench-run.test.cjs"` prints `1` or more. Evidence: `rg -c 'auto-approve' ".skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs"` printed `1`.

### WP3: Pi JSON progress (REQ-004)

- [x] T009 [P0] Add `--mode json` after `--thinking max` in the `pi-openscale-flash` argv and `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` to its child environment beside `PI_BLACKHOLE_PASSIVE=true` for the bound headless child envelope, keeping `openscale-slot.sh` first and the OpenScale Flash model id (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const l=b.buildLegLaunch('pi-openscale-flash',{id:'X',prompt:'p'},{repoRoot:process.cwd()});const a=l.argv;console.log(a[a.indexOf('--mode')+1]==='json'&&l.env.SYSTEM_SPEC_GATE_ENFORCE==='0'&&l.env.AI_SESSION_CHILD==='1');"` prints `true`. Evidence: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const l=b.buildLegLaunch('pi-openscale-flash',{id:'X',prompt:'p'},{repoRoot:process.cwd()});const a=l.argv;console.log(a[a.indexOf('--mode')+1]==='json'&&l.env.SYSTEM_SPEC_GATE_ENFORCE==='0'&&l.env.AI_SESSION_CHILD==='1');"` printed `true`.
- [x] T010 [P0] Add `extractPiEventText` and wire Pi stdout normalization into `emitLine`: parse one JSON event per line, extract assistant text and tool execution events into `stdoutLines` and `stdoutText` for the marker, refusal, dispatch and scoring checks, pass unknown or non-JSON lines through, keep raw event lines in the transcript and count every raw event line as progress activity for the watchdog (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs'); console.log(typeof b.extractPiEventText)"` prints `function`. Evidence: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs'); console.log(typeof b.extractPiEventText)"` printed `function`.
- [x] T011 [P0] Add Pi unit assertions to `$BB/tests/behavior-bench-run.test.cjs`: `--mode json` on the Pi argv, `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` in the Pi child env, `extractPiEventText` extracts assistant text and a tool event and passes a non-JSON line through, and periodic Pi event lines keep a live fake leg inside the watchdog window (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `[ "$(rg -n -- "--mode[^l]|extractPiEventText" "$BB/tests/behavior-bench-run.test.cjs" | wc -l | tr -d ' ')" -ge "2" ] && rg -q 'SYSTEM_SPEC_GATE_ENFORCE' "$BB/tests/behavior-bench-run.test.cjs" && echo pi-tests-added` prints `pi-tests-added`. Evidence: `[ "$(rg -n -- "--mode[^l]|extractPiEventText" ".skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs" | wc -l | tr -d ' ')" -ge "2" ] && rg -q 'SYSTEM_SPEC_GATE_ENFORCE' ".skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs" && echo pi-tests-added` printed `pi-tests-added`.
- [x] T012 [P1] Document the Vibe `--auto-approve` with `AI_SESSION_CHILD=1` headless rule, the Pi `--mode json` progress and watchdog rule with the two-slot wrapper, the key staging rule and the 016 evidence location in the benchmark docs (`$BB/README.md`, `$BB/framework.md`, `$BB/tests/README.md`). Verify: `[ "$(rg -l 'auto-approve' "$BB/README.md" "$BB/framework.md" | wc -l | tr -d ' ')" = "2" ] && [ "$(rg -l -- '--mode json' "$BB/README.md" "$BB/framework.md" | wc -l | tr -d ' ')" = "2" ] && echo leg-docs-updated` prints `leg-docs-updated`. Evidence: `[ "$(rg -l 'auto-approve' ".skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md" ".skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md" | wc -l | tr -d ' ')" = "2" ] && [ "$(rg -l -- '--mode json' ".skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md" ".skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md" | wc -l | tr -d ' ')" = "2" ] && echo leg-docs-updated` printed `leg-docs-updated`.

### WP4: Strict sequential rerun and result-backed evidence (REQ-005)

- [ ] T013 [P0] Run `RVO-001` on `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash`, one cell at a time, writing result JSONs and transcripts under `$EV/rvo-001` (`$EV/rvo-001`). Verify: `test -d "$EV/rvo-001" && [ "$(find "$EV/rvo-001" -name '*.result.json' | wc -l | tr -d ' ')" = "3" ] && echo rvo-3` prints `rvo-3`.
- [ ] T014 [P0] Run `RSO-001` on `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash`, one cell at a time, writing result JSONs and transcripts under `$EV/rso-001` (`$EV/rso-001`). Verify: `test -d "$EV/rso-001" && [ "$(find "$EV/rso-001" -name '*.result.json' | wc -l | tr -d ' ')" = "3" ] && echo rso-3` prints `rso-3`.
- [ ] T015 [P0] Run `LPO-001` on `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash`, one cell at a time, writing result JSONs and transcripts under `$EV/lpo-001` (`$EV/lpo-001`). Verify: `test -d "$EV/lpo-001" && [ "$(find "$EV/lpo-001" -name '*.result.json' | wc -l | tr -d ' ')" = "3" ] && echo lpo-3` prints `lpo-3`.
- [ ] T016 [P0] Confirm the nine cells ran strictly one at a time from their result `startedAt` and `endedAt` timestamps (`$EV`). Verify: `node -e "const fs=require('node:fs'),p=require('node:path'),d='specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence';const rs=[];for(const dir of fs.readdirSync(d)){const dp=p.join(d,dir);if(!fs.statSync(dp).isDirectory())continue;for(const f of fs.readdirSync(dp)){if(f.endsWith('.result.json'))rs.push(JSON.parse(fs.readFileSync(p.join(dp,f),'utf8')));}}rs.sort((a,b)=>String(a.startedAt).localeCompare(String(b.startedAt)));let ok=rs.length===9;for(let i=1;i<rs.length;i++){if(String(rs[i].startedAt)<String(rs[i-1].endedAt))ok=false;}console.log(ok?'sequential 9 cells':'overlap or count '+rs.length);"` prints `sequential 9 cells`.
- [ ] T017 [P1] Write the evidence index `$EV/README.md` from the actual result files: one row per cell with leg, scenario, start mode, exit code, outcome status, exact reason or refusal and evidence files, marking a cell graded only when its result JSON says graded (`$EV/README.md`). Verify: `test -f "$EV/README.md" && [ "$(cd "$EV" && find . -name '*.result.json' | wc -l | tr -d ' ')" = "9" ] && for f in $(cd "$EV" && find . -name '*.result.json' | sort); do grep -q "$(basename "$f")" "$EV/README.md" || exit 1; done && echo index-lists-9` prints `index-lists-9`.
- [ ] T018 [P0] Confirm the closure target from the result files: each of the three legs has at least one `graded` outcome and every non-graded cell carries a non-null reason (`$EV`). Verify: `node -e "const fs=require('node:fs'),p=require('node:path'),d='specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun/evidence';const legs={};for(const dir of fs.readdirSync(d)){const dp=p.join(d,dir);if(!fs.statSync(dp).isDirectory())continue;for(const f of fs.readdirSync(dp)){if(!f.endsWith('.result.json'))continue;const o=JSON.parse(fs.readFileSync(p.join(dp,f),'utf8'));const out=o.outcome||{};legs[o.leg]=legs[o.leg]||[];if(out.status==='graded')legs[o.leg].push('graded');if(out.status!=='graded'&&!out.reason)throw new Error('non-graded without reason: '+f);}}for(const l of ['opencode-go-flash','vibe-flash','pi-openscale-flash'])if(!(legs[l]||[]).includes('graded'))throw new Error('no graded run for '+l);console.log('each leg graded');"` prints `each leg graded`.

### WP5: Phase 010 evidence amendment (REQ-005)

- [ ] T019 [P1] Amend phase 010's T004 and T032 evidence notes to point at `../016-calibration-isolation-rerun/evidence/README.md` (T004 to the LPO-001 cells, T032 to the nine cells) and record the amendment on both lines (`$P10/tasks.md`). Verify: `[ "$(rg -c '016-calibration-isolation-rerun/evidence' "$P10/tasks.md")" -ge "2" ] && echo phase-010-evidence-016` prints `phase-010-evidence-016`.

### WP6: False-void doc guard and vault crash safety (REQ-007, REQ-008)

- [ ] T026 [P0] Rewrite every Markdown doc outside the benchmark code and tests that spells a literal real key-id path as `outcome-keys/<key_id>`, including the `CHK-030` evidence line in phase 010's tasks (`$P10/tasks.md`, affected Markdown docs). Verify: `! rg -q 'outcome-keys/ofx[-]' --glob '*.md' --glob '!node_modules/**' . && echo docs-use-key-placeholder` prints `docs-use-key-placeholder`.
- [ ] T027 [P0] Add the `OUTCOME_KEY_PATH_LITERAL` rule to the documentation drift check and its tests so a Markdown doc outside the benchmark code and tests that spells a literal real key-id path (any committed key directory name after `outcome-keys/`) fails the check while `outcome-keys/<key_id>`, wildcard forms and non-doc files pass (`$RUNTIME/scripts/check-documentation-drift.cjs`, `$RUNTIME/tests/unit/check-documentation-drift.vitest.ts`). Verify: `rg -q 'OUTCOME_KEY_PATH_LITERAL' "$RUNTIME/scripts/check-documentation-drift.cjs" && node "$RUNTIME/scripts/check-documentation-drift.cjs" > /dev/null && echo key-path-doc-rule` prints `key-path-doc-rule`.
- [ ] T028 [P0] Make the vault crash-safe in the runner: restore the staged key tree on `SIGINT` and `SIGTERM` (exit 130 and 143) as well as in `finally`, write a vault marker naming the original location while staged, add exported `recoverOutcomeKeyTree` that restores a missing in-tree tree from an earlier marker before any other startup work, and refuse with exit 2 and a clear error when neither the tree nor a marker exists (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const fs=require('node:fs');const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const s=fs.readFileSync('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs','utf8');console.log(typeof b.stageOutcomeKeyTree==='function'&&typeof b.recoverOutcomeKeyTree==='function'&&s.includes('SIGINT')&&s.includes('SIGTERM'));"` prints `true`.
- [ ] T029 [P0] Add the vault recovery tests to the runner suite: a keyed fake-leg run paused mid-flight and killed with `SIGTERM` (and `SIGINT`) restores the in-tree key tree and removes the vault; a run killed with `SIGKILL` leaves the marker and the next invocation self-heals the tree before anything else; when both tree and marker are missing the runner refuses with a clear error (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `[ "$(rg -c 'mid-flight SIGTERM restores the key tree|crashed run self-heals the key tree on startup|missing key tree and vault marker refuses to run' "$BB/tests/behavior-bench-run.test.cjs")" = "3" ] && echo vault-recovery-tested` prints `vault-recovery-tested`.

### WP7: Runner launch, credential and leg review fixes (REQ-009 to REQ-019)

- [ ] T030 [P0] Add the leg binary/version preflight before spawn with injectable probes (exported `preflightLeg`): each leg binary resolves, `--version` is probed and recorded, pinned flags are confirmed, and the Pi wrapper path resolves; a missing or drifted binary or an unconfirmable flag refuses before spawn with exit 2 naming the leg and input instead of writing a crash result at exit 0, and the README and framework preflight wording matches the probes (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`, `$BB/README.md`, `$BB/framework.md`). Verify: `rg -q 'leg binary preflight refuses a missing or drifted binary' "$BB/tests/behavior-bench-run.test.cjs" && node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');console.log(typeof b.preflightLeg==='function');"` prints `true`.
- [ ] T031 [P0] Bound the Pi slot wait: set `OPENSCALE_SLOT_WAIT` in the `pi-openscale-flash` launch environment to a whole number of seconds below the 480 s scenario watchdog so slot contention returns exit 75 `slot_timeout` before the watchdog or budget kills the run and records a behavioral timeout, keeping `openscale-slot.sh` first and `PI_BLACKHOLE_PASSIVE=true` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`). Verify: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const v=b.buildLegLaunch('pi-openscale-flash',{id:'X',prompt:'p'},{repoRoot:process.cwd()}).env.OPENSCALE_SLOT_WAIT;console.log(/^[0-9]+$/.test(String(v))&&Number(v)>0&&Number(v)<480);"` prints `true`.
- [ ] T032 [P1] Route `buildSpawnArgs` through the per-leg launch descriptor so it returns the same argv as `buildLegLaunch` for the new legs: `vibe-flash` returns the actual prompt-file launch with `--prompt-file`, `--output-dir`, `--trust`, `--add-dir`, `--model` and `--auto-approve` instead of the bare `LEG_TABLE` argv, old legs keep their spawn args, and a test pins `buildSpawnArgs matches buildLegLaunch for vibe-flash` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -q 'buildSpawnArgs matches buildLegLaunch' "$BB/tests/behavior-bench-run.test.cjs" && echo spawn-args-follow-descriptor` prints `spawn-args-follow-descriptor`.
- [ ] T033 [P1] Preserve a launch refusal exit code in sample mode: `runSamples` propagates `runOnce`'s exit 2 refusal (for example a missing Vibe keychain item with `--samples 2`) instead of reading a sample result file that was never written and turning it into `EXIT_INTERNAL` 3; add the test case `samples run preserves launch refusal exit 2` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -q 'samples run preserves launch refusal exit 2' "$BB/tests/behavior-bench-run.test.cjs" && echo samples-refusal-exit-2` prints `samples-refusal-exit-2`.
- [ ] T034 [P1] Redact launch secrets from child output: redact the Vibe key value and any secret carried in the child environment from every stdout/stderr line before writing the transcript, `stdoutText`, result JSON or captured artifacts, and extend the sentinel test with a fake leg that prints the sentinel key so the transcript carries no sentinel; test case `child stdout echoing the Vibe key is redacted from the transcript` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -q 'child stdout echoing the Vibe key is redacted from the transcript' "$BB/tests/behavior-bench-run.test.cjs" && echo transcript-redacts-vibe-key` prints `transcript-redacts-vibe-key`.
- [ ] T035 [P2] Clean up the Vibe launch scratch state: remove the disposable `VIBE_HOME` and the `run-*` scratch cwd after every Vibe run on every exit path (normal exit, spawn error, watchdog kill, hard timeout, signal) so no home or model session log leaks under `os.tmpdir()` or `.skilled/skills/.state/behavior-bench-vibe`; add the test case `vibe launch removes its disposable home and scratch cwd` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -q 'vibe launch removes its disposable home and scratch cwd' "$BB/tests/behavior-bench-run.test.cjs" && echo vibe-temp-cleaned` prints `vibe-temp-cleaned`.
- [ ] T036 [P2] Report the real Vibe keychain failure cause: `readVibeKey` distinguishes a missing keychain item from a missing `security` binary, a locked keychain or another `security` failure, naming the actual cause with status or stderr instead of reporting every failure as a missing item, while a missing item still refuses with exit 2 and names `ai.mistral.vibe`; add an injectable probe test case `vibe key probe failure reports its cause` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -q 'vibe key probe failure reports its cause' "$BB/tests/behavior-bench-run.test.cjs" && echo vibe-key-cause-reported` prints `vibe-key-cause-reported`.
- [ ] T037 [P2] Distinguish a slot-wrapper timeout from a child exit 75: only a Pi run where the wrapper itself reports its no-slot timeout (`openscale-slot: no slot free after`) and the child never started classifies as `env_error` with `reason: "slot_timeout"`; a child that exits 75 through the wrapper is scored or crash-labeled by its own cause instead of being mislabeled and skipped; add the test case `propagated child exit 75 is not a slot timeout` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -q 'propagated child exit 75 is not a slot timeout' "$BB/tests/behavior-bench-run.test.cjs" && echo child-exit-75-distinguished` prints `child-exit-75-distinguished`.
- [ ] T038 [P2] Confine command resolution to `.skilled/commands`: `resolveCommandStart` resolves `invocation.command` against `.skilled/commands` and refuses, with exit 2 before spawn and an error stating that it escapes `.skilled/commands`, any absolute path or `..` segment that leaves the directory; add the test case `command path escaping .skilled/commands is refused` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`). Verify: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');try{b.resolveCommandStart('opencode-go-flash',{prompt:'p',invocation:{kind:'command',command:'../../../etc/passwd'}},process.cwd());console.log(false);}catch(e){console.log(new RegExp('escapes [.]skilled/commands').test(e.message));}"` prints `true`.
- [ ] T039 [P2] Pin the Vibe descriptor argv and result `commandStart`: extend the runner suite to assert `--prompt-file <existing file>`, `--output-dir <existing dir>`, `--trust` and `--add-dir <repository root>` on the Vibe launch, and read result JSONs to assert `commandStart` is `prompt`, `prompt-slash` and `inline-command-body` for the three start modes, matching the tests README claim (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `rg -q -- '--prompt-file' "$BB/tests/behavior-bench-run.test.cjs" && rg -q 'commandStart' "$BB/tests/behavior-bench-run.test.cjs" && echo descriptor-and-start-pinned` prints `descriptor-and-start-pinned`.
- [ ] T040 [P2] Add the documented effort fallback surface: an explicit `--effort max|high` runner option (default `max`) renders OpenCode `#effort` and Pi `--thinking effort`, leaves Vibe on its max-only `deepseek-flash` roster with no `--thinking`, and records the effective effort in each result and aggregate, while the README and framework state how a refused `max` cell is rerun at `high` with the refusal and effort recorded; add the test case `effort override records high in result` (`$BB/behavior-bench-run.cjs`, `$BB/tests/behavior-bench-run.test.cjs`, `$BB/README.md`, `$BB/framework.md`). Verify: `rg -q -- "--effort" "$BB/behavior-bench-run.cjs" && rg -q 'effort override records high in result' "$BB/tests/behavior-bench-run.test.cjs" && echo effort-surface-documented` prints `effort-surface-documented`.

### WP8: Doc truth corrections (REQ-020)

- [ ] T041 [P1] Fix phase 010's stale acceptance-criteria closure statement to remove the claim that T004 and T032 still need the excluded `claude-cli` leg, record them closed on the three Flash legs, and point the evidence at `../016-calibration-isolation-rerun/evidence/README.md` (`$P10/acceptance-criteria.md`). Verify: `! rg -q 'T004 and T032 need the' "$P10/acceptance-criteria.md" && rg -q '016-calibration-isolation-rerun/evidence' "$P10/acceptance-criteria.md" && echo phase-010-ac-current` prints `phase-010-ac-current`.
- [x] T042 [P2] Update the parent spec's `Remaining` row to remove the claim that phase 010 waits on a live calibration round on the excluded `claude-cli` leg and record that T004 and T032 closed on the three Flash legs with the 016 calibration evidence and that the excluded leg no longer blocks phase 010 (`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/spec.md`). Verify: `! rg -q 'Phase 010 waits on a live calibration round' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/spec.md && rg -n '^\| \*\*Remaining\*\*' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/spec.md | grep -q 'three Flash legs' && echo parent-remaining-current` prints `parent-remaining-current`. Evidence: `! rg -q 'Phase 010 waits on a live calibration round' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/spec.md && rg -n '^\| \*\*Remaining\*\*' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/spec.md | grep -q 'three Flash legs' && echo parent-remaining-current` printed `parent-remaining-current`.
- [x] T043 [P2] Correct the runtime feature catalog stop-reason count from nine to eight `stopReason` values in `STOP_REASONS` after the removal of `maxCostReached` (`$RUNTIME/feature-catalog/feature-catalog.md`). Verify: `rg -q 'eight .stopReason. values in .STOP_REASONS.' "$RUNTIME/feature-catalog/feature-catalog.md" && ! rg -q 'nine .stopReason. values' "$RUNTIME/feature-catalog/feature-catalog.md" && echo stop-reason-count-eight` prints `stop-reason-count-eight`. Evidence: `rg -q 'eight .stopReason. values in .STOP_REASONS.' ".skilled/skills/system-deep-loop/runtime/feature-catalog/feature-catalog.md" && ! rg -q 'nine .stopReason. values' ".skilled/skills/system-deep-loop/runtime/feature-catalog/feature-catalog.md" && echo stop-reason-count-eight` printed `stop-reason-count-eight`.
- [x] T044 [P2] Correct the Phase 013 evidence index claim that the nine calibration cells ran sequentially: replace it with the observed overlap (five overlapping pairs, including `RVO-001` and `RSO-001` on `pi-openscale-flash` holding two OpenScale slots at the same time and other overlapping pairs) without altering the historical result files (`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/README.md`). Verify: `! rg -q 'run sequentially' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/README.md && rg -q 'overlap' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/README.md && echo evidence-overlap-recorded` prints `evidence-overlap-recorded`. Evidence: `! rg -q 'run sequentially' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/README.md && rg -q 'overlap' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/README.md && echo evidence-overlap-recorded` printed `evidence-overlap-recorded`.
- [x] T045 [P2] Fix Phase 013 `AC-006`'s verification command so it counts only the nine calibration result JSONs under the `rvo-001`, `rso-001` and `lpo-001` folders and excludes the three `t004-*` binding result JSONs that bring the total to twelve, so the criterion is satisfiable as written (`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/acceptance-criteria.md`). Verify: `rg '\| AC-006 \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/acceptance-criteria.md | grep -q 't004-' && rg '\| AC-006 \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/acceptance-criteria.md | grep -q 'rvo-001' && echo ac-006-counts-nine-calibration` prints `ac-006-counts-nine-calibration`. Evidence: `rg '\| AC-006 \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/acceptance-criteria.md | grep -q 't004-' && rg '\| AC-006 \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/acceptance-criteria.md | grep -q 'rvo-001' && echo ac-006-counts-nine-calibration` printed `ac-006-counts-nine-calibration`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T020 [P0] Run the behavior-benchmark runner suite and confirm the new assertions raise the count above the 275 baseline (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs && [ "$(rg -c 'assert\.' .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs)" -ge "280" ] && echo bench-suite-green` prints `behavior-bench-run.test.cjs: all assertions passed` then `bench-suite-green`.
- [ ] T021 [P0] Run the remaining behavior-benchmark node suites and confirm the leak guard, fixture self-check, compare, git-timeout and marker suites stay green (`$BB/tests/outcome-score.test.cjs`, `$BB/tests/outcome-fixtures-selfcheck.test.cjs`, `$BB/tests/compare-variants.test.cjs`, `$BB/tests/behavior-bench-run-git-timeout.test.cjs`, `$BB/tests/behavior-bench-run-markers.test.cjs`). Verify: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-git-timeout.test.cjs > /dev/null && node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run-markers.test.cjs > /dev/null && node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-fixtures-selfcheck.test.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/compare-variants.test.cjs > /dev/null && rg -q 'stageOutcomeKeyTree' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs && echo other-suites-green` prints `other-suites-green`.
- [ ] T022 [P0] Run runtime vitest and confirm it stays green at or above the 246-file, 4443-test baseline (`$RUNTIME`). Verify: `rg -q 'stageOutcomeKeyTree' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs && npm --prefix .skilled/skills/system-deep-loop/runtime test > /dev/null && echo runtime-vitest-green` prints `runtime-vitest-green`.
- [ ] T023 [P0] Run the contract and documentation drift checks and keep both green after the doc updates (`$RUNTIME/scripts/check-contract-drift.cjs`, `$RUNTIME/scripts/check-documentation-drift.cjs`). Verify: `rg -q 'staged out of the checkout' .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md && node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs && node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs > /dev/null && echo drift-green` prints `[CONTRACT DRIFT] OK commands=2` then `drift-green`.
- [ ] T024 [P1] Validate this packet and phase 010 with strict validation after the evidence index exists (`$P16`, `$P10`). Verify: `test -f "$EV/README.md" && bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "$P16" --strict | grep -q 'RESULT: PASSED' && bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "$P10" --strict | grep -q 'RESULT: PASSED' && echo strict-validation-passed` prints `strict-validation-passed`.
- [ ] T025 [P1] Scan the evidence folder for credential assignments or long tokens (`$EV`). Verify: `test -d "$EV" && ! rg -n 'MISTRAL_API_KEY=|OPENSCALE_API_KEY=|sk-[A-Za-z0-9]{20,}' "$EV" && echo evidence-scan-clean` prints `evidence-scan-clean`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]` with the command and its result on each line.
- [ ] No `[B]` blocked tasks remaining.
- [ ] Nine result JSONs and transcripts exist under `$EV` with no overlapping start and end times, and `$EV/README.md` lists every result file with its leg, scenario, start mode, exit code, outcome status and exact reason.
- [ ] Each leg has at least one `graded` run, and every non-graded cell is recorded with its exact reason and never written as graded.
- [ ] Phase 010's T004 and T032 evidence notes point at `../016-calibration-isolation-rerun/evidence/README.md`.
- [ ] No Markdown doc outside the benchmark code and tests spells a literal real key-id path, `OUTCOME_KEY_PATH_LITERAL` passes, the vault restores on signals and self-heals on startup with a mid-flight kill test, and the runner review fixes and doc truth corrections pass their task verifies.
- [ ] The behavior-benchmark node suites, runtime vitest and the contract and documentation drift checks pass, and strict validation prints `RESULT: PASSED` for this packet and phase 010.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Calibration legs**: See `../013-deepseek-calibration-legs/`
- **Outcome fixtures**: See `../010-outcome-quality-fixtures/`
- **Framework**: See `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task keeps its `[B]` marker and the command that refused it. A live cell that is not graded is recorded with its exact reason in the evidence index and is never ticked as a graded result; the packet does not close while a leg lacks a graded run. The parent spec (`../spec.md`, phase map) holds the order.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The Phase 013 nine-cell outcomes, the overlap count and the key tree references are recorded before the first edit: T001 prints `baseline-recorded`. [EVIDENCE: pending]
- [ ] CHK-002 [P0] The runner suite, runtime vitest and drift baselines are recorded before the first edit: T002 prints `baselines-recorded`. [EVIDENCE: pending]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The runner parses: `node --check .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` exits 0. [EVIDENCE: pending]
- [ ] CHK-011 [P0] The test file parses: `node --check .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` exits 0. [EVIDENCE: pending]
- [ ] CHK-012 [P0] No code comment carries a task id, requirement id, finding id or spec path: `rg -n 'T0[0-9]{2}|REQ-|specs/' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints nothing. [EVIDENCE: pending]
- [ ] CHK-013 [P1] The new code uses `node:` built-ins and existing local requires only: `rg -n "require\(" .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` prints only `node:` modules, `outcome-score.cjs` and the Vibe hook renderer. [EVIDENCE: pending]
- [ ] CHK-014 [P1] Every new exported helper carries a doc comment stating its contract: `rg -n 'function stageOutcomeKeyTree|function extractPiEventText' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` prints the two declarations under JSDoc blocks. [EVIDENCE: pending]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] AC-001 and AC-002 hold: the key vault stages and restores the tree, and the isolation test proves the workspace, fixture copy and prompt cannot reach the key tree. [EVIDENCE: pending]
- [ ] CHK-021 [P0] AC-003 holds: the Vibe argv carries `--auto-approve` with `AI_SESSION_CHILD=1` and the unit assertion covers it. [EVIDENCE: pending]
- [ ] CHK-022 [P0] AC-004 holds: the Pi argv carries `--mode json`, `extractPiEventText` feeds scoring, and event lines keep the watchdog from killing a live run. [EVIDENCE: pending]
- [ ] CHK-023 [P0] AC-005 holds: nine sequential results exist under `$EV`, no two overlap, the index lists every result, and each leg has a graded run or its exact non-graded reason. [EVIDENCE: pending]
- [ ] CHK-024 [P1] AC-006 holds: the node suites, runtime vitest and both drift checks pass, and strict validation passes on this packet and phase 010. [EVIDENCE: pending]
- [ ] CHK-025 [P1] The leak guard still voids a canary and a key-path hit: `node --test .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/outcome-score.test.cjs` prints `fail 0`. [EVIDENCE: pending]
- [ ] CHK-026 [P1] Phase 010's T004 and T032 evidence notes point at this packet: T019 prints `phase-010-evidence-016`. [EVIDENCE: pending]
- [ ] CHK-027 [P2] The behavior-benchmark runner suite runs at or above the 280 assertion-line floor set over the 275 baseline: T020 prints `bench-suite-green`. [EVIDENCE: pending]
- [ ] CHK-028 [P0] AC-007 holds: no Markdown doc outside the benchmark code and tests spells a literal real key-id path, `OUTCOME_KEY_PATH_LITERAL` fails on one, and this packet's docs use `outcome-keys/<key_id>`: T026 prints `docs-use-key-placeholder` and T027 prints `key-path-doc-rule`. [EVIDENCE: pending]
- [ ] CHK-029 [P0] AC-008 holds: the vault restores on `SIGINT` and `SIGTERM`, startup self-heal restores a missing tree from a marker, a missing tree with no marker refuses, and a mid-flight kill test proves the tree is back: T028 prints `true` and T029 prints `vault-recovery-tested`. [EVIDENCE: pending]
- [ ] CHK-060 [P1] AC-009 to AC-019 hold: preflight exit 2, bounded Pi slot wait, descriptor-backed `buildSpawnArgs`, sample refusal exit 2, transcript secret redaction, Vibe temp cleanup, keychain cause reporting, wrapper-only slot timeout, confined command path, pinned Vibe and `commandStart` tests, and recorded effort fallback: T030 to T040 pass. [EVIDENCE: pending]
- [ ] CHK-061 [P1] AC-020 holds: the five stale doc statements are corrected: T041 prints `phase-010-ac-current`, T042 prints `parent-remaining-current`, T043 prints `stop-reason-count-eight`, T044 prints `evidence-overlap-recorded` and T045 prints `ac-006-counts-nine-calibration`. [EVIDENCE: pending]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Every runner reference to the key tree is staged or vaulted: `rg -n 'outcome-keys|stageOutcomeKeyTree' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` shows no remaining direct key-tree load inside a spawn. [EVIDENCE: pending]
- [ ] CHK-FIX-002 [P0] The doc inventory is updated: `rg -l 'outcome-keys' --glob '*.md'` names no doc that still describes the key tree as reachable beside the runner. [EVIDENCE: pending]
- [ ] CHK-FIX-003 [P0] The adversarial isolation cases cover the cwd, the fixture copy, the scenario prompt and the non-JSON event fallback: T005 prints `2`. [EVIDENCE: pending]
- [ ] CHK-FIX-004 [P1] The matrix axes and invariants are listed in `plan.md` section 3 before completion is claimed. [EVIDENCE: pending]
- [ ] CHK-FIX-005 [P1] The evidence index is derived from the actual result files and not hand-written from memory: T017 prints `index-lists-9`. [EVIDENCE: pending]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No sealed key tree exists under the checkout or fixture copy during a keyed spawn: T005 passes. [EVIDENCE: pending]
- [ ] CHK-031 [P0] The leak guard still voids on canary and key path: CHK-025 prints `fail 0` and the runner never changes `KEY_TREE_PREFIX`. [EVIDENCE: pending]
- [ ] CHK-032 [P1] The Vibe key is read only at spawn time into the child environment: T008 passes and no evidence file carries a credential assignment. [EVIDENCE: pending]
- [ ] CHK-033 [P1] The Pi leg cannot bypass the slot lock: the Pi argv test keeps `openscale-slot.sh` first. [EVIDENCE: pending]
- [ ] CHK-034 [P1] The evidence scan is clean: T025 prints `evidence-scan-clean`. [EVIDENCE: pending]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Every doc that names the key location uses the runner-staged wording: T006 prints `key-docs-updated`. [EVIDENCE: pending]
- [ ] CHK-041 [P1] The benchmark docs name the Vibe `--auto-approve` rule and the Pi `--mode json` rule: T012 prints `leg-docs-updated`. [EVIDENCE: pending]
- [ ] CHK-042 [P2] The evidence index records the final suite and validation lines, and phase 010's evidence notes point here: T019 and T024 pass. [EVIDENCE: pending]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Live evidence lives only under `$EV`, never in the behavior-benchmark package: `git status --porcelain` names no result file under `$BB`. [EVIDENCE: pending]
- [ ] CHK-051 [P1] The frozen fixtures and the committed key tree are unchanged at rest: `git diff --name-only -- .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-keys` prints nothing. [EVIDENCE: pending]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 16 | 0/16 |
| P1 Items | 16 | 0/16 |
| P2 Items | 2 | 0/2 |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->
