---
title: "M-007 -- Session Capturing Pipeline Quality"
description: "This snippet preserves the canonical memory/spec-kit operator workflow for `M-007`."
version: 1.6.2.0
id: tooling-and-scripts-session-capturing-pipeline-quality
expected_workflow_mode: UNKNOWN
expected_leaf_resources: []
---

# M-007 -- Session Capturing Pipeline Quality

## 1. OVERVIEW

This snippet preserves the canonical memory/spec-kit operator workflow for `M-007`.

---

## 2. SCENARIO CONTRACT


- Objective: This snippet preserves the canonical memory/spec-kit operator workflow for `M-007`.
- Real user request: `` Please validate Session Capturing Pipeline Quality against grep -n 'crypto.randomBytes' .skilled/skills/system-spec-kit/runtime/cli/extractors/session-extractor.ts and tell me whether the expected signals are present: Part I hardening remains active.; A `capture` save whose files do not belong to the target spec folder fails.; A `capture` save without a spec anchor warns, and the file overlap, sufficiency and score checks still run after it.; Rich saves score materially above thin saves.; Thin aligned saves fail explicitly with `INSUFFICIENT_CONTEXT_ABORT`.; A failed V10 costs 0.01 and a failed V8 or V9 costs 0.10 each, and a save aborts with `QUALITY_GATE_ABORT` only below the 0.15 limit.; `--stdin` and `--json` preserve file-mode structured-input semantics with the documented target-authority rules, including `toolCalls` / `exchanges` preservation.; File-backed JSON remains on the authoritative structured path and does not reopen the abandoned hybrid-enrichment branch.; The save command always uses the `file` source profile, so `tool title with path` content gets no downgrade.; Phase 018 output-quality fixes keep decision rendering distinct, status recovery accurate, blocker detection specific, trigger/code-pattern noise lower, separator parsing broader, tree thinning bounded, and structured-data conversation output richer.; Direct positional saves exit non-zero with clear migration guidance to the structured JSON contract.; A completed save writes `description.json` and `graph-metadata.json` in the packet. ``
- Prompt: `Validate Session Capturing Pipeline Quality against grep -n 'crypto.randomBytes' .skilled/skills/system-spec-kit/runtime/cli/extractors/session-extractor.ts and report cited pass/fail evidence.`
- Expected execution process: Run the documented TEST EXECUTION command sequence, capture the transcript and evidence, compare the observed output against the expected signals, and return the pass/fail verdict.
- Expected signals: Part I hardening remains active.; A `capture` save whose files do not belong to the target spec folder fails.; A `capture` save without a spec anchor warns, and the file overlap, sufficiency and score checks still run after it.; Rich saves score materially above thin saves.; Thin aligned saves fail explicitly with `INSUFFICIENT_CONTEXT_ABORT`.; A failed V10 costs 0.01 and a failed V8 or V9 costs 0.10 each, and a save aborts with `QUALITY_GATE_ABORT` only below the 0.15 limit.; `--stdin` and `--json` preserve file-mode structured-input semantics with the documented target-authority rules, including `toolCalls` / `exchanges` preservation.; File-backed JSON remains on the authoritative structured path and does not reopen the abandoned hybrid-enrichment branch.; The save command always uses the `file` source profile, so `tool title with path` content gets no downgrade.; Phase 018 output-quality fixes keep decision rendering distinct, status recovery accurate, blocker detection specific, trigger/code-pattern noise lower, separator parsing broader, tree thinning bounded, and structured-data conversation output richer.; Direct positional saves exit non-zero with clear migration guidance to the structured JSON contract.; A completed save writes `description.json` and `graph-metadata.json` in the packet
- Desired user-visible outcome: A concise pass/fail verdict with the main reason and cited evidence.
- Pass/fail: All automated commands pass.; Package-clean MCP verification passes alongside the scripts-side closure suite.; `M-007a` validates and lands the canonical save.; `M-007b` proves thin aligned JSON now fails `INSUFFICIENT_CONTEXT_ABORT` with lower diagnostic quality than `M-007a` and with no new spec-doc record file written.; `M-007c` proves the `capture` save warns on missing anchors and still hard-fails `ALIGNMENT_BLOCK` when file overlap is too low.; `M-007d` shows the enrichment step of a `capture` save.; `M-007j` proves final `NO_DATA_FILE` behavior.; `M-007k` through `M-007q` prove the score effect of a failed V10, V8 or V9, structured-input authority, shipped `toolCalls` / `exchanges` support, file-backed JSON authority, the `file` source profile of the save command, and the Phase 018 output-quality hardening.

---

## 3. TEST EXECUTION

### Prompt

`Validate Session Capturing Pipeline Quality against grep -n 'crypto.randomBytes' .skilled/skills/system-spec-kit/runtime/cli/extractors/session-extractor.ts and report cited pass/fail evidence.`
- Shared durability rule:
  - Save success now requires more than discovery and alignment.
  - The saved content must preserve enough durable evidence to pass the shared semantic sufficiency contract.
  - Thin aligned saves are expected to fail with `INSUFFICIENT_CONTEXT_ABORT`.
- Gate rule:
  - Two evidence gates stop a save: `INSUFFICIENT_CONTEXT_ABORT`, and `QUALITY_GATE_ABORT` below the 0.15 quality limit.
  - A failed validation rule only lowers the quality score. The write and index dispositions of the validator are not used by the save.
  - The save renders no memory file and has no index step.
- Scenario set:
  - `M-007a` JSON authority and a completed save
  - `M-007b` Thin JSON insufficiency rejection and lower-score behavior
  - `M-007c` Mis-scoped `capture` save: warning and overlap block
  - `M-007d` Enrichment step of a `capture` save
  - `M-007e` to `M-007h` tested the choice between native capture backends. Those backends no longer exist, so the scenarios were removed
  - `M-007j` Final `NO_DATA_FILE` hard-fail
  - `M-007k` A failed V10 costs 0.01 and does not stop a save
  - `M-007l` A failed V8 or V9 costs 0.10 each and does not stop a save on its own
  - `M-007m` `--stdin` structured JSON with explicit CLI target precedence
  - `M-007n` `--json` structured JSON with payload-target fallback
  - `M-007o` `file` source profile without a tool-path downgrade
  - `M-007p` Structured-summary JSON coverage and file-backed authority
  - `M-007q` Phase 018 output-quality hardening
- Latest automated baseline refresh:
  - Re-run the commands in this scenario during the current verification window and capture fresh output; do not rely on historical totals or dated rerun counts.
  - Treat the scripts-side baseline as `npm run check`, `npm run build`, the focused Vitest lanes in this scenario, and `npm run test:legacy` after build.
  - There is no MCP-side baseline: the save path is the `generate-context` script, and its lanes are the scripts-side baseline above.
  - Require the source/dist alignment lane to report zero violations for both `runtime/dist/lib` and `runtime/cli/dist`.
  - Automated parity is not, by itself, proof that every supported CLI has been exercised live. Universal live-proof claims require fresh per-CLI and per-save-mode artifacts generated during this run.
### Commands
- Part I hardening spot checks:
    - `grep -n 'crypto.randomBytes' .skilled/skills/system-spec-kit/runtime/cli/extractors/session-extractor.ts`
    - `grep -n 'qualityAbortThreshold' .skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts .skilled/skills/system-spec-kit/runtime/cli/core/config.ts`
    - `grep -n 'claude-code-capture\|opencode-cli-capture\|copilot-cli-capture' .skilled/skills/system-spec-kit/runtime/cli/loaders/data-loader.ts .skilled/skills/system-spec-kit/runtime/cli/utils/input-normalizer.ts`
    - `grep -n 'INSUFFICIENT_CONTEXT_ABORT\|evaluateMemorySufficiency' .skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts .skilled/skills/system-spec-kit/shared/parsing/memory-sufficiency.ts`
    - `grep -n 'WORKFLOW_HTML_COMMENT_RE\|stripWorkflowHtmlOutsideCodeFences' .skilled/skills/system-spec-kit/runtime/cli/core/workflow.ts`
  - Targeted automated closure suite:
    - `cd .skilled/skills/system-spec-kit/runtime/cli && npm run check`
    - `cd .skilled/skills/system-spec-kit/runtime/cli && npm run build`
    - `cd .skilled/skills/system-spec-kit/runtime/cli && npm test -- --run tests/spec-affinity.vitest.ts tests/quality-scorer-calibration.vitest.ts tests/runtime-memory-inputs.vitest.ts tests/session-enrichment.vitest.ts tests/task-enrichment.vitest.ts tests/generate-context-cli-authority.vitest.ts tests/memory-sufficiency.vitest.ts tests/memory-template-contract.vitest.ts`
  - JS verification suites:
    - `cd .skilled/skills/system-spec-kit/runtime/cli && npm run test:legacy`
    - `cd .skilled/skills/system-spec-kit/runtime/cli && npx vitest run tests/test-integration.vitest.ts`
    - `cd .skilled/skills/system-spec-kit/runtime/cli && npm test -- --run tests/generate-context-cli-authority.vitest.ts tests/contamination-filter.vitest.ts tests/quality-scorer-calibration.vitest.ts`
  - Standards checks:
    - `cd .skilled/skills/system-spec-kit/runtime && npm run lint`
    - `cd .skilled/skills/system-spec-kit/runtime && npm run build`
    - `cd .skilled/skills/system-spec-kit/runtime && npm run test`
    - `python3 .skilled/skills/sk-code/sk-code-quality/scripts/verify_alignment_drift.py --root .skilled/skills/system-spec-kit/runtime/cli`
    - `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <spec-folder>`
  - Manual/e2e scenarios:
    - `M-007a` Rich JSON-mode save: run `node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js <json-data-file> <sandbox-spec-folder>` with a populated synthetic or sandbox JSON file. Verify exit 0 and that `description.json` and `graph-metadata.json` in the packet are written.
    - `M-007a` Rich JSON-mode save: repeat it with the documented snake_case JSON contract or its camelCase equivalent, and verify the same result.
    - `M-007b` Thin JSON insufficiency: rerun `generate-context.js` with intentionally thin JSON input using the documented snake_case contract and verify it now fails `INSUFFICIENT_CONTEXT_ABORT` before file write, with a materially lower diagnostic score than `M-007a`.
    - `M-007c` Mis-scoped `capture` save: run a JSON save with `"saveMode": "capture"` whose text and `filesChanged` name only files outside the target spec folder. Verify that it prints `ALIGNMENT_WARNING`, fails with `ALIGNMENT_BLOCK` and exits 1.
    - `M-007d` Enrichment: run a JSON save with `"saveMode": "capture"` whose `filesChanged` names a file inside the target spec folder. Verify that the log prints `Enriching captured-session data` and `Enrichment complete`. A save in the default mode does not run this step.
    - `M-007j` Full hard-fail: run `generate-context.js` without an input and verify that it fails with `NO_DATA_FILE` and exits 1 instead of saving partial output.
    - `M-007k` V10 score: run `scoreMemoryQuality` from `runtime/cli/dist/extractors/quality-scorer.js` with V10 as the only failed rule and verify a score of 0.99.
    - `M-007l` V8 and V9 score: run the same scorer with V8 failed and then with V8 and V9 failed, and verify 0.90 and 0.80. Then run a JSON save whose summary names one foreign spec id at least three times. Verify that the log shows `failed_rules:V8` and that the save still exits 0.
    - `M-007m` `--stdin` structured input: pipe valid structured JSON into `node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js --stdin <target-spec-folder>` and confirm the explicit CLI target wins over any payload `specFolder`, while `toolCalls` and `exchanges` survive into the generated output.
    - `M-007n` `--json` structured input: run `node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js --json '<payload>'` and confirm the payload target is used when no explicit CLI target is provided, while file-backed JSON remains on the authoritative structured path instead of entering runtime-derived reconstruction.
    - `M-007o` Source profile: run `node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js <json-data-file> <sandbox-spec-folder>` with a JSON file that sets `"_source": "claude-code-capture"` and carries `tool title with path` content. Use the file form, because `--stdin` and `--json` replace `_source` with `file` and save in `json` mode. Name at least one file inside the target spec folder in `filesChanged`, because in a JSON file this `_source` also selects `capture` mode and its alignment check aborts with `ALIGNMENT_BLOCK` when too few files belong to the packet. Verify that only the contamination profile is `file`, so the high-severity contamination cap of 0.60 still applies. `contamination-filter.vitest.ts` covers the downgrade of the capture profiles.
    - `M-007p` Structured-summary and file-authority verification: run a rich structured JSON save and confirm `toolCalls` and `exchanges` are accepted and preserved, then verify a file-backed payload remains on the structured path rather than reopening the runtime-derived enrichment branch. Also run a structured JSON save with a legacy payload that omits `toolCalls` and `exchanges` entirely and confirm it still succeeds through backward-compatible defaults.
    - `M-007q` Phase 018 output-quality hardening: inspect a generated memory or targeted regression evidence and confirm decision fields are no longer duplicated, completion status can recover from normalized `Next Steps`, blocker extraction ignores generic failure words, trigger/code-pattern filler is suppressed, `key_files` parsing accepts em dash/en dash/colon separators, tree thinning uses the `150`-token and `3`-child safeguards, and structured-data conversation synthesis adds assistant content when prompts are sparse.
### Expected

- Part I hardening remains active.
  - A `capture` save whose files do not belong to the target spec folder fails.
  - A `capture` save without a spec anchor warns, and the file overlap, sufficiency and score checks still run after it.
  - Rich saves score materially above thin saves.
  - Thin aligned saves fail explicitly with `INSUFFICIENT_CONTEXT_ABORT`.
  - A failed V10 costs 0.01 and a failed V8 or V9 costs 0.10 each, and a save aborts with `QUALITY_GATE_ABORT` only below the 0.15 limit.
  - `--stdin` and `--json` preserve file-mode structured-input semantics with the documented target-authority rules, including `toolCalls` / `exchanges` preservation.
  - File-backed JSON remains on the authoritative structured path and does not reopen the abandoned hybrid-enrichment branch.
  - The save command always uses the `file` source profile, so `tool title with path` content gets no downgrade.
  - Phase 018 output-quality fixes keep decision rendering distinct, status recovery accurate, blocker detection specific, trigger/code-pattern noise lower, separator parsing broader, tree thinning bounded, and structured-data conversation output richer.
  - Direct positional saves exit non-zero with clear migration guidance to the structured JSON contract.
  - A completed save writes `description.json` and `graph-metadata.json` in the packet.
### Evidence

Capture, for every step in the Commands sequence above:

- The exact command or tool call issued, its full output, and its exit status.
- The output lines that carry each expected signal listed in the Scenario Contract.
- Any deviation from the expected result, quoted verbatim from the output.
- The resolved path of every file the run reads or writes.

### Pass/Fail

- **Pass**: All automated commands pass.; Package-clean MCP verification passes alongside the scripts-side closure suite.; `M-007a` validates and lands the canonical save.; `M-007b` proves thin aligned JSON now fails `INSUFFICIENT_CONTEXT_ABORT` with lower diagnostic quality than `M-007a` and with no new spec-doc record file written.; `M-007c` proves the `capture` save warns on missing anchors and still hard-fails `ALIGNMENT_BLOCK` when file overlap is too low.; `M-007d` shows the enrichment step of a `capture` save.; `M-007j` proves final `NO_DATA_FILE` behavior.; `M-007k` through `M-007q` prove the score effect of a failed V10, V8 or V9, structured-input authority, shipped `toolCalls` / `exchanges` support, file-backed JSON authority, the `file` source profile of the save command, and the Phase 018 output-quality hardening.
- **Fail**: The Pass condition above is not met, or any command in the sequence errors unexpectedly.

### Failure Triage

- Check the structured-input path in `data-loader.ts`.
  - Check `shared/parsing/memory-sufficiency.ts` evidence counting rules.
  - Check `quality-scorer.ts` scoring heuristics versus sufficiency and boolean validation.
  - Check `workflow.ts` abort/alignment/insufficiency thresholds.
  - Check test fixtures for `capture` save input coverage.

---

## 4. SOURCE FILES
- Root playbook: [manual-testing-playbook.md](../../manual-testing-playbook/manual-testing-playbook.md)
- Feature catalog: [Session capturing pipeline quality](../../references/feature-catalog-tooling-and-scripts-session-capture.md#session-capturing-pipeline-quality)

Provenance: manual only - npm run check

---

## 5. SOURCE METADATA

- Group: Tooling and Scripts
- Playbook ID: M-007
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `tooling-and-scripts/session-capturing-pipeline-quality.md`
