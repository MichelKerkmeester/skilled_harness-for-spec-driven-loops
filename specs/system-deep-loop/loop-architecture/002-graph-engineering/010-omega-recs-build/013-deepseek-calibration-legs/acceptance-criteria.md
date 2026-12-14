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
    last_updated_at: "2026-12-14T14:10:00Z"
    last_updated_by: "spec-author"
    recent_action: "Authored the criteria for the three Flash legs, the command-start rule and the phase 010 closure"
    next_safe_action: "Build the legs, run the live round and meet each criterion"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-author-013-deepseek-calibration-legs"
      parent_session_id: null
    completion_pct: 0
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
**Status:** Draft
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the behavior benchmark's leg table, When the three new legs are read, Then `opencode-go-flash` names `opencode-go/deepseek-v4.1-flash#max` on `opencode run`, `vibe-flash` names `deepseek-flash` on `vibe` with a disposable home and child-only key, `pi-openscale-flash` names `openscale/deepseek/deepseek-v4.1-flash` at `--thinking max` inside `openscale-slot.sh`, and the five existing legs keep their argv. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the eight-leg assertion and the three argv cases. Proven by T008. | Unmet | - |
| AC-002 | REQ-002 | Given a Vibe launch, When the launch descriptor is built with a sentinel key reader, Then the child env carries the sentinel, no argv element or serialized launch carries it, the cwd is not the repository root and `VIBE_HOME` sits outside the checkout. Given a missing keychain item, Then the build refuses before spawn and names `ai.mistral.vibe`. Given a Pi launch, Then `openscale-slot.sh` is the first argv element and `PI_BLACKHOLE_PASSIVE=true` is in the env. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the sentinel, missing-key, Vibe-home and Pi-wrapper cases. Proven by T013. | Unmet | - |
| AC-003 | REQ-003 | Given a command-kind contract, When its start is resolved, Then `claude-cli` returns `prompt-slash` with `/deep:loop` first, every other leg returns `inline-command-body` with the command document and its substituted `$ARGUMENTS`, and the result carries the matching `commandStart`. Given a command name with no file, Then the runner exits 2 before spawn and names the path. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the two start modes and the missing-command case. Proven by T015. | Unmet | - |
| AC-004 | REQ-004 | Given a Pi run, When the child exits 75 from the slot wrapper, Then the result reads `env_error` with `reason: "slot_timeout"` and the outcome is never `graded`; a run that cannot take a slot is retried later rather than bypassing the wrapper. Given a provider refusal of `max`, Then the rerun records `high` and the refusal in the evidence index. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `all assertions passed` with the slot-timeout case, and `rg -n 'slot_timeout'` on the runner prints one line or more. Proven by T012 and T013. | Unmet | - |
| AC-005 | REQ-005 | Given the three legs and a scratch copy of `ofx-loop-001`, When the `/deep:loop :auto --no-review` binding run executes once per leg, Then each leg has a transcript and a result under the packet's `evidence/` folder, the start mode is named as `inline-command-body`, and the run records its Gate 3 outcome, its bound folder and `kept` or `redrafted`. | `ls` over each folder under the packet's `evidence/` folder that is named `t004-*` lists a transcript and a result, and `rg -n 'bound|Gate 3|kept|redrafted|refus'` over each folder prints one line or more. Proven by T019 to T021 and T029. | Unmet | - |
| AC-006 | REQ-006 | Given the three outcome scenarios, When one `RVO-001`, one `RSO-001` and one `LPO-001` cell run on each of the three legs in sequence, Then nine result JSONs exist under the packet's `evidence/` folder, every result that reached the scorer carries an `outcome` section with `graded`, `ungraded` or `void`, and a cell that never ran names its `env_error` reason. | `find` over the packet's `evidence/rvo-001`, `evidence/rso-001` and `evidence/lpo-001` folders (excluding the three `t004-*` binding result JSONs) with `-name '*.result.json'` prints nine paths, and a `node -e` read of each prints its leg, scenario and outcome status. Proven by T022 to T025 and T029. | Unmet | - |
| AC-007 | REQ-007 | Given phase 010's open tasks, When the amendment lands, Then T004 and T032 name the three legs, are ticked `[x]` with an evidence note, the amendment is recorded in the same file, and phase 010's `spec.md` and `implementation-summary.md` no longer say the excluded leg blocks them. | `rg -n '^\- \[x\] T004|^\- \[x\] T032'` over phase 010's `tasks.md` prints two lines, and a grep for the excluded-leg sentence over `spec.md` prints nothing. Proven by T026, T027 and T032. | Unmet | - |
| AC-008 | REQ-008 | Given the three benchmark documents, When a reader opens the README, the framework or the tests README, Then each names the three legs, their preflights, both command starts, the `max` rule with the recorded `high` fallback, the OpenScale two-slot cap and the evidence location. | `rg -n 'opencode-go-flash|vibe-flash|pi-openscale-flash'` over the three files prints the leg names, and `python3 .skilled/skills/sk-doc/scripts/validate_document.py` exits 0 on each. Proven by T016 to T018 and T034. | Unmet | - |
| AC-009 | REQ-009 | Given the built tree, When the behavior-benchmark suite runs, Then it prints `all assertions passed`, keeps every existing assertion and runs at or above the T003 case count, with the new happy and failure cases present. | `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` prints `behavior-bench-run.test.cjs: all assertions passed`, and `rg -n 'slot_timeout|inline-command-body|ai.mistral.vibe'` over the test file prints the new cases. Proven by T028. | Unmet | - |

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

AC-001 is unmet, and every calibration criterion below it waits on the legs it adds. The packet closes only when the three T004 transcripts, the nine calibration results and the phase 010 amendment exist and the benchmark suite passes at or above its baseline.
<!-- /ANCHOR:closure -->
