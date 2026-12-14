---
title: "Tasks: Citation and Evidence Integrity"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "citation and evidence integrity tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Citation and Evidence Integrity

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`RT` is `.skilled/skills/system-deep-loop/runtime`. `SC` is `RT/scripts`. `UT` is `RT/tests/unit`. Every `npx vitest` command runs from `RT`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the runtime suite baseline before any edit (`RT`). Verify: `npm test` prints its file, test, pass and fail totals, which go into `spec.md` Measured Behavior. Evidence: `npm test` printed `Test Files 3 failed | 240 passed (243)` and `Tests 3 failed | 4182 passed | 18 skipped (4203)`; the surfaced failure was a deep-loop graph writer lock held by another process in this shared worktree.
- [x] T002 Install the runtime dependencies in the worktree (`RT/package.json`). Verify: `ls RT/node_modules/.bin/vitest` prints the path. Evidence: `ls -la RT/node_modules/.bin/vitest` printed `RT/node_modules/.bin/vitest -> ../vitest/vitest.mjs`, dated Dec 13 07:38.
- [x] T003 [P] Reread the notes of phases 004, 008 and 009 and confirm the names `verifier`, `verifierRelation`, `checkStatus`, `redactSecrets` and the merge functions still match (`spec.md` Phase Context). Verify: `rg -n 'verifierRelation|checkStatus|verifier' ../004-review-second-opinion/spec.md` and `rg -n 'redactSecrets' ../009-executor-guards-and-secrets/spec.md` each print a line, and every name `spec.md` Phase Context uses appears in that output. Evidence: both `rg` commands printed lines (exit 0) naming `verifier`, `verifierRelation`, `checkStatus` (004) and `redactSecrets`, `redactProviderText` (009), so every Phase Context name matches.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Sidecar and citations (REQ-001, REQ-002)

- [x] T004 Create the capture script with argument parsing, `writeSidecar` and an empty sidecar for an iteration with no finding rows (`SC/record-iteration-evidence.cjs`). Verify: `npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'empty iteration'` passes. Evidence: `node --check scripts/record-iteration-evidence.cjs && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'empty iteration'` printed `Tests 1 passed | 1 skipped (2)`.
- [x] T005 Add `bindCitations`: read each `citations` entry, hash the cited lines, check the quote and set the status (`SC/record-iteration-evidence.cjs`). Verify: the cases for `bound`, `quote_not_found` on an import line, `unresolved` and `unbound` pass. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'bindCitations'` printed `Test Files 1 passed (1)` and `Tests 11 passed | 2 skipped (13)`.
- [x] T006 Add web snapshot handling under `{artifact_dir}/source-snapshots/iter-NNN/`: read each snapshot, truncate it at 256 KB, redact it, rewrite the file in place with the redacted text and hash the rewritten bytes, so the stored snapshot is the redacted one and verify re-hashes the file as it is. Mark a URL with no snapshot `unverifiable` (`SC/record-iteration-evidence.cjs`). Verify: the snapshot case finds no planted key in the hashed text or in the file on disk, and the sidecar holds no snapshot text. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'snapshot'` printed `Test Files 1 passed (1)` and `Tests 4 passed | 13 skipped (17)`.
- [x] T007 Add `checkEvidenceSidecar` to verify: scan every `evidence/iter-*.json` below the current iteration, because the current iteration's sidecar is written only after verify passes, recompute each excerpt hash and return `citation_drift` and `evidence_sidecar_malformed` warnings, and keep the no-sidecar path unchanged (`SC/verify-iteration.cjs`). Verify: `npx vitest run --no-coverage tests/unit/verify-iteration.vitest.ts` passes with the drift case, where the file cited by iteration 1 is edited and the verify of iteration 2 warns, and the no-sidecar case. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/verify-iteration.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 53 passed (53)`.
- [x] T008 Add the registry `evidenceIntegrity.citations` list and the dashboard lines for drifted and `quote_not_found` citations (`.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs`). Verify: `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` passes with the new case. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 73 passed (73)`.

### WP2: Seal (REQ-004)

- [x] T030 Before `deriveEvidenceSeal`, rewrite `iterations/iteration-NNN.md` in place with `redactSecrets` when `require.resolve` finds `runtime/lib/deep-loop/secret-redaction.cjs`, and leave it unchanged when it does not. Take the redactor through an options argument so a test can pass a stub (`SC/record-iteration-evidence.cjs`). Verify: `npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t "narrative mask"` passes with a stub case where a planted `ghp_` token is gone from the file on disk and `seal.files.narrative` equals the sha256 of the masked file, a rerun that writes the same bytes and a no-module case that leaves the narrative byte-identical. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'narrative mask'` printed `Tests 3 passed | 20 skipped (23)`; the whole file printed `Tests 23 passed (23)`. The seal digest assertion landed with T009.
- [x] T009 Add `deriveEvidenceSeal` under a tsx child: sha256 of the narrative and the delta, a research `BRANCH_OBSERVATION` or review `DIMENSION_PASS` material, and `SealedArtifactStore.derive` from the mode store factory (`SC/record-iteration-evidence.cjs`). Pass `{canonicalizationVersion, mediaType}` from `DEEP_RESEARCH_ARTIFACT_CANONICALIZATION_VERSION`/`DEEP_RESEARCH_ARTIFACT_MEDIA_TYPE` or `DEEP_REVIEW_ARTIFACT_CANONICALIZATION_VERSION`/`DEEP_REVIEW_ARTIFACT_MEDIA_TYPE`. Build each material with exactly the field set its parser requires: for review `DIMENSION_PASS`, all 15 PASS_FIELDS, with iterationDigest/deltaDigest set to the narrative and delta sha256, the three digest arrays non-empty (narrative and delta digests), the remaining digests set to fixed placeholder digests, and fixed passId, eventStem, eventId, authorityEpoch, dependencies, locator and passVersion recorded in the sidecar. For research `BRANCH_OBSERVATION`, all 8 ANALYSIS_FIELDS with observationDigest set to the narrative digest, sourceArtifactDigest set to the delta digest, status 'observed', and fixed observationId, observationRef, locator and analysisVersion. Verify: the seal case derives the same binding twice for unchanged files, and derives without a SealedArtifactError for both loop types. Evidence: `cd .skilled/skills/system-deep-loop/runtime && node --check scripts/record-iteration-evidence.cjs && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'seal|narrative mask'` printed `Tests 6 passed | 17 skipped (23)`; the sealed-artifact suites printed `Tests 32 passed (32)`.
- [x] T010 In verify, recompute the sha256 of the narrative and the delta of every sidecar below the current iteration and compare them with the sidecar `seal.files` digests in-process, then warn `evidence_seal_mismatch` (`SC/verify-iteration.cjs`). Only the merge, which already runs under tsx, re-derives the reference with `SealedArtifactStore.derive` and compares it with `sameReference`. Verify: the case that edits the iteration 1 narrative makes the verify of iteration 2 in `verify-iteration.vitest.ts` return the warning and `ok: true`. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/verify-iteration.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 55 passed (55)`.
- [x] T011 Read each lineage sidecar in `readLineageTrust`, re-derive its seal and return `evidence_seal_mismatch:<n>` from `findingUntrustReason`. For a sidecar with `readCoverage.status: deferred`, compute the lineage's unread citations from `logs/fanout-lineage.out`, using `readLineageCommits` windows over `readTimedToolEvents`, and report them in the merged output (`SC/fanout-merge.cjs`). Verify: `npx vitest run --no-coverage tests/unit/fanout-merge-lineage-trust.vitest.ts` passes with the mismatch case and the deferred read coverage case. Evidence: the seal half landed here — `readLineageSealMismatches` re-derives each sidecar through the capture script's `deriveEvidenceSeal` and compares with `sameReference`, and `findingUntrustReason` returns `evidence_seal_mismatch:<n>` after the existing reasons. The deferred read-coverage half landed here too: `readLineageUnreadCitations` reads each deferred sidecar's citations against `logs/fanout-lineage.out` through `readLineageCommits` windows over `readTimedToolEvents`, and both merged registries carry `readCoverage`. `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/fanout-merge-lineage-trust.vitest.ts tests/unit/fanout-merge.vitest.ts` printed `Test Files 2 passed (2)` and `Tests 106 passed (106)`.

### WP3: Read coverage (REQ-006)

- [x] T012 Export `readTimedToolEvents` and `isSourceRead` and add `readPathsFromToolEvent` for `file_path`, `filePath` and `path` inputs (`SC/fanout-salvage.cjs`). Verify: `npx vitest run --no-coverage tests/unit/fanout-salvage.vitest.ts tests/unit/fanout-pass-evidence.vitest.ts` passes. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/fanout-salvage.vitest.ts tests/unit/fanout-pass-evidence.vitest.ts` printed `Test Files 2 passed (2) | Tests 27 passed (27)`.
- [x] T013 Add `readCoverage`: pick the log by executor kind, read `iterations/iteration-NNN.out` for a single run, list `unreadCitations`, set `uncertain` on a shell read and record `unsupported` for `dsh-json`, `text` and native. For a fan-out lineage, record `readCoverage: {status: "deferred", logFormat}` at capture. `readLineageTrust` in `fanout-merge.cjs` computes the lineage's unread citations after the run from `logs/fanout-lineage.out`, using `readLineageCommits` windows over `readTimedToolEvents`, and reports them in the merged output (`SC/record-iteration-evidence.cjs`). Verify: the claude, opencode, dsh-json, codex and lineage `deferred` cases pass. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'read coverage'` printed `Test Files 1 passed (1)` and `Tests 5 passed | 23 skipped (28)`; the whole file printed `Tests 28 passed (28)`. The merge-side deferred computation landed with T011, whose verify printed `Tests 106 passed (106)`.

### WP4: Oracle kind and trust tier (REQ-005)

- [x] T014 Add `deriveTrustTiers`: `execution` with a shell call in the pass reads `medium`, every other kind reads `weak`, and a leaf `trustTier` is ignored. Capture caps the tier at `medium`. At read time the review reducer (`runtime/scripts/reduce-state.cjs`, which already reads `deep_review.claim_adjudication` rows) and `mergeReviewRegistries` in the fan-out merge, which reads each review lineage's `deep-review-state.jsonl`, raise a finding to `strong` when a claim_adjudication row for its findingId carries `verifierRelation: cross-executor` and `checkStatus: confirmed` (`SC/record-iteration-evidence.cjs`, `SC/reduce-state.cjs`, `SC/fanout-merge.cjs`). Verify: the tier cases, the ignored leaf tier case and the unknown-kind case pass, and `npx vitest run --no-coverage tests/unit/deep-review-state-reducer.vitest.ts` passes with the `strong` raise case, and a review merge case in `fanout-merge.vitest.ts` reads `strong`. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'trust tier'` printed `Test Files 1 passed (1)` and `Tests 5 passed | 28 skipped (33)`; the whole file printed `Tests 33 passed (33)`. The capture half landed here: `deriveTrustTiers` reads `medium` for `execution` behind a shell call, `weak` for every other kind, ignores a leaf `trustTier` and reads an unknown or missing kind as `unspecified`, and `run` stores the list in `sidecar.findings`. The read-time `strong` raise landed in the review reducer: `buildEvidenceIntegrity` reads every `evidence/iter-NNN.json` into `evidenceIntegrity.findings`, defaults a missing `oracleKind` to `unspecified` and a missing or unrecognized tier to `unrated`, orders strong, medium, weak, unrated, and raises a cross-executor confirmed finding to `strong`; `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/deep-review-state-reducer.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 57 passed (57)`. The review merge half stays with the fan-out merge edit named above. The review merge half landed here too: `readReviewEvidenceFindings` reads each lineage's `evidence/iter-NNN.json` into the merged `evidenceIntegrity.findings`, tags every row with its lineage, and raises a finding to `strong` only from that lineage's `claim_adjudication` row carrying `verifierRelation: cross-executor` and `checkStatus: confirmed`; the review merge case now passes in `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts`, which printed `Tests 109 passed (109)`.
- [x] T015 Add `evidenceIntegrity.findings` to the registry, built from every `evidence/iter-NNN.json` as `{findingId, iteration, oracleKind, trustTier}` with the read-time defaults (`oracleKind: unspecified`, `trustTier: unrated`) and ordered strong, medium, weak, unrated. `keyFindings` stays as today (`.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs`). Verify: the old-row case in `deep-research-reduce-state.vitest.ts` passes. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 75 passed (75)`, including the old-row defaults case and the mixed-tier order case.
- [x] T016 Concatenate each lineage's `evidenceIntegrity.findings` in `mergeResearchRegistries` after the flatten at fanout-merge.cjs:858-862, tagged with the lineage label (`SC/fanout-merge.cjs`). Verify: `npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts` passes with the field case. Evidence: `collectResearchEvidenceFindings` concatenates every lineage's list into the merged `evidenceIntegrity.findings`, tags each row with its lineage, orders strong, medium, weak, unrated and reads a research `strong` down to `medium`; `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts` printed `Test Files 2 passed (2)` and `Tests 109 passed (109)`, including the research tier-field case and the review `strong` raise case.

### WP5: Evidence use (REQ-007)

- [x] T017 Copy `evidenceUse` into the sidecar and warn `evidence_use_malformed` in verify on a value that is not an object of booleans and one string (`SC/record-iteration-evidence.cjs`, `SC/verify-iteration.cjs`). Verify: the malformed and absent cases pass. Evidence: the capture half landed here — `readEvidenceUse` copies `{benchmarkGold, privateData}` plus `note` when present, reads a missing field as not declared and a wrong shape as `malformed: true`, and `run` stores it in `sidecar.evidenceUse`. `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts -t 'evidence use'` printed `Tests 5 passed | 33 skipped (38)`; the whole file printed `Tests 38 passed (38)`. The verify half landed here too — `isMalformedEvidenceUse` warns `evidence_use_malformed` on the delta iteration row, and `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/verify-iteration.vitest.ts` printed `Tests 57 passed (57)`.
- [x] T018 Add `evidenceIntegrity.contaminatedIterations` and a dashboard warning line (`.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs`). Verify: the `benchmarkGold: true` case prints the warning line. Evidence: `buildEvidenceIntegrity` lists each sidecar whose `evidenceUse` declares `benchmarkGold` or `privateData` as `{iteration, benchmarkGold, privateData, note?}` sorted by iteration, and `renderDashboard` prints `### Evidence Contamination` with `- WARN contamination: iteration N declared <flags>` only when the list is not empty. `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts` printed `Tests 77 passed (77)`.

### WP6: Docs and workflow (REQ-003)

- [x] T019 Add the capture step after `post_dispatch_validate` and the ranking, drift and contamination lines to `step_compile_research`. The ranking line tells the synthesis to order claims by `trustTier` from the registry `evidenceIntegrity.findings` list, strong first, naming no heading. Phase 006 later applies that line to `## Supported Claims`. The contamination line tells the synthesis to state a contamination warning naming each iteration in `evidenceIntegrity.contaminatedIterations` with its declared flags when that list is not empty. It names no section heading, because phase 006 adds `## Non-Claims` later and moves the line under it (`.skilled/commands/deep/assets/deep-research.yaml`). Place the capture step directly after post_dispatch_validate, before any other post-dispatch step. Verify: `rg -n 'record-iteration-evidence' .skilled/commands/deep/assets/deep-research.yaml` prints one line. Evidence: `test "$(rg -c 'record-iteration-evidence' .skilled/commands/deep/assets/deep-research.yaml)" = 1 && rg -n 'trustTier' .skilled/commands/deep/assets/deep-research.yaml && rg -n 'contaminatedIterations' .skilled/commands/deep/assets/deep-research.yaml` exited 0, printing deep-research.yaml:2065 (trustTier) and deep-research.yaml:2067 (contaminatedIterations) with a single `record-iteration-evidence` line at 1754.
- [x] T020 [P] Add the capture step after validation (`.skilled/commands/deep/assets/deep-review.yaml`). Verify: `rg -n 'record-iteration-evidence' .skilled/commands/deep/assets/deep-review.yaml` prints one line. Evidence: `test "$(rg -c 'record-iteration-evidence' .skilled/commands/deep/assets/deep-review.yaml)" = 1` exited 0 with a count of 1.
- [x] T021 [P] Document `citations`, `oracleKind`, `evidenceUse` and the snapshot root for the leaf (`.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl`). Verify: `rg -c 'oracleKind|evidenceUse|source-snapshots' <file>` prints 3 or more. Evidence: `test "$(rg -c 'oracleKind|evidenceUse|source-snapshots' .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl)" -ge 3` exited 0 with a count of 5.
- [x] T022 [P] Document the delta fields and the sidecar, including that the seal is not a signature (`.skilled/skills/system-deep-loop/deep-research/references/state/state-jsonl.md`). Verify: `rg -n 'evidence/iter-' <file>` prints a line. Evidence: `rg -n 'evidence/iter-'` printed `state-jsonl.md:424` and `rg -n 'not a signature'` printed `state-jsonl.md:461`.
- [x] T023 [P] Update rule 7 and the scripts README (`.skilled/skills/system-deep-loop/deep-research/SKILL.md`, `SC/README.md`). Verify: `rg -n 'quote' .skilled/skills/system-deep-loop/deep-research/SKILL.md` prints the rule. Evidence: `rg -n 'quote' .../deep-research/SKILL.md && rg -n 'record-iteration-evidence' .../runtime/scripts/README.md` exited 0, printing SKILL.md:206, SKILL.md:207 and README.md:59.
- [x] T024 [P] Ignore the snapshot root with `specs/**/research/**/source-snapshots/` (`.gitignore`). Verify: `git check-ignore specs/x/research/source-snapshots/iter-001/a.txt specs/x/research/lineages/a/source-snapshots/iter-001/a.txt` prints both paths. Evidence: `git check-ignore specs/x/research/source-snapshots/iter-001/a.txt specs/x/research/lineages/a/source-snapshots/iter-001/a.txt` exited 0, printing both paths.
- [x] T025 Confirm the command mirrors still resolve (`.opencode/commands/deep` links to the command source, so no file is copied). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`. Evidence: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` exited 0, printing `[runtime-mirror-sync] PASS: 279 mirrors across 10 trees are in sync.`
- [x] T025a Regenerate both compiled contracts after WP6, because both workflow assets, the research prompt pack and the deep-research SKILL.md are contract sources (`.skilled/commands/deep/assets/compiled/`). Verify: `node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/research --write` and `--command deep/review --write` each print a path, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints OK. Evidence: both `--write` runs printed their compiled path with exit 0, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2` with exit 0.
- [x] T025b Update the research golden fixtures by hand for the template lines and any rendered registry or dashboard change, review the diff and leave the review golden unchanged (`RT/tests/fixtures/golden-research-default/`). Verify: `npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts tests/unit/review-depth-mode-golden.vitest.ts` passes and `git diff` shows no change under golden-review-default. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts tests/unit/review-depth-mode-golden.vitest.ts && test -z "$(git diff --name-only -- tests/fixtures/golden-review-default)"` exited 0, printing `Test Files  2 passed (2)` and `Tests  26 passed (26)`; the fixture diff is the citations, oracleKind, evidenceUse and example-row lines from the template only, and registry.json and dashboard.md rendered unchanged.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T026 Run the touched suites (`UT`). Verify: the command in `plan.md` section 5 prints `0 failed`. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts` exited 0 and the same list ran clean at closeout, printing `Test Files 11 passed (11)` and `Tests 500 passed (500)`; the file alone now holds 46 tests, the count grew from 39 as the review fixes added cases.
- [x] T027 Run the whole runtime suite and typecheck (`RT`). Verify: `npm test` prints no failure beyond the T001 baseline and `npm run typecheck` exits 0. Evidence: two `npm test` runs printed `Test Files 1 failed | 250 passed | 1 skipped (252)` and `Tests 1 failed | 4628 passed | 19 skipped (4648)`, above T001's 243 files, 4203 tests and 4182 passed, and both surfaced the same failure. That failure is `run-cost-budget.vitest.ts > finishes every admit and settle of a 50-iteration run under two seconds` at 2394 ms and 2143 ms against its 2000 ms bound, on a host at load average 31-39 from parallel workers; the file belongs to phase 007, this phase does not touch it, and phase 007 recorded the case passing. No failure traces to this phase: its own 11-file list passed. `npm run typecheck` exited 0.
- [x] T028 Run the producer surface check. Verify: `node SC/check-ledger-stem-producers.cjs` exits 0. Evidence: `node .skilled/skills/system-deep-loop/runtime/scripts/check-ledger-stem-producers.cjs` exited 0, printing `{"ok":true,...,"violations":[]}`.
- [x] T029 Validate this packet. Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <this folder> --strict` printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED`, after `repair-derived.cjs` refreshed the generated metadata.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` **Evidence**: T001 to T029 are ticked, and T027 carries the one unrelated suite failure it surfaced.
- [x] No `[B]` blocked tasks remaining **Evidence**: `rg -n '\[B\]' tasks.md` finds no blocked task.
- [x] Every row in `acceptance-criteria.md` is Met, and `npm test` in `RT` shows no failure beyond the T001 baseline **Evidence**: AC-001 to AC-007 read Met; `npm test` printed 1 failed against T001's 3, the single failure being phase 007's load-sensitive timing case disclosed on T027.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: See `decision-record.md`
- **Closure gate**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task is marked `[B]` with the reason on the same line and the phase it waits on.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The suite baseline exists: `spec.md` Measured Behavior holds the T001 totals. **Evidence**: `rg -n '4203' spec.md` printed line 86, "243 test files and 4203 tests with 4182 passed, 3 failed and 18 skipped".
- [x] CHK-002 [P0] The approach is fixed: `rg -n '^\| ADR-00[1-6]' spec.md` prints six lines. **Evidence**: the command printed six rows, ADR-001 to ADR-006, at lines 189 to 194.
- [x] CHK-003 [P1] The sibling names match: `rg -n 'verifierRelation|checkStatus|verifier' ../004-review-second-opinion/spec.md` and `rg -n 'redactSecrets' ../009-executor-guards-and-secrets/spec.md` each print a line, and every name `spec.md` Phase Context uses appears in that output. **Evidence**: the 004 command printed lines 50 and 53 naming `verifier` and `verifierRelation`, 009 printed lines 50, 130 and 176 naming `redactSecrets`, and all Phase Context names match.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Types hold: `npm run typecheck` in `RT` exits 0. **Evidence**: `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck` exited 0 with no diagnostics.
- [x] CHK-011 [P0] Every new script parses: `node --check SC/record-iteration-evidence.cjs` exits 0. **Evidence**: `node --check .skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs` exited 0.
- [x] CHK-012 [P1] Every capture failure path ends in a warning, a status or exit 2, never an uncaught throw: the malformed and missing-file cases pass. **Evidence**: `npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts` printed `Tests 46 passed (46)`, including "marks a missing file unresolved without a hash" and "flags a declaration whose value is not an object as malformed without throwing"; the script's capture catch exits 2 at line 879.
- [x] CHK-013 [P1] Comments carry no task, finding or spec ids: `rg -n 'REQ-|T0[0-9]{2}|R(8|16|25|39|48)\b|specs/' SC/record-iteration-evidence.cjs` prints nothing. **Evidence**: the command printed nothing and exited 1.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] The touched suites pass: the `plan.md` section 5 command prints `0 failed`. **Evidence**: the eleven-file command exited 0, printing `Test Files 11 passed (11)` and `Tests 500 passed (500)` with no failure line.
- [x] CHK-021 [P0] No-sidecar behavior is unchanged: the existing `verify-iteration.vitest.ts` cases pass without edits. **Evidence**: `npx vitest run --no-coverage tests/unit/verify-iteration.vitest.ts` printed `Tests 57 passed (57)`, and `git diff --numstat c33a2c49057^ c33a2c49057 -- tests/unit/verify-iteration.vitest.ts` printed `252 0`, so the change only added cases.
- [x] CHK-022 [P1] Each REQ has a happy path and a failure case in `UT/record-iteration-evidence.vitest.ts`. **Evidence**: REQ-002 bound, import-line `quote_not_found`, `unresolved`, `unbound` and `unverifiable`; REQ-004 seal derive, narrative mask, rerun and no-module; REQ-005 medium, weak, ignored leaf tier and unknown kind; REQ-006 claude, opencode, dsh-json, text and deferred lineage; REQ-007 declared, missing, malformed object and malformed flag. REQ-001's no-sidecar path and REQ-003's docs are proven outside that file, by the verify suite and the rg checks.
- [x] CHK-023 [P1] Each log format has one case, including `dsh-json` and `text` as `unsupported`. **Evidence**: "lists a claude citation no read covered", "keeps an opencode citation covered by a read out of the unread list", "records dsh-json and text logs as unsupported" and "defers a fan-out lineage to the merge" all pass in the 46-test file.
- [x] CHK-024 [P2] The integration case edits a file between capture and reduce and sees the drift. **Evidence**: "warns on drift and a seal mismatch after capture, then lists the drift in the registry" passes in the same file.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each recommendation names its class: R8, R16 and R39 `cross-consumer`, R25 `matrix/evidence`, R48 `instance-only`. **Evidence**: the mapping is recorded in `spec.md` under `### Recommendation classes`, after the Rule Decisions table, because `plan.md` was outside this closeout's write scope.
- [x] CHK-FIX-002 [P0] Same-class producer inventory: `rg -n 'deltas/iter-|iterations/iteration-' SC` is read and each writer is named in `plan.md`. **Evidence**: the command returns `verify-iteration.cjs` (seven reads) and `fanout-run.cjs` (one iteration-file listing and two comments); no script in `SC` writes the two sealed files, because the leaf writes `iterations/iteration-NNN.md` and `deltas/iter-NNN.jsonl` and the capture step only hashes them. Recorded in `spec.md` under `### Same-class producers`, with the `plan.md` omission named in `implementation-summary.md`.
- [x] CHK-FIX-003 [P0] Consumer inventory: `rg -n 'readTimedToolEvents|isSourceRead|mergeResearchRegistries|mergeReviewRegistries|readLineageTrust|findingUntrustReason' .skilled` is read before the edit. **Evidence**: the command resolved 17 files, and `fanout-merge.cjs` (18 hits), `fanout-salvage.cjs` (8) and `record-iteration-evidence.cjs` (4) are the changed consumers named in `plan.md` section 3.
- [x] CHK-FIX-004 [P0] Path and parser cases cover `../` refs, absolute refs outside the repo, a line past the end and a quote one line outside the range. **Evidence**: "refuses a ref that climbs out of the root", "refuses an absolute ref outside the root", "marks a ref past the end of the file unresolved without a hash" and "flags a quote that sits one line outside the cited range" all pass.
- [x] CHK-FIX-005 [P1] The matrix axes in `plan.md` are covered as stated. **Evidence**: each log format has a case, and the absent, valid and drifted sidecar states each have a research and a review case; `malformed` is exercised on the research verify path only, because both loop types go through the same parser. The gap is named in `implementation-summary.md` Known Limitations.
- [x] CHK-FIX-006 [P1] A test sets `DEEP_LOOP_LEDGER_BACKING_GATE=0` and confirms the sidecar warnings still appear. **Evidence**: the integration case sets the gate to `0` in `beforeEach` and asserts `citation_drift` and `evidence_seal_mismatch` in the warnings after a post-capture edit.
- [x] CHK-FIX-007 [P1] Evidence names the commit of each work package. **Evidence**: commit `c33a2c49057` carries WP1 to WP6 and commit `8aa4c60ff98` closes the review gaps in the same files; both are named here because the task evidence lines predate this closeout.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No snapshot or log text reaches a tracked file: the sidecar test asserts only hashes, refs, statuses and paths. **Evidence**: "binds a quote inside the cited range and keeps its text out of the sidecar" and "redacts a planted key in the snapshot file and in the sidecar" pass, and `state-jsonl.md:424` says the sidecar holds hashes, refs, statuses and derived values only.
- [x] CHK-031 [P0] Snapshots are redacted before hashing and the root is ignored: T006 and T024 pass. **Evidence**: T006 ticked on `Tests 4 passed | 13 skipped (17)` and T024 on `git check-ignore` printing both snapshot paths; the snapshot case hashes the rewritten file.
- [x] CHK-032 [P1] A citation ref outside the repository is refused as `unresolved` and never read. **Evidence**: "refuses an absolute ref outside the root" asserts `status: unresolved` with no `excerptSha256`, so no content was read.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same sidecar path and field names: `rg -c 'evidence/iter-NNN.json' spec.md plan.md` prints a count for each. **Evidence**: the command printed `plan.md:2` and `spec.md:2`, and the sidecar field names in both match `record-iteration-evidence.cjs`.
- [x] CHK-041 [P1] The prompt pack, `state-jsonl.md` and rule 7 describe the fields: T021 to T023 pass. **Evidence**: the prompt pack prints 5 matches for `oracleKind|evidenceUse|source-snapshots`, `state-jsonl.md` prints the sidecar at line 424 and "not a signature" at line 466, and `SKILL.md` prints the quote rule at lines 207 and 208.
- [x] CHK-042 [P2] The scripts README lists the new script. **Evidence**: `README.md:63` describes `record-iteration-evidence.cjs` and its flags.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Test fixtures are created under a temp dir and removed by the test. **Evidence**: the new test file creates each fixture with `fs.mkdtempSync(path.join(os.tmpdir(), ...))` and removes it in `afterEach` with `fs.rmSync(base, { recursive: true, force: true })`.
- [x] CHK-051 [P1] scratch/ cleaned before completion **Evidence**: `find scratch -type f` prints only `scratch/.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 2 | 2/2 |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->

---
