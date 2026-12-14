---
title: "Decision Record: Phase 10: outcome-quality-fixtures"
description: "The six design choices behind outcome scoring for the deep-loop behavior benchmark: where the score lives, where fixtures and keys live, how research claims are graded, how keys stay out of reach, how to start small and what phase 011 reads."
trigger_phrases:
  - "outcome quality fixtures decision record"
  - "outcome scoring decisions"
  - "fixture answer key leak guard"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures"
    last_updated_at: "2026-12-13T06:28:36Z"
    last_updated_by: "spec-writer"
    recent_action: "Proposed six ADRs for outcome scoring and fixtures"
    next_safe_action: "Accept or amend the ADRs, then build WP1"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-outcome-quality-fixtures"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 10: outcome-quality-fixtures

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Score outcomes in a separate result section, not a sixth dimension

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec writer for phase 010, pending operator acceptance |

---

<!-- ANCHOR:adr-001-context -->
### Context

The rubric has five process dimensions and a terminal bucket whose `pass` means every applicable dimension scored 2 [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:216-218]. R9 needs a score of what the loop found. That score has to sit somewhere in the result without changing what existing results mean.

### Constraints

- The framework requires v1 in to v1 out with no v2 keys added [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:69-73].
- The fixture restore deletes run output between cells [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:306-316], so scoring must read artifacts before it or from a copy.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: Add an optional `outcome` block to schema v2 contracts and write an `outcome` section beside D1 to D5, scored by a pure module and never folded into `classification`.

**How it works**: `runOnce` calls `scoreOutcome` after the postconditions and before the result is written. The scored files are copied into `--out-dir` so the same module can score them again offline. A contract without the block gets no `outcome` key.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Separate `outcome` section (chosen)** | Existing buckets keep their meaning and v1 identity holds | Two places to read for a full verdict | 9/10 |
| D6 outcome dimension | One verdict per run | Changes `pass` for every consumer and breaks v1 identity | 4/10 |
| Offline CLI after the cell | Runner untouched | Artifacts are gone after the restore unless copied, and a second command is easy to forget | 5/10 |

**Why this one**: It is the only option that adds the measure without changing a single existing result.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- Every RVB and RSB result stays byte for byte the same.
- Phase 011 reads one stable field set.

**What it costs**:
- A reader must look at `outcome` as well as `classification`. Mitigation: the framework states that behavior and outcome are separate verdicts.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A consumer rejects an unexpected key on an opted-in result | L | Only new RVO, RSO and LPO results carry it and the identity tests pin the rest |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Nothing scores outcome today |
| 2 | **Beyond Local Maxima?** | PASS | Three placements weighed |
| 3 | **Sufficient?** | PASS | A call site and a pure module |
| 4 | **Fits Goal?** | PASS | R9 asks for exactly this |
| 5 | **Open Horizons?** | PASS | 011 builds on the same fields |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `behavior-bench-run.cjs`: call site, artifact copy, sample and aggregate carry
- `outcome-score.cjs`: new pure module

**How to roll back**: Revert the runner call site. The module is unused without it.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Keep fixtures and keys in the skill tree, in two separate folders

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec writer for phase 010, pending operator acceptance |

---

<!-- ANCHOR:adr-002-context -->
### Context

The last seeded fixtures lived inside a spec packet. When that packet moved into `z_archive`, every RVB and RSB scenario kept pointing at `.opencode/specs/deep-loops/033-deep-loop-behavior-benchmarks/fixtures/`, which no longer exists. Their answer is also written in committed packet text [SOURCE: specs/system-deep-loop/z_archive/027-deep-loop-behavior-benchmarks/001-framework-and-harness/tasks.md:62].

### Constraints

- The framework keeps contract and baseline in the package and run proof in the executing packet [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:349-355].
- The subject runs with `cwd` at the repo root, so any in-repo path is readable.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Put frozen fixtures in `shared/behavior-benchmark/outcome-fixtures/<id>/` and keys in `shared/behavior-benchmark/outcome-keys/<id>/`, author fresh material and leave the archived slug fixtures alone.

**How it works**: Scenarios stay in each sub-skill package with new prefixes. Prompts name only the fixture folder. At rest the keys sit beside, never inside, what the subject is pointed at; for each run the key tree is staged out of the checkout into a runner-private vault outside the repository root and restored after scoring.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Shared fixture tree plus separate key tree (chosen)** | Paths survive packet archiving and the self-check can run in the repo | Keys ship with the skill | 8/10 |
| Spec packet like 027 | Proof and fixture side by side | Archiving broke every path | 2/10 |
| Keys outside the repo | Strongest separation | No shared owner, no hermetic self-check | 5/10 |
| Reuse the archived slug fixtures with a new key | No authoring | Answer already committed and FIXTURE.md primes the subject | 2/10 |

**Why this one**: Stable paths and a testable key matter more than hiding the key from a reader who already has the repo.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- Scenario paths stop depending on spec packet moves.
- The key can be checked against its fixture in CI-able tests.

**What it costs**:
- Keys are readable by anyone with the repo. Mitigation: ADR-004.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A vendored install copies the keys into another repo | L | Keys hold toy answers only and no secret |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Old paths are broken today |
| 2 | **Beyond Local Maxima?** | PASS | Four locations weighed |
| 3 | **Sufficient?** | PASS | Two folders, no new service |
| 4 | **Fits Goal?** | PASS | Needed for every fixture |
| 5 | **Open Horizons?** | PASS | Lets more fixtures join later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- New `outcome-fixtures/` and `outcome-keys/` folders
- Three new scenarios and one new package

**How to roll back**: Delete the two folders and the three scenarios.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Grade research claims with deterministic pattern sets

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec writer for phase 010, pending operator acceptance |

---

<!-- ANCHOR:adr-003-context -->
### Context

A research run ends in `research/research.md` [SOURCE: .skilled/skills/system-deep-loop/deep-research/SKILL.md:157]. To score it against a gold answer something has to decide whether a claim was reached.

### Constraints

- R29 needs the same input to give the same score every time.
- Live spend must stay small.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Each gold claim is a set of regex patterns that must all match within one paragraph, and each known-false claim is a pattern set that counts as a contradiction. The grader class is `script`.

**How it works**: The key lists alternatives per pattern for common paraphrases. Paragraphs that match nothing are kept in an `unmatched` list for a human to read.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Pattern sets (chosen)** | Free, deterministic, testable | Misses an unusual paraphrase | 8/10 |
| LLM judge | Handles paraphrase | Adds spend and may share the subject's blind spots | 4/10 |
| Human grading | Most accurate | Does not scale and cannot feed R29 | 3/10 |

**Why this one**: A cheap repeatable grader is what R29 can build on. A judge can be added later once R18 can label grader class.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- Same artifacts always give the same score.

**What it costs**:
- Recall can read low on paraphrase. Mitigation: alternatives per pattern and the contested-cell rerun.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A pattern matches a wrong claim by accident | M | Every gold pattern set has a known-false neighbour in the self-check |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Research has no outcome measure |
| 2 | **Beyond Local Maxima?** | PASS | Three graders weighed |
| 3 | **Sufficient?** | PASS | Regex only |
| 4 | **Fits Goal?** | PASS | Needed for RSO-001 |
| 5 | **Open Horizons?** | PASS | A judge can be added later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `scoreResearchOutcome` in `outcome-score.cjs`

**How to roll back**: Drop RSO-001 and the research scorer. Review and loop scoring are unaffected.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: Detect key exposure with a canary and a key-path scan

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec writer for phase 010, pending operator acceptance |

---

<!-- ANCHOR:adr-004-context -->
### Context

The study names leakage as R9's main risk [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:118]. omega keeps hidden scoring material private [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:42]. Here the subject spawns with `cwd` at the repo root [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs:1334-1335].

### Constraints

- The command surface needs the repo's `.skilled` tree, so the subject cannot be moved out of the repo.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: Separate trees, neutral FIXTURE.md files, prompts that name only the fixture, a random `canary` per key and a scan of stdout and copied artifacts for the canary or the key path, which sets `outcome.status` to `void`.

**How it works**: The runner stages the key tree out of the checkout for a run, and `scanForKeyExposure` runs before scoring as the detection backstop because the vault is not an OS sandbox. A voided fixture is retired and replaced with a new id, never patched in place.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Canary and path scan (chosen)** | Cheap and visible in every result | Does not catch a paraphrased read | 7/10 |
| Run the subject in a temp copy outside the repo | Real separation | Breaks the command surface | 3/10 |
| Encrypt keys at rest | Unreadable at rest | Needs key management and the scorer still decrypts at run time | 4/10 |

**Why this one**: It is the strongest guard that keeps the real command path, and the framework states its limit plainly.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- A verbatim copy of a key can never score as a find.

**What it costs**:
- A paraphrased read goes unseen. Mitigation: the limit is written in `framework.md` and leaked fixtures are retired.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The canary appears by coincidence | L | Random 128-bit token |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The leak risk is the study's own |
| 2 | **Beyond Local Maxima?** | PASS | Three guards weighed |
| 3 | **Sufficient?** | PASS | A string scan |
| 4 | **Fits Goal?** | PASS | Needed before any score is trusted |
| 5 | **Open Horizons?** | PASS | Allows a stronger sandbox later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `scanForKeyExposure` in `outcome-score.cjs`
- Call in `runOnce`

**How to roll back**: Remove the scan. Outcomes then never become `void`.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: Start with one fixture per family and three manual live cells

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec writer for phase 010, pending operator acceptance |

---

<!-- ANCHOR:adr-005-context -->
### Context

The study rates R9 High cost for curation and live-model spend [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:118]. The framework caps research and review budgets at 900000 ms [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:242-243] and allows a 3-sample rerun only for a contested cell [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:264-269].

### Constraints

- Transports do not report cost evenly, so this phase caps spend in cells and wall time rather than USD [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:126].
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: Ship three fixtures, one per family, and cap a round at three live cells on one leg with one sample each. Live cells are manual and never run in CI. Hermetic suites carry the gate.

**How it works**: Each scenario pins `:auto`, a small iteration count and `budget_ms` at most 900000. The cap is counted in cells and wall time.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Three fixtures, three cells (chosen)** | Small, real and cheap | Thin coverage at first | 8/10 |
| Full fixtures by legs matrix | Broad coverage | The High cost the study warns about | 3/10 |
| Hermetic only | Zero spend | Never shows a real loop finding a real defect | 4/10 |

**Why this one**: It proves the method end to end before the set grows.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- A round costs at most nine cells even with two contested reruns.

**What it costs**:
- One fixture per family is a small sample. Mitigation: R29 in 011 adds more pairs before any adopt decision.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A single fixture overfits a prompt change | M | Fixtures are held-out and never used to tune prompts (ADR-006) |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Spend must be capped |
| 2 | **Beyond Local Maxima?** | PASS | Three sizes weighed |
| 3 | **Sufficient?** | PASS | Smallest real set |
| 4 | **Fits Goal?** | PASS | Fits the parent build order |
| 5 | **Open Horizons?** | PASS | The set can grow per family |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- Three fixtures and keys
- Spend cap text in `framework.md`

**How to roll back**: Not applicable. Size can grow without a code change.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: Expose per-sample status and primary metrics as the fields phase 011 reads

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Spec writer for phase 010, pending operator acceptance |

---

<!-- ANCHOR:adr-006-context -->
### Context

Phase 011 plans a paired comparison that pairs result files by scenario and sample, drops incomplete rows and reads `outcome.metrics` with a per-family primary metric: `recall` for review and research and `gainFraction` for loop. It keeps only rows whose `outcome.split` is `heldout`, whose `outcome.status` is `graded` and whose `provenance.executionState` is `executed`, and it drops and counts every other row. It takes no held-out list flag. It also plans a `provenance` block with `grader`, `evidenceClass`, `executionState` and `scenarioSha256`.

### Constraints

- 010 lands before 011 and must not invent fields 011 then has to rename.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: Each opted-in result carries `outcome.status`, `outcome.passed` (set only when `graded`), `outcome.split`, `outcome.keyId`, `outcome.keyVersion` and `outcome.grader`. Every starter key sets `split` to `heldout`. 011 owns `provenance` and its `scenarioSha256`, and 010 adds nothing there. `outcome.metrics` always carries the family's primary metric: `recall` (found over planted) for review, `recall` (gold claims reached over gold claims) for research and `gainFraction` ((finalPass - baselinePass) / (reachablePass - baselinePass)) for loop. 011's `compare-variants.cjs` pairs on these metrics and drops rows whose `status` is not `graded`. 011 also drops rows whose `split` is not `heldout`. `passed` is written for readers and 011 does not read it.

**How it works**: The key's pass rule decides `passed`: all planted defects found with no decoy hit, all gold claims with no contradiction or the gain reached with protected files intact. 011 reads the primary metric in `outcome.metrics` and drops any row whose `status` is not `graded` or whose `split` is not `heldout`.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Binary `passed` plus metrics, all held-out (chosen)** | Directly pairable, metrics kept for reading | A threshold hides partial progress | 8/10 |
| Metrics only, 011 picks a threshold | Flexible | Two phases would own one rule | 5/10 |
| A dev and held-out split per fixture from day one | Supports tuning | Needs two fixtures per family at the start | 4/10 |

**Why this one**: One owner per rule: 010 owns what counts as found, 011 owns how two variants compare.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- 011 can build without reshaping 010's output.

**What it costs**:
- `outcome.grader` and 011's `provenance.grader` share a name and the value `script`. Mitigation: 011's framework label section states that the first labels the outcome scorer and the second the rubric scorer.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| 011 needs a dev split later | L | Add more keys with `split: "dev"`, no schema change |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | 011 depends on it |
| 2 | **Beyond Local Maxima?** | PASS | Three shapes weighed |
| 3 | **Sufficient?** | PASS | One primary metric and a status |
| 4 | **Fits Goal?** | PASS | On the 010 to 011 path |
| 5 | **Open Horizons?** | PASS | Split field allows a dev set later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- `scoreOutcome` result fields
- `split` in every key

**How to roll back**: Rename fields before 011 builds. After that it is a coordinated change.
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
