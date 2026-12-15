---
title: "Implementation Plan: DeepSeek Flash Calibration Legs"
description: "This phase adds three DeepSeek V4.1 Flash legs to the behavior benchmark, gives every leg a documented command-kind start, and runs phase 010's /deep:loop binding check and three-scenario calibration round on all three legs with the transcripts and result files kept under the packet's evidence folder."
trigger_phrases:
  - "deepseek flash calibration legs plan"
  - "opencode-go flash leg plan"
  - "vibe flash leg plan"
  - "pi openscale flash leg plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: DeepSeek Flash Calibration Legs

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS for the benchmark runner and its tests, Markdown for the contract docs (the retired OpenScale slot wrapper was Bash and was removed by the merged-main retirement) |
| **Framework** | Node's built-in test runner and plain assertion scripts; no test framework is added |
| **Storage** | Result JSON and transcript files under the executing packet's `evidence/` folder; no database and no service |
| **Testing** | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` plus the nine live cells and three binding runs |

### Overview
The runner gains a per-leg launch descriptor beside `LEG_TABLE`, so the Vibe home, the keychain key and the Pi launch environment travel with the leg instead of leaking into every spawn. A command-start resolver replaces the OpenCode throw: `claude-cli` keeps its slash prompt, and every other leg receives the command document with its arguments substituted, labelled `inline-command-body`. The live round runs T004 and the three outcome scenarios on each leg, then phase 010's two open tasks are amended to the three-leg wording and closed against those files. The live round and calibration ran before the OpenScale retirement; at HEAD the Pi leg is `pi-opencode-go-flash` with a direct `pi` spawn, and the wrapper, slot wait and slot-timeout class are removed.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `opencode`, `vibe` and `pi` resolve on `PATH`; `vibe --version` prints `vibe 3.2.1`; the OpenCode and Pi versions are recorded.
- [ ] The Vibe keychain item `ai.mistral.vibe` resolves for account `MISTRAL_API_KEY`, checked without printing its value.
- [ ] The behavior-benchmark suite prints `behavior-bench-run.test.cjs: all assertions passed` and its case count is recorded.
- [ ] Phase 010 is built with `outcome-score.cjs`, the three fixtures `ofx-review-001`, `ofx-research-001` and `ofx-loop-001`, and their sealed keys.
- [ ] Phase 001's `--no-review` stop rule is built, because `LPO-001` passes it.
- [ ] Phase 010's T004 and T032 are still open and their wording still names the excluded `claude-cli` leg.

### Definition of Done
- [ ] Every criterion in `acceptance-criteria.md` is `Met`.
- [ ] The behavior-benchmark suite prints `all assertions passed` at or above its recorded case count.
- [ ] Three T004 transcripts and nine calibration result JSONs exist under `evidence/`, and the evidence index maps each to its leg, scenario, start mode, exit code and outcome status or refusal.
- [ ] Phase 010's T004 and T032 are `[x]` with three-leg wording and evidence notes, and no phase 010 document still claims the tasks wait on the excluded leg.
- [ ] Strict validation of this packet and of phase 010 prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Registry plus launch adapter. One table names a leg and its command line; one descriptor beside it carries the environment and working directory that the command line cannot express; one resolver decides how a command-kind scenario starts.

### Key Components
- **`behavior-bench-run.cjs` `LEG_TABLE`**: stays the argv source. Three entries are added and the five existing entries are unchanged.
- **`behavior-bench-run.cjs` `LEG_LAUNCH`**: a per-leg descriptor of `env` and `cwd`. `vibe-flash` carries a disposable home outside the checkout seeded from `.vibe/config.toml`, a `trusted_folders.toml` naming its scratch cwd, the repository hooks rendered into the home, a scratch cwd inside the checkout below its root, `--trust` and `--add-dir <repository root>`, and the key read from the keychain only into the child environment. `pi-opencode-go-flash` carries `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0`, `AI_SESSION_CHILD=1` and `budgetMultiplier: 2` with a direct `pi` argv on `opencode-go/deepseek-v4.1-flash`; pre-retirement `pi-openscale-flash` carried `PI_BLACKHOLE_PASSIVE=true` and the retired slot wrapper as its first argv element. `opencode-go-flash` carries only its doubled budget and keeps the repository root.
- **`behavior-bench-run.cjs` `resolveCommandStart`**: returns `{ prompt, mode }`. `claude-cli` returns `prompt-slash`. Every other leg reads `.skilled/commands/<command>.md`, strips the frontmatter, substitutes `$ARGUMENTS` and returns `inline-command-body`. A missing file throws the contract error.
- **`behavior-bench-run.cjs` `buildLegLaunch`**: combines argv, env and cwd and returns the object `runOnce` spawns with. `runOnce` runs the leg's binary and version preflight before spawn, and the preflight probes are injectable so the hermetic suite needs no live binary. `buildSpawnArgs` stays exported for argv-only callers and delegates to the same builder.
- **`behavior-bench-run.cjs` result writer**: adds `commandStart` beside `provenance` and `outcome`, so a result says how the command began.
- **`behavior-bench-run.cjs` classification**: at HEAD a Pi child that exits 75 is `crash`-labeled by its own cause; the merged-main OpenScale retirement removed the pre-retirement slot wrapper, `OPENSCALE_SLOT_WAIT` and the `env_error` / `slot_timeout` class.
- **`evidence/`**: one folder per T004 leg and one result directory per calibration leg, plus an index that maps every file to its cell.

### Data Flow
A scenario and a leg name enter `buildLegLaunch`. The leg's launch reads its credential and builds its env and cwd; `runOnce` runs the binary and version preflight before spawn, and a failure returns exit 2 before any spawn. A command-kind contract is resolved to a prompt by `resolveCommandStart`, and a prompt-kind contract passes its prompt unchanged. The child runs, the transcript records its lines, and the result JSON carries the five dimensions, phase 011's `provenance`, phase 010's `outcome` and this phase's `commandStart`. The live round writes the transcript and result into `evidence/`, and the evidence index is the reader's map from a cell to its file.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `behavior-bench-run.cjs` `LEG_TABLE` and `buildSpawnArgs` | Own the argv for every leg | Update | The suite asserts the three new argv shapes and the five unchanged ones |
| `behavior-bench-run.cjs` spawn site | Spawns with `cwd: repoRoot` and the parent environment | Update | The launch-descriptor test asserts the Vibe cwd, the Vibe home and the Pi environment |
| `behavior-bench-run.cjs` `classify` | Assigns the terminal bucket | Update | A child exit 75 is `crash`-labeled by its own cause; the retirement removed the pre-retirement slot-timeout case |
| `behavior-bench-run.cjs` result writer | Writes dimensions, `provenance` and `outcome` | Update | Every result carries `commandStart`; prompt and command cases differ |
| `behavior-benchmark/README.md` | Describes the runner, contents and tests | Update | `rg -n 'opencode-go-flash|vibe-flash|pi-opencode-go-flash'` prints three lines or more |
| `behavior-benchmark/framework.md` | Normative contract for the schema, rubric and outcome | Update | `rg -n 'inline-command-body|opencode-go-flash|pi-opencode-go-flash'` prints the new section |
| `behavior-benchmark/tests/README.md` | Describes each test file's coverage | Update | `rg -n 'vibe-flash|pi-opencode-go-flash|commandStart'` prints the new rows |
| `010-outcome-quality-fixtures/tasks.md` | Holds T004 and T032 open on the excluded leg | Update | `rg -n '^\- \[x\] T004|^\- \[x\] T032'` prints both lines |
| `010-outcome-quality-fixtures/spec.md` and `implementation-summary.md` | Record the same tasks as open gaps | Update | A grep for the excluded-leg sentence finds no stale claim |
| Deep-loop runtime executor kinds | Already dispatch the same three providers for fan-out | Not a consumer | No file under `runtime/` changes; `git status` names none |

Required inventories:
- Leg-table consumers: `rg -n "LEG_TABLE|buildSpawnArgs|buildLegLaunch" .skilled/skills/system-deep-loop` resolves to the runner and its one test file, so the table has no other caller to migrate.
- Result consumers: `rg -n "commandStart|schemaVersion|outcome" .skilled/skills/system-deep-loop/shared/behavior-benchmark --glob '*.cjs'` finds the runner, the scorer and the comparison tool; the new field is additive, so no reader rejects it.
- Leg-name consumers in docs: `rg -n "claude-cli|deepseek|glm-max" .skilled/skills/system-deep-loop/shared/behavior-benchmark --glob '*.md'` names every doc that must agree with the new table.
- Matrix axes: leg (five existing, three new), scenario kind (prompt, command), command start (`prompt`, `prompt-slash`, `inline-command-body`), effort (`max`, `high` fallback), Vibe key (present, missing), Pi mode (`--mode json` line, non-JSON line, silent run), outcome status (`graded`, `ungraded`, `void`, `env_error`).
- Algorithm invariant: a result's `commandStart` names exactly the start that ran; no inline run claims host expansion; a credential exists only in the child environment; at HEAD the Pi leg starts a direct `pi` spawn and the retired slot wrapper is gone.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the three CLI contracts, probes the three binaries and their versions, records the five-leg baseline and the command-kind throw, checks the Vibe keychain item without printing it, and confirms phase 010's fixtures and open task lines.

Implementation follows `tasks.md`. The first work package adds the three `LEG_TABLE` entries and their test assertions. The second adds `LEG_LAUNCH`, `buildLegLaunch` and the spawn-site change, with the Vibe key and Pi launch preflights. The third adds `resolveCommandStart` and the `commandStart` field. The fourth updates the three docs. The fifth runs T004 and the nine calibration cells. The sixth amends and closes phase 010's T004 and T032 and corrects phase 010's remaining-task statements. The merged-main OpenScale retirement later renamed the Pi leg to `pi-opencode-go-flash` and removed the slot wrapper, slot wait and slot-timeout class; the evidence keeps its recorded pre-retirement leg name.

Verification reruns the behavior-benchmark suite, reads every evidence file through the index, scans the evidence for a credential, reruns strict validation on this packet and on phase 010, and confirms the amended task lines.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Three new argv shapes, the five unchanged shapes, the launch descriptor's env and cwd, both command starts and the missing-command refusal | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` |
| Unit | Vibe sentinel key, missing keychain item, Pi direct launch environment and child-exit-75 classification | The same suite, with a stub key reader and a stub failing leg |
| Live binding | T004 on each of the three legs against a scratch `ofx-loop-001` copy | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs --scenario <scratch LPO-001> --leg <leg> --out-dir <evidence folder>` |
| Live calibration | `RVO-001`, `RSO-001` and `LPO-001` once each on each leg | The same runner, one cell at a time, with the leg's own output folder |
| Docs | The three benchmark docs and the phase 010 statements | `rg -n` over the named files and `python3 .skilled/skills/sk-doc/scripts/validate_document.py` on each edited Markdown file |
| Packet | This packet and phase 010 | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <folder> --strict` |

Tests to add, each with a happy path and one failure path:
- `LEG_TABLE` holds the three new names and the five old names; each new argv matches its pinned first elements and contains its model id. A `buildSpawnArgs` call for an unknown leg still returns null, and an empty command string still exits 2.
- `buildLegLaunch('vibe-flash', ...)` returns a cwd that is not the repository root and a `VIBE_HOME` outside the checkout; a stub key reader places a sentinel in the env and the serialized launch object contains no sentinel. A missing keychain read throws the refusal naming `ai.mistral.vibe`.
- `buildLegLaunch('pi-opencode-go-flash', ...)` returns `pi` as the first argv element, `opencode-go/deepseek-v4.1-flash`, `--thinking max` and `--mode json` as elements, `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` in the env, and `budgetMultiplier: 2`. The pre-retirement `pi-openscale-flash` launch used the retired `openscale-slot.sh` wrapper.
- `resolveCommandStart` returns `prompt-slash` for `claude-cli` and `inline-command-body` for each new leg, and the inline prompt carries the command's body and the scenario prompt. A command name with no file exits 2 and names the path.
- A Pi child that exits 75 is `crash`-labeled by its own cause and never `env_error` / `slot_timeout`; the retirement removed the pre-retirement slot wrapper and its timeout class.
- The sentinel scan covers every artifact the run writes: the transcript, the result JSON and the evidence index contain no sentinel.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `opencode` binary and the OpenCode Go login | External | Probe at setup | The `opencode-go-flash` leg cannot start and its cells are recorded as refused |
| `vibe` 3.2.1 and the `ai.mistral.vibe` keychain item | External | Probe at setup | The `vibe-flash` leg cannot start and its cells are recorded as refused |
| `pi` binary and the OpenCode Go login (the OpenScale key and `openscale-slot.sh` were removed by the OpenScale retirement) | External | Probe at setup | The `pi-opencode-go-flash` leg cannot start and its cells are recorded as refused |
| Phase 010 fixtures, keys and `outcome-score.cjs` | Internal | Built before this phase | The calibration round has nothing to score |
| Phase 001 `--no-review` rule | Internal | Built before this phase | `LPO-001` stops before round one |
| Phase 011 `provenance` block | Internal | Built before this phase | The evidence index cannot name the evidence class; no functional dependency |
| `.vibe/config.toml` and `render-home-hooks.cjs` | Internal | Available | A Vibe leg without its home refuses before spawn |
| Worktree `node_modules` | Internal | Installed | The benchmark suite and the document validator cannot run |

No new package dependency is planned. The runner keeps its `node:` built-ins; the retired Pi wrapper was removed by the OpenScale retirement.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A new leg changes an existing leg's argv, a credential reaches an artifact, the benchmark suite drops below its baseline, or a live run writes outside its scratch copy or evidence folder.
- **Procedure**: Revert the work package's commit. The runner change, the docs change and the phase 010 amendment are separate commits, so either can be reverted alone. A live result is evidence and is removed only with its task line reverted to open; the frozen fixtures are never edited, so no fixture restore is needed. Rerun the suite in section 5 after a revert.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

This phase starts after phase 012 in the parent map and after phases 010 and 001 are green. The parent spec (`../spec.md`, Build Order) holds the full order.

```
Phases 001, 010, 011, 012 ──► Setup ──► WP1 legs ──► WP2 launch ──► WP3 command start ──► WP4 docs
                                             │
                                             └──► WP5 live round ──► WP6 phase 010 closure ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 001, 010, 011 and 012 green | WP1 |
| WP1 legs | Setup | WP2, WP3, WP4, WP5 |
| WP2 launch and preflights | WP1 | WP5, WP6 |
| WP3 command start | WP1 | WP5, WP6 |
| WP4 docs | WP1 to WP3 | Verification |
| WP5 live round | WP2, WP3 | WP6 |
| WP6 phase 010 closure | WP5 | Verification |
| Verification | WP4, WP6 | Phase handoff |
<!-- /ANCHOR:phase-deps -->
