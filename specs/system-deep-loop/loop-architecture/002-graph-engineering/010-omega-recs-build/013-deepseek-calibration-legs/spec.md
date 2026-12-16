---
title: "Feature Specification: DeepSeek Flash Calibration Legs"
description: "The behavior benchmark runs five legs and none is DeepSeek V4.1 Flash, while every OpenCode leg refuses a command-kind scenario. Phase 010's live /deep:loop binding run and its three-scenario calibration round therefore never ran, so no live outcome evidence exists on the three Flash dispatch routes the operator now authorizes."
trigger_phrases:
  - "deepseek flash calibration legs"
  - "opencode-go flash leg"
  - "vibe flash leg"
  - "pi openscale flash leg"
  - "command-kind scenario start"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: DeepSeek Flash Calibration Legs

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
| **Phase** | 13 of 16 |
| **Predecessor** | 012-doc-truth-and-run-scheduling |
| **Successor** | 014-remove-cost-tracking |
| **Handoff Criteria** | Every criterion in `acceptance-criteria.md` is `Met`, the behavior-benchmark suites pass at or above their recorded baseline, the T004 binding transcripts and the nine-cell calibration results exist under the packet's `evidence/` folder, phase 010's T004 and T032 are closed with that evidence, and strict validation prints `RESULT: PASSED` |

**Closeout:** every task and every P0 and P1 checklist item is ticked with its observed evidence, and all nine acceptance criteria are `Met`. This packet's calibration round left one of nine cells graded and produced three findings — all three `opencode-go-flash` cells `void` / `key_exposure`, all three `vibe-flash` cells `ungraded` / `artifact_missing` after a headless approval refusal, and `pi-openscale-flash` `RVO-001` and `RSO-001` `ungraded` / `killed` by the watchdog — plus overlapping run windows. Both phases' live runs predate the OpenScale retirement and their result files keep the recorded `pi-openscale-flash` leg name; at HEAD the Pi leg is `pi-opencode-go-flash` on `opencode-go/deepseek-v4.1-flash`, a direct `pi` spawn with no slot wrapper, no `OPENSCALE_SLOT_WAIT` and no `slot_timeout` class, and `buildLegLaunch('pi-openscale-flash', ...)` returns null. Child `016-calibration-isolation-rerun` resolves all the findings; its isolated sequential rerun is indexed at `../016-calibration-isolation-rerun/evidence/README.md`. In that rerun `LPO-001` graded on all three legs (`baselinePass` 0, `finalPass` 2, `gainFraction` 1), `RSO-001` graded on all three (`recall` 0.6667, 0.6667, 1.0), `RVO-001` graded on `opencode-go-flash` (3 of 3, `recall` 1, on a 60-minute budget after a 30-minute run hit the hard timeout mid-iteration-2) and `vibe-flash` (3 of 3), and `RVO-001` on the recorded `pi-openscale-flash` leg is `ungraded` / `artifact_missing` after the run ended normally at 7 minutes without writing `review/deep-review-findings-registry.json`, a real outcome after its one agreed rerun. Every current cell is isolation-clean with fixtures and keys pristine; one genuine `void` (a Pi loop attempt that read the benchmark README and ran `git ls-files`) stays as history in `superseded-run-3` and its rerun graded. The harness defects found and fixed during the reruns are listed in that index's section 3. Strict validation prints `RESULT: PASSED` on this packet and on phase 010.
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the follow-up phases of `010-omega-recs-build`. It runs after phase 012 in the parent map because the twelve original phases build first. It also needs phase 010, whose outcome fixtures, sealed keys and `outcome` result section it runs, and phase 001, whose `--no-review` stop rule the loop cell uses. Phase 011's `provenance` block is read by the evidence index and is not reshaped here.

**Scope Boundary**: Three benchmark legs for DeepSeek V4.1 Flash, one command-kind start rule, the live T004 and T032 runs on those legs, and the closure of phase 010's two open tasks. No runtime executor kind changes, no new outcome fixture, no scoring change and no cost-tracking work.

**Dependencies**:
- Phase 010 (R9), which adds `outcome-score.cjs`, the three fixtures, their sealed keys and the `outcome` section this phase reads unchanged.
- Phase 001 (R5), which adds the review gate. `LPO-001` passes `--no-review`, and phase 001 is the phase that defines that opt-out.
- The `cli-opencode`, `cli-mistral-vibe` and `cli-pi` dispatch contracts, which own the argv, the preflight and the credential rules for each route.
- The OpenCode Go provider login (shared by the OpenCode Go and Pi legs at HEAD), the Vibe sign-in key in the macOS keychain item `ai.mistral.vibe`, and at calibration time the OpenScale plan key and two-slot lock at `.skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh`. This phase reads them and never stores or prints a credential value. The merged-main OpenScale retirement removed the OpenScale key, the wrapper, `OPENSCALE_SLOT_WAIT` and the `slot_timeout` class, and the live evidence files keep the recorded `pi-openscale-flash` leg name.

**Deliverables**:
- Three new `LEG_TABLE` entries named `opencode-go-flash`, `vibe-flash` and `pi-opencode-go-flash` (the Pi leg was `pi-openscale-flash` before the OpenScale retirement), with per-leg argv, environment and working-directory handling.
- A command-kind start rule that keeps `claude-cli` on its slash prompt, starts every other leg by inlining the command document, and records which start ran.
- Tests for the three argv shapes, the Vibe key path, the Pi launch environment and the two command starts.
- Documentation in the behavior-benchmark `README.md`, `framework.md` and `tests/README.md`.
- Three T004 binding runs and nine T032 calibration results under this packet's `evidence/` folder.
- Phase 010's T004 and T032 amended to the three legs and closed with that evidence.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The behavior benchmark's `LEG_TABLE` holds five legs, `deepseek`, `glm-max`, `gpt-fast-med`, `gpt-fast-high` and `claude-cli`, and none of them is DeepSeek V4.1 Flash [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:62-68]. `buildSpawnArgs` throws for every OpenCode leg when a scenario's `invocation.kind` is `command`, because `opencode run` neither expands slash text nor has a registered-command flag, and only `claude-cli` turns `deep/loop` into `/deep:loop` on the prompt [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:74-101]. Phase 010 therefore left its live `/deep:loop` binding run (T004) and its three-scenario calibration round (T032) open, because the only leg that could start the command was the `claude-cli` leg the operator excluded, and no leg ran the three DeepSeek Flash routes the operator uses today [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md:41] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md:97]. The deep-loop hub can therefore show no live outcome evidence on those routes, and the command-kind start path is untested everywhere except the one excluded leg.

### Purpose
Add the three Flash legs, define and label how a command-kind scenario starts on each, and run phase 010's binding and calibration checks on all three so the two open tasks close on real transcripts and result files.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs'); console.log('legs: '+Object.keys(b.LEG_TABLE).join(',')); try { b.buildSpawnArgs('deepseek', {prompt:'p', invocation:{kind:'command',command:'deep/loop'}}); } catch (e) { console.log('command-kind: '+e.message); } console.log('claude command: '+JSON.stringify(b.buildSpawnArgs('claude-cli', {prompt:'p', invocation:{kind:'command',command:'deep/loop'}})));"
legs: deepseek,glm-max,gpt-fast-med,gpt-fast-high,claude-cli
command-kind: leg deepseek cannot run command-kind scenario deep/loop: OpenCode run cannot start a registered command
claude command: ["claude","-p","--output-format","stream-json","--verbose","--dangerously-skip-permissions","/deep:loop p"]
$ node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs
behavior-bench-run.test.cjs: all assertions passed
```

The table holds five legs and no DeepSeek Flash route. The only command-kind start is the `claude-cli` slash prompt; every OpenCode leg throws before spawn. The runner suite passes today. These are the baseline the new legs and the new start rule are measured against.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `opencode-go-flash`, `vibe-flash` and `pi-opencode-go-flash` to `LEG_TABLE` with the exact command lines the operator named (the Pi leg was `pi-openscale-flash` at calibration time, before the OpenScale retirement).
- Add a per-leg launch descriptor for the environment and working directory each route needs, because argv alone cannot express the Vibe home, the keychain key or the Pi child environment.
- Replace the OpenCode command-kind throw with a documented start rule: `claude-cli` keeps its slash prompt and every other leg inlines the command document, labelled as such in the result.
- Add the Vibe keychain preflight, the Pi launch preflight and the `max` effort policy with a recorded `high` fallback. The OpenScale retirement removed the Pi slot wrapper and slot-timeout bucket, leaving a direct `pi` spawn with a child exit 75 crash-labeled by its own cause.
- Add tests for the three argv shapes, the launch descriptors, both command starts, the missing-key refusal, the child-exit-75 classification and the no-secret guarantee.
- Update the behavior-benchmark `README.md`, `framework.md` and `tests/README.md`.
- Run the T004 `/deep:loop` binding check and one `RVO-001`, `RSO-001` and `LPO-001` calibration round on each of the three legs, with the transcripts and result files kept under this packet's `evidence/` folder.
- Amend phase 010's T004 and T032 from the `claude-cli` wording to the three legs, close them with the evidence, and correct phase 010's remaining-task statements.

### Out of Scope
- Changing outcome scoring, the sealed keys, the fixture set or the `outcome` result section - phase 010 owns them and this phase reads them unchanged.
- Adding a fourth Flash route or an `openscale/deepseek` leg on OpenCode - the operator named three routes, and a fourth would add spend with no question behind it.
- Changing the deep-loop runtime executor kinds or the fan-out adapters - the runtime already dispatches the same three providers, and this phase changes only the benchmark's legs.
- A cost-tracking field or a spend ledger - phase 014 owns that.
- A live CI job - phase 010's ADR-005 keeps live cells manual, and this phase keeps the round manual.
- Correcting OpenCode 2.5.1's drift from the pinned 2.3.2 - the phase records the version it finds and refuses a leg whose flags it cannot confirm, per `cli-opencode`'s drift rule.
- Rerunning phase 010's T002 line-number check - its expected numbers predate the build and no requirement here depends on them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs | Modify | Add the three legs, the launch descriptor, the Vibe and Pi preflights, the command-kind start rule and the `commandStart` result field |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs | Modify | Cover the three argv shapes, the launch descriptors, both command starts, the missing key, the slot timeout and secret containment |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md | Modify | List the three legs, their preflights and the command-kind start modes |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md | Modify | Add the leg section, the command-start field and the effort rule |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/README.md | Modify | Name the new cases and what each proves |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/ | Create | The T004 transcripts, the nine calibration result JSONs and the evidence index |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md | Modify | Amend and close T004 and T032 with evidence notes |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/spec.md | Modify | Replace the `Remaining` line that still says the two tasks wait on the excluded leg |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/implementation-summary.md | Modify | Replace the known-gap note with the evidence paths |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | (R9 follow-up) `LEG_TABLE` gains exactly three entries. `opencode-go-flash` spawns `opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --auto --format json <prompt>`. `vibe-flash` spawns `vibe --prompt-file <file> --output-dir <dir> --trust --add-dir <repository root> --model deepseek-flash --auto-approve` with `</dev/null` semantics, a disposable `VIBE_HOME` seeded from `.vibe/config.toml` with the repository hooks rendered into it and a `trusted_folders.toml` naming the scratch cwd, a scratch cwd inside the checkout below its root so the prompt's repository-relative fixture paths resolve, and a prompt that names the absolute repository root before the scenario text. `pi-opencode-go-flash` spawns `pi -p --offline --model opencode-go/deepseek-v4.1-flash --thinking max --mode json <prompt>` with `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0`, `AI_SESSION_CHILD=1` and `budgetMultiplier: 2` in the launch descriptor. The five existing legs keep their current argv. Pre-retirement amendment: when this requirement was first met, the Pi leg was `pi-openscale-flash` and spawned `.skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh pi -p --offline --model openscale/deepseek/deepseek-v4.1-flash --thinking max <prompt>`; the merged-main OpenScale retirement renamed the leg and removed that wrapper. |
| REQ-002 | `buildSpawnArgs` becomes a thin wrapper over an exported per-leg launch descriptor carrying `argv`, `env` and `cwd`. A leg with no descriptor entry keeps the repository root as its cwd and the parent environment as its env. The runner spawns with the descriptor's cwd and env and runs the leg's binary and version preflight before spawn; the builder and its tests need no live binary, and the preflight probes are injectable. Vibe's key is read only for a Vibe leg, only at spawn time, and only into the child environment; a missing keychain item refuses before spawn with exit 2 and names `ai.mistral.vibe`. No key value reaches argv, stdout, stderr, the transcript, the result JSON or any file under `evidence/`. The launch builder accepts an optional key-reader injection so the hermetic suite proves the sentinel path without touching the operator's keychain. |
| REQ-003 | A command-kind contract starts on every leg. `claude-cli` keeps `/<command with / replaced by :> <prompt>` as its first prompt line. Every other leg reads `.skilled/commands/<command>.md`, removes its YAML frontmatter, replaces `$ARGUMENTS` with the scenario prompt and sends the result as the prompt. A missing command file exits 2 before spawn and names the path. Every result carries `commandStart` set to `prompt`, `prompt-slash` or `inline-command-body`, so a reader can tell host expansion from inlined workflow text. |
| REQ-004 | The Pi leg (`pi-opencode-go-flash` at HEAD) spawns `pi` directly with `--thinking max` and `--mode json`, and a child exit 75 is classified by its own cause (`crash`), never as `env_error` / `slot_timeout` and never `graded`. `--thinking max` is passed on every Pi run; a provider that refuses `max` is rerun at `--thinking high` and the evidence index records the refusal and `high` rather than a silent downgrade. Pre-retirement amendment: the Pi leg was `pi-openscale-flash`, always ran through `openscale-slot.sh`, and recorded a wrapper exit 75 as `env_error` with `reason: "slot_timeout"`; the merged-main OpenScale retirement removed the wrapper, `OPENSCALE_SLOT_WAIT` and that class. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | T004 runs on each of the three legs against a scratch copy of `ofx-loop-001`. The scratch copy is repointed in both the `fixture` field and the prompt's `--spec-folder=` token. Each run records the start mode, whether it halted at Gate 3, the folder it bound and whether the run kept or redrafted `goal.md` and `loop.md`. A leg that cannot start records the refusal verbatim instead of a fabricated result. |
| REQ-006 | T032 runs one `RVO-001`, one `RSO-001` and one `LPO-001` cell on each of the three legs, sequentially, with the result JSONs under `evidence/`. Every result that reached the scorer carries an `outcome` section with `status` `graded`, `ungraded` or `void`; a cell that never ran carries an `env_error` result or the runner's 75 exit and the reason. The evidence index names leg, scenario, start mode, exit code, outcome status and any refusal. |
| REQ-007 | Phase 010's T004 and T032 are amended from the `claude-cli` wording to the three legs, ticked `[x]` with a one-line evidence note naming the verifying command and its result line, and the amendment is recorded in the same file. Phase 010's `spec.md` `Remaining` line and `implementation-summary.md` known-gap note stop claiming the two tasks wait on an excluded leg. |
| REQ-008 | The behavior-benchmark `README.md`, `framework.md` and `tests/README.md` name the three current legs, their exact preflights, the two command-start modes, the `max` effort rule, the Pi JSON progress rule with its doubled budget and the evidence location. No doc claims a command-kind start is host expansion when it was inlined. The OpenScale retirement removed the Pi slot cap from the docs. |
| REQ-009 | The behavior-benchmark suite keeps every existing assertion, its current passing status and its current count or higher. The new cases cover a happy path and one failure path for each new leg, both command starts, the missing keychain item, the child-exit-75 classification and the sentinel-secret scan. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The choices the work packages leave open are fixed here. All are Proposed until the build starts; none waives a criterion.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | How the three routes are named | One leg per route: `opencode-go-flash`, `vibe-flash`, `pi-opencode-go-flash`. The model family is the same on all three and the route is what differs, so a result that named only the model would hide which provider and credential produced it. The Pi leg was `pi-openscale-flash` when this packet closed and was renamed by the merged-main OpenScale retirement; the evidence keeps the recorded pre-retirement leg name. |
| ADR-002 | How a command-kind scenario starts without a command surface | `claude-cli` keeps its slash prompt because the host expands it. Every other leg inlines the command document with `$ARGUMENTS` substituted and labels the result `inline-command-body`. A throw would leave T004 unanswerable on the only legs the operator allows, and an unlabelled inline would read like host expansion. |
| ADR-003 | Where the Vibe key comes from | Read `ai.mistral.vibe` from the macOS keychain at spawn time into the child environment only. The CLI packet fixes that item and account, and the key must never sit in argv, a transcript, a result or a committed file. A missing item refuses before spawn. |
| ADR-004 | How the OpenScale cap is honored | Superseded by the OpenScale retirement: every Pi spawn used to go through `openscale-slot.sh` and a slot timeout was `env_error` with `reason: "slot_timeout"` and no graded outcome. The retired route capped OpenScale at two concurrent requests machine-wide. At HEAD the wrapper, `OPENSCALE_SLOT_WAIT` and the slot-timeout class are removed, and the Pi leg is a direct `pi` spawn on `opencode-go/deepseek-v4.1-flash`. |
| ADR-005 | What happens when `max` is unavailable | The leg starts at `max` on every route: OpenCode carries `#max` on the model, Pi passes `--thinking max`, and Vibe takes its `max` from the `deepseek-flash` row and passes no `--thinking`, as its contract requires. A provider refusal is rerun at `high`, and the refusal and the effective effort are recorded in the evidence index. A silent downgrade would make two cells incomparable under one leg name. |
| ADR-006 | Where the live evidence lives | Under `013-deepseek-calibration-legs/evidence/`, never in the behavior-benchmark package. The framework's evidence rule puts run proof in the executing packet, and phase 010's tasks can cite the paths without copying a result into a skill package. |
| ADR-007 | How much live spend the round allows | Three T004 runs and nine calibration cells, one round, sequential. Phase 010's cap allows three cells per starter round; this phase triples the leg count, not the scenario count, and a contested cell is recorded rather than rerun in a loop. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `Object.keys(LEG_TABLE)` holds the five original names plus `opencode-go-flash`, `vibe-flash` and `pi-opencode-go-flash`, and each new leg's argv matches its pinned shape. The Pi leg was `pi-openscale-flash` before the OpenScale retirement.
- **SC-002**: A command-kind contract on each new leg produces a result whose `commandStart` is `inline-command-body`, and the same contract on `claude-cli` still produces `prompt-slash`.
- **SC-003**: A Vibe run with a sentinel key carries the sentinel in the child environment, in no argv element, and in no transcript, result or evidence file.
- **SC-004**: A `pi-opencode-go-flash` run starts with a direct `pi` argv element and `PI_BLACKHOLE_PASSIVE=true` in the env, and a child exiting 75 is `crash`-labeled by its own cause with no `slot_timeout` class. The OpenScale retirement removed the pre-retirement `openscale-slot.sh` wrapper and its slot timeout.
- **SC-005**: Three T004 transcripts and nine calibration result JSONs exist under `evidence/`, and the evidence index maps every one to its leg, scenario, start mode, exit code and outcome status or refusal.
- **SC-006**: Phase 010's T004 and T032 are `[x]` with the three-leg wording and an evidence note, and no phase 010 document still says the two tasks wait on the excluded `claude-cli` leg.
- **SC-007**: The behavior-benchmark suite prints `all assertions passed`, keeps every existing assertion and runs at or above its recorded case count.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | OpenCode 2.5.1 at the operator's binary, against the packet's 2.3.2 pin | `--standalone`, `--auto` or `--format` may differ, and a silent flag change would produce a mislabelled cell | Setup records `opencode --version` and one `run --help` line per flag; a leg whose flags cannot be confirmed is refused and the drift is reported, not worked around |
| Dependency | Vibe 3.2.1 and the `ai.mistral.vibe` keychain item | No item means no Vibe cell | Fail closed before spawn, name the item and account, and record the missing dependency in the evidence index |
| Dependency | OpenScale two-slot cap (retired) | A busy machine made a Pi cell wait or time out while the route existed | The merged-main OpenScale retirement removed the wrapper, the slot wait and the route; the recorded calibration ran sequentially through `openscale-slot.sh` and kept exit 75 as `env_error` history. At HEAD the Pi leg is a direct `pi` spawn on `opencode-go/deepseek-v4.1-flash` |
| Dependency | Phases 010 and 001 built | The three scenarios and the `--no-review` opt-out do not exist without them | Start this phase after both are green; the parent map puts 013 after 012 |
| Risk | Inlined command text is weaker than host expansion | A T004 result could be read as proof the host started `/deep:loop` | Label `inline-command-body` on every result and in the evidence index, and state the difference in `framework.md` and the T004 note |
| Risk | Vibe starts outside the repository root and resolves the prompt's relative fixture paths wrongly | A cell writes nowhere or to the wrong place | Start from a disposable scratch folder inside the checkout below its root, pass `--add-dir` for the repository, keep `VIBE_HOME` outside, and prefix the prompt with the absolute repository root |
| Risk | `/deep:loop` redrafts the scratch fixture's `loop.md` | The T004 byte-diff check fails and the frozen fixture would be lost if the run used it directly | Run against a scratch copy only, record `kept` or `redrafted`, and record a redraft in `LPO-001`'s note rather than editing the frozen fixture |
| Risk | A credential leaks through a log or a result | A committed secret and a rotated key | Child-env-only injection, a sentinel unit test over every written artifact, and an evidence scan for an assignment or a long token before closeout |
| Risk | A live model gives a different outcome on a rerun | A reader treats one cell as a rate | Record one round only, name the cell as calibration evidence and leave phase 010's outcome rule as the only pass rule |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The hermetic suite gains no live process; the new argv and launch tests run in the same suite and add no model call.
- **NFR-P02**: The live round runs sequentially and never overlaps two cells. The pre-retirement round also never held more than one OpenScale slot; the retirement removed the wrapper and cap, and the recorded evidence keeps that history.

### Security
- **NFR-S01**: The Vibe key is read only when a Vibe leg runs, and it is never written to argv, a transcript, a result JSON, a log or a file under `evidence/`.
- **NFR-S02**: The Pi leg spawns `pi` directly at HEAD with `PI_BLACKHOLE_PASSIVE=true`; the argv test asserts the direct `pi` first element. The OpenScale retirement removed the retired `openscale-slot.sh` wrapper, and the recorded calibration evidence keeps its pre-retirement wrapper history.

### Reliability
- **NFR-R01**: A missing binary, keychain item, command file or slot refuses before or at spawn and names the missing input; a refused cell is never `graded`.
- **NFR-R02**: `buildSpawnArgs` and the launch descriptor are deterministic for the same leg and contract, so two runs of the same cell differ only in model behavior and timing.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a command-kind contract with an empty `command` string exits 2 and names the contract field; a prompt-kind contract passes its prompt unchanged and records `commandStart: "prompt"`.
- Maximum input: the round holds three legs and three scenarios and runs one cell at a time. The retirement removed `OPENSCALE_SLOT_WAIT` and the slot-timeout class; at HEAD the Pi launch is a direct `pi` spawn and a child exit 75 is crash-labeled by its own cause.
- Failure path: a missing command file exits 2 before spawn and names the path, a missing Vibe key exits 2 before spawn and names `ai.mistral.vibe`, and an unknown leg keeps the existing exit 2 and its `unknown leg` message.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | One runner, one test file, three docs, one evidence folder and two phase 010 task lines |
| Risk | 8/25 | Live spend, three provider routes, a credential and a command-start change |
| Research | 7/20 | The three CLI contracts, the runner, the phase 010 tasks and the outcome scenarios were read before planning |
| **Total** | **25/70** | Level 2 |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. The OpenCode 2.5.1 flag shape is settled by the setup preflight: a flag the binary refuses is recorded and the leg is refused rather than rewritten. The command-start choice is ADR-002, and the effort fallback is ADR-005.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Outcome fixtures: ../010-outcome-quality-fixtures/
- Behavior benchmark: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md
- Runner: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs
- OpenCode dispatch: .skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md
- Vibe dispatch: .skilled/skills/system-cli-orchestration/cli-mistral-vibe/SKILL.md
- Pi dispatch: .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md
