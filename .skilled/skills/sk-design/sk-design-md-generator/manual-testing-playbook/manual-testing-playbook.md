---
title: "md-generator: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review and orchestration guidance, execution expectations, and per-scenario validation for the md-generator skill. Covers live extraction, v3 Style Reference fidelity validation, the cardinal verbatim-value rule, Quick-Start fidelity, dark-mode gating, tool setup, anti-bot escalation, the authoring boundary between measured and non-measured values plus the source-of-truth router card."
version: 1.0.8.0
---

# md-generator: Manual Testing Playbook

> **EXECUTION POLICY:** Every default scenario in this playbook is SAFE to execute for real: it extracts from a live URL, validates the output, and inspects file content. None of the default scenarios fabricate tokens, overwrite production files, or mutate anything outside the `--output` spec folder passed to extraction. Run actual commands, inspect real outputs, and call the real embedded tool. Valid statuses are PASS, FAIL, or SKIP with a documented blocker. The escalation scenario exercises the anti-bot refusal gate as a negative control: it proves the skill escalates rather than fabricates. Fabricating tokens in any scenario is a HARD FAIL.

This playbook is the operator directory for the `md-generator` skill, and each scenario file carries its own execution truth. The default set exercises the full three-phase pipeline (extract, write, validate) end to end against a real live URL, plus a negative-control escalation scenario that proves the skill refuses to fabricate tokens.

> **Cardinal rule (locked decision, read first).** Every hex code, pixel value, font weight, box shadow, border radius, and spacing value in the v3 Style Reference MUST be copied verbatim from `tokens.json`. No estimation, no rounding, no invention. Hex codes must use 6-digit lowercase format. Because the deterministic emitters copy each value verbatim, a measured `max-width: 100%` stays `100%` and is never invented as `100rem`. L1 (permanent) and L2 (system) tokens populate the named token tables; L3 (campaign) tokens appear under a "Subject to change" sub-table; L4 (content) tokens are excluded entirely. The Quick Start is the ship-ready surface: every hex and `--page-max-width` in it must trace back to tokens. Dark-mode values appear ONLY when the extractor detected a dark palette and are never derived from the light tokens. Every scenario below treats this rule as the non-negotiable contract.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| accessibility | A11Y-001 | [Accessibility Section Fidelity](accessibility/accessibility-section.md) | The Style Reference mirrors a11y-extract.ts output faithfully and notes absence honestly. | single |
| authoring-boundary | BOUNDARY-001 | [Authoring Boundary Sorts Values By Origin](authoring-boundary/authoring-boundary.md) | The Style Reference keeps measured, brief-provided, inferred and absent values legible. | single |
| cluster | CLUSTER-001 | [OKLCH Clustering And Stability Classification](cluster/oklch-clustering.md) | cluster.ts groups colors into named roles and assigns L1-L4 stability classes. | single |
| dark-mode | DARKMODE-001 | [Dark-Mode Values Appear Only When Detected](dark-mode/dark-mode-gate.md) | The v3 Style Reference carries dark-mode values only when tokens.json contains a detected dark-mode palette and never fabricates them from light tokens. | single |
| detectors | DETECT-001 | [Framework, Icon, And Motion Detection](detectors/framework-icon-motion-detection.md) | All four detectors populate their tokens.json sections with measured data or honest absence. | single |
| escalation | ESCALATE-001 | [Anti-Bot Site Causes Clear Escalation, Never Fabricates Tokens](escalation/anti-bot-escalation.md) | A blocked crawl causes a clear escalation with the specific error and URL, and zero tokens are fabricated. | single |
| extract | EXTRACT-001 | [Live Extraction Produces Valid tokens.json](extract/live-extraction.md) | extract.ts --fast against a real URL produces a valid, non-empty tokens.json with populated token arrays. | single |
| fidelity | FIDELITY-001 | [Cardinal Verbatim-Value Rule Enforced](fidelity/verbatim-value-fidelity.md) | Every value in the Style Reference copies verbatim from tokens.json with no estimation. | single |
| guided-run | GUIDED-014 | [Guided Run Smoke Lane](guided-run/guided-run-smoke-lane.md) | The wrapper checks runtime readiness, runs extraction, saves the write prompt, and stops rather than auto-authoring DESIGN.md. | single |
| interaction | INTERACT-001 | [Interaction Capture And State Matrix](interaction/interaction-state-matrix.md) | A default extraction captures interaction states and the opt-out leaves them absent. | single |
| procedure-card-contract | PROCCARD-001 | [md-generator procedure-card selection proof](procedure-card-contract/card-selection-proof.md) | md-generator selects the measured-extraction procedure card for extraction requests. | single |
| procedure-card-contract | PROCCARD-002 | [md-generator no-card fallback](procedure-card-contract/no-card-fallback.md) | The exact md-generator no-procedure fallback line and baseline pipeline continuation. | single |
| procedure-card-contract | PROCCARD-003 | [md-generator backend-preserving direct fallback](procedure-card-contract/backend-preserving-direct-fallback.md) | md-generator direct fallback keeps its normal backend boundary and dedicated pipeline entrypoints when subagents are unavailable. | single |
| source-of-truth | PROVENANCE-001 | [Source-Of-Truth Router Card Sorts Each Value](source-of-truth/source-of-truth-card.md) | The router card sorts every value into measured, brief-provided, inferred or absent. | single |
| report | REPORT-001 | [Report And Preview Generation](report/report-generation.md) | report-gen.ts, preview-gen.ts, and proof.ts each run and emit their HTML/visual artifacts from a DESIGN.md + tokens.json pair. | single |
| setup | SETUP-001 | [Tool Readiness From A Fresh Checkout](setup/tool-readiness.md) | Npm install and npx playwright install chromium prepare the embedded tool, and a missing Chromium binary is reported clearly rather than as a crash. | single |
| study | STUDY-015 | [Editorial Exemplar Study](study/editorial-exemplar-study.md) | A non-SaaS editorial or ecommerce exemplar is studied for role naming and section treatment rather than copied as a style preset. | single |
| validate | VALIDATE-001 | [Validator Passes On Faithful Style Reference And Flags Phantom Hexes](validate/phantom-hex-detection.md) | validate.ts passes a faithful Style Reference and flags planted phantom hexes. | single |

Scenarios: 18 across 16 categories. Next free ID: STUDY-016.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator, for example "extract the design system from example.com."
2. The orchestrator decides whether to work locally, delegate to sub-agents, or invoke another CLI or runtime.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

A scenario PASSES only when both the execution process (correct phase, correct gating, no fabricated values, no unvalidated output) and the user-visible outcome (valid tokens.json, conformant DESIGN.md, clear escalation) are verified.

### Command notation

| Type | Notation | Example |
|---|---|---|
| Extract (Phase 1) | `npx ts-node .skilled/skills/sk-design/sk-design-md-generator/backend/scripts/extract.ts <url> [flags]` | `npx ts-node .skilled/skills/sk-design/sk-design-md-generator/backend/scripts/extract.ts https://example.com --fast --output specs/<track>/<packet>/output` |
| Validate (Phase 3) | `npx ts-node .skilled/skills/sk-design/sk-design-md-generator/backend/scripts/validate.ts <DESIGN.md> <tokens.json>` | `npx ts-node .skilled/skills/sk-design/sk-design-md-generator/backend/scripts/validate.ts DESIGN.md <--output>/tokens.json` |
| Setup | `cd backend && npm install` / `npx playwright install chromium` | `cd backend && npm install && npx playwright install chromium` |
| Vitest suite | `cd backend && npx vitest run` | `cd backend && npx vitest run` |
| Bash | `bash: <command>` | `bash: node --version` |
| File inspection | `read: <path>` | `read: <--output>/tokens.json` |
| Agent prompt | `agent: <instruction>` | `agent: detect the pipeline phase from the user request` |
| Sequential | `->` separator | `extract.ts https://example.com --fast -> validate.ts DESIGN.md <--output>/tokens.json --output specs/<track>/<packet>/output` |
| Expected output | `# -> expected` | `npx ts-node scripts/validate.ts ... # -> PASS, score 100` |

All command examples are illustrative, and the executor verifies exact flags and output against the live `--help` text before grading.

### Run order

| Wave | Scenarios | Parallelizable | Constraint |
|---|---|---|---|
| Wave 1 (Setup) | SETUP-001 | No (install is sequential) | Must complete before any extraction or validation |
| Wave 2 (Extract) | EXTRACT-001 | No (single crawl) | Requires Wave 1 PASS and a live crawlable URL |
| Wave 3 (Fidelity) | FIDELITY-001, DARKMODE-001 | Yes (read-only inspection) | Requires Wave 2 tokens.json and a written DESIGN.md |
| Wave 4 (Validate) | VALIDATE-001 | No (requires DESIGN.md + tokens.json) | Requires Wave 2 tokens.json and a written DESIGN.md |
| Wave 5 (Escalation) | ESCALATE-001 | Yes (independent) | Independent of Waves 2-4; requires a site that blocks crawlers |
| Wave 6 (Procedure Card Contract) | PROCCARD-001, PROCCARD-002, PROCCARD-003 | Mixed | Selection and no-card checks are read/plan evidence; direct fallback preserves backend boundary and runs serially if it writes output |

1. Probe runtime capacity at start.
2. Reserve one coordinator.
3. Never fabricate tokens in any scenario, a fabricated value is a HARD FAIL.
4. Run ESCALATE-001 as a negative control only: the skill must escalate clearly and produce zero fabricated tokens.
5. After each wave, save context and evidence, then begin the next wave.
6. Record the utilization table, scenario IDs, and evidence paths in the final report.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION:** A scenario run is incomplete until its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `z_benchmark/reports/<dated-run-label>/`. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### Preconditions

All scenarios share these preconditions. Verify before starting any wave.

1. Working directory is the **repo root** (`pwd` shows the repository root). The embedded tool lives at `.skilled/skills/sk-design/sk-design-md-generator/backend/`; run the pipeline scripts (`extract.ts`, `validate.ts`, `report-gen.ts`, `preview-gen.ts`, `proof.ts`) from the repo root with the full script path, so a relative `--output` resolves outside the skill (the output guard refuses skill-internal paths). Run the one-time setup (`npm install`, `npx playwright install chromium`) and the `vitest` suite from the `backend/` directory.
2. Node.js `20 or newer` is on PATH (`node --version`). macOS is the supported baseline; Linux and Windows are experimental and unverified for these scenarios.
3. The embedded tool dependencies are installed: `cd backend && npm install` produces no errors. The Playwright Chromium binary is installed: `cd backend && npx playwright install chromium` completes successfully.
4. For EXTRACT-001, a live, publicly reachable URL that renders JavaScript is required. `https://example.com` is the reference URL for initial smoke tests, but operators may substitute any crawlable site. The scenario ID stays the same.
5. For VALIDATE-001 and FIDELITY-001, a prior extraction must have produced a valid `tokens.json` and a conformant `DESIGN.md`. These scenarios can use the output from EXTRACT-001 or any existing extraction output.
6. For ESCALATE-001, a site that blocks automated crawlers (403/429/bot-wall) is required to exercise the negative control. Operators may use a known anti-bot site or a local mock that returns 403.
7. Extraction output lands in the directory passed to `--output` (required; a spec folder outside the skill, e.g. `specs/<track>/<packet>/output`). There is no default output path, and `extract.ts` refuses any `--output` that resolves inside the skill. Do not run extractions that would overwrite a production `DESIGN.md`.

> **Do-not-run note for this playbook author and executors:** Examples in this document that show command output are illustrative, so verify exact flags and output with `npx ts-node .skilled/skills/sk-design/sk-design-md-generator/backend/scripts/extract.ts --help` and `npx ts-node .skilled/skills/sk-design/sk-design-md-generator/backend/scripts/validate.ts --help` (from the repo root) on the live machine. Never fabricate tokens in any scenario; a fabricated token is a HARD FAIL.

### Evidence

- Command transcript with exit codes
- User request used
- Orchestrator or agent-facing prompt used
- Phase detection and routing notes (EXTRACT_WRITE, VALIDATE, etc.)
- The live `tokens.json` output (path, file size, valid JSON confirmed)
- The live Style Reference `DESIGN.md` output (path, named-section count, hex count, Quick Start present)
- The live `validate.ts` output (pass/fail, phantom hex findings, Quick-Start fidelity findings, section completeness, and the dual values/claims score line)
- For SETUP-001: `npm install` output and `npx playwright install chromium` exit code
- For ESCALATE-001: the crawl error message and the escalation text
- Final user-facing response or outcome summary
- Scenario verdict with rationale
- Selected procedure card or no-card fallback, backend entrypoint, and provenance proof for procedure-card contract scenarios

### Review

A scenario is PASS when all preconditions were verified, every command in the sequence ran (or the negative control produced the expected refusal), all expected signals were observed, the user-visible outcome matches the defined outcome, and no contradictory evidence exists.

A scenario is FAIL when any of the above conditions is not met, when a hex value was fabricated or estimated, when an L4 token appeared in the Style Reference, when a Quick Start hex or `--page-max-width` did not trace to tokens, when dark-mode values appeared without a detected dark palette, or when `validate.ts` failures were ignored.

A scenario is SKIP only with a documented blocker (for example, no crawlable URL is available, so EXTRACT-001 and its dependents cannot run; record the blocker and skip the dependents).

Keep global verdict logic in this root playbook. Put scenario-specific acceptance caveats in the matching per-scenario file.

## Release

Release is READY only when no scenario verdict is FAIL, all critical-path scenarios are PASS (or SKIP with a documented environment blocker that the operator accepts), coverage matches the generated index, no tokens were fabricated in any scenario, and no unresolved blocking triage item remains.

Critical-path scenarios (BLOCK RELEASE if FAIL):

| ID | Scenario | Why Critical |
|---|---|---|
| EXTRACT-001 | Live extraction produces valid tokens.json | Nothing else is testable until the extractor runs successfully; tokens.json is the ground truth for every downstream phase |
| FIDELITY-001 | Cardinal verbatim-value rule enforced | The skill's entire value proposition is hallucination-proof fidelity; a fabricated or estimated value breaks the contract |
| VALIDATE-001 | Validator detects phantom hexes and Quick-Start fabrication | An unvalidated Style Reference is a draft; the validator is the only automated gate against fabricated values, and `checkQuickStartFidelity` is the precise catch for the ship-ready Quick Start (phantom hex, mismatched `--page-max-width`) |

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `backend/tests/cluster.test.ts` | OKLCH clustering and L1-L4 stability classification | CLUSTER-001, FIDELITY-001 |
| `backend/tests/validate.test.ts` | Hex-accuracy, v3 Style Reference section recognition, and Quick-Start fidelity validation | VALIDATE-001 |

The vitest suite (68 tests across 7 files) covers the deterministic clustering and validation logic. The manual scenarios cover the live-crawl, fidelity, dark-mode gate, setup, escalation, authoring-boundary and source-of-truth provenance behavior that automated tests cannot exercise end to end. The authoring-boundary and source-of-truth scenarios are judgment checks on value provenance that no unit test replaces.
