---
title: "Acceptance Criteria: DeepSeek Flash Calibration Legs"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "deepseek flash calibration legs acceptance criteria"
  - "opencode-go flash leg acceptance"
  - "vibe flash leg acceptance"
  - "pi openscale flash leg acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs"
    last_updated_at: "2026-12-15T12:00:00Z"
    last_updated_by: "closeout"
    recent_action: "Closed the packet: every criterion is Met and the calibration findings are resolved by child 016"
    next_safe_action: "The packet hands off through its closed acceptance criteria"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-author-013-deepseek-calibration-legs"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: DeepSeek Flash Calibration Legs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs
**Level:** 2
**Status:** Complete
**Date:** 2026-12-15
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

**Post-retirement status:** the calibration and T004 evidence in this packet was recorded on 2026-12-14 and 2026-12-15 before the OpenScale retirement. Those result files keep the recorded `pi-openscale-flash` leg name. At HEAD the benchmark leg is `pi-opencode-go-flash` (`pi -p --offline --model opencode-go/deepseek-v4.1-flash --thinking max --mode json`), a direct `pi` spawn with no slot wrapper, no `OPENSCALE_SLOT_WAIT` and no `slot_timeout` class, and `buildLegLaunch('pi-openscale-flash', ...)` returns null.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the behavior benchmark's leg table, When the three new legs are read, Then `opencode-go-flash` names `opencode-go/deepseek-v4.1-flash#max` on `opencode run`, `vibe-flash` names `deepseek-flash` on `vibe` with a disposable home and child-only key, `pi-opencode-go-flash` names `opencode-go/deepseek-v4.1-flash` at `--thinking max` with `--mode json` as a direct `pi` spawn, and the five existing legs keep their argv. The calibration ran before the OpenScale retirement, when the Pi leg was `pi-openscale-flash` inside `openscale-slot.sh`. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the eight-leg assertion and the three argv cases. Proven by T008. Observed 2026-12-15: the suite printed `behavior-bench-run.test.cjs: all assertions passed` at exit 0 with 545 assertion lines at HEAD; `Object.keys(LEG_TABLE).sort()` printed `claude-cli,deepseek,glm-max,gpt-fast-high,gpt-fast-med,opencode-go-flash,pi-opencode-go-flash,vibe-flash`; the eight-leg assertion and argv cases sit at `behavior-bench-run.test.cjs:130`, `:264` and `:274`. | Met | - |
| AC-002 | REQ-002 | Given a Vibe launch, When the launch descriptor is built with a sentinel key reader, Then the child env carries the sentinel, no argv element or serialized launch carries it, the cwd is not the repository root and `VIBE_HOME` sits outside the checkout. Given a missing keychain item, Then the build refuses before spawn and names `ai.mistral.vibe`. Given a `pi-opencode-go-flash` launch, Then `pi` is the first argv element with no slot wrapper and `PI_BLACKHOLE_PASSIVE=true` is in the env. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the sentinel, missing-key, Vibe-home and direct-Pi cases. Proven by T013. Observed 2026-12-15: the suite passed at HEAD with the sentinel case at `behavior-bench-run.test.cjs:224-336` (sentinel in child env, absent from argv, serialized launch and Vibe home), the missing-key refusal naming `ai.mistral.vibe` at `:371` and `:899`, the direct `pi` launch at `:275` and `:762`, the Pi preflight probing no wrapper at `:828`, and the Vibe cwd under `.skilled/skills/.state/behavior-bench-vibe/` with `VIBE_HOME` outside the checkout. | Met | - |
| AC-003 | REQ-003 | Given a command-kind contract, When its start is resolved, Then `claude-cli` returns `prompt-slash` with `/deep:loop` first, every other leg returns `inline-command-body` with the command document and its substituted `$ARGUMENTS`, and the result carries the matching `commandStart`. Given a command name with no file, Then the runner exits 2 before spawn and names the path. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the two start modes and the missing-command case. Proven by T015. Observed 2026-12-15: `resolveCommandStart` printed `prompt-slash` for `claude-cli` then `inline-command-body` for `opencode-go-flash`; the suite passed with both modes at `behavior-bench-run.test.cjs:1120`, `:1143` and `:1272`, the `$ARGUMENTS` substitution, and the missing-command refusal naming the path. | Met | - |
| AC-004 | REQ-004 | Given a Pi child that exits 75, When the runner classifies it at HEAD after the OpenScale retirement removed the slot wrapper and slot-timeout class, Then the run is `crash`-labeled by its own cause and never `env_error` / `slot_timeout`; a provider quota rejection still maps to `env_error` at exit 75. Given a provider refusal of `max`, Then the rerun records `high` and the refusal in the evidence index. The calibration ran before the OpenScale retirement on the then-current `pi-openscale-flash` leg. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the child-exit-75 case, and `! rg -q -e slot_timeout -e OPENSCALE_SLOT_WAIT -e openscale-slot .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` exits 0. Proven by T012 and T013. Observed 2026-12-15: the suite passed at HEAD with 545 assertion lines and the child-exit-75 case at `behavior-bench-run.test.cjs:1116` and `:1123`; the runner carries no slot wrapper, slot-wait variable or slot-timeout marker; `evidence/README.md` section 5 records that no provider refused `max`, so no cell records a `high` fallback. | Met | - |
| AC-005 | REQ-005 | Given the three legs and a scratch copy of `ofx-loop-001`, When the `/deep:loop :auto --no-review` binding run executes once per leg, Then each leg has a transcript and a result under the packet's `evidence/` folder, the start mode is named as `inline-command-body`, and the run records its Gate 3 outcome, its bound folder and `kept` or `redrafted`. | `ls` over each folder under the packet's `evidence/` folder that is named `t004-*` lists a transcript and a result, and `rg -n -e bound -e 'Gate 3' -e kept -e redrafted -e refus` over each folder prints one line or more. Proven by T019 to T021 and T029. Observed 2026-12-15: `evidence/t004-opencode-go-flash`, `evidence/t004-vibe-flash` and `evidence/t004-pi-openscale-flash` each hold a result JSON and a transcript, `rg` over each prints the Gate 3 bound and kept/redrafted records, and `evidence/README.md` section 3 indexes every row with start mode `inline-command-body`. These runs predate the OpenScale retirement and keep the recorded `pi-openscale-flash` leg name. The calibration findings from this packet's round are resolved by child `016-calibration-isolation-rerun`, indexed at `../016-calibration-isolation-rerun/evidence/README.md`. | Met | - |
| AC-006 | REQ-006 | Given the three outcome scenarios, When one `RVO-001`, one `RSO-001` and one `LPO-001` cell run on each of the three legs in sequence, Then nine result JSONs exist under the packet's `evidence/` folder, every result that reached the scorer carries an `outcome` section with `graded`, `ungraded` or `void`, and a cell that never ran names its `env_error` reason. | `find` over the packet's `evidence/rvo-001`, `evidence/rso-001` and `evidence/lpo-001` folders (excluding the three `t004-*` binding result JSONs) with `-name '*.result.json'` prints nine paths, and a `node -e` read of each prints its leg, scenario and outcome status. Proven by T022 to T025 and T029. Observed 2026-12-15: the scenario folders hold nine result JSONs (`find` over all evidence prints 12 with the three `t004-*` binding results), and the read printed `commandStart: inline-command-body` with `RVO-001` `opencode-go-flash` `void` / `key_exposure`, `vibe-flash` `ungraded` / `artifact_missing`, `pi-openscale-flash` `ungraded` / `killed`; `RSO-001` the same three outcomes; `LPO-001` `opencode-go-flash` `void` / `key_exposure`, `vibe-flash` `ungraded` / `artifact_missing`, `pi-openscale-flash` `graded`. The 013 round's findings are resolved by child `016-calibration-isolation-rerun`: its strictly sequential rerun at `../016-calibration-isolation-rerun/evidence/README.md` section 2 graded `LPO-001` on all three legs (`baselinePass` 0, `finalPass` 2, `gainFraction` 1), `RSO-001` on all three (`recall` 0.6667, 0.6667, 1.0), `RVO-001` on `opencode-go-flash` (3 of 3, `recall` 1, on a 60-minute budget after a 30-minute run hit the hard timeout mid-iteration-2) and `vibe-flash` (3 of 3), and recorded `RVO-001` on `pi-openscale-flash` `ungraded` / `artifact_missing` after a normal 7-minute end without the findings registry, a real outcome after its one agreed rerun, with every current cell isolation-clean. These cells predate the OpenScale retirement and keep the recorded `pi-openscale-flash` leg name. | Met | - |
| AC-007 | REQ-007 | Given phase 010's open tasks, When the amendment lands, Then T004 and T032 name the three legs, are ticked `[x]` with an evidence note, the amendment is recorded in the same file, and phase 010's `spec.md` and `implementation-summary.md` no longer say the excluded leg blocks them. | `rg -n -e '^\- \[x\] T004' -e '^\- \[x\] T032'` over phase 010's `tasks.md` prints two lines, and a grep for the excluded-leg sentence over `spec.md` prints nothing. Proven by T026, T027 and T032. Observed 2026-12-15: the `rg` printed lines `41` and `97`; `rg -ni 'amend'` printed three lines (`41`, `97`, `107`); `! rg -n -e 'claude-cli.*excluded' -e 'excluded.*claude-cli'` over phase 010's `spec.md` exited 0; phase 010's `implementation-summary.md` names T004 and T032 at lines 14, 94 and 137. | Met | - |
| AC-008 | REQ-008 | Given the three benchmark documents, When a reader opens the README, the framework or the tests README, Then each names the three current legs `opencode-go-flash`, `vibe-flash` and `pi-opencode-go-flash`, their preflights, both command starts, the `max` rule with the recorded `high` fallback, the Pi JSON progress rule with its doubled budget and the evidence location, and none claims the retired OpenScale slot wrapper is current. | `rg -n -e opencode-go-flash -e vibe-flash -e pi-opencode-go-flash` over the three files prints the leg names, and `python3 .skilled/skills/sk-doc/scripts/validate_document.py` exits 0 on each. Proven by T016 to T018 and T034. Observed 2026-12-15: the `rg` printed the leg names in `README.md` (lines 59, 63-65), `framework.md` (lines 651, 653) and `tests/README.md` (lines 44, 46-47); all three docs name the preflights, both command starts, the `max` rule with the `high` fallback, the Pi JSON progress rule with its doubled budget and the evidence location, with no OpenScale slot wrapper; `validate_document.py` exited 0 on all three. | Met | - |
| AC-009 | REQ-009 | Given the built tree, When the behavior-benchmark suite runs, Then it prints `all assertions passed`, keeps every existing assertion and runs at or above the T003 case count, with the new happy and failure cases present. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `behavior-bench-run.test.cjs: all assertions passed`, and `rg -n -e pi-opencode-go-flash -e inline-command-body -e ai.mistral.vibe` over the test file prints the new cases. Proven by T028. Observed 2026-12-15: the suite printed `behavior-bench-run.test.cjs: all assertions passed` at exit 0; `rg -c 'assert\.'` printed `545` at HEAD against the 222 baseline; the `rg` printed the new cases including `:371`, `:1167` and `:1307`. | Met | - |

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

**Closeable:** Yes

AC-001 to AC-009 are Met on observed evidence. The three Flash legs, launch descriptors, command-start rule, benchmark docs and phase 010 amendment passed their verifies, the behavior-benchmark suite printed `behavior-bench-run.test.cjs: all assertions passed` with 545 assertion lines at HEAD against the 222 baseline, and strict validation prints `RESULT: PASSED`. The calibration ran before the OpenScale retirement and its evidence keeps the recorded pre-retirement `pi-openscale-flash` leg name; at HEAD the Pi leg is `pi-opencode-go-flash` with no slot wrapper. The calibration findings from this packet's round — OpenCode Go key exposure, Vibe missing artifacts and Pi watchdog kills — are resolved by child `016-calibration-isolation-rerun`, whose isolated sequential rerun is indexed at `../016-calibration-isolation-rerun/evidence/README.md`: eight of nine current cells graded, `RVO-001` on the recorded `pi-openscale-flash` leg recorded `ungraded` / `artifact_missing`, and every current cell isolation-clean with fixtures and keys pristine.
<!-- /ANCHOR:closure -->
