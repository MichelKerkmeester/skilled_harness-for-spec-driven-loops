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

- [ ] T001 [P0] Read the three dispatch contracts and confirm the exact argv each one fixes (`cli-opencode/SKILL.md`, `cli-mistral-vibe/SKILL.md`, `cli-pi/SKILL.md`). Verify: `rg -c 'opencode-go/deepseek-v4.1-flash|deepseek-flash|openscale/deepseek/deepseek-v4.1-flash' .skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md .skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md` prints three counts, each 1 or more.
- [ ] T002 [P0] Probe the three binaries and record their versions in the evidence index (`$EV`). Verify: `opencode --version && vibe --version </dev/null && pi --version </dev/null` prints three version lines and exits 0.
- [ ] T003 [P0] Record the behavior-benchmark baseline before any edit (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `behavior-bench-run.test.cjs: all assertions passed`.
- [ ] T004 [P0] Record the five-leg baseline and the OpenCode command-kind refusal (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); console.log(Object.keys(b.LEG_TABLE).sort().join(',')); try { b.buildSpawnArgs('deepseek',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}}); } catch (e) { console.log(e.message); }"` prints `claude-cli,deepseek,glm-max,gpt-fast-high,gpt-fast-med` and the `OpenCode run cannot start a registered command` line.
- [ ] T005 [P0] Confirm phase 010's two open tasks and the three fixtures (`$P10/tasks.md`, `$BB/outcome-fixtures`). Verify: `rg -n '^\- \[ \] T004|^\- \[ \] T032' "$P10/tasks.md"` prints two lines, and `ls "$BB/outcome-fixtures"` lists `ofx-loop-001`, `ofx-research-001` and `ofx-review-001`.
- [ ] T006 [P1] Confirm the Vibe keychain item resolves without printing its value (`ai.mistral.vibe`). Verify: `security find-generic-password -s ai.mistral.vibe -a MISTRAL_API_KEY >/dev/null 2>&1; printf '%s\n' "$?"` prints `0`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: The three legs and their argv (REQ-001)

- [ ] T007 [P0] Add `opencode-go-flash`, `vibe-flash` and `pi-openscale-flash` to `LEG_TABLE`, with the OpenCode Go model, the Vibe alias and the Pi model and `--thinking max` (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); ['opencode-go-flash','vibe-flash','pi-openscale-flash'].forEach((l)=>console.log(l+': '+b.buildLegLaunch(l,{prompt:'p'},{repoRoot:process.cwd(),keyReader:()=>'sentinel'}).argv.join(' ')))"` prints three lines, each naming its model id.
- [ ] T008 [P0] Extend the leg-table assertion and add the three argv cases, keeping the five existing cases (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `all assertions passed`, and `rg -n 'opencode-go-flash|vibe-flash|pi-openscale-flash' "$BB/tests/behavior-bench-run.test.cjs"` prints three lines or more.

### WP2: Launch descriptors, Vibe key and Pi slot (REQ-002, REQ-004)

- [ ] T009 [P0] Add `LEG_LAUNCH` and `buildLegLaunch`, move the spawn site to the returned `{ argv, env, cwd }` and keep `buildSpawnArgs` exported for argv-only callers (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); console.log(typeof b.buildLegLaunch)"` prints `function`, and `rg -n 'buildLegLaunch' "$BB/behavior-bench-run.cjs"` prints at least two lines.
- [ ] T010 [P0] Add the Vibe launch: a disposable home outside the checkout seeded from `.vibe/config.toml`, a `trusted_folders.toml` naming the scratch cwd, the repository hooks rendered into it, a scratch cwd inside the checkout below its root, `--trust` and `--add-dir` for the repository, and `MISTRAL_API_KEY` read from `ai.mistral.vibe` into the child environment only (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); const l=b.buildLegLaunch('vibe-flash',{prompt:'p'},{repoRoot:process.cwd(),keyReader:()=> 'sentinel'}); console.log(l.cwd!==process.cwd() && l.env.VIBE_HOME && l.env.MISTRAL_API_KEY==='sentinel' && !JSON.stringify(l.argv).includes('sentinel') && l.argv.includes('--trust') && l.argv.includes('--add-dir'))"` prints `true`.
- [ ] T011 [P0] Add the Pi launch: `openscale-slot.sh` first, the Pi model, `--thinking max` and `PI_BLACKHOLE_PASSIVE=true` (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); const l=b.buildLegLaunch('pi-openscale-flash',{prompt:'p'},{repoRoot:process.cwd()}); console.log(l.argv[0].endsWith('openscale-slot.sh') && l.argv[1]==='pi' && l.argv.includes('max') && l.env.PI_BLACKHOLE_PASSIVE==='true')"` prints `true`.
- [ ] T012 [P0] Record a slot-wrapper exit 75 as `env_error` with `reason: "slot_timeout"` and never as `graded` (`$BB/behavior-bench-run.cjs`). Verify: `rg -n 'slot_timeout' "$BB/behavior-bench-run.cjs"` prints one line or more.
- [ ] T013 [P0] Add the launch-descriptor cases: the Vibe cwd and home, the sentinel key absent from argv and the serialized launch, a missing keychain item naming `ai.mistral.vibe`, the Pi wrapper first, the slot timeout bucket and the no-direct-Pi refusal (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `all assertions passed`.

### WP3: Command-kind start (REQ-003)

- [ ] T014 [P0] Add `resolveCommandStart`, replace the OpenCode throw with the inline-command start, and write `commandStart` on every result (`$BB/behavior-bench-run.cjs`). Verify: `node -e "const b=require('./$BB/behavior-bench-run.cjs'); console.log(b.resolveCommandStart('claude-cli',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}},process.cwd()).mode); console.log(b.resolveCommandStart('opencode-go-flash',{prompt:'p',invocation:{kind:'command',command:'deep/loop'}},process.cwd()).mode)"` prints `prompt-slash` then `inline-command-body`.
- [ ] T015 [P0] Add the command-start cases: both modes, the inlined command body carrying `deep/loop`, the `$ARGUMENTS` substitution and a missing command file exiting 2 with the path (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `all assertions passed`, and `rg -n 'inline-command-body|prompt-slash' "$BB/tests/behavior-bench-run.test.cjs"` prints two lines or more.

### WP4: Documentation (REQ-008)

- [ ] T016 [P1] [P] List the three legs, their exact preflights, the command-start modes and the effort rule in the benchmark README (`$BB/README.md`). Verify: `rg -n 'opencode-go-flash|vibe-flash|pi-openscale-flash' "$BB/README.md"` prints three lines or more.
- [ ] T017 [P1] [P] Add the leg section to the normative framework: argv, Vibe key rule, Pi slot cap, `max` effort with the `high` fallback, the two command starts and the evidence location (`$BB/framework.md`). Verify: `rg -n 'inline-command-body|openscale-slot|opencode-go-flash' "$BB/framework.md"` prints three lines or more.
- [ ] T018 [P1] [P] Name the new test cases and what each proves in the tests README (`$BB/tests/README.md`). Verify: `rg -n 'vibe-flash|pi-openscale-flash|commandStart' "$BB/tests/README.md"` prints three lines or more.

### WP5: T004 binding run and T032 calibration round (REQ-005, REQ-006)

- [ ] T019 [P0] Copy `ofx-loop-001` into a scratch folder for the OpenCode Go leg, repoint the fixture and the prompt's `--spec-folder=` token, and run the command-kind `LPO-001` contract once with `--no-review` so the inlined `/deep:loop` workflow starts (`$EV/t004-opencode-go-flash`). Verify: `ls "$EV/t004-opencode-go-flash"` lists a transcript and a result, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-opencode-go-flash"` prints one line or more.
- [ ] T020 [P0] Repeat the binding run on the Vibe leg with its own scratch copy (`$EV/t004-vibe-flash`). Verify: `ls "$EV/t004-vibe-flash"` lists a transcript and a result, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-vibe-flash"` prints one line or more.
- [ ] T021 [P0] Repeat the binding run on the Pi leg with its own scratch copy (`$EV/t004-pi-openscale-flash`). Verify: `ls "$EV/t004-pi-openscale-flash"` lists a transcript and a result, and `rg -n 'bound|Gate 3|kept|redrafted|refus' "$EV/t004-pi-openscale-flash"` prints one line or more.
- [ ] T022 [P0] Run `RVO-001` once on each of the three legs, sequentially (`$EV/rvo-001`). Verify: `find "$EV/rvo-001" -name '*.result.json' | wc -l` prints `3`, and a `node -e` read of each prints its `outcome.status`.
- [ ] T023 [P0] Run `RSO-001` once on each of the three legs, sequentially (`$EV/rso-001`). Verify: `find "$EV/rso-001" -name '*.result.json' | wc -l` prints `3`, and a `node -e` read of each prints its `outcome.status`.
- [ ] T024 [P0] Run `LPO-001` once on each of the three legs, sequentially (`$EV/lpo-001`). Verify: `find "$EV/lpo-001" -name '*.result.json' | wc -l` prints `3`, and a `node -e` read of each prints its `outcome.status`.
- [ ] T025 [P1] Write the evidence index: leg, scenario, start mode, exit code, outcome status and any refusal or redraft (`$EV`). Verify: `rg -c 'opencode-go-flash|vibe-flash|pi-openscale-flash' "$EV" -g 'README.md'` prints `3` or more.

### WP6: Phase 010 closure (REQ-007)

- [ ] T026 [P1] Amend T004 and T032 from the `claude-cli` wording to the three legs, tick both `[x]` and add a one-line evidence note naming the verifying command and its result line, and record the old and new wording beside them (`$P10/tasks.md`). Verify: `rg -n '^\- \[x\] T004|^\- \[x\] T032' "$P10/tasks.md"` prints two lines, and `rg -ni 'amend' "$P10/tasks.md"` prints one line or more.
- [ ] T027 [P1] Replace phase 010's `Remaining` line and known-gap note with the closed state and the evidence paths (`$P10/spec.md`, `$P10/implementation-summary.md`). Verify: `! rg -n 'claude-cli.*excluded|excluded.*claude-cli' "$P10/spec.md"` exits 0, and `rg -n 'T004|T032' "$P10/implementation-summary.md"` prints one line or more.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T028 [P0] Rerun the behavior-benchmark suite after every work package (`$BB/tests/behavior-bench-run.test.cjs`). Verify: `node "$BB/tests/behavior-bench-run.test.cjs"` prints `behavior-bench-run.test.cjs: all assertions passed`, and its case count is at or above the T003 count.
- [ ] T029 [P0] Read every evidence file through the index and confirm the count and shape (`$EV`). Verify: `find "$EV" -name '*.result.json' | wc -l` prints `9` or more, and `find "$EV" -path '*t004*' -type f | wc -l` prints `6` or more.
- [ ] T030 [P0] Scan the evidence for a credential assignment or a long token (`$EV`). Verify: `rg -n 'MISTRAL_API_KEY=|OPENSCALE_API_KEY=|sk-[A-Za-z0-9]{20,}' "$EV"` prints nothing and exits 1.
- [ ] T031 [P0] Validate this packet (`$P13`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "$P13" --strict` prints `RESULT: PASSED`.
- [ ] T032 [P1] Validate phase 010 after the amendment (`$P10`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh "$P10" --strict` prints `RESULT: PASSED`.
- [ ] T033 [P1] Confirm the evidence index carries the final suite and validation lines (`$EV`). Verify: `rg -n 'all assertions passed|RESULT: PASSED' "$EV" -g 'README.md'` prints two lines or more.
- [ ] T034 [P1] Confirm every edited Markdown file passes the document validator (`$BB`, `$P10`). Verify: `python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/README.md" && python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/framework.md" && python3 .skilled/skills/sk-doc/scripts/validate_document.py "$BB/tests/README.md"` exits 0 with `✅ VALID` for each.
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
