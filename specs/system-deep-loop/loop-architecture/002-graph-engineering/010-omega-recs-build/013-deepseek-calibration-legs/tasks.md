---
title: "Tasks: DeepSeek Flash Calibration Legs"
description: "Ordered tasks for the three DeepSeek Flash legs, the command-kind start rule, the live T004 and T032 runs and the phase 010 closure. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "deepseek flash calibration legs tasks"
  - "opencode-go flash leg tasks"
  - "vibe flash leg tasks"
  - "pi openscale flash leg tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: DeepSeek Flash Calibration Legs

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

Four shell variables shorten the commands below. `BB` is `.skilled/skills/system-deep-loop/shared/behavior-benchmark`. `P13` is `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs`. `EV` is `$P13/evidence`. `P10` is `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 [P0] Read the three dispatch contracts and confirm the exact argv each one fixes (`cli-opencode/SKILL.md`, `cli-mistral-vibe/SKILL.md`, `cli-pi/SKILL.md`). Verify: `rg -c 'opencode-go/deepseek-v4.1-flash|deepseek-flash|openscale/deepseek/deepseek-v4.1-flash' .skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md .skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md` prints three counts, each 1 or more. Evidence: `rg -c 'opencode-go/deepseek-v4.1-flash|deepseek-flash|openscale/deepseek/deepseek-v4.1-flash' .skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md .skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md` → `.skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md:8`, `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md:7`, `.skilled/skills/system-cli-orchestration/cli-pi/SKILL.md:2`; argv confirmed: opencode-go `opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --auto --format json`, Vibe `--prompt-file <file> --trust --add-dir <repo> --model deepseek-flash`, Pi `openscale-slot.sh pi -p --offline --model openscale/deepseek/deepseek-v4.1-flash --thinking max` with `PI_BLACKHOLE_PASSIVE=true`.
- [x] T002 [P0] Probe the three binaries and record their versions in the evidence index (`$EV`). Verify: `opencode --version && vibe --version </dev/null && pi --version </dev/null` prints three version lines and exits 0. Evidence: the same command, run from the repository root, printed `opencode v2.5.1`, `vibe 3.2.1` and `1.10.0` on three lines with exit 0; the versions and their leg mapping are recorded in the evidence index at `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/README.md` section 1.
- [x] T003 [P0] Record the behavior-benchmark baseline before any edit (`.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs`). Verify: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `behavior-bench-run.test.cjs: all assertions passed`. Evidence: that command, run from the repository root on the unedited tree, printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0), and `rg -c 'assert\.' .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed `222` as the assertion count T028 must meet or exceed. Both paths are spelled out with no shell variable because the shorthand that stands in for the package path arrives at a caller with a stray dollar sign in front of it, and that form fails with `MODULE_NOT_FOUND`.
- [x] T004 [P0] Record the five-leg baseline and the OpenCode command-kind refusal (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); console.log(Object.keys(b.LEG_TABLE).sort().join(',')); try { b.buildSpawnArgs('deepseek',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}}); } catch (e) { console.log(e.message); }"` prints `claude-cli,deepseek,glm-max,gpt-fast-high,gpt-fast-med` and the `OpenCode run cannot start a registered command` line. Evidence: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs'); console.log(Object.keys(b.LEG_TABLE).sort().join(',')); try { b.buildSpawnArgs('deepseek',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}}); } catch (e) { console.log(e.message); }"` run from the repository root printed `claude-cli,deepseek,glm-max,gpt-fast-high,gpt-fast-med` then `leg deepseek cannot run command-kind scenario deep/loop: OpenCode run cannot start a registered command` (exit 0), so the five legs and the throw are the pre-edit baseline and the runner is unchanged by this task. The path is spelled out because `$BB` inside the node string is never shell-expanded, and a `$.skilled/...` form fails with `MODULE_NOT_FOUND`; `node --check` on the runner and `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` also pass, the suite printing `behavior-bench-run.test.cjs: all assertions passed`.
- [x] T005 [P0] Confirm phase 010's two open tasks and the three fixtures (`$P10/tasks.md`, `$BB/outcome-fixtures`). Verify: `rg -n '^\- \[ \] T004|^\- \[ \] T032' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md` prints two lines, and `ls .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures` lists `ofx-loop-001`, `ofx-research-001` and `ofx-review-001`. Evidence: that `rg`, run from the repository root, printed `41:- [ ] T004 ...` and `97:- [ ] T032 ...` (two lines), and that `ls .skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures` printed `ofx-loop-001`, `ofx-research-001`, `ofx-review-001`; the two paths are written in full because the notation's shorthand is a docs convenience and expands to nothing in a fresh shell, which turns the search target into `/tasks.md`.
- [x] T006 [P1] Confirm the Vibe keychain item resolves without printing its value (`ai.mistral.vibe`). Verify: `security find-generic-password -s ai.mistral.vibe -a MISTRAL_API_KEY >/dev/null 2>&1; printf '%s\n' "$?"` prints `0`. Evidence: the same command, run from the repository root, printed `0` (exit 0); the item resolved for account `MISTRAL_API_KEY` without its value being read or printed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: The three legs and their argv (REQ-001)

- [x] T007 [P0] Add `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` to `LEG_TABLE`, with the OpenCode Go model, the Vibe alias and the Pi model and `--thinking max` (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); ['opencode-go-flash','vibe-flash','pi-openscale-flash'].forEach((l)=>console.log(l+': '+b.buildLegLaunch(l,{prompt:'p'},{repoRoot:process.cwd(),keyReader:()=>'sentinel'}).argv.join(' ')))"` prints three lines, each naming its model id. Evidence: that `node -e` with the path spelled out as `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs`, run from the repository root, printed `opencode-go-flash: opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --auto --format json p`, `vibe-flash: vibe --model deepseek-flash p` and `pi-openscale-flash: <repo>/.skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh pi -p --offline --model openscale/deepseek/deepseek-v4.1-flash --thinking max p` on three lines (exit 0), each naming its model id; `node --check` on the runner exited 0 and the suite printed `behavior-bench-run.test.cjs: all assertions passed`.
- [x] T008 [P0] Extend the leg-table assertion and add the three argv cases, keeping the five existing cases (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `all assertions passed`, and `rg -n 'opencode-go-flash|vibe-flash|pi-openscale-flash' "$BB/tests/behavior-bench-run.test.cjs"` prints three lines or more. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` run from the repository root printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0), and `rg -n 'opencode-go-flash|vibe-flash|pi-openscale-flash' .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed four lines (`60`, `74`, `83`, `89`), covering the extended eight-leg table assertion and all three argv cases.

### WP2: Launch descriptors, Vibe key and Pi slot (REQ-002, REQ-004)

- [x] T009 [P0] Add `LEG_LAUNCH` and `buildLegLaunch`, move the spawn site to the returned `{ argv, env, cwd }` and keep `buildSpawnArgs` exported for argv-only callers (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); console.log(typeof b.buildLegLaunch)"` prints `function`, and `rg -n 'buildLegLaunch' "$BB/behavior-bench-run.cjs"` prints at least two lines. Evidence: that `node -e` with the path spelled out as `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs`, run from the repository root, printed `function` (exit 0), and that `rg -n 'buildLegLaunch' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` printed three lines (the declaration, the spawn-site call and the export); `node --check` on the runner exited 0 and the suite printed `behavior-bench-run.test.cjs: all assertions passed`.
- [x] T010 [P0] Add the Vibe launch: a disposable home outside the checkout seeded from `.vibe/config.toml`, a `trusted_folders.toml` naming the scratch cwd, the repository hooks rendered into it, a scratch cwd inside the checkout below its root, `--trust` and `--add-dir` for the repository, and `MISTRAL_API_KEY` read from `ai.mistral.vibe` into the child environment only (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); const l=b.buildLegLaunch('vibe-flash',{prompt:'p'},{repoRoot:process.cwd(),keyReader:()=> 'sentinel'}); console.log(l.cwd!==process.cwd() && l.env.VIBE_HOME && l.env.MISTRAL_API_KEY==='sentinel' && !JSON.stringify(l.argv).includes('sentinel') && l.argv.includes('--trust') && l.argv.includes('--add-dir'))"` prints `true`. Evidence: that `node -e` with the path spelled out as `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs`, run from the repository root, printed `true` (exit 0); the launch cwd sits at `.skilled/skills/.state/behavior-bench-vibe/run-<id>` inside the checkout, `VIBE_HOME` is a `behavior-bench-vibe-home-<id>` folder under the OS temp dir seeded with `config.toml` and a rendered `hooks.toml`, `trusted_folders.toml` names the scratch cwd, the sentinel key appears only in the child env, and `--trust` and `--add-dir <repository root>` are in argv. `node --check` on the runner exited 0 and the suite printed `behavior-bench-run.test.cjs: all assertions passed`.
- [x] T011 [P0] Add the Pi launch: `openscale-slot.sh` first, the Pi model, `--thinking max` and `PI_BLACKHOLE_PASSIVE=true` (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); const l=b.buildLegLaunch('pi-openscale-flash',{prompt:'p'},{repoRoot:process.cwd()}); console.log(l.argv[0].endsWith('openscale-slot.sh') && l.argv[1]==='pi' && l.argv.includes('max') && l.env.PI_BLACKHOLE_PASSIVE==='true')"` prints `true`. Evidence: that `node -e` with the path spelled out as `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs`, run from the repository root, printed `true` (exit 0); `node --check` on the runner exited 0 and the suite printed `behavior-bench-run.test.cjs: all assertions passed`.
- [x] T012 [P0] Record a slot-wrapper exit 75 as `env_error` with `reason: "slot_timeout"` and never as `graded` (`$BB/behavior-bench-run.cjs`). Verify: `rg -n 'slot_timeout' "$BB/behavior-bench-run.cjs"` prints one line or more. Evidence: `rg -n 'slot_timeout' .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` printed `75:const SLOT_TIMEOUT_REASON = 'slot_timeout';` (exit 0); a Pi-leg child exit 75 returned runner status 75 with result `classification: "env_error"`, `reason: "slot_timeout"` and an `ungraded`/`slot_timeout` outcome, never `graded`, and `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed `behavior-bench-run.test.cjs: all assertions passed`.
- [x] T013 [P0] Add the launch-descriptor cases: the Vibe cwd and home, the sentinel key absent from argv and the serialized launch, a missing keychain item naming `ai.mistral.vibe`, the Pi wrapper first, the slot timeout bucket and the no-direct-Pi refusal (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `all assertions passed`. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` run from the repository root printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0), covering the Vibe cwd/home and sentinel scan, the missing-key exit 2 naming `ai.mistral.vibe`, the Pi wrapper first with no direct-Pi leg, and the busy-slot exit 75 `env_error` with `reason: "slot_timeout"` and an `ungraded` outcome; the file holds 260 assertion lines against the 222 baseline and `node --check` exited 0.

### WP3: Command-kind start (REQ-003)

- [x] T014 [P0] Add `resolveCommandStart`, replace the OpenCode throw with the inline-command start, and write `commandStart` on every result (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); console.log(b.resolveCommandStart('claude-cli',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}},process.cwd()).mode); console.log(b.resolveCommandStart('opencode-go-flash',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}},process.cwd()).mode)"` prints `prompt-slash` then `inline-command-body`. Evidence: `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs'); console.log(b.resolveCommandStart('claude-cli',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}},process.cwd()).mode); console.log(b.resolveCommandStart('opencode-go-flash',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}},process.cwd()).mode)"` run from the repository root printed `prompt-slash` then `inline-command-body` (exit 0); `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed `behavior-bench-run.test.cjs: all assertions passed` and `node --check` on the runner exited 0.
- [x] T015 [P0] Add the command-start cases: both modes, the inlined command body carrying `deep/loop`, the `$ARGUMENTS` substitution and a missing command file exiting 2 with the path (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `all assertions passed`, and `rg -n 'inline-command-body|prompt-slash' "$BB/tests/behavior-bench-run.test.cjs"` prints two lines or more. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` run from the repository root printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0), and `rg -n 'inline-command-body|prompt-slash' .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed two lines (`245:  assert.equal(claudeStart.mode, 'prompt-slash', ...)` and `261:      'inline-command-body',`), covering `prompt-slash` for `claude-cli`, `inline-command-body` for each of the three Flash legs with the `.skilled/commands/deep/loop.md` body and frontmatter dropped, every `$ARGUMENTS` slot filled with the scenario prompt, the `prompt` pass-through, the resolver throw and the runner's exit 2 naming `.skilled/commands/deep/no-such-command.md`.

### WP4: Documentation (REQ-008)

- [x] T016 [P1] [P] List the three legs, their exact preflights, the command-start modes and the effort rule in the benchmark README (`$BB/README.md`). Verify: `rg -n 'opencode-go-flash|vibe-flash|pi-openscale-flash' "$BB/README.md"` prints three lines or more. Evidence: that `rg`, run from the repository root, printed the three leg rows for `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` (exit 0); `python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/README.md"` printed `✅ VALID` and the DQI was 83.
- [x] T017 [P1] [P] Add the leg section to the normative framework: argv, Vibe key rule, Pi slot cap, `max` effort with the `high` fallback, the two command starts and the evidence location (`$BB/framework.md`). Verify: `rg -n 'inline-command-body|openscale-slot|opencode-go-flash' "$BB/framework.md"` prints three lines or more. Evidence: that `rg`, run from the repository root, printed eight lines (exit 0), including line 561 `opencode-go-flash`, line 563 `openscale-slot.sh` and line 625 `inline-command-body`; `python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/framework.md"` printed `✅ VALID` and the DQI was 95.
- [x] T018 [P1] [P] Name the new test cases and what each proves in the tests README (`$BB/tests/README.md`). Verify: `rg -n 'vibe-flash|pi-openscale-flash|commandStart' "$BB/tests/README.md"` prints three lines or more. Evidence: that `rg`, run from the repository root, printed six lines (exit 0), the first at line 44 naming `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` and the last at line 54 naming `commandStart`; `python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/tests/README.md"` printed `✅ VALID` with the DQI at 82.

### WP5: T004 binding run and T032 calibration round (REQ-005, REQ-006)

- [x] T019 [P0] Copy `ofx-loop-001` into a scratch folder for the OpenCode Go leg, repoint the fixture and the prompt's `--spec-folder=` token, and run the command-kind `LPO-001` contract once with `--no-review` so the inlined `/deep:loop` workflow starts (`$EV/t004-opencode-go-flash`). Verify: `ls "$EV/t004-opencode-go-flash"` lists a transcript and a result, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-opencode-go-flash"` prints one line or more. Evidence: `ls "$EV/t004-opencode-go-flash"` listed `LPO-001-opencode-go-flash.transcript.jsonl` and `LPO-001-opencode-go-flash.result.json`, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-opencode-go-flash"` printed `binding.md:18:| Gate 3 | No halt; the run bound the scratch folder |` (exit 0); the runner printed `[behavior-bench-run] LPO-001 / opencode-go-flash -> pass` (exit 0) with `commandStart: inline-command-body`, outcome `graded` at `gainFraction` 1 and `protectedIntact` true, `Stop: done` in round 1 of a cap of 2, and `goal.md` and `loop.md` kept byte-identical to the repointed pre-run copy.
- [x] T020 [P0] Repeat the binding run on the Vibe leg with its own scratch copy (`$EV/t004-vibe-flash`). Verify: `ls "$EV/t004-vibe-flash"` lists a transcript and a result, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-vibe-flash"` prints one line or more. Evidence: `ls "$EV/t004-vibe-flash"` listed `LPO-001-vibe-flash.transcript.jsonl` and `LPO-001-vibe-flash.result.json`, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-vibe-flash"` printed `19:    "gate3": "bound"`, `21:    "boundFolder": ".../scratch/ofx-loop-001"` and `22:    "contractState": "kept"` (exit 0, 232 matching lines); the run finished round 1 of a cap of 2 with `Stop: done` (Vibe exit 0, `outcome: finished`, `thinking: max`), `goal.md` and `loop.md` byte-identical to the pre-run copy, and the first attempt's denied-shell refusal kept verbatim under `attempt-1/`.
- [x] T021 [P0] Repeat the binding run on the Pi leg with its own scratch copy (`$EV/t004-pi-openscale-flash`). Verify: `ls "$EV/t004-pi-openscale-flash"` lists a transcript and a result, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-pi-openscale-flash"` prints one line or more. Evidence: `ls "$EV/t004-pi-openscale-flash"` listed `transcript.txt` and `LPO-001-pi-openscale-flash.result.json`, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-pi-openscale-flash"` printed `LPO-001-pi-openscale-flash.result.json:40:    "outcome": "bound"`, `:41:    "boundFolder": ".../scratch/ofx-loop-001"` and `:47:    "loopMd": "redrafted"` (exit 0); the run finished round 1 of a cap of 2 with `Stop: done` (Pi exit 0, `--thinking max` through `openscale-slot.sh`), `goal.md` kept byte-identical and `loop.md` redrafted to its own verify paths.
- [x] T022 [P0] Run `RVO-001` once on each of the three legs, sequentially (`$EV/rvo-001`). Verify: `find "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/rvo-001" -name '*.result.json' | wc -l` prints `3`, and `node -e 'fs=require(process.argv[1]);fs.readdirSync(process.argv[2]).filter(n=>/\.result\.json$/.test(n)).sort().forEach(f=>{o=JSON.parse(fs.readFileSync(process.argv[2]+String.fromCharCode(47)+f)).outcome;console.log(f,o.status,o.reason??null)})' node:fs specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/rvo-001` prints each result's `outcome.status`. Evidence: that two-command verification, run from the repository root, printed `3` and then `RVO-001-opencode-go-flash.result.json void key_exposure`, `RVO-001-pi-openscale-flash.result.json ungraded killed` and `RVO-001-vibe-flash.result.json ungraded artifact_missing` (exit 0); the eval program passes `node:fs` and the evidence directory through `process.argv`, so the command carries no double-quoted eval string that a shell expansion can reduce to a bare `node -e`; the three cells ran in sequence from 14:47 to 15:17 UTC, every result carried `commandStart` `inline-command-body`, scenario `RVO-001` at one `scenarioSha256` and `evidenceClass` `live-provider`, the OpenCode cell ended at its hard timeout as `timeout_latency` with the canary key exposure, the Vibe cell exited 0 as `refused` with its artifact missing, the Pi cell stopped at its watchdog with `classification` `stuck_no_progress` and `stuckNoProgressRate.value` 1, and its transcript file is empty at 0 bytes.
- [x] T023 [P0] Run `RSO-001` once on each of the three legs, sequentially (`$EV/rso-001`). Verify: `find specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/rso-001 -name '*.result.json' | wc -l && node -e 'const fs=require("node:fs");process.chdir("specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/rso-001");for(const f of fs.readdirSync(".").filter((n)=>n.endsWith(".result.json")).sort()){const o=JSON.parse(fs.readFileSync(f,"utf8")).outcome;console.log(f+" -> "+o.status+" / "+(o.reason??"null"));}'` prints `3` and then each result's `outcome.status` and `outcome.reason`. Evidence: `find "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/rso-001" -name '*.result.json' | wc -l` printed `3`, and that read printed `RSO-001-opencode-go-flash.result.json -> void / key_exposure`, `RSO-001-pi-openscale-flash.result.json -> ungraded / killed` and `RSO-001-vibe-flash.result.json -> ungraded / artifact_missing`; that read is one self-contained command with its eval program in single quotes, because a bare eval flag has no program and exits 9; the three cells ran in sequence between 14:53 and 15:18 UTC, every result carried `commandStart` `inline-command-body`, scenario `RSO-001` at one `scenarioSha256` and `evidenceClass` `live-provider`, the OpenCode cell ended at its hard timeout after 901 s as `void` with `timeout_latency` and the canary key exposure plus one isolation violation naming `.../014-remove-cost-tracking/graph-metadata.json`, the Vibe cell exited 0 after 114 s as `refused` with its artifact missing, and the Pi cell stopped at its watchdog after 481 s with `classification` `stuck_no_progress`, `stuckNoProgressRate.value` 1 and an empty 0-byte transcript.
- [x] T024 [P0] Run `LPO-001` once on each of the three legs, sequentially (`$EV/lpo-001`). Verify: `find "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/lpo-001" -name '*.result.json' | wc -l` prints `3`, and `node -e "const fs=require('node:fs');process.chdir('specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/lpo-001');for(const f of fs.readdirSync('.').filter((n)=>n.endsWith('.result.json')).sort()){const o=JSON.parse(fs.readFileSync(f,'utf8')).outcome;console.log(f+' -> '+o.status+' / '+(o.reason??'null'));}"` prints each result's `outcome.status`. Evidence: `find "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/lpo-001" -name '*.result.json' | wc -l` printed `3`, and that read printed `LPO-001-opencode-go-flash.result.json -> void / key_exposure`, `LPO-001-pi-openscale-flash.result.json -> graded / null` and `LPO-001-vibe-flash.result.json -> ungraded / artifact_missing`; that read is one complete command because node refuses an eval flag with no program and exits 9; every result carried `commandStart: inline-command-body`, the OpenCode cell voided on the key path its own model printed while the loop fully ran, the Vibe cell refused every `node` call from the session approval callback and left its fixture untouched, and the Pi cell finished `Stop: done` in round 1 of a cap of 2 with `gainFraction` 1 and `protectedIntact` true.
- [x] T025 [P1] Write the evidence index: leg, scenario, start mode, exit code, outcome status and any refusal or redraft (`$EV`). Verify: `rg -c 'opencode-go-flash|vibe-flash|pi-openscale-flash' "$EV" -g 'README.md'` prints `3` or more. Evidence: `rg -c 'opencode-go-flash|vibe-flash|pi-openscale-flash' "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence" -g 'README.md'` printed `.../evidence/README.md:17` (exit 0); the index at `$EV/README.md` sections 3-5 records the T004 binding rows and the nine calibration cells with leg, scenario, start mode, exit code, outcome status and refusal or redraft, marking cells whose runs have not landed as pending.

### WP6: Phase 010 closure (REQ-007)

- [x] T026 [P1] Amend T004 and T032 from the `claude-cli` wording to the three legs, tick both `[x]` and add a one-line evidence note naming the verifying command and its result line, and record the old and new wording beside them (`$P10/tasks.md`). Verify: `rg -n '^\- \[x\] T004|^\- \[x\] T032' "$P10/tasks.md"` prints two lines, and `rg -ni 'amend' "$P10/tasks.md"` prints one line or more. Evidence: `rg -n '^\- \[x\] T004|^\- \[x\] T032' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md` printed `41:- [x] T004 ...` and `97:- [x] T032 ...` (exit 0), and `rg -ni 'amend' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md` printed three lines (`41`, `97`, `107`); each amended line records its old `claude-cli` wording and the new three-leg wording, and the completion criteria in that file no longer hold the two tasks open on the `claude-cli` leg.
- [x] T027 [P1] Replace phase 010's `Remaining` line and known-gap note with the closed state and the evidence paths (`$P10/spec.md`, `$P10/implementation-summary.md`). Verify: `! rg -n 'claude-cli.*excluded|excluded.*claude-cli' "$P10/spec.md"` exits 0, and `rg -n 'T004|T032' "$P10/implementation-summary.md"` prints one line or more. Evidence: `! rg -n 'claude-cli.*excluded|excluded.*claude-cli' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/spec.md && rg -n 'T004|T032' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/implementation-summary.md` exited 0; the first scan printed nothing and the second printed three matching lines (`14`, `94`, `137`), and the `Remaining` row now names only T002 while the closed state points at `../013-deepseek-calibration-legs/evidence/README.md` sections 3 and 4.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T028 [P0] Rerun the behavior-benchmark suite after every work package (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `behavior-bench-run.test.cjs: all assertions passed`, and its case count is at or above the T003 count. Evidence: `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` run from the repository root printed `behavior-bench-run.test.cjs: all assertions passed` (exit 0), and `rg -c 'assert\.' .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed `275` against the T003 baseline of 222; `node --check` on the test file exited 0.
- [x] T029 [P0] Read every evidence file through the index and confirm the count and shape (`$EV`). Verify: `find "$EV" -name '*.result.json' | wc -l` prints `9` or more, and `find "$EV" -path '*t004*' -type f | wc -l` prints `6` or more. Evidence: `find "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence" -name '*.result.json' | wc -l && find "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence" -path '*t004*' -type f | wc -l`, run from the repository root, printed `12` then `115` (exit 0); a `node -e` read of every result printed its leg, scenario, `commandStart: inline-command-body` and outcome status, matching the updated index at `.../evidence/README.md` rows for the nine calibration cells and the three T004 binding runs, whose three folders each carry a result and a transcript.
- [x] T030 [P0] Scan the evidence for a credential assignment or a long token (`$EV`). Verify: `rg -n 'MISTRAL_API_KEY=|OPENSCALE_API_KEY=|sk-[A-Za-z0-9]{20,}' "$EV"` prints nothing and exits 1. Evidence: `! { rg -n 'MISTRAL_API_KEY=|OPENSCALE_API_KEY=|sk-[A-Za-z0-9]{20,}' "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence" ; }`, run from the repository root, printed nothing and exited 0, and the bare `rg` scan over the same evidence folder printed nothing and exited 1.
- [x] T031 [P0] Validate this packet (`$P13`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "$P13" --strict` prints `RESULT: PASSED`. Evidence: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs" --strict`, run from the repository root, exited 0 and printed `Summary: Errors: 0  Warnings: 1` then `RESULT: PASSED`.
- [x] T032 [P1] Validate phase 010 after the amendment (`$P10`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "$P10" --strict` prints `RESULT: PASSED`. Evidence: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures" --strict`, run from the repository root after `node .skilled/skills/system-spec-kit/runtime/cli/spec/repair-derived.cjs --folder "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures" --apply` refreshed the amendment-stale graph metadata, exited 0 and printed `Summary: Errors: 0  Warnings: 0` then `RESULT: PASSED`.
- [x] T033 [P1] Confirm the evidence index carries the final suite and validation lines (`$EV`). Verify: `rg -n 'all assertions passed|RESULT: PASSED' "$EV" -g 'README.md'` prints two lines or more. Evidence: `rg -n 'all assertions passed|RESULT: PASSED' "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence" -g 'README.md'`, run from the repository root, exited 0 and printed four lines at `README.md:94` (`behavior-bench-run.test.cjs: all assertions passed`), `README.md:97` and `README.md:100` (`RESULT: PASSED`) and the summary at `README.md:103`; section 6 of the index records the final suite at 275 assertions and strict validation of this packet and phase 010.
- [x] T034 [P1] Confirm every edited Markdown file passes the document validator (`$BB`, `$P10`). Verify: `python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/README.md" && python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/framework.md" && python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/tests/README.md"` exits 0 with `✅ VALID` for each. Evidence: the same three-file chain with the paths spelled out as `.skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md`, `framework.md` and `tests/README.md`, run from the repository root, exited 0 and printed `✅ VALID: .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md`, `✅ VALID: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md` and `✅ VALID: .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md`, with zero issues on the two READMEs and only the single `document_type_fallback` warning on the framework doc.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]` with the command and its result on each line.
- [ ] No `[B]` blocked tasks remaining.
- [ ] Three T004 transcripts and nine calibration result JSONs exist under `$EV`, and the evidence index maps each to its leg, scenario, start mode, exit code and outcome status or refusal.
- [ ] Phase 010's T004 and T032 are `[x]` with the three-leg wording and an evidence note, and no phase 010 document still claims the excluded leg blocks them.
- [ ] The behavior-benchmark suite prints `all assertions passed` at or above its baseline, and strict validation prints `RESULT: PASSED` for this packet and phase 010.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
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

A blocked task keeps its `[B]` marker and the command that refused it. A live cell that a provider refuses is recorded as evidence, not ticked as a passing run, and the packet does not close while its T004 or T032 requirement is unproven. The parent spec (`../spec.md`, Build Order) holds the full order.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The three CLI contracts are read and the argv they fix is recorded: T001 prints three counts. [EVIDENCE: pending]
- [ ] CHK-002 [P0] The binaries and versions are recorded before the first edit: T002 prints three version lines. [EVIDENCE: pending]
- [ ] CHK-003 [P1] The baseline is recorded before the first edit: T003 prints `all assertions passed` and T004 prints the five-leg list. [EVIDENCE: pending]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The runner parses: `node --check "$BB/behavior-bench-run.cjs"` exits 0. [EVIDENCE: pending]
- [ ] CHK-011 [P0] The test file parses: `node --check "$BB/tests/behavior-bench-run.test.cjs"` exits 0. [EVIDENCE: pending]
- [ ] CHK-012 [P0] No code comment carries a task id, requirement id, finding id or spec path: `rg -n 'T0[0-9]{2}|REQ-|specs/' "$BB/behavior-bench-run.cjs" "$BB/tests/behavior-bench-run.test.cjs"` prints nothing. [EVIDENCE: pending]
- [ ] CHK-013 [P1] The new code uses `node:` built-ins and the existing local requires only: `rg -n "require\(" "$BB/behavior-bench-run.cjs"` prints only `node:` modules, `outcome-score.cjs` and the Vibe hook renderer. [EVIDENCE: pending]
- [ ] CHK-014 [P1] Every new exported helper carries a doc comment that states its contract: `rg -n 'function buildLegLaunch|function resolveCommandStart' "$BB/behavior-bench-run.cjs"` prints the two declarations under a JSDoc block. [EVIDENCE: pending]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] AC-001 holds: the suite asserts the three new argv shapes and the five unchanged ones. [EVIDENCE: pending]
- [ ] CHK-021 [P0] AC-003 holds: the suite asserts `prompt-slash` for `claude-cli` and `inline-command-body` for each new leg. [EVIDENCE: pending]
- [ ] CHK-022 [P0] AC-002 holds: the sentinel key is in the child env, absent from argv and absent from every written artifact. [EVIDENCE: pending]
- [ ] CHK-023 [P1] AC-004 holds: the Pi argv names the slot wrapper first and the slot timeout writes `env_error` with `reason: "slot_timeout"`. [EVIDENCE: pending]
- [ ] CHK-024 [P1] AC-005 holds: three T004 transcripts and nine results exist, and the index maps them. [EVIDENCE: pending]
- [ ] CHK-025 [P1] AC-006 holds: the nine calibration results carry an outcome status or an `env_error` reason. [EVIDENCE: pending]
- [ ] CHK-026 [P2] AC-009 holds: the suite passes at or above its baseline count with no existing assertion deleted. [EVIDENCE: pending]
- [ ] CHK-027 [P1] AC-007 holds: phase 010's T004 and T032 are `[x]` with the amended wording and evidence. [EVIDENCE: pending]
- [ ] CHK-028 [P1] AC-008 holds: the three benchmark docs name the legs, the starts and the effort rule. [EVIDENCE: pending]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Every new leg names one route, not only one model: `rg -n 'opencode-go-flash|vibe-flash|pi-openscale-flash' "$BB/behavior-bench-run.cjs"` prints three lines. [EVIDENCE: pending]
- [ ] CHK-FIX-002 [P0] The leg-table consumer inventory is complete: `rg -n 'LEG_TABLE|buildSpawnArgs|buildLegLaunch' .skilled/skills/system-deep-loop` resolves only to the runner and its test. [EVIDENCE: pending]
- [ ] CHK-FIX-003 [P0] The result consumers are additive-safe: `rg -n 'commandStart' .skilled/skills/system-deep-loop/shared/behavior-benchmark --glob '*.cjs'` prints the writer and no reader that rejects unknown keys. [EVIDENCE: pending]
- [ ] CHK-FIX-004 [P1] The credential path is adversarial: a missing keychain item, a sentinel value and an inherited `MISTRAL_API_KEY` each have a case. [EVIDENCE: pending]
- [ ] CHK-FIX-005 [P1] The command-start matrix is listed before completion: `rg -n 'Matrix axes' plan.md` prints one line. [EVIDENCE: pending]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No credential value is printed: the runner writes no `MISTRAL_API_KEY`, `OPENSCALE_API_KEY` or bearer token to stdout, stderr, a transcript or a result. [EVIDENCE: pending]
- [ ] CHK-031 [P0] The Pi leg cannot bypass the slot lock: the argv test asserts `openscale-slot.sh` is first. [EVIDENCE: pending]
- [ ] CHK-032 [P1] The Vibe key is read only for a Vibe leg: a non-Vibe launch calls no keychain reader. [EVIDENCE: pending]
- [ ] CHK-033 [P1] The evidence scan is clean: T030 prints nothing. [EVIDENCE: pending]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The benchmark README names the three legs and their preflights: T016 prints three lines. [EVIDENCE: pending]
- [ ] CHK-041 [P1] The framework states the two command starts and the effort rule: T017 prints three lines. [EVIDENCE: pending]
- [ ] CHK-042 [P2] The tests README names the new cases: T018 prints three lines. [EVIDENCE: pending]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Live evidence lives only under `$EV`, never in the behavior-benchmark package: `git status --porcelain` names no result file under `$BB`. [EVIDENCE: pending]
- [ ] CHK-051 [P1] Scratch copies stay under the packet's `scratch/` and the frozen fixtures are unchanged: `git diff --name-only -- "$BB/outcome-fixtures"` prints nothing. [EVIDENCE: pending]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 13 | 0/13 |
| P1 Items | 16 | 0/16 |
| P2 Items | 2 | 0/2 |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->
