---
title: "Acceptance Criteria: Calibration Isolation and Rerun"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "calibration isolation rerun acceptance criteria"
  - "keys out of subject reach acceptance"
  - "vibe auto-approve acceptance"
  - "pi json progress acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun"
    last_updated_at: "2026-12-14T17:50:00Z"
    last_updated_by: "spec-author"
    recent_action: "Authored the criteria for key isolation, the Vibe and Pi leg fixes and the nine-cell rerun"
    next_safe_action: "Build the isolation and leg fixes, run the nine cells and meet each criterion"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-author-016-calibration-isolation-rerun"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Calibration Isolation and Rerun

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun
**Level:** 2
**Status:** Draft
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a keyed run, When the subject starts, Then the sealed `outcome-keys/` tree is staged out of the checkout into a runner-private vault outside the repository root, every key read resolves from the vault, the tree is restored after scoring on every exit path, and `scanForKeyExposure` still voids a canary or key-path hit. Every doc that names the key location says the tree is staged out of the checkout for a run. | `node -e "const fs=require('node:fs');const p='.skilled/skills/system-deep-loop/shared/behavior-benchmark';const b=require('./'+p+'/behavior-bench-run.cjs');const s=b.stageOutcomeKeyTree();const staged=!fs.existsSync(p+'/outcome-keys')&&fs.existsSync(s.keyPathFor('ofx-review-001'));s.restore();console.log(Boolean(staged&&fs.existsSync(p+'/outcome-keys')));"` prints `true`, and `rg -l 'staged out of the checkout'` over the benchmark docs prints the updated docs. Proven by T003, T004 and T006. | Unmet | - |
| AC-002 | REQ-002 | Given a subject-visible repo workspace, fixture copy or scenario prompt, When the isolation test runs, Then no `outcome-keys/` tree, `key.json` or `heldout-check.cjs` is visible in the workspace or fixture copy during a keyed spawn, the tree is restored after the run, and no scenario prompt or fixture copy names the key tree. | `rg -c "no key tree is visible in the subject workspace or fixture copy during a run\|no scenario prompt or fixture copy names the key tree" .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `2`, and the runner suite prints `all assertions passed`. Proven by T005 and T020. | Unmet | - |
| AC-003 | REQ-003 | Given the `vibe-flash` leg, When its launch is built, Then the argv carries `--auto-approve`, the child env carries `AI_SESSION_CHILD=1`, no `--thinking` is passed, stdin is closed, `VIBE_HOME` stays outside the checkout and `MISTRAL_API_KEY` stays child-env only; a unit assertion fails if `--auto-approve` leaves the argv. | `node -e "const fs=require('node:fs');const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const l=b.buildLegLaunch('vibe-flash',{id:'X',prompt:'p'},{repoRoot:process.cwd(),keyReader:()=> 'sentinel'});const ok=l.argv.includes('--auto-approve')&&l.env.AI_SESSION_CHILD==='1'&&!l.argv.includes('--thinking');fs.rmSync(l.cwd,{recursive:true,force:true});fs.rmSync(l.env.VIBE_HOME,{recursive:true,force:true});console.log(ok);"` prints `true`, and `rg -c 'auto-approve' .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `1` or more. Proven by T007 and T008. | Unmet | - |
| AC-004 | REQ-004 | Given the `pi-openscale-flash` leg, When its launch and stdout are processed, Then the argv carries `--mode json` after `--thinking max`, `extractPiEventText` extracts assistant text and tool events for scoring while non-JSON lines pass through, raw event lines stay in the transcript, every event line counts as progress so the 120000 ms watchdog does not kill a live run, and a unit test asserts the argv and parser. | `node -e "const b=require('./.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs');const a=b.buildLegLaunch('pi-openscale-flash',{id:'X',prompt:'p'},{repoRoot:process.cwd()}).argv;console.log(a[a.indexOf('--mode')+1]==='json'&&typeof b.extractPiEventText==='function');"` prints `true`, and `rg -n -- "--mode[^l]\|extractPiEventText"` over the test file prints two lines or more. Proven by T009 to T011. | Unmet | - |
| AC-005 | REQ-005 | Given the three legs and three scenarios, When the nine calibration cells run strictly one at a time, Then nine result JSONs and transcripts exist under `016-calibration-isolation-rerun/evidence/`, no next cell starts before the previous cell ends, the evidence index lists every result file with leg, scenario, start mode, exit code, outcome status and exact reason, each leg has at least one graded run or its exact non-graded reason is recorded and never written as graded, and phase 010's T004 and T032 evidence notes point at that index. | T016 prints `sequential 9 cells`, T017 prints `index-lists-9`, T018 prints `each leg graded`, and T019 prints `phase-010-evidence-016`. Proven by T013 to T019. | Unmet | - |
| AC-006 | REQ-006 | Given the built tree, When the final gates run, Then the behavior-benchmark node suites pass, runtime vitest passes at or above its 246-file, 4443-test baseline, contract and documentation drift checks exit 0, the benchmark docs name the key staging, Vibe and Pi rules and the evidence location, and `validate.sh --strict` prints `RESULT: PASSED` on this packet and phase 010. | T020 prints `bench-suite-green`, T021 prints `other-suites-green`, T022 prints `runtime-vitest-green`, T023 prints `drift-green`, and T024 prints `strict-validation-passed`. Proven by T012 and T020 to T025. | Unmet | - |
| AC-007 | REQ-007 | Given the false-void doc gap, When any Markdown doc outside the benchmark code and tests is checked, Then no doc spells a literal real key-id path, docs write `outcome-keys/<key_id>`, `OUTCOME_KEY_PATH_LITERAL` fails when a real committed key directory name appears after `outcome-keys/` while allowing the placeholder and wildcard forms, and this packet's own four docs contain no literal real key-id path. | T026 prints `docs-use-key-placeholder` and T027 prints `key-path-doc-rule`. Proven by T026 and T027. | Unmet | - |
| AC-008 | REQ-008 | Given a keyed run staged into the vault, When the runner receives `SIGINT` or `SIGTERM`, finishes normally, throws or is killed, Then the key tree restores on signals and in `finally`, a missing in-tree tree with an earlier vault marker is self-healed by `recoverOutcomeKeyTree` before any other startup work, a missing tree with no marker refuses with exit 2 and a clear error, and the mid-flight kill test proves the tree is back. | T028 prints `true` and T029 prints `vault-recovery-tested`. Proven by T028 and T029. | Unmet | - |
| AC-009 | REQ-009 | Given a leg launch, When the preflight runs before spawn with injectable probes, Then the binary resolves, `--version` is probed and recorded, pinned flags and the Pi wrapper path are confirmed, a missing or drifted binary or unconfirmable flag refuses with exit 2 naming the leg and input instead of writing a crash result at exit 0, and the README and framework match the probes. | T030 prints `true`. Proven by T030. | Unmet | - |
| AC-010 | REQ-010 | Given the `pi-openscale-flash` launch, When slot contention lasts through the bounded wait, Then the child env carries a whole-number `OPENSCALE_SLOT_WAIT` below the 480 s scenario watchdog, slot contention exits 75 as `env_error` `slot_timeout` before the watchdog kills the run, and the slot wrapper stays first argv with `PI_BLACKHOLE_PASSIVE=true` in env. | T031 prints `true`. Proven by T031. | Unmet | - |
| AC-011 | REQ-011 | Given the per-leg launch descriptors, When `buildSpawnArgs` is called for a descriptor-backed leg, Then it returns the same argv as `buildLegLaunch` for the same inputs, `vibe-flash` returns the actual prompt-file launch with `--prompt-file`, `--output-dir`, `--trust`, `--add-dir`, `--model` and `--auto-approve` instead of the bare `LEG_TABLE` argv, old legs keep their spawn args, and a test pins the match for `vibe-flash`. | T032 prints `spawn-args-follow-descriptor`. Proven by T032. | Unmet | - |
| AC-012 | REQ-012 | Given a launch refusal with `--samples` greater than 1, When `runOnce` returns exit 2 without writing a sample result file, Then `runSamples` propagates exit 2 instead of converting it to `EXIT_INTERNAL` 3, and a test pins the refusal at exit 2 with `--samples 2`. | T033 prints `samples-refusal-exit-2`. Proven by T033. | Unmet | - |
| AC-013 | REQ-013 | Given a Vibe run whose child prints the key from its environment, When stdout and stderr lines are written, Then the Vibe key is redacted from the transcript, `stdoutText`, result JSON and captured artifacts, and the sentinel test covers a transcript that carries no sentinel. | T034 prints `transcript-redacts-vibe-key`. Proven by T034. | Unmet | - |
| AC-014 | REQ-014 | Given a Vibe run on any exit path, When it ends normally, errors, is killed by the watchdog or hard timeout, or handles a signal, Then its disposable `VIBE_HOME` and `run-*` scratch cwd are removed, and a test asserts both are gone. | T035 prints `vibe-temp-cleaned`. Proven by T035. | Unmet | - |
| AC-015 | REQ-015 | Given a Vibe key read, When the `security` probe fails for a reason other than a missing item, Then the error names the actual cause with status or stderr rather than reporting a missing item, while a missing item still refuses with exit 2 and names `ai.mistral.vibe`, and an injectable probe test covers it. | T036 prints `vibe-key-cause-reported`. Proven by T036. | Unmet | - |
| AC-016 | REQ-016 | Given a Pi run exiting 75, When the wrapper reports its no-slot timeout and the child never started, Then it classifies as `env_error` with `reason: "slot_timeout"`; when the child exited 75 through the wrapper, Then it is scored or labeled by its own cause and not mislabeled as a slot timeout, and a test covers the propagated child exit 75. | T037 prints `child-exit-75-distinguished`. Proven by T037. | Unmet | - |
| AC-017 | REQ-017 | Given an `invocation.command` that traverses out of `.skilled/commands`, When command start resolves it, Then the runner refuses with exit 2 before spawn and an error stating it escapes `.skilled/commands`, while a normal command name still resolves, and a test covers the traversal refusal. | T038 prints `true`. Proven by T038. | Unmet | - |
| AC-018 | REQ-018 | Given the runner test suite, When the Vibe launch and the result `commandStart` assertions run, Then the tests pin `--prompt-file`, `--output-dir`, `--trust` and `--add-dir` on the Vibe descriptor and read result JSONs to assert `commandStart` is `prompt`, `prompt-slash` and `inline-command-body`, matching the tests README claim. | T039 prints `descriptor-and-start-pinned`. Proven by T039. | Unmet | - |
| AC-019 | REQ-019 | Given a refused `max` cell, When the runner is invoked with `--effort high`, Then OpenCode renders `#high` and Pi passes `--thinking high` while Vibe stays on its max-only `deepseek-flash` roster with no `--thinking`, the effective effort is recorded in each result and aggregate, the README and framework document the rerun, and a test asserts a `high` override records `high`. | T040 prints `effort-surface-documented`. Proven by T040. | Unmet | - |
| AC-020 | REQ-020 | Given the five stale doc statements, When the doc tasks land, Then phase 010's acceptance-criteria closure statement no longer says T004 and T032 need `claude-cli` and points at the 016 evidence, the parent `Remaining` row records closure on the three Flash legs, the runtime feature catalog says eight `stopReason` values in `STOP_REASONS`, the Phase 013 evidence index records the observed overlap instead of a sequential claim, and Phase 013 `AC-006` counts only the nine calibration result JSONs excluding the three `t004-*` binding results. | T041 prints `phase-010-ac-current`, T042 prints `parent-remaining-current`, T043 prints `stop-reason-count-eight`, T044 prints `evidence-overlap-recorded`, and T045 prints `ac-006-counts-nine-calibration`. Proven by T041 to T045. | Unmet | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

AC-001 to AC-020 are unmet; the key isolation, the two leg fixes, the nine-cell sequential rerun, the phase 010 evidence amendment, the false-void doc check, the vault crash-safety work, the runner review fixes and the five doc truth corrections must land and be verified before closure.
<!-- /ANCHOR:closure -->
