---
title: "Decision Record: Citation and Evidence Integrity"
description: "Six proposed design decisions for the citation and evidence integrity phase: where runner evidence lives, how hard the checks bite, what a citation binds to, how the seal is computed, which logs R39 reads and who sets the trust tier."
trigger_phrases:
  - "citation and evidence integrity decision record"
  - "evidence sidecar decision"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/005-citation-and-evidence-integrity"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Recorded six proposed design decisions"
    next_safe_action: "Operator reviews the proposed decisions before WP1"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-citation-and-evidence-integrity"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Citation and Evidence Integrity

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: One runner-written evidence sidecar per iteration

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Planning worker for this phase, pending operator review |

---

<!-- ANCHOR:adr-001-context -->
### Context

R8, R16 and R39 each need a value the runner computes once per accepted iteration: an excerpt hash, a seal and a read set. `verify-iteration.cjs` is a read-only check today and writes nothing. New fields on the state record would be dropped, because the gateway upcast keeps a whitelist of iteration fields in `optionalLeafFields` of `legacy-compatibility.ts`.

### Constraints

- A new ledger stem would need a schema entry, an upcast, a projection and a producer-surface entry for data no reducer folds.
- The leaf cannot be trusted to compute its own hashes, which is the gap R8 closes.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: A new capture script, `record-iteration-evidence.cjs`, writes one tracked `evidence/iter-NNN.json` per iteration after `post_dispatch_validate` passes.

**How it works**: The workflows run it with the same flags as `verify-iteration.cjs`. Verify, the fan-out merge and the research reducer read the sidecar when it exists and keep today's path when it does not.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Capture script and sidecar** | Verify stays a pure check. No ledger change. One file per iteration to read. | A sidecar is editable like any file. | 8/10 |
| New ledger stem through the append gateway | Rides the gateway receipts | Schema, upcast, projection and producer-surface changes for data nothing folds | 4/10 |
| Verify writes the sidecar itself | No new script | Mixes a check with a writer and runs again on every redispatch | 5/10 |
| Leaf writes the hashes | No runner work | The leaf grades itself | 2/10 |

**Why this one**: It adds one writer at the one point where the iteration is known to be complete and leaves every existing reader untouched.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- Every R8, R16, R25, R39 and R48 value has one home.
- Old iterations keep working because a missing sidecar is today's state.

**What it costs**:
- One more workflow step per iteration. Mitigation: the step reads only the iteration's own files.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Someone edits the sidecar with the files | M | The merge check is tamper evidence, not a signature, and `state-jsonl.md` says so |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Three recommendations need a writer and none exists |
| 2 | **Beyond Local Maxima?** | PASS | A ledger stem and a verify writer were weighed |
| 3 | **Sufficient?** | PASS | One script and one file |
| 4 | **Fits Goal?** | PASS | It is the shared base of every work package |
| 5 | **Open Horizons?** | PASS | Phase 006 can read the same sidecar for its streams |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- Create `runtime/scripts/record-iteration-evidence.cjs`.
- Add a capture step to `deep-research.yaml` and `deep-review.yaml`.
- Carried by REQ-001 to REQ-007, T004.

**How to roll back**: Remove the capture step from both workflow assets. The `.opencode` command link picks that up with no copy. Readers fall back to the no-sidecar path.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Warnings only, no new verify failure reason

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Planning worker for this phase, pending operator review |

---

<!-- ANCHOR:adr-002-context -->
### Context

A non-zero `verify-iteration.cjs` exit triggers `redispatch_once`, and the workflow already skips that redispatch for reasons that mean the iteration landed, because a second leaf refuses to overwrite it (`deep-research.yaml` `on_failure`). Every check in this phase runs after the iteration landed.

### Constraints

- A drifted citation or a broken seal is found after the leaf finished, so a redispatch cannot fix it.
- The checks have no field history, so a hard gate would block runs on unknown false-positive rates.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Every new check returns a named warning or a sidecar status, and `verify` keeps returning `ok: true` for them.

**How it works**: `checkEvidenceSidecar` appends to the existing `warnings` array. The registry and dashboard surface the same names so synthesis sees them.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Warnings and statuses** | No run stops on an unproven check | A drift can be ignored | 8/10 |
| New hard reasons | Forces attention | Redispatch cannot fix a landed iteration and false positives stop runs | 3/10 |
| Opt-in strict env flag now | Lets an operator choose | A second mode to test before any data exists | 5/10 |

**Why this one**: The value is visibility in synthesis, and a stop would only add a dead redispatch.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- No existing run changes outcome.
- The warnings feed the dashboard that synthesis reads.

**What it costs**:
- A warning can be overlooked. Mitigation: synthesis is told to flag every listed citation.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Warnings pile up unread | L | The dashboard groups them in one block per run |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The checks run after landing |
| 2 | **Beyond Local Maxima?** | PASS | Hard reasons and a strict flag were weighed |
| 3 | **Sufficient?** | PASS | Reuses the existing warnings array |
| 4 | **Fits Goal?** | PASS | Matches the study's visibility goal |
| 5 | **Open Horizons?** | PASS | A strict mode can follow with field data |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `verify-iteration.cjs` returns new warning names.
- `reduce-state.cjs` prints them.
- Carried by REQ-001, REQ-002, REQ-004, REQ-007, T007, T010.

**How to roll back**: Drop the warning calls. No exit code ever changed.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: A leaf quote plus a runner hash of the cited lines

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Planning worker for this phase, pending operator review |

---

<!-- ANCHOR:adr-003-context -->
### Context

The omega study found lineage citations that landed on an import or a heading instead of the quoted text, and every one passed a resolve-only check. omega binds a claim to a snapshot hash and an optional excerpt hash (`citation-binding.ts` lines 55 to 56 in the omega checkout).

### Constraints

- A hash taken at capture pins whatever the line holds, right or wrong.
- Web pages change and settled logs mask URLs.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Each citation carries a short verbatim `quote`. The runner checks the quote sits inside the cited range and stores `excerptSha256` of that range. A web citation is checked against a leaf-written snapshot that the runner redacts and hashes.

**How it works**: `bindCitations` collapses whitespace on both sides, searches only the cited lines and sets `bound`, `quote_not_found`, `unresolved`, `unbound` or `unverifiable`. Later readers re-hash the range and report drift.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Quote check plus range hash** | Catches the wrong-line cite at capture and drift later | Literal match fails a paraphrase | 8/10 |
| Range hash only | Simple | Pins a wrong cite as correct | 4/10 |
| Runner refetches web sources | No leaf work | Fetches a different page than the leaf read and needs network in the runner | 3/10 |
| Model judge of support | Handles paraphrase | A second model call per citation and its own error rate | 4/10 |

**Why this one**: It is the cheapest check that catches the exact failure the study saw.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- A cite on an import line is flagged at capture.
- An edited source is flagged at the next read.

**What it costs**:
- Leaves must quote verbatim. Mitigation: the prompt pack says so and a miss only warns.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Snapshot holds a secret | M | Redact before hashing and keep the root gitignored |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study observed the failure |
| 2 | **Beyond Local Maxima?** | PASS | Four options weighed |
| 3 | **Sufficient?** | PASS | No model call |
| 4 | **Fits Goal?** | PASS | Closes R8 directly |
| 5 | **Open Horizons?** | PASS | The ledger `citationIntegrity` gate can read the statuses later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `bindCitations` in the capture script.
- `citations` on delta finding rows in the prompt pack.
- `.gitignore` entry for the snapshot root.
- Carried by REQ-002, T005, T006.

**How to roll back**: Stop writing `citations` statuses. Rows with a `citations` field stay readable data.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: Derive the seal without publishing a blob

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Planning worker for this phase, pending operator review |

---

<!-- ANCHOR:adr-004-context -->
### Context

R16 asks to call the dark sealed-artifact helpers so iteration evidence carries a digest that verify and merge check. `SealedArtifactStore.seal` publishes immutable blobs under a store root, while `derive` computes the same reference with no storage write (`sealed-artifact-store.ts` line 558).

### Constraints

- The store constructor still needs a root directory.
- Published blobs would duplicate every iteration's bytes inside a committed artifact dir.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: The capture step builds the mode material from the sha256 of the narrative and the delta and calls `derive` on the store from `createDeepResearchSealedArtifactStore` or `createDeepReviewSealedArtifactStore`. The reference goes in the sidecar.

**How it works**: Verify recomputes the sha256 of the narrative and the delta and compares them with the sidecar `seal.files` digests in-process, because `verify-iteration.cjs` is synchronous CommonJS with no tsx bootstrap. Only the merge, which already runs under tsx, rebuilds the material from the current files, re-derives the reference with `SealedArtifactStore.derive` and compares it with `sameReference`. The store root is a temp dir the check removes.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Derive only** | Uses the helpers, no duplicate bytes | The bytes themselves are not kept | 8/10 |
| Full `seal` into a store | Bytes recoverable | Duplicates every iteration and needs retention | 4/10 |
| Plain sha256 field like omega's `integrity` | Smallest | Leaves the helpers dark, which R16 names | 5/10 |

**Why this one**: The check needs the digest, and the narrative and delta are already committed.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- The helpers gain a caller with their tests unchanged.
- A post-hoc edit is visible in verify and merge.

**What it costs**:
- A tsx child per capture. Mitigation: one child per iteration.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Material shape changes in the helper | L | Pin `DEEP_RESEARCH_ARTIFACT_CANONICALIZATION_VERSION` in the sidecar and warn on a version change |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | R16 names the helpers |
| 2 | **Beyond Local Maxima?** | PASS | Three options weighed |
| 3 | **Sufficient?** | PASS | No blob store |
| 4 | **Fits Goal?** | PASS | Makes edits visible |
| 5 | **Open Horizons?** | PASS | A later phase can switch to `seal` with the same material |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `deriveEvidenceSeal` in the capture script.
- Re-hash the pinned files in verify and re-derive the seal in `readLineageTrust`.
- Carried by REQ-004, T009 to T011.

**How to roll back**: Skip the seal field. Readers ignore a sidecar without it.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: Read coverage only for log formats already parsed

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Planning worker for this phase, pending operator review |

---

<!-- ANCHOR:adr-005-context -->
### Context

`readTimedToolEvents` parses opencode JSON tool parts and claude stream-json `tool_use` blocks. cli-deepseek-harness logs `dsh-json` with no fixture of its tool events, and cli-codex, cli-cursor, cli-devin, cli-pi and cli-mistral-vibe log `text`. Native runs leave no log.

### Constraints

- A guessed parser would flag honest passes as unread.
- Settled logs mask URLs, so URL citations cannot be compared.
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: R39 compares file citations with reads for `claude-stream-json` and `opencode-json` only. Every other kind records `readCoverage: unsupported` with its format.

**How it works**: `readPathsFromToolEvent` reads `file_path`, `filePath` and `path` inputs. A shell read marks a miss `uncertain`. URL citations read `unchecked`.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Supported formats only** | No guessed parsing | Five kinds get no check | 8/10 |
| Heuristic path scan of text logs | Covers more kinds | False flags with no fixture to test against | 3/10 |
| Switch codex to `--json` now | Adds a kind | Changes a dispatch surface owned elsewhere | 4/10 |

**Why this one**: An unsupported status is honest and a later fixture can promote a format.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- Fabricated file citations on claude and opencode runs are listed.
- No kind is silently treated as checked.

**What it costs**:
- Most kinds stay unchecked. Mitigation: the status names the format so the gap is visible.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A rotated or truncated log hides reads | M | Untimed logs and shell reads mark the pass `uncertain` |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Fabricated citations are the R39 gap |
| 2 | **Beyond Local Maxima?** | PASS | Three options weighed |
| 3 | **Sufficient?** | PASS | Reuses an existing parser |
| 4 | **Fits Goal?** | PASS | Closes R39 where data exists |
| 5 | **Open Horizons?** | PASS | A new fixture adds a format |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- Export two helpers and add one in `fanout-salvage.cjs`.
- `readCoverage` in the capture script.
- Carried by REQ-006, T012, T013.

**How to roll back**: Drop the `readCoverage` field. The salvage exports are additive.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: The runner derives the trust tier and old rows default at read time

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Planning worker for this phase, pending operator review |

---

<!-- ANCHOR:adr-006-context -->
### Context

omega's release gate gives recorded execution at most `medium`, model judgments `weak` and reserves `strong` for fresh direct execution. A tier the producer writes is self-reported until phase 004 adds verifier identity. Iteration state is append-only, so old rows cannot be rewritten in place. The five-field evidence contract treats a partial payload as malformed, so new fields there would break valid payloads.

### Constraints

- The leaf knows what kind of evidence it used, the runner knows what it can corroborate.
- Old delta rows carry no kind.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: The leaf declares `oracleKind` on a delta finding row. The capture step sets `trustTier` capped at `medium`: `medium` for `execution` with a shell call in the pass log, `weak` otherwise. Phase 004 writes its verifier fields in the end-of-run adversarial self-check, after every capture step, so `strong` is raised at read time: the review reducer and `mergeReviewRegistries` in the review fan-out merge read a finding as `strong` when a `deep_review.claim_adjudication` row for its findingId carries `verifierRelation: cross-executor` and `checkStatus: confirmed`. Readers treat a missing kind as `unspecified` with tier `unrated`.

**How it works**: `deriveTrustTiers` writes the capped tier in the sidecar, which stays write-once. The research `reduce-state.cjs` builds the registry `evidenceIntegrity.findings` list from every sidecar with the defaults and orders it by tier, and leaves `keyFindings` as today. `mergeResearchRegistries` in `fanout-merge.cjs` concatenates each lineage's list tagged with the lineage label. The review reducer `runtime/scripts/reduce-state.cjs` and `mergeReviewRegistries` apply the read-time `strong` raise from each review lineage's `deep-review-state.jsonl`. Research lineages carry no claim_adjudication row, so a research finding never reads `strong`.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Leaf kind, runner tier, read-time default** | Tier cannot be self-promoted, no rewrite | `medium` needs a supported log | 8/10 |
| Leaf sets both fields | Simple | Self-reported tier, which the study warns about | 3/10 |
| Extend `evidence-contract.ts` | One schema | Every existing five-field payload turns malformed | 2/10 |
| Rewrite old rows with defaults | Uniform files | Breaks append-only state and ledger digests | 1/10 |

**Why this one**: It keeps the tier honest today and lets 004 raise it without a schema change.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- A quote can no longer pass as an executed check.
- Old packets reduce unchanged.

**What it costs**:
- Most findings read `weak` until 004 lands. Mitigation: the order still separates kinds.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A leaf mislabels its kind | M | The tier rule needs corroboration for anything above `weak` |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | R25 needs a trustworthy tier |
| 2 | **Beyond Local Maxima?** | PASS | Four options weighed |
| 3 | **Sufficient?** | PASS | No new schema module |
| 4 | **Fits Goal?** | PASS | Feeds the synthesis ranking |
| 5 | **Open Horizons?** | PASS | 004 raises the ceiling |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- `deriveTrustTiers` in the capture script.
- Defaults and order in the research `reduce-state.cjs`, the lineage concatenation in `fanout-merge.cjs` and the read-time `strong` raise in the review `reduce-state.cjs` and `mergeReviewRegistries` in `fanout-merge.cjs`.
- Carried by REQ-005, T014 to T016.

**How to roll back**: Stop writing tiers. Readers default every row to `unrated`.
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
