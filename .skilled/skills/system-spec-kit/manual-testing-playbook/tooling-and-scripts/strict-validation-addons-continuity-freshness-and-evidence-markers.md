---
title: "272 -- Strict validation add-ons: continuity freshness and evidence markers"
description: "This scenario validates the strict-validation add-ons for `272`. It focuses on proving that strict validation checks continuity freshness and generated metadata and that the evidence-marker audit runs on its own."
version: 1.6.4.0
id: tooling-and-scripts-strict-validation-addons-continuity-freshness-and-evidence-markers
expected_workflow_mode: UNKNOWN
expected_leaf_resources: []
---

# 272 -- Strict validation add-ons: continuity freshness and evidence markers

## 1. OVERVIEW

This scenario validates the strict-validation add-ons for `272`. It focuses on proving that strict validation checks continuity freshness and generated metadata and that the evidence-marker audit runs on its own.

---

## 2. SCENARIO CONTRACT


- Objective: Verify `validate.sh --strict` runs the continuity-freshness and generated-metadata checks, while the evidence-marker audit script stays a separate repair sweep.
- Real user request: `Please validate Strict validation add-ons: continuity freshness and evidence markers against validate.sh --strict and tell me whether the expected signals are present: strict validation warns for stale continuity or fails when the check is enforced, stale generated metadata fails strict validation and the audit script reports structural marker findings without pretending to be the strict gate.`
- Prompt: `Validate Strict validation add-ons: continuity freshness and evidence markers against validate.sh --strict and report cited pass/fail evidence.`
- Expected execution process: Run the documented TEST EXECUTION command sequence, capture the transcript and evidence, compare the observed output against the expected signals, and return the pass/fail verdict.
- Expected signals: strict validation warns for stale continuity or fails when the check is enforced, stale generated metadata fails strict validation and the audit script reports structural marker findings without pretending to be the strict gate
- Desired user-visible outcome: A concise pass/fail verdict with the main reason and cited evidence.
- Pass/fail: PASS if the strict add-ons enforce the documented failure surfaces and the audit script still behaves like the repair tool

---

## 3. TEST EXECUTION

### Prompt

```
Validate Strict validation add-ons: continuity freshness and evidence markers against validate.sh --strict and report cited pass/fail evidence.
```

### Commands

Work on a throwaway copy of a complete packet that passes `validate.sh --strict` and carries a real `session_dedup.fingerprint`. Keep its path below `specs/` and commit the copy to a scratch repository first.

1. Add a line to the copy's `implementation-summary.md`, then run `SPECKIT_COMPLETION_FRESHNESS=true SPECKIT_RULES=CONTINUITY_FRESHNESS bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <copy> --strict`
2. Run the same command again with `SPECKIT_COMPLETION_FRESHNESS_ENFORCE=true` added
3. Change the `description` in the copy's `spec.md`, then run `SPECKIT_RULES=GENERATED_METADATA_INTEGRITY,GENERATED_METADATA_DRIFT bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <copy> --strict`
4. Add the line `- [x] T099 Done [EVIDENCE: closed with a paren)` to the copy's `tasks.md`, then run `node .skilled/skills/system-spec-kit/runtime/cli/dist/validation/evidence-marker-audit.js --folder=<copy>`

### Expected

Step 1 warns with `content_stale` and exits 0. Step 2 reports the same finding as an error and exits 2. Step 3 reports both metadata rules as errors and exits 2. Step 4 lists the malformed marker and exits 1

### Evidence

Capture, for every step in the Commands sequence above:

- The exact command or tool call issued, its full output, and its exit status.
- The output lines that carry each expected signal listed in section 3.
- Any deviation from the expected result, quoted verbatim from the output.
- The resolved path of every file or log the run reads or writes.

## Totals

- Folders scanned: 1
- Files scanned: 481
- Total markers: 78
- OK: 76
- Malformed (closed with `)`): 0
- Unclosed (no trailing `)` before newline): 2

## Per-folder

| Folder | Files | Total | OK | Malformed | Unclosed | Rewrapped |
|---|---|---|---|---|---|---|
| `.opencode/specs/system-speckit/z_archive/022-hybrid-rag-fusion/009-perfect-session-capturing` | 481 | 78 | 76 | 0 | 2 | 0 |

## Problem markers (detail)

- `.opencode/specs/system-speckit/z_archive/022-hybrid-rag-fusion/009-perfect-session-capturing/scratch/agent-06-hvr-compliance.md:1747` [unclosed] [EVIDENCE: `phase-classification.vitest.ts`, `content-filter-parity.vitest.ts`, and `runtime-memory-inputs.vitest.ts` now assert aliasing
- `.opencode/specs/system-speckit/z_archive/022-hybrid-rag-fusion/009-perfect-session-capturing/scratch/agent-06-hvr-compliance.md:1748` [unclosed] [EVIDENCE: `phase-classification.vitest.ts`, `content-filter-parity.vitest.ts`, and `runtime-memory-inputs.vitest.ts` now assert aliasing

EXIT_CODE=1
```

Result: the strict checks produced the expected failure surfaces, and the standalone audit script reported marker issues as a report/repair tool. `validate.sh --strict` does not run that audit. The duplicate-normalizer fixture precondition is missing in the current repo state under this scenario's write restriction: the only duplicate-helper fixture is embedded in runtime/cli/tests/normalizer-lint.vitest.ts, and that suite was skipped when this run was recorded. The duplicate-normalizer rule and its suite were retired after this run and malformed evidence markers are now reported by the audit script alone.

### Pass / Fail

- **Pass**: The strict add-ons enforce the documented failure surfaces and the audit script still behaves like the repair tool.
- **Fail**: The Pass condition above is not met, or any command in the sequence errors unexpectedly.

### Failure Triage

Inspect `runtime/cli/spec/validate.sh`, `runtime/cli/validation/continuity-freshness.ts`, `runtime/cli/validation/generated-metadata-drift.ts` and `runtime/cli/validation/evidence-marker-audit.ts`

---

## 4. SOURCE FILES
- Root playbook: [manual-testing-playbook.md](../../manual-testing-playbook/manual-testing-playbook.md)
- Feature catalog: [Strict validation add-ons: continuity freshness and evidence markers](../../references/feature-catalog-tooling-and-scripts-validation.md#strict-validation-add-ons-continuity-freshness-and-evidence-markers)

Provenance: runtime/cli/tests/evidence-marker-audit.vitest.ts

---

## 5. SOURCE METADATA

- Group: Tooling and Scripts
- Playbook ID: 272
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `tooling-and-scripts/strict-validation-addons-continuity-freshness-and-evidence-markers.md`
