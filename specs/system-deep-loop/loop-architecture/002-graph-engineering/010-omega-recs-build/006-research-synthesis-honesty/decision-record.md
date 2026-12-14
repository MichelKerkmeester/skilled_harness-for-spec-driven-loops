---
title: "Decision Record: Phase 6: research-synthesis-honesty"
description: "Six proposed decisions for the R14 telemetry, the R31 closeout invariant, the R50 source-read index and confirmed-claim stream and the R51 prompt budget, each with the options weighed."
trigger_phrases:
  - "research synthesis honesty decision record"
  - "verifier independence telemetry decision"
  - "prompt pruning deferral decision"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/006-research-synthesis-honesty"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Recorded six proposed decisions with their options"
    next_safe_action: "Accept or amend the proposed decisions before the build"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-research-synthesis-honesty"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 6: research-synthesis-honesty

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: R14 reports verifier identity as telemetry and enforces no quorum

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-001-context -->
### Context

The study asks to record who verified each answer, report independence and later require a quorum. Today the guard counts sources only [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:917]. A single-executor run has one identity on every answer.

### Constraints

- A blocking rule would stop every single-executor run, because one executor is one identity.
- Phase 004 adds the only second verifier, on review `claim_adjudication` rows.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: Report the identities behind each answer and each dimension in `telemetry.verifierIndependence` and let no guard read it.

**How it works**: `buildStopDecision` adds the block beside the decision. The convergence script already appends the whole payload to the observability log, so every live evaluation with a loaded graph is recorded. A read-only or graph-failure evaluation prints the block but does not log it.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Telemetry only (chosen)** | Measures real runs before any rule and changes no stop | Nothing blocks a single-lens answer yet | 8/10 |
| Opt-in blocking quorum, default off | Operators could try it early | A flag with no calibrated threshold and no second verifier in most runs | 5/10 |
| Blocking quorum now | Closes the gap at once | Blocks every single-executor run | 2/10 |

**Why this one**: The study itself downgraded this to telemetry first and tied the quorum to R6. A rule with no data behind its threshold would be a guess.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A reader can see that an answer rests on one executor.
- Real runs produce the data a later quorum needs.

**What it costs**:
- No stop changes, so a single-lens answer still closes. Mitigation: the single-identity keys are listed by name.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Readers treat the share as a confidence score | M | The docs say it counts identities and never quality |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study row this decision serves names the gap and the cited line shows it today |
| 2 | **Beyond Local Maxima?** | PASS | Three options were weighed in the table above |
| 3 | **Sufficient?** | PASS | The chosen option is the smallest one that meets the requirement |
| 4 | **Fits Goal?** | PASS | It serves the phase purpose of honest research output |
| 5 | **Open Horizons?** | PASS | It leaves the stronger option open behind a named dependency or trigger |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `convergence.cjs` gains three helpers and one emitted block.
- `convergence-signals.md` §9 and the deep-review `convergence.md` §8 describe the block.

**How to roll back**: Revert the `convergence.cjs` commit and its tests. No state file carries the block except the observability log, which tolerates its absence.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: One verifier is one executor kind and model

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-002-context -->
### Context

R14 needs an identity per iteration. The executor block on each `iteration_start` row carries `kind` and `model` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1210]. Native runs write no such row [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1356].

### Constraints

- Phase 004 writes its {executor, model} identities only after the last stop decision, so no identity here is compared with them.
- A lineage label inside one lineage always names one identity.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Write each identity as `<kind>:<model>` in lower case and use `native` when no executor row exists. When the executor block has no string model, the identity is `<kind>` alone.

**How it works**: `iterationIdentities` reads the executor block from the `iteration_start` or `iteration` row of each iteration.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Kind and model (chosen)** | Two models on one CLI count as two lenses, matching how correlated errors arise | A model alias change looks like a new verifier | 8/10 |
| Kind only | Stable across model updates | Two different models behind one CLI count as one | 5/10 |
| Lineage label | Already on merged nodes | Always one per lineage, and lineage counts belong to phase 008 | 3/10 |

**Why this one**: Correlated blind spots follow the model more than the CLI that runs it, and the executor block already holds both fields.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- The identity comes from a row the workflow already writes.
- No new field is added to any iteration record.

**What it costs**:
- Native runs collapse to one `native` identity. Mitigation: the docs state it and the telemetry names it.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study row this decision serves names the gap and the cited line shows it today |
| 2 | **Beyond Local Maxima?** | PASS | Three options were weighed in the table above |
| 3 | **Sufficient?** | PASS | The chosen option is the smallest one that meets the requirement |
| 4 | **Fits Goal?** | PASS | It serves the phase purpose of honest research output |
| 5 | **Open Horizons?** | PASS | It leaves the stronger option open behind a named dependency or trigger |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `iterationIdentities` in `convergence.cjs`.
- A test for a non-native row, a native run, a mixed run and an executor block with no model.

**How to roll back**: Change the one helper. Nothing persists the identity outside the observability log.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: R31 is enforced by a closeout invariant

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-003-context -->
### Context

The synthesis instructions name `## Eliminated Alternatives` and `## Divergence Map` only [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:2046]. The closeout checks that `research.md` exists and nothing more [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs:481].

### Constraints

- `invariantFailures` is a code array in the research ledger schema [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts:511], so a new code needs no schema change.
- The `synthesis_complete` stem has fixed fields, so a warning field there would need a schema change.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Add `missing_claim_sections` to the research invariants when either heading is absent.

**How it works**: `closeOut` reads `args.output` in research mode only when `hasFile(args.output)` is true and checks for both headings. A missing file still falls to the existing `missing_synthesis_artifacts` invariant. A missing one stages `synthesis_incomplete` and exits 2 like every other research invariant.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Closeout invariant (chosen)** | Loud, no schema change, one check | A synthesis agent that forgets fails the close | 8/10 |
| Warning field on `synthesis_complete` | Never fails a run | Needs a ledger schema change and is easy to ignore | 5/10 |
| Instructions only | No code | Nothing checks it, which is the drift the study names | 3/10 |

**Why this one**: A heading check is cheap and the workflow writes the headings in the same step, so the check fails only when the synthesis skipped them.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- Every research synthesis says what it does not prove.
- The failure names the missing section.

**What it costs**:
- Fixtures that write a bare `# Research` change. Mitigation: T013 updates them and keeps their assertions.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A heading spelled differently is refused | L | Match the exact headings the workflow prints and document them |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study row this decision serves names the gap and the cited line shows it today |
| 2 | **Beyond Local Maxima?** | PASS | Three options were weighed in the table above |
| 3 | **Sufficient?** | PASS | The chosen option is the smallest one that meets the requirement |
| 4 | **Fits Goal?** | PASS | It serves the phase purpose of honest research output |
| 5 | **Open Horizons?** | PASS | It leaves the stronger option open behind a named dependency or trigger |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `synthesis-closeout.cjs` research branch.
- `deep-research.yaml`, `loop-protocol.md` and the regenerated compiled contract.

**How to roll back**: Revert the closeout check alone to keep the instructions, or revert the whole package and regenerate the contract.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: R50 lives in the registry and one strategy anchor

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-004-context -->
### Context

The reducer keeps only a count per host for sources [SOURCE: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:2032]. Findings (not yet confirmed claims) and working search routes already exist as `keyFindings` and What Worked, each keyed by iteration [SOURCE: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:2813].

### Constraints

- The reducer is idempotent and rebuilds the registry and strategy from iteration data on every run.
- `upsertAnchorSectionBefore` already inserts new anchors into existing strategy files [SOURCE: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:3025].
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: Add `sourceReadIndex` and `confirmedClaims` to the registry and the `10B. SOURCES ALREADY READ` and `10C. CONFIRMED CLAIMS` anchors to the strategy, all rebuilt on each reduce.

**How it works**: `buildSourceReadIndex` normalizes each source and merges iterations. The name avoids `sourceReads`, which `fanout-salvage.cjs` already uses for a per-pass count. Phase 005 builds before this phase, so `buildConfirmedClaims` reads its sidecar `citations` and its registry `evidenceIntegrity` block and lists a finding only when every citation is `bound`, none drifted and its iteration is not contaminated. A finding with no sidecar is never confirmed, so a run from before 005 lists none. The registry and the strategy sections are the outputs of both builders.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Registry field and strategy anchor (chosen)** | No new state file and old strategies upgrade in place | Golden fixtures change | 8/10 |
| A new append-only memory file | Matches the omega layout | A new file joins the ledger and the projection manifest | 4/10 |
| Dashboard only | No registry change | The leaf does not read the dashboard | 3/10 |

**Why this one**: The source-read and confirmed-claim streams are the two missing, and the reducer already owns every input both need once phase 005 is built.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- A resumed or later iteration can see what was read and when.
- No new state file to prune or project.

**What it costs**:
- Golden fixtures change. Mitigation: T019 reviews the diff.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Normalization merges two different sources | L | Strip only a wrapper, backticks and a trailing line range, and table the cases in tests |
| A claim reads as confirmed on a weak citation | M | Only `bound` citations count, any drift, contamination or missing sidecar refuses the claim and each entry carries its `trustTier` |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study row this decision serves names the gap and the cited line shows it today |
| 2 | **Beyond Local Maxima?** | PASS | Three options were weighed in the table above |
| 3 | **Sufficient?** | PASS | The chosen option is the smallest one that meets the requirement |
| 4 | **Fits Goal?** | PASS | It serves the phase purpose of honest research output |
| 5 | **Open Horizons?** | PASS | It leaves the stronger option open behind a named dependency or trigger |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `reduce-state.cjs`: `buildSourceReadIndex`, `buildConfirmedClaims`, `buildRegistry` and `updateStrategyContent`.
- `state-reducer-registry.md` and `state-outputs.md`.

**How to roll back**: Revert the reducer commit and restore the golden fixtures from the same commit. An existing strategy keeps a stale section until it is removed by hand.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: The leaf learns of the source-read section through the iteration template

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-005-context -->
### Context

The leaf reads the strategy file named in its prompt, and every executor renders the same template [SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:28].

### Constraints

- Agent definitions have runtime mirrors in several directories.
- Inlining the list would grow the `## STATE` section that the ADR-006 budget caps.
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: Add one CONSTRAINTS line to the template that tells the leaf to check `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` before re-reading a source or re-proving a claim.

**How it works**: The line sits beside the saturated-direction constraint. Both lists stay in the strategy file.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Template line (chosen)** | One file reaches every executor | Golden prompt fixtures change | 8/10 |
| Agent definition and its mirrors | Holds for native dispatch too | Many mirrored files for one sentence | 4/10 |
| Inline the list as a prompt variable | The leaf cannot miss it | The prompt grows with every source | 3/10 |

**Why this one**: The template is the one surface every executor reads, native or CLI.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- One line, one file.

**What it costs**:
- Golden prompt fixtures change. Mitigation: T019 reviews the diff.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The leaf skips a source it needs to re-read | M | The line says re-read is allowed when a different line or claim is needed |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study row this decision serves names the gap and the cited line shows it today |
| 2 | **Beyond Local Maxima?** | PASS | Three options were weighed in the table above |
| 3 | **Sufficient?** | PASS | The chosen option is the smallest one that meets the requirement |
| 4 | **Fits Goal?** | PASS | It serves the phase purpose of honest research output |
| 5 | **Open Horizons?** | PASS | It leaves the stronger option open behind a named dependency or trigger |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `prompt-pack-iteration.md.tmpl` CONSTRAINTS.

**How to roll back**: Remove the line from the template and from the hand-edited golden `prompt-pack.md`.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: R51 ships a byte budget on the research iteration prompt

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |
| **Supersedes** | The earlier choice in this record to ship no pruning and wait on a measured reopen trigger |

---

<!-- ANCHOR:adr-006-context -->
### Context

Each iteration starts with a fresh context [SOURCE: .skilled/skills/system-deep-loop/deep-research/SKILL.md:171]. The template has no size budget [SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:8] and `renderPromptPack` only substitutes tokens [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts:72]. The measurement over 1087 rendered research prompts printed `prompts=1087 p50=4754 p90=16072 max=33639` bytes for the `## STATE` section, and the largest whole rendered prompt was 60161 bytes.

The earlier choice deferred R51 because those prompts are small. The operator asked for every recommendation to be built, so R51 now ships as working code, with thresholds set from this measurement so it seldom fires.

### Constraints

- The research render step names `renderPromptPack` as its renderer [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1559], and the fan-out runner renders no per-iteration prompt, so one renderer option reaches every research iteration.
- The review workflow uses the same renderer and must render as today.
- A salience score that decides which line matters is not calibrated anywhere, so the cut has to follow a fixed order that a reader can predict.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: An optional `budget` option on `renderPromptPack` that the research render step sets on the `## STATE` section at 65536 bytes, with a whole-prompt line at 131072 bytes, must-keep markers, a fixed cut order and one visible report line.

**How it works**: `applyPromptBudget` renders once and measures the `## STATE` section. At or under 65536 bytes it returns the render unchanged. Over it, it drops whole lines from the end of `last_3_summaries`, then `carried_forward_open_questions`, then `state_summary`, and never drops a line that starts with `Research Topic:`, `Iteration:`, `Focus Area:`, `Remaining Key Questions:`, `Pivot Lineage:`, `Saturated Directions:` or `Next focus:`. It stops when the section with its report line fits or no cuttable line is left, then ends the section with `[prompt budget] ## STATE <before> -> <after> bytes, budget 65536, cut <n> lines from <variables>`, adding `, over whole-prompt budget 131072` when the whole prompt is still over it. The rendered prompt file keeps that line, so every cut is visible in the run directory. Both thresholds are about twice the measured maxima of 33639 and 60161 bytes.

**Re-run measurement (2026-12-13)**: both commands from `spec.md` Measured Behavior, run from `/Users/michelkerkmeester/MEGA/Development/Skilled`:

```text
prompts=1127 p50=4649 p90=15707 max=33639
   60161 specs/sk-code/hub-architecture/003-sk-code-poinytail-based-refinement/020-open-ends-research/004-routing-evaluation/research/prompts/iteration-10.md
```

The `## STATE` maximum is 33639 bytes over 1127 rendered prompts and the largest whole prompt is 60161 bytes, the same two maxima the thresholds were set from over 1087 prompts. The section maximum sits 871 bytes above half of 65536 but is unchanged from the measurement that set it, where 65536 was chosen as about twice the maximum; the whole-prompt maximum is under half of 131072. Both thresholds stand at 65536 and 131072 bytes.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Byte budget with must-keep markers and a cut report (chosen)** | Ships R51 as code, fires only on prompts twice the largest seen, never drops a protected line and names every cut | A fixed cut order can drop a history line a salience score would keep | 8/10 |
| Defer with a measured reopen trigger (superseded) | No code for a problem the data does not show today | Leaves R51 unbuilt, which the operator ruled out | 5/10 |
| Size report only | Cheap visibility | Cuts nothing, so R51 is still unbuilt | 4/10 |
| Salience pruner with a prune report | Matches omega | A heuristic with no calibration can drop a needed line | 3/10 |

**Why this one**: It builds R51 with the smallest rule a reader can predict. The thresholds keep it silent on every prompt measured so far, and the report line makes any cut visible.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- A runaway `## STATE` section is cut before dispatch instead of being found at the next measurement.
- Every cut is named in the prompt file itself.

**What it costs**:
- A new option and helper in the shared renderer. Mitigation: without the option the renderer is byte-identical to today, and a test proves it.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The cut drops history the leaf needed | M | Only three history variables are cuttable, must-keep lines stay and the report line names what went |
| Prompts outgrow the thresholds | L | T020 re-measures before the build and raises a threshold that the new maximum has crept up on |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The operator asked for every recommendation to be built, and the template has no size budget today |
| 2 | **Beyond Local Maxima?** | PASS | Four options were weighed in the table above |
| 3 | **Sufficient?** | PASS | A fixed-order cut with a report is the smallest working budget |
| 4 | **Fits Goal?** | PASS | It serves the phase purpose of honest research output, since every cut is reported |
| 5 | **Open Horizons?** | PASS | A salience score can later replace the fixed cut order behind the same option |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- `runtime/lib/deep-loop/prompt-pack.ts`: the `options` argument on `renderPromptPack` and `applyPromptBudget`.
- `runtime/tests/unit/prompt-pack.vitest.ts`: the under, over, still-over, whole-prompt and no-budget cases.
- `deep-research.yaml`: the `budget` block in `render_prompt_pack`, and the regenerated research contract.
- `loop-protocol.md`: the pre-dispatch rendering step names the budget and its report line.
- This record: the re-run measurement line from T020.

**How to roll back**: Remove the `budget` block from `deep-research.yaml` and regenerate the research contract. The renderer then behaves as today. Revert `prompt-pack.ts` and its test to drop the option entirely.
<!-- /ANCHOR:adr-006-impl -->
<!-- /ANCHOR:adr-006 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->

---
