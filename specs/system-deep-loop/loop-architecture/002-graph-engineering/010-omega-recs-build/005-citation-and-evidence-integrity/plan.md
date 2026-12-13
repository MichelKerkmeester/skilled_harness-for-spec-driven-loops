---
title: "Implementation Plan: Citation and Evidence Integrity"
description: "Add one capture script that writes a runner-computed evidence sidecar per accepted research or review iteration, then teach verify, the fan-out merge and the research reducer to read it. Each recommendation lands as its own work package with its own tests."
trigger_phrases:
  - "citation and evidence integrity plan"
  - "record iteration evidence plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Citation and Evidence Integrity

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts, TypeScript libraries loaded through a tsx child |
| **Framework** | The system-deep-loop runtime (`.skilled/skills/system-deep-loop/runtime/`) |
| **Storage** | Files in the packet artifact directory: delta JSONL, one JSON sidecar per iteration, gitignored snapshots |
| **Testing** | vitest 4 through `npm test` in the runtime folder |

### Overview
A new script, `record-iteration-evidence.cjs`, runs right after `post_dispatch_validate` passes and writes `evidence/iter-NNN.json` with the citation bindings, the seal, the read coverage, the per-finding trust tier and the evidence-use declaration. `verify-iteration.cjs`, `fanout-merge.cjs` and the research `reduce-state.cjs` read that sidecar and report warnings, untrusted findings and dashboard lines. Each recommendation is proven by a vitest case for its happy path and at least one failure path, and the whole runtime suite reruns after every work package.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `ls .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest` prints the path in the worktree, so the suites can run.
- [ ] T001 records the runtime suite totals before the first edit.
- [ ] The notes of phases 004, 008 and 009 are read, and the shared names in `spec.md` Phase Context still match them.

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cd .skilled/skills/system-deep-loop/runtime && npm test` prints no failure beyond the T001 baseline and a test count at or above it.
- [ ] `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck` exits 0.
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Post-validate capture sidecar.

### Key Components
- **`runtime/scripts/record-iteration-evidence.cjs`** (new): `--loop-type research|review --artifact-dir <dir> --iteration <N> [--json]`, the same flag set as `verify-iteration.cjs`. Functions `bindCitations`, `maskNarrative`, `deriveEvidenceSeal`, `readCoverage`, `deriveTrustTiers`, `readEvidenceUse` and `writeSidecar`. `maskNarrative` rewrites the narrative with `redactSecrets` before `deriveEvidenceSeal` runs, takes the redactor through an options argument and does nothing when `secret-redaction.cjs` does not resolve. The seal part re-executes under tsx with the pattern of `verify-authority.cjs` lines 13 to 23. Without it, R8, R16 and R39 have no writer, because `verify-iteration.cjs` writes nothing.
- **`runtime/scripts/verify-iteration.cjs`**: a new `checkEvidenceSidecar(loopType, artifactDir, iteration)` called after the executor check in `verify`. It scans every `evidence/iter-*.json` below the current iteration, because the current iteration's sidecar is written only after verify passes. It recomputes the excerpt hashes and the sha256 of the narrative and the delta in-process and compares them with the sidecar digests and `seal.files`. It loads no TypeScript, returns warnings only and is skipped when no sidecar exists.
- **`runtime/scripts/fanout-salvage.cjs`**: exports `readTimedToolEvents` and `isSourceRead` and adds `readPathsFromToolEvent(event)`.
- **`runtime/scripts/fanout-merge.cjs`**: `readLineageTrust` also reads each lineage sidecar, re-derives its seal with `SealedArtifactStore.derive` and compares it with `sameReference`, because the merge already re-runs itself under tsx. `findingUntrustReason` returns `evidence_seal_mismatch:<n>` for a pass whose seal no longer derives. For a sidecar with `readCoverage.status: deferred`, `readLineageTrust` computes the lineage's unread citations from `logs/fanout-lineage.out`, using `readLineageCommits` windows over `readTimedToolEvents`, and reports them in the merged output. `mergeResearchRegistries` concatenates each lineage's `evidenceIntegrity.findings` after the flatten, tagged with the lineage label. `mergeReviewRegistries` concatenates each review lineage's sidecar findings the same way and raises a finding to `strong` from a matching `deep_review.claim_adjudication` row in that lineage's `deep-review-state.jsonl`. Research lineages carry no such row, so a research finding never reads `strong`.
- **`deep-research/scripts/reduce-state.cjs`**: `buildRegistry` adds an `evidenceIntegrity` block whose `findings` list is built from every `evidence/iter-NNN.json` as `{findingId, iteration, oracleKind, trustTier}` and ordered by tier, leaves `keyFindings` as today, re-checks the last iteration's sidecar and `renderDashboard` prints the warning lines.
- **`runtime/scripts/reduce-state.cjs`** (review reducer): reads the `deep_review.claim_adjudication` rows it already parses and raises a sidecar finding to `strong` when a row for its findingId carries `verifierRelation: cross-executor` and `checkStatus: confirmed`.

### Data Flow
The leaf writes the narrative, the delta and, for web sources, a snapshot. `post_dispatch_validate` runs `verify-iteration.cjs`. On exit 0 the workflow runs the capture script, which first masks the narrative with `redactSecrets` and then reads the delta finding rows, the cited files, the snapshot, the executor log of a single run (`iterations/iteration-NNN.out`) and the config, then writes the sidecar. A fan-out lineage's log is written only after its subprocess returns, so its read coverage is recorded as deferred and the fan-out merge computes it. The verify of each later iteration re-checks every earlier sidecar. The last iteration is re-checked only by the reducer (research) and the fan-out merge. The fan-out merge and the reducer read the sidecar and the files it pins and report what changed. The synthesis step reads the registry block.

### Sidecar shape
```json
{"sidecarVersion":1,"iteration":3,"loopType":"research",
 "seal":{"binding":{},"files":{"narrative":"<sha256>","delta":"<sha256>"}},
 "citations":[{"findingId":"f-iter003-001","ref":"path:12-14","excerptSha256":"<sha256>","status":"bound"}],
 "readCoverage":{"status":"supported","logFormat":"claude-stream-json","unreadCitations":[],"uncertain":false},
 "findings":[{"findingId":"f-iter003-001","oracleKind":"citation","trustTier":"weak"}],
 "evidenceUse":{"benchmarkGold":false,"privateData":false}}
```
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `verify-iteration.cjs` | Post-dispatch shape gate, read-only | update: sidecar warnings, no new reason | `npx vitest run --no-coverage tests/unit/verify-iteration.vitest.ts` |
| `fanout-salvage.cjs` | Log parser for cost and pass evidence | update: export two helpers, add one | `npx vitest run --no-coverage tests/unit/fanout-salvage.vitest.ts tests/unit/fanout-pass-evidence.vitest.ts` |
| `fanout-merge.cjs` | Cross-lineage merge and untrust labels | update: seal reason and tier fields | `npx vitest run --no-coverage tests/unit/fanout-merge-lineage-trust.vitest.ts tests/unit/fanout-merge.vitest.ts` |
| `deep-research/scripts/reduce-state.cjs` | Registry, strategy and dashboard reducer | update: `evidenceIntegrity` block | `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` |
| `runtime/scripts/reduce-state.cjs` | Review reducer, already reads claim_adjudication rows | update: read-time `strong` tier | `npx vitest run --no-coverage tests/unit/deep-review-state-reducer.vitest.ts` |
| Sealed-artifact libraries | Dark helpers with their own tests | unchanged, now called | `npx vitest run --no-coverage tests/unit/deep-research-sealed-artifacts.vitest.ts tests/unit/deep-review-sealed-artifacts.vitest.ts` |
| `legacy-compatibility.ts` upcast | Ledger projection of iteration rows | not a consumer: new fields stay on delta rows | `rg -n 'oracleKind|evidenceUse' .skilled/skills/system-deep-loop/runtime/lib` prints nothing |
| `check-ledger-stem-producers.cjs` | Producer surface for ledger stems | not a consumer: the sidecar emits no stem | `node .skilled/skills/system-deep-loop/runtime/scripts/check-ledger-stem-producers.cjs` exits 0 |
| `check-source-tags.sh` | Packet doc citation resolution | unchanged | Not part of this phase |

Required inventories:
- Same-class producers: `rg -n 'deltas/iter-|iterations/iteration-' .skilled/skills/system-deep-loop/runtime/scripts` lists every reader of the files the seal pins.
- Consumers of changed symbols: `rg -n 'readTimedToolEvents|isSourceRead|mergeResearchRegistries|mergeReviewRegistries|readLineageTrust|findingUntrustReason' .skilled --glob '*.cjs' --glob '*.ts' --glob '*.md'`.
- Matrix axes: loop type (research, review) by executor log format (claude-stream-json, opencode-json, dsh-json, text, none) by sidecar state (absent, valid, malformed, drifted). 2 by 5 by 4 rows, of which the tests cover each format once and each sidecar state once per loop type.
- Algorithm invariant: a quote matches only inside the cited range after whitespace collapse, and a read path matches a citation only after both are made repo-relative and normalized. Adversarial cases: a `../` ref, an absolute ref outside the repo, a ref with a line past the end and a quote that sits one line outside the range.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Order of work:
1. Setup: confirm the runtime dependencies are installed in the worktree, record the suite baseline and reread the sibling notes.
2. WP1 (REQ-001, REQ-002): the capture script skeleton, the sidecar writer and R8 citations, with the verify warning.
3. WP2 (REQ-004): the seal in the capture script, the verify re-derive and the merge untrust reason.
4. WP3 (REQ-006): the salvage exports, the read-path helper and read coverage.
5. WP4 (REQ-005): `oracleKind`, the tier rule, the registry `evidenceIntegrity.findings` list, the merge concatenation and the read-time `strong` raise. It follows WP3 because the tier reads the log.
6. WP5 (REQ-007): `evidenceUse` and its warnings.
7. WP6 (REQ-003): docs, prompt pack, workflow steps, `.gitignore` and the mirror check.
8. Verification: the whole suite, typecheck, the mirror check and strict validation.

Code comments state the durable reason for a rule and carry no task ids, finding ids or spec paths.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `record-iteration-evidence.cjs` branches: bound, `quote_not_found` on an import line, `unresolved`, `unbound`, web snapshot redaction and hash, seal derive, read coverage per format, tier derivation, leaf tier ignored, `evidenceUse` copy | vitest, new `tests/unit/record-iteration-evidence.vitest.ts` |
| Unit | Verify sidecar warnings, merge seal reason and deferred read coverage, reducer defaults, tier order and the read-time `strong` raise, salvage read paths | vitest, the six existing files named in `spec.md` |
| Integration | One fixture artifact dir with two iterations runs capture, then verify, then reduce, with one file edited between | vitest, inside the new test file |
| Manual | None. Every path runs from a fixture. | - |

Exact commands, from the worktree root:
- New and touched files: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts tests/unit/verify-iteration.vitest.ts tests/unit/fanout-salvage.vitest.ts tests/unit/fanout-pass-evidence.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts tests/unit/fanout-merge.vitest.ts tests/unit/deep-research-reduce-state.vitest.ts tests/unit/deep-review-state-reducer.vitest.ts tests/unit/deep-research-sealed-artifacts.vitest.ts tests/unit/deep-review-sealed-artifacts.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts`
- Whole suite: `cd .skilled/skills/system-deep-loop/runtime && npm test`
- Types: `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck`
- Mirrors: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check`
- Producer surface: `node .skilled/skills/system-deep-loop/runtime/scripts/check-ledger-stem-producers.cjs`

No test asserts a framework behavior or mirrors the implementation. Each new case fails for one reason no current test catches.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Build order in the parent spec (`../spec.md`) | Internal | Yellow | This phase starts once 004 is built. 006 and 008 start after 004 and 005, 007 after 003, 005 and 006, 009 after 004, 005, 007 and 008, and 012 after every other phase |
| 004-review-second-opinion verifier identity fields | Internal | Yellow | No finding reads `strong`. Capture caps at `medium` and readers raise the tier only from claim_adjudication rows. |
| 009-executor-guards-and-secrets `redactSecrets` | Internal | Yellow | 009 builds after this phase. Snapshots use `redactProviderText` and narratives stay unmasked until it lands |
| 008-fanout-merge-and-pool edits to `fanout-merge.cjs` | Internal | Yellow | This phase lands first on `fanout-merge.cjs`. 008 rebases its cluster and severity edits onto it and reads the seal untrust reason from `untrustByLineage` |
| Runtime `node_modules` in the worktree | Internal | Green | No suite can run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: the runtime suite fails beyond the T001 baseline, or a live research run stops at the capture step.
- **Procedure**: remove the capture step from both workflow assets. The `.opencode` command link picks that up with no copy. This leaves verify, merge and reduce on their no-sidecar path. If a script change itself is wrong, revert that work package's commit. Sidecars already written stay as inert files, because every reader treats a missing or ignored sidecar as today's behavior.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 ──► WP2 ──► WP3 ──► WP4 ──► WP5 ──► WP6 ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Installed runtime dependencies | Every work package |
| WP1 citations and sidecar | Setup | WP2 to WP5, which add fields to the same sidecar |
| WP2 seal | WP1 | Verification of the merge |
| WP3 read coverage | WP1 | WP4, whose tier rule reads the log |
| WP4 trust tier | WP3, and 004 for `strong` | Verification |
| WP5 evidence use | WP1 | Verification |
| WP6 docs and workflow | WP1 to WP5 | Verification |
| Verification | WP6 | Close |
<!-- /ANCHOR:phase-deps -->

---
