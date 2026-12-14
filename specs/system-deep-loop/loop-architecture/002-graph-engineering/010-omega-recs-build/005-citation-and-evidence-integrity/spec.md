---
title: "Feature Specification: Citation and Evidence Integrity"
description: "Deep-research and deep-review accept an iteration's evidence on shape alone. A cited line only has to exist, an iteration file can change after it was accepted, a quote reads the same as an executed check, a cited file the worker never opened passes and nothing records evidence that used an answer key or private data."
trigger_phrases:
  - "citation and evidence integrity"
  - "content-addressed citations"
  - "iteration evidence seal"
  - "oracle kind and trust tier"
  - "unread citation check"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Citation and Evidence Integrity

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 12 |
| **Predecessor** | 004-review-second-opinion |
| **Successor** | 006-research-synthesis-honesty |
| **Handoff Criteria** | Every criterion in `acceptance-criteria.md` is Met, the deep-loop runtime vitest suite passes with no new failures and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is phase 5 of the phase parent that builds the omega study recommendations for the system-deep-loop hub (`../spec.md`). The parent spec (`../spec.md`) holds the full build dependency graph, where a phase starts once every phase it lists is built. In that graph this phase starts once 004 is built, which gives the verifier identity fields for its strongest trust tier. It must be built before 006 and 008, which start after 004 and 005, before 007, which starts after 003, 005 and 006, before 009, which starts after 004, 005, 007 and 008, and before 012, which starts after every other phase. 006 places the R48 warning under `## Non-Claims` and waits on R8 for confirmed claims.

**Scope Boundary**: The omega study recommendations R8, R16, R25, R39 and R48. Each one makes the evidence behind a research or review iteration checkable after the leaf wrote it. One new capture step writes a runner-computed evidence sidecar per accepted iteration, and the existing verify, merge and reduce steps read it. No new hard failure reason enters `verify-iteration.cjs` in this phase.

**Dependencies**:
- 004-review-second-opinion owns the verifier identity fields `verifier` (`{executor, model}`), `verifierRelation` and `checkStatus` on `deep_review.claim_adjudication` rows. Those rows are written by the end-of-run adversarial self-check, after every capture step, so REQ-005 reads them at read time in the review reducer and the review fan-out merge for the `strong` tier and runs without them.
- 009-executor-guards-and-secrets owns `runtime/lib/deep-loop/secret-redaction.cjs` and its `redactSecrets` helper. REQ-002 masks snapshots with it when it exists and with `redactProviderText` until then. REQ-004 masks the narrative with it before the seal and skips that mask until the module exists.
- 008-fanout-merge-and-pool owns the clustering edits in `fanout-merge.cjs`. REQ-004 adds one untrust reason in the same file. This phase lands first and 008 rebases its edits onto it.
- 007-run-budgets-and-recovery owns the R38 state log digest index. REQ-004 seals only the iteration narrative and delta.
- 007 R38 adds a step after post_dispatch_validate in deep-research.yaml. 007 builds after this phase, so its edit lands on top of this capture step.
- The capture step rewrites `iterations/iteration-NNN.md` in place with 009's `redactSecrets` (credential tier only) before it derives the seal, so the seal covers the masked bytes. A fan-out lineage gets no other narrative mask, because 009's after-dispatch pass runs only in `dispatch-iteration.cjs`. While `secret-redaction.cjs` is not present the narrative is left as written and is never passed through `redactProviderText`, which would mask its URLs.

**Deliverables**:
- A capture script that writes `evidence/iter-NNN.json` per accepted iteration.
- Excerpt hashes and quote checks for every citation on a delta finding row, with redacted untracked web snapshots.
- A seal over the iteration narrative and delta that verify and the fan-out merge re-derive.
- An `oracleKind` per finding and a runner-derived `trustTier` that synthesis ranks by.
- A read-coverage check for the two executor log formats the runtime already parses, and an `unsupported` status for the rest.
- An `evidenceUse` declaration for benchmark gold and private data, warned on in the dashboard and synthesis.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Deep-research tells every finding to cite a URL or a file and line [SOURCE: .skilled/skills/system-deep-loop/deep-research/SKILL.md:205], and the only check, the spec-kit `SOURCE_TAGS` rule, proves that the path and line exist and "never says the lines support the claim" [SOURCE: .skilled/skills/system-spec-kit/runtime/cli/rules/check-source-tags.sh:11-13]. `verify-iteration.cjs` checks artifact shape, route proof, executor provenance and ledger backing and nothing about citations [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:65-79], and the sealed-artifact helpers that would pin an iteration's bytes have no caller outside their own folders and tests [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-sealed-artifacts/deep-research-sealed-artifacts.ts:107]. A finding row carries only `sources` [SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:96], so a quote and an executed test rank the same, and the tool-call parser that could show which files a pass read is used only to flag empty passes [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs:261].

### Purpose
Make each accepted iteration's citations, bytes, evidence strength, reads and contamination checkable by the runner, so synthesis can say which claims rest on what.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ rg -l "sealDeepResearchArtifact|sealDeepReviewArtifact" .skilled/skills/system-deep-loop/runtime/scripts .skilled/commands/deep | wc -l
       0
$ rg -c "excerptSha256|oracleKind|trustTier|evidenceUse|benchmarkGold" .skilled/skills/system-deep-loop .skilled/commands/deep | wc -l
       0
$ rg -n "^module.exports" -A9 .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs | rg -c "readTimedToolEvents|isSourceRead"
(no output, exit 1)
```

No script or command seals iteration evidence, no file in the hub names an excerpt hash, an oracle kind, a trust tier or an evidence-use flag, and the log parser `readTimedToolEvents` with `isSourceRead` is not exported [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs:550-559]. Before the first edit the runtime vitest suite ran 243 test files and 4203 tests with 4182 passed, 3 failed and 18 skipped.
<!-- /ANCHOR:measured-behavior -->

### Current Behavior by Recommendation

- **R8.** The ledger already has a `citationIntegrity` gate [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-types.ts:390-396] read by the reducer [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-reducers/deep-research-reducer.ts:1064-1067], but the only producer sets it to `unknown` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/legacy-compatibility.ts:759-763]. The graph upsert drops the line ref when it builds SOURCE nodes [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/upsert.cjs:394-395].
- **R16.** The dark helpers are `createDeepResearchSealedArtifactStore`, `sealDeepResearchArtifact` and `readDeepResearchArtifact` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-sealed-artifacts/deep-research-sealed-artifacts.ts:97-136], their review twins in `runtime/lib/deep-review-sealed-artifacts/index.ts`, and the shared `SealedArtifactStore.derive`, which computes a reference without writing storage [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/sealed-reference-artifacts/sealed-artifact-store.ts:558-563]. The review pass material already names `iterationDigest` and `deltaDigest` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-sealed-artifacts/deep-review-sealed-artifact-types.ts:106-122]. The merge already marks findings untrusted per lineage and pass [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:1127-1133].
- **R25.** The only per-claim schema is the optional five-field evidence contract, which treats a partial payload as malformed [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/evidence-contract.ts:131-138]. New fields on the state record would be dropped, because the upcast keeps a whitelist of iteration fields [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/legacy-compatibility.ts:488-514].
- **R39.** Every `dispatch-iteration.cjs` handler keeps its child's stdout as `iterations/iteration-NNN.out` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:407-416]. `readTimedToolEvents` parses opencode JSON tool parts and claude stream-json `tool_use` blocks [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs:186-235]. The capability table gives `claude-stream-json` to cli-claude-code, `opencode-json` to cli-opencode, `dsh-json` to cli-deepseek-harness and `text` to cli-codex, cli-cursor, cli-devin, cli-pi and cli-mistral-vibe [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:197-278]. Native dispatch has no log [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:32-34]. Settled logs mask URLs [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1678].
- **R48.** Nothing in the hub names benchmark gold or private data, as the measured block shows.

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `record-iteration-evidence.cjs`, which the research and review workflows run after `post_dispatch_validate` passes and which writes one `evidence/iter-NNN.json` sidecar per iteration.
- Hash each cited excerpt and check its quote at capture, redact and hash web snapshots under a gitignored root, and flag drift at verify, reduce and synthesis (R8).
- Derive a seal over the iteration narrative and delta through the dark sealed-artifact helpers, re-hash the pinned files in verify and re-derive the seal in the fan-out merge (R16).
- Add `oracleKind` to delta finding rows, derive `trustTier` in the runner, raise it to `strong` at read time from 004 rows and rank findings by tier in the registry `evidenceIntegrity.findings` list and synthesis (R25).
- Compare file citations with the reads in a supported executor log and record `unsupported` for every other log format (R39).
- Add an `evidenceUse` declaration to the delta iteration row and warn on it in the dashboard and synthesis (R48).

### Out of Scope
- Wiring the ledger `citationIntegrity` gate. Its producer is the convergence evaluator path, which no live run emits today, so a value there would be read by nothing.
- A hard `verify-iteration.cjs` failure reason for any check here. A failure triggers a redispatch that a landed iteration refuses, and the checks have no field history yet (ADR-002).
- Parsing `dsh-json` or any `text` log. No fixture shows their tool events, so a parser would be guessed (ADR-005).
- The state log digest index. Phase 007 owns R38.
- Verifier identity and second-executor checks. Phase 004 owns R6.
- Supported claims and Non-claims sections and the source-read stream. Phase 006 owns R31 and R50.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs | Create | Capture step: citations, seal, read coverage, trust tier and evidence use into one sidecar, narrative mask before the seal |
| .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs | Modify | Read the sidecar when present and return drift, seal and shape warnings |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs | Modify | Export `readTimedToolEvents` and `isSourceRead`, add `readPathsFromToolEvent` |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs | Modify | Re-derive each lineage seal, add the `evidence_seal_mismatch` untrust reason, compute deferred lineage read coverage, concatenate each lineage's `evidenceIntegrity.findings` and raise review tiers to `strong` from 004 rows in `mergeReviewRegistries` |
| .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs | Modify | Registry `evidenceIntegrity` block with the tier-ordered `findings` list, dashboard warning lines, re-check of the last iteration's sidecar |
| .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs | Modify | Review reducer raises a finding to `strong` from a matching `deep_review.claim_adjudication` row |
| .skilled/commands/deep/assets/deep-research.yaml | Modify | Run the capture step after validation and tell synthesis to rank and flag |
| .skilled/commands/deep/assets/deep-review.yaml | Modify | Run the capture step after validation for the seal |
| .skilled/commands/deep/assets/compiled/deep-research.contract.markdown | Modify | Regenerated by compile-command-contracts.cjs --command deep/research --write |
| .skilled/commands/deep/assets/compiled/deep-review.contract.markdown | Modify | Regenerated by compile-command-contracts.cjs --command deep/review --write |
| .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl | Modify | Document `citations`, `oracleKind`, `evidenceUse` and the snapshot path for the leaf |
| .skilled/skills/system-deep-loop/deep-research/references/state/state-jsonl.md | Modify | Document the new delta fields and the sidecar |
| .skilled/skills/system-deep-loop/deep-research/SKILL.md | Modify | Rule 7 names the quote and the excerpt check |
| .skilled/skills/system-deep-loop/runtime/scripts/README.md | Modify | List the new script |
| .gitignore | Modify | Ignore `specs/**/research/**/source-snapshots/` |
| .skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts | Create | Cover each capture branch |
| .skilled/skills/system-deep-loop/runtime/tests/unit/verify-iteration.vitest.ts | Modify | Sidecar warnings and the no-sidecar path |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-salvage.vitest.ts | Modify | Read-path extraction per supported format |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge-lineage-trust.vitest.ts | Modify | Seal mismatch makes a finding untrusted |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts | Modify | Old rows read as `unspecified`, tier order, contamination warning |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge.vitest.ts | Modify | Tier fields carried through the research merge, and a review merge case that reads `strong` |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts | Modify | A cross-executor confirmed claim_adjudication row raises a finding to `strong` |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-research-default/ | Modify | Hand-edit prompt-pack.md for the T021 template lines, and registry.json or dashboard.md only where the fixture run renders a change, diff reviewed, no GOLDEN_UPDATE run |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0, P1 and P2 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | An iteration with no sidecar and no new delta field verifies, merges and reduces exactly as today, and the runtime vitest suite passes with no new failures against the count T001 records. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | R8. A delta finding row may carry `citations: [{ref, quote}]`. The capture step records `excerptSha256` of each file ref's cited lines and a status of `bound`, `quote_not_found`, `unresolved`, `unbound` or `unverifiable`. A URL ref with a leaf-written snapshot under `{artifact_dir}/source-snapshots/iter-NNN/` is redacted in place and hashed, and the snapshot stays untracked. `verify-iteration.cjs` scans every `evidence/iter-*.json` below the current iteration, recomputes each hash and returns a `citation_drift` warning per mismatch, and the registry and dashboard list every drifted and `quote_not_found` citation. |
| REQ-003 | The prompt pack, `state-jsonl.md`, the deep-research `SKILL.md` rule 7, the scripts README and both workflow assets describe the sidecar, the new fields and the warnings, and the runtime mirrors match the command source. |

### P2 - Optional (complete OR documented deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | R16. The capture step derives a seal over the sha256 of `iterations/iteration-NNN.md` and `deltas/iter-NNN.jsonl` through `createDeepResearchSealedArtifactStore` or `createDeepReviewSealedArtifactStore` and `SealedArtifactStore.derive`. Before it derives the seal, the capture step rewrites `iterations/iteration-NNN.md` in place with `redactSecrets` from `runtime/lib/deep-loop/secret-redaction.cjs` when that module resolves, so `seal.files.narrative` is the sha256 of the masked bytes, and a rerun on an already masked narrative changes no byte. `verify-iteration.cjs` recomputes the sha256 of the narrative and the delta of every sidecar below the current iteration in-process, compares them with the sidecar `seal.files` digests and warns `evidence_seal_mismatch`, and `fanout-merge.cjs`, which already runs under tsx, re-derives the reference and marks findings from a mismatched lineage pass untrusted with the reason `evidence_seal_mismatch:<n>`. Regenerated files stay outside the seal. |
| REQ-005 | R25. A delta finding row may carry `oracleKind` from `execution`, `static_analysis`, `citation`, `external`, `model_judgment`, `benchmark` or `human_review`. The capture step derives `trustTier` capped at `medium` and ignores any tier the leaf writes. At read time the review reducer and the review fan-out merge raise a finding to `strong` when a `deep_review.claim_adjudication` row for its findingId carries `verifierRelation: cross-executor` and `checkStatus: confirmed`. Old rows read as `oracleKind: unspecified` and `trustTier: unrated` without being rewritten, and the registry `evidenceIntegrity.findings` list orders findings strong, medium, weak, unrated. |
| REQ-006 | R39. For `claude-stream-json` and `opencode-json` logs the capture step lists the file citations no tool call read as `unreadCitations`, marks a miss `uncertain` when the pass ran a shell read, and marks URL citations `unchecked`. A fan-out lineage records `readCoverage: {status: "deferred", logFormat}` at capture, and the fan-out merge computes its unread citations after the run from `logs/fanout-lineage.out`. Every other executor kind records `readCoverage: unsupported` with its log format and flags nothing. |
| REQ-007 | R48. The delta iteration row may carry `evidenceUse: {benchmarkGold, privateData, note}`. `verify-iteration.cjs` warns on a malformed value, the registry lists the iterations that declared either flag, and the dashboard and synthesis carry a contamination warning when any did. A missing field reads as not declared. In `research.md` the warning belongs under `## Non-Claims`, which phase 006 adds and places it under. Until 006 lands, the workflow line names no heading. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The choices the work packages depend on are fixed here and argued in `decision-record.md`.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Where runner-computed evidence lives | One tracked sidecar per iteration written by a new capture script. `verify-iteration.cjs` stays a read-only check, and the gateway upcast would drop new state-record fields. |
| ADR-002 | How hard the new checks bite | Warnings only in this phase. A verify failure triggers a redispatch that a landed iteration refuses. |
| ADR-003 | What a citation binds to | A leaf quote checked against the cited lines plus a runner hash of those lines. A hash alone would pin a cite that landed on an import line. |
| ADR-004 | How the seal is computed | `SealedArtifactStore.derive` over file digests, with no blob published. The check needs the digest, not a second copy of the bytes. |
| ADR-005 | Which executor logs R39 reads | Only the two formats `readTimedToolEvents` already parses. The rest report `unsupported`. |
| ADR-006 | Who sets the trust tier and how old rows migrate | The capture step derives the tier from the oracle kind and the log up to `medium`, and readers raise it to `strong` from 004 rows and default old rows at read time. |

### Recommendation classes

Each recommendation is classed by how far its fix has to reach. R8, R16 and R39 are `cross-consumer`: each adds a producer and changes readers that must agree on the same sidecar. R25 is `matrix/evidence`: it adds a field pair whose order is read by the registry and both merges. R48 is `instance-only`: one declaration on the iteration row plus the warnings that read it.

### Same-class producers

`rg -n 'deltas/iter-|iterations/iteration-' .skilled/skills/system-deep-loop/runtime/scripts` returns `verify-iteration.cjs`, which reads the delta and iteration paths, and `fanout-run.cjs`, which lists the iteration files and names them in two comments. No script there writes the two sealed files: the leaf writes `iterations/iteration-NNN.md` and `deltas/iter-NNN.jsonl`, `dispatch-iteration.cjs` keeps the child stdout as `iterations/iteration-NNN.out`, and the capture step only reads the leaf's files to hash them. The seal therefore pins the leaf's bytes rather than a runner copy.
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A finding whose citation points at an import line instead of its quoted text gets `quote_not_found` and appears in the dashboard.
- **SC-002**: Editing an earlier accepted iteration file makes the verify of the following iteration warn `evidence_seal_mismatch` and makes the fan-out merge mark its findings untrusted.
- **SC-003**: A finding that declares `execution` with no shell call in its log reads `weak`, and one whose leaf wrote `trustTier: strong` still reads the runner's tier.
- **SC-004**: A claude or opencode pass that cites a file it never read lists that file under `unreadCitations`, and a codex pass records `unsupported`.
- **SC-005**: An iteration that declares `benchmarkGold: true` produces a dashboard warning line.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 004 verifier identity fields | This phase starts once 004 is built. The rows they live on are written only after every capture step, so capture alone never reads `strong` | Capture caps the tier at `medium`, and the review reducer and the review fan-out merge raise it to `strong` at read time from a matching claim_adjudication row |
| Dependency | 009 `secret-redaction.cjs` | 009 builds after this phase, so until it lands snapshots keep only today's identity redaction and narratives stay unmasked | Call `redactSecrets` when the module exists. Snapshots fall back to `redactProviderText` and narratives to no mask |
| Dependency | 008 edits to `fanout-merge.cjs` | Two phases edit one file | 008 starts after 004 and 005, so this phase lands first and 008 rebases onto it. Rerun both merge suites |
| Risk | A quote check is literal and fails a paraphrase | False `quote_not_found` entries | Collapse whitespace before matching, warn only and tell the leaf to quote verbatim |
| Risk | Snapshots hold secrets | A credential reaches disk | Redact the snapshot and rewrite it in place before hashing, keep the root gitignored and track only the hash |
| Risk | A rotated or truncated log hides real reads | False unread flags | Mark a pass with a shell read or an untimed log `uncertain` and never fail on it |
| Risk | Anyone who can write the files can recompute the seal | The seal is not a signature | Say so in `state-jsonl.md` and keep the merge check as tamper evidence only |
| Risk | The leaf self-reports `oracleKind` and `evidenceUse` | A wrong label | The runner derives the tier and the docs call both fields declarations |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The capture step reads only the iteration's own files, its cited lines and its own log, and spawns one tsx child for the seal.
- **NFR-P02**: A snapshot is truncated at 256 KB before hashing so one page cannot stall the step.

### Security
- **NFR-S01**: No snapshot or raw log text enters a tracked file. The sidecar holds hashes, refs, statuses and paths only.
- **NFR-S02**: Every new field the leaf writes is read as data and never executed or interpolated into a command.

### Reliability
- **NFR-R01**: A missing sidecar, a malformed sidecar and a missing log each produce a warning or an `unsupported` status, never a crash or a new verify failure.
- **NFR-R02**: The capture step is idempotent for one iteration: rerunning it on unchanged files writes the same sidecar bytes.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an iteration with no finding rows writes a sidecar with empty `citations` and `findings` arrays and its seal.
- Maximum input: a citation range longer than 200 lines is hashed but its quote search stops at the range, and a snapshot over 256 KB is truncated before hashing.
- Failure path: a cited file that no longer exists records `unresolved`, a sidecar that fails to parse returns an `evidence_sidecar_malformed` warning and a capture run that throws exits 2 and leaves verify untouched.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | One new script, five modified scripts, two workflow assets, docs and seven test files |
| Risk | 10/25 | Two shared scripts other phases also edit, and a new field set on leaf rows |
| Research | 8/20 | Every target file and both executor log parsers were read before authoring |
| **Total** | **30/70** | Level 2 |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocks planning. The choices are fixed in `## Rule Decisions` above and argued in `decision-record.md`.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, section 11 rows R8, R16, R25, R39 and R48
- Plain-language findings: ../../009-omega-study/research/findings-plain-language.md
- Verifier: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs
- Fan-out merge: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs
