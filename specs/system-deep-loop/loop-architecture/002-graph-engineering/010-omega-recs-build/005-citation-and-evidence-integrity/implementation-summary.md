---
title: "Implementation Summary"
description: "Each accepted research or review iteration now carries a runner-written evidence sidecar: hashed citations with a quote check, a seal over the narrative and delta, read coverage, a per-finding oracle kind and trust tier, and an evidence-use declaration. Verify, the fan-out merge, the research reducer and the review reducer read it and warn."
trigger_phrases:
  - "citation and evidence integrity implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/005-citation-and-evidence-integrity"
    last_updated_at: "2026-12-14T06:55:00Z"
    last_updated_by: "code"
    recent_action: "Closed the packet with fresh verification evidence"
    next_safe_action: "None; the packet is closed"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-005-citation-and-evidence-integrity"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-citation-and-evidence-integrity |
| **Completed** | 2026-12-14 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

An accepted iteration no longer asks you to take its citations on trust. After `post_dispatch_validate` passes, a new capture step hashes the lines each finding cites, checks the leaf's quote against them, seals the iteration narrative and delta, compares the cited files with the reads in the executor log, and records the evidence kind behind every finding. Later steps read that sidecar and say what moved, what was never read and what rested on a quote.

### Phase 5: citation-and-evidence-integrity

The gap was that a resolved path and line proved only that the lines existed. `verify-iteration.cjs` checked artifact shape, route proof, executor provenance and ledger backing, and nothing about the citations a finding carried. The sealed-artifact helpers that could pin an iteration's bytes had no caller outside their own tests, and a finding row carried only `sources`, so an executed test and a quote ranked the same. Reads existed in the executor log but were used only to flag empty passes.

This phase adds one writer at the one point where an iteration is known to be complete, and four readers that keep today's path when the sidecar is absent. `record-iteration-evidence.cjs` writes `evidence/iter-NNN.json` with `sidecarVersion`, `iteration`, `loopType`, `seal`, `citations`, `readCoverage`, `findings` and `evidenceUse`. `verify-iteration.cjs` scans every sidecar below the current iteration and warns `citation_drift`, `evidence_seal_mismatch`, `evidence_sidecar_malformed` and `evidence_use_malformed` without changing `ok`. The fan-out merge re-derives each lineage seal, marks a pass's findings untrusted with `evidence_seal_mismatch:<n>`, computes deferred lineage read coverage from `logs/fanout-lineage.out`, concatenates each lineage's findings and raises a review finding to `strong` from a cross-executor confirmed adjudication. The research reducer adds `evidenceIntegrity.findings`, `citations` and `contaminatedIterations`, orders findings strong, medium, weak, unrated, and prints the dashboard warnings. The review reducer applies the same read-time `strong` raise and lists quote misses and drift.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| .skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs | Created | Capture step: citation bindings, narrative mask and seal, read coverage, trust tier and evidence use, then one sidecar per iteration |
| .skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts | Created | One case per capture branch, including the snapshot redaction and the capture-verify-reduce integration |
| .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs | Modified | Reads the sidecars and returns the drift, seal and shape warnings, with no new failure reason |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs | Modified | Exports `readTimedToolEvents` and `isSourceRead`, adds `readPathsFromToolEvent` |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs | Modified | Re-derives lineage seals, adds the untrust reason, computes deferred read coverage, concatenates findings and raises review tiers |
| .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs | Modified | The review reducer raises a finding to `strong` from a matching adjudication row and lists citation drift |
| .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs | Modified | Registry `evidenceIntegrity` block and dashboard lines, and a re-check of the last iteration's sidecar |
| .skilled/commands/deep/assets/deep-research.yaml | Modified | Runs the capture step after validation and tells synthesis to rank by tier and flag contamination |
| .skilled/commands/deep/assets/deep-review.yaml | Modified | Runs the capture step after validation for the seal |
| .skilled/commands/deep/assets/compiled/ | Modified | Contract sources regenerated for the two workflow assets |
| .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl | Modified | Documents `citations`, `oracleKind`, `evidenceUse` and the snapshot path for the leaf |
| .skilled/skills/system-deep-loop/deep-research/references/state/state-jsonl.md | Modified | Documents the new delta fields, the sidecar and that the seal is not a signature |
| .skilled/skills/system-deep-loop/deep-research/SKILL.md | Modified | Rule 7 names the verbatim quote and the runner's excerpt check |
| .skilled/skills/system-deep-loop/runtime/scripts/README.md | Modified | Lists the new capture script and its flags |
| .gitignore | Modified | Ignores `specs/**/research/**/source-snapshots/` |
| Six runtime test files | Modified | Verify warnings and the no-sidecar path, salvage read paths, the merge seal reason and tier fields, reducer defaults and order, and the review `strong` raise |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-research-default/prompt-pack.md | Modified | Hand-edited for the new template lines; registry and dashboard rendered unchanged |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Each work package ran its own vitest file from `.skilled/skills/system-deep-loop/runtime` before the next started: citations and the sidecar, then the seal, then read coverage, then the trust tier, then evidence use, then the docs and both workflow assets. The golden fixtures were hand-edited once the template lines settled, and `check-contract-drift.cjs` confirmed the compiled contracts after the workflow edits.

At the end the whole runtime suite ran from the runtime folder, followed by the typecheck, the touched-suite list in `plan.md` section 5, the producer-surface check, the runtime-mirror check and strict validation. The results are in the Verification table below.

No test was added for a branch the capture step cannot take. Each new case fails for one reason no pre-existing test caught: a quote on the wrong line, a sealed byte that moved, a citation no tool call read, a self-promoted tier, a declared answer key.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One runner-written sidecar per iteration | Verify stays a read-only check and the gateway upcast, which keeps a whitelist of iteration fields, would drop new state-record fields |
| Warnings only, no new verify failure reason | Every check runs after the iteration landed, and a redispatch cannot fix a landed iteration, so a hard stop would only add a dead redispatch |
| A leaf quote checked against the cited lines plus a runner hash | A hash alone pins whatever the line holds, including the import line the study saw cited as evidence |
| Derive the seal without publishing a blob | The check needs the digest, not a second copy of every iteration's bytes inside a committed artifact dir |
| Read coverage only for the two log formats already parsed | No fixture shows `dsh-json` or `text` tool events, so a parser would be guessed and would flag honest passes |
| Runner derives the tier and readers raise it from 004 rows | The leaf knows the evidence kind but must not promote its own tier, and append-only rows cannot be rewritten |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --check runtime/scripts/record-iteration-evidence.cjs` | PASS, exit 0 |
| `npx vitest run --no-coverage tests/unit/record-iteration-evidence.vitest.ts` | PASS, 46 tests |
| `npx vitest run --no-coverage` on the `plan.md` section 5 touched-suite list | PASS, 11 files, 500 tests |
| `npm test` from the runtime folder | 250 files and 4628 tests passed, 19 skipped; 1 failed in phase 007's `run-cost-budget.vitest.ts` timing case at 2143-2394 ms against its 2000 ms bound under host load 31-39 |
| `npm run typecheck` from the runtime folder | PASS, exit 0 |
| `node runtime/scripts/check-ledger-stem-producers.cjs` | PASS, exit 0, `"violations":[]` |
| `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` | PASS, 279 mirrors across 10 trees |
| `node runtime/scripts/check-contract-drift.cjs` | PASS, `[CONTRACT DRIFT] OK commands=2` |
| `validate.sh <this folder> --strict` | PASS, `RESULT: PASSED` |
| `check-completion.sh <this folder>` | PASS, `RESULT: READY` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The seal is tamper evidence, not a signature.** Anyone who can write the iteration files can recompute the digest and write a matching sidecar. A match shows the bytes did not change after capture; it never shows who wrote them, and `state-jsonl.md` says so.
2. **Most executor kinds get no read-coverage check.** Only `claude-stream-json` and `opencode-json` are compared with file citations; `dsh-json`, every `text` log and native runs record `unsupported` with their format, because no fixture shows their tool events.
3. **The malformed-sidecar case is exercised on the research loop only.** `checkEvidenceSidecar` parses the same shape for both loop types and the review reducer has its own drift and absent cases, but no test hands the review loop a sidecar that fails to parse.
4. **Quote matching is literal after whitespace collapse.** A paraphrase reads `quote_not_found` and only warns, and the prompt pack tells the leaf to quote verbatim.
5. **Snapshots are truncated at 256 KB before hashing.** A citation into the tail of a larger page is hashed over the truncated text.
6. **The plan's fix addendum does not name the producer inventory or the recommendation classes.** `plan.md` was outside this closeout's write scope, so the class mapping and the empty producer set are recorded in `spec.md` Rule Decisions and in the `tasks.md` checklist evidence instead.
<!-- /ANCHOR:limitations -->

---
