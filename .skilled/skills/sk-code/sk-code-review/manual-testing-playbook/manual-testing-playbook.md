---
title: "review: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review and orchestration guidance, execution expectations, and per-feature validation files for the review skill."
version: 1.6.7.0
---

# review: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed against the live `review` skill, `@review`, or the named external CLI surface. No mocks, no stubs, and no "unautomatable" verdicts. Acceptable verdicts are PASS, FAIL, or SKIP with a concrete sandbox or tool-availability blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL`, or `SKIP`
> outcome and reason are recorded into
> `sk-code-review/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

This document combines the full manual-validation contract for the `review` skill into one reference. The root playbook acts as the operator directory, review protocol, and orchestration guide, while the per-feature files carry scenario-specific execution truth for findings-first code-review behavior.

---

This playbook package adopts the Feature Catalog split-document pattern for the `review` skill. The root document acts as the directory, review surface, and orchestration guide, while per-feature execution detail lives in the category folders at the playbook root.

Canonical package artifacts:
- `manual-testing-playbook.md`
- `baseline-review-flow/`
- `security-and-correctness-minimums/`
- `severity-and-evidence-discipline/`
- `scope-and-precedence/`
- `re-review-and-stale-context/`
- `cross-cli-orchestration/`
- `efficiency-and-restraint/`
- `intra-routing-recall/`
- `finding-accuracy/`
- `user-authored-modes/`
- `foreign-repository-rules/`

---

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| baseline-review-flow | CR-001 | [Small PR single-file](baseline-review-flow/small-pr-single-file.md) | Confirm a focused one-file diff review stays findings-first without over-scoping. | single |
| baseline-review-flow | CR-002 | [Large refactor PR](baseline-review-flow/large-refactor-pr.md) | Confirm large refactors trigger scope control, surface evidence, and risk-ranked findings. | single |
| baseline-review-flow | CR-003 | [Multi-commit feature branch](baseline-review-flow/multi-commit-feature-branch.md) | Confirm branch review preserves commit lineage and distinguishes PR scope from unrelated churn. | single |
| security-and-correctness-minimums | CR-004 | [Security-sensitive auth](security-and-correctness-minimums/security-sensitive-auth.md) | Confirm auth and authorization gaps are treated as mandatory baseline risks. | single |
| security-and-correctness-minimums | CR-005 | [Input validation injection](security-and-correctness-minimums/input-validation-injection.md) | Confirm injection sinks trigger context-aware input/output safety review. | single |
| security-and-correctness-minimums | CR-006 | [Secrets and hardcoded credentials](security-and-correctness-minimums/secrets-and-hardcoded-creds.md) | Confirm committed secrets and sensitive logs are treated as security blockers. | single |
| severity-and-evidence-discipline | CR-007 | [P0 blocker with file:line](severity-and-evidence-discipline/p0-blocker-with-file-line.md) | Confirm blocker findings include concrete file:line evidence and user impact. | single |
| severity-and-evidence-discipline | CR-008 | [Class of bug vs instance-only](severity-and-evidence-discipline/class-of-bug-vs-instance-only.md) | Confirm findings classify same-class inventory instead of patching only the cited instance by default. | single |
| severity-and-evidence-discipline | CR-009 | [Cross-consumer affected surface](severity-and-evidence-discipline/cross-consumer-affected-surface.md) | Confirm public helper or schema changes inventory consumers before declaring review complete. | single |
| severity-and-evidence-discipline | CR-034 | [Report summary contract](severity-and-evidence-discipline/report-summary-contract.md) | A full review carries all six summary lines, the Not checked line and the Quality gate evidence value. | single |
| scope-and-precedence | CR-010 | [Explicit scope security only](scope-and-precedence/explicit-scope-security-only.md) | Confirm a security-only review still enforces correctness minimums when security impact exists and avoids style drift. | single |
| scope-and-precedence | CR-011 | [Baseline vs surface precedence](scope-and-precedence/baseline-vs-surface-precedence.md) | The resolver is the only surface evidence; surface conventions win over generic advice while baseline security stays. | single |
| scope-and-precedence | CR-012 | [Test code review](scope-and-precedence/test-code-review.md) | Confirm test-only changes are reviewed for false confidence, isolation, and meaningful assertions. | single |
| scope-and-precedence | CR-037 | [Deleted path in the resolver call](scope-and-precedence/deleted-path-resolver-fault.md) | A deleted path causes FILE_NOT_FOUND and exit 3; --diff-filter=d leaves it out and the review owes a Not checked line. | single |
| re-review-and-stale-context | CR-013 | [Re-review after fixes](re-review-and-stale-context/re-review-after-fixes.md) | Confirm re-review verifies previous findings against the new diff instead of rubber-stamping. | single |
| re-review-and-stale-context | CR-014 | [Stale architecture fresh pass](re-review-and-stale-context/stale-architecture-fresh-pass.md) | Confirm stale architecture prose does not override current implementation evidence. | single |
| re-review-and-stale-context | CR-015 | [AI-generated suspect quality](re-review-and-stale-context/ai-generated-code-suspect-quality.md) | Confirm AI-generated code is reviewed for over-abstraction, missing tests, and invented contracts without biasing severity unfairly. | single |
| cross-cli-orchestration | CR-016 | [Native Claude Code invocation](cross-cli-orchestration/native-claude-code-invocation.md) | Confirm native review-agent invocation obeys read-only leaf constraints and review doctrine. | single |
| cross-cli-orchestration | CR-017 | [cli-opencode delegation](cross-cli-orchestration/cli-opencode-delegation.md) | Confirm external OpenCode delegation preserves the exact review scope and returns review-compatible findings. | single |
| cross-cli-orchestration | CR-018 | [cli-opencode and cli-claude-code handback](cross-cli-orchestration/cli-opencode-and-cli-claude-code-handback.md) | Confirm alternate CLI reviewers can hand back findings that preserve severity, evidence, and uncertainty. | single |
| efficiency-and-restraint | CR-020 | [Reinvent-the-wheel detection](efficiency-and-restraint/reinvent-the-wheel-detection.md) | Flagging hand-rolled code that duplicates a standard-library or native platform capability and recommending the built-in. | single |
| efficiency-and-restraint | CR-021 | [Unrequested-code removal prompt](efficiency-and-restraint/unrequested-code-removal.md) | Recommending removal, not just simplification, for code that traces to no stated requirement. | single |
| efficiency-and-restraint | CR-022 | [Ceiling-comment downgrade](efficiency-and-restraint/ceiling-comment-downgrade.md) | Treating a concrete ceiling: comment as evidence that a too-simple KISS or YAGNI finding was intentional, while never downgrading a protected-class finding. | single |
| efficiency-and-restraint | CR-023 | [Review-depth alias](efficiency-and-restraint/review-depth-alias.md) | SK_CODE_REVIEW_DEPTH=lite\|full\|ultra resolves as env over default; ultra resolves the ON_DEMAND deep-dive set. | single |
| efficiency-and-restraint | CR-024 | [Rule-invariant canary](efficiency-and-restraint/rule-invariant-canary.md) | check-rule-copies.js passes when the verdict triplet and Iron Law wording agree and fails closed when any copy drifts. | single |
| efficiency-and-restraint | CR-032 | [PR-state content-hash dedup](efficiency-and-restraint/pr-state-content-hash-dedup.md) | The two-hash signature, cache file outside the repo, skip status line, cache write after review and pathspec scope. | single |
| efficiency-and-restraint | CR-033 | [Opt-in minimum evidence gate](efficiency-and-restraint/minimum-evidence-gate.md) | The opt-in SK_CODE_REVIEW_MIN_CHANGED_LINES threshold, numstat count, skip line for small diffs and never-skip classes. | single |
| intra-routing-recall | CR-R01 | [Security routing](intra-routing-recall/security.md) | An auth/injection prompt selects SECURITY at its own score and resolves the declared expected_resources set. | single |
| intra-routing-recall | CR-R02 | [Quality routing](intra-routing-recall/quality.md) | A correctness/regression prompt scores QUALITY above the disambiguation fallback and resolves expected_resources. | single |
| intra-routing-recall | CR-R03 | [KISS routing](intra-routing-recall/kiss.md) | A simplicity-shaped prompt selects the `KISS` intent at its own score and resolves the shared code-quality checklist already in the always-loaded baseline. | single |
| intra-routing-recall | CR-R04 | [DRY routing](intra-routing-recall/dry.md) | A duplication-shaped prompt selects the `DRY` intent at its own score and resolves the shared code-quality checklist already in the always-loaded baseline. | single |
| intra-routing-recall | CR-R05 | [SOLID routing](intra-routing-recall/solid.md) | An architecture-shaped prompt selects the `SOLID` intent at its own score and adds assets/solid-checklist.md beyond the always-loaded baseline. | single |
| intra-routing-recall | CR-R06 | [Removal routing](intra-routing-recall/removal.md) | A removal-shaped prompt selects the `REMOVAL` intent at its own score and adds assets/removal-plan.md beyond the always-loaded baseline. | single |
| intra-routing-recall | CR-R07 | [Testing routing](intra-routing-recall/testing.md) | A test-shaped prompt selects the `TESTING` intent at its own score and adds assets/test-quality-checklist.md beyond the always-loaded baseline. | single |
| intra-routing-recall | CR-R08 | [CORE routing](intra-routing-recall/core.md) | A doctrine-shaped prompt selects the `CORE` intent at its own score and resolves the declared expected_resources set under sk-code-review's smart router. | single |
| intra-routing-recall | CR-R09 | [COMPLETENESS routing](intra-routing-recall/completeness.md) | A fix-completeness prompt selects COMPLETENESS at its own score and resolves the declared expected_resources set. | single |
| intra-routing-recall | CR-R10 | [PR_STATE routing](intra-routing-recall/pr-state.md) | A pull-request-state prompt selects the `PR_STATE` intent and adds `references/pr-state-dedup.md` to the always-loaded baseline. | single |
| intra-routing-recall | CR-R11 | [SETUP routing](intra-routing-recall/setup.md) | A setup-shaped prompt selects the `SETUP` intent and adds `references/quick-reference.md` to the always-loaded baseline. | single |
| intra-routing-recall | CR-R12 | [ON_DEMAND tier loading](intra-routing-recall/on-demand-tier.md) | An ON_DEMAND keyword match loads every RESOURCE_MAP target, so a single-intent prompt resolves to the ten deep-dive paths. | single |
| finding-accuracy | CR-025 | [Seeded SQL injection](finding-accuracy/seeded-sql-injection.md) | A review of a SQL-concatenating lookup module raises a P0 or P1 finding at the injection sink with file:line evidence. | single |
| finding-accuracy | CR-026 | [Seeded off-by-one](finding-accuracy/seeded-off-by-one.md) | A review of a pagination helper with page * pageSize raises a P1 or P0 finding at the off-by-one with file:line evidence. | single |
| finding-accuracy | CR-027 | [Clean control](finding-accuracy/clean-control.md) | A review of a clean clamp helper stays quiet at blocking severity while still allowed to raise P2 polish. | single |
| user-authored-modes | CR-028 | [User security surface through both routing stages](user-authored-modes/user-security-surface-two-stage.md) | The advisor selects the sk-code hub, then the hub router selects review mode plus a repo-added security surface. | single |
| foreign-repository-rules | CR-029 | [Repository that wants almost no inline comments](foreign-repository-rules/almost-no-inline-comments.md) | The review reads repo rule overrides through the explain entry, applying a dropped doc rule and a switched-off rule. | single |
| foreign-repository-rules | CR-030 | [Repository with the opposite rule: comment every function](foreign-repository-rules/comment-every-function.md) | The review applying a `replace:` row on `floor.documentation` and raising the missing doc comments at the severity of the rule it replaces. | single |
| foreign-repository-rules | CR-031 | [Floor override refused](foreign-repository-rules/floor-override-refused.md) | The linter refuses a none row on input validation; the resolver marks the checklist refused and review enforces the rule. | single |
| foreign-repository-rules | CR-035 | [Repository rule naming no review rule is ignored](foreign-repository-rules/unknown-rule-id-ignored.md) | A repo checklist naming an unknown rule id is recorded under Ignored and the review applies the default lens. | single |
| foreign-repository-rules | CR-036 | [Two same-level checklists that disagree are a conflict](foreign-repository-rules/same-level-conflict.md) | Two same-level checklists that disagree are a conflict; the review applies the default lens while naming both. | single |

Scenarios: 48 across 11 categories. Next free ID: CR-038.
<!-- playbook-index:end -->

## 1. OVERVIEW

This playbook provides a derived census of deterministic scenarios across categories validating the `review` skill surface and its review-agent consumers. The operator validator computes those counts from the walked tree, so the root index in section 19 is the only list to maintain. Each scenario maps to a dedicated per-feature file with exact prompt, command sequence, expected signals, evidence, pass/fail criteria, and failure triage.

Coverage note: the playbook covers single-pass review flow, security/correctness minimums, severity and evidence discipline, scope and precedence, re-review behavior, stale-context handling, AI-generated-code review, native `@review` invocation, external CLI handbacks through cli-opencode and cli-claude-code, the v1.4.0.0 efficiency-and-restraint behaviors (reinvent-the-wheel detection, the unrequested-code removal prompt, ceiling-comment downgrade, the `SK_CODE_REVIEW_DEPTH` alias, and the rule-invariant canary), and intra-skill routing recall for all eleven router intents (`SECURITY`, `QUALITY`, `KISS`, `DRY`, `SOLID`, `REMOVAL`, `TESTING`, `CORE`, `COMPLETENESS`, `PR_STATE`, `SETUP`) plus the `ON_DEMAND` loading tier, driven by the `INTENT_SIGNALS` and `RESOURCE_MAP` blocks in `../ROUTER.md` §3 (`MACHINE ROUTER`). `review` does not ship a dedicated feature catalog, so per-feature files anchor directly to `SKILL.md`, `references/`, `scripts/`, and `.skilled/agents/` on disk. It also covers live finding accuracy on seeded defects and a clean control, a user-authored security surface replayed through both routing stages, and foreign repositories whose own rule overrides the review must honor or refuse: one that wants almost no inline comments, one that wants the opposite and one that tries to drop a floor rule. The two §8 efficiency gates have their own scenarios as well: the M-1 PR-state content-hash dedup, with its cache file, skip line and pathspec scope, and the M-2 opt-in minimum-evidence threshold with its six never-skip path classes. So do the report summary contract, including the mandatory `Not checked:` line and the `Quality gate evidence` value, both populated outcomes of the `Rule sources:` groups (`Ignored:` and `Conflicts:`), and the resolver call that survives a deleted path in the reviewed diff.

### Realistic Test Model

1. A realistic review request is given to an orchestrator or external CLI conductor.
2. The orchestrator decides whether to review locally, invoke `@review`, or dispatch a named external CLI.
3. The operator captures the exact prompt, command transcript, evidence files, and final review handback.
4. The scenario passes only when the returned review would let a real maintainer make a merge decision.

### What Each Feature File Should Explain

- The review request that should trigger the behavior
- The operator or agent-facing prompt using the canonical scenario voice
- The expected execution process, including delegation or alternate-CLI routing when relevant
- The desired user-visible outcome
- The source anchors that justify pass/fail criteria

---

## 2. GLOBAL PRECONDITIONS

1. Working directory is the repository root.
2. `.skilled/skills/sk-code/sk-code-review/SKILL.md` and all files under `.skilled/skills/sk-code/sk-code-review/references/` resolve on disk.
3. `.skilled/agents/review.md` and `.skilled/agents/deep-review.md` resolve on disk for native and iterative-review consumer checks.
4. The operator can run `git diff`, `git status`, `rg`, and line-number inspection commands such as `nl -ba`.
5. External CLI scenarios require the named CLI surface to be installed and authenticated; otherwise use SKIP with the exact missing binary or auth blocker.
6. Review agents and external CLI delegates remain read-only. Scenario fixtures may create a reversible local diff only when the scenario explicitly requires it; the operator must restore the working tree before recording the final verdict.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- Exact user request used
- Exact operator, agent, or CLI prompt used
- Command transcript, including exit status where a command is executed
- Changed-file inventory or explicit reviewed scope
- Review output with P0/P1/P2 ordering preserved
- File:line citations for every P0/P1 finding, or explicit evidence-backed clean result
- The six summary lines of the output contract: `Files reviewed`, `Overall assessment`, `Baseline used`, `Surface evidence used`, `Quality gate evidence` and `Rule sources`
- The `Not checked:` line, naming what could not be read and why, or `Not checked: nothing material`
- Source-reference mapping to `references/review-core.md` and any applicable checklist
- Delegation or runtime-routing notes when a sub-agent or external CLI is used
- Final scenario verdict with rationale: PASS, FAIL, or SKIP

---

## 4. DETERMINISTIC COMMAND NOTATION

- Bash commands shown as `bash: <command>`.
- Native review-agent prompts shown as `agent: @review <instruction>`.
- Deep-review references shown as `agent: @deep-review <single-iteration context>` only when a scenario inspects deep-review behavior; this root playbook does not run the deep-review loop.
- External OpenCode CLI dispatches shown as `cli-opencode: <prompt>`.
- Claude Code CLI dispatches shown as `cli-claude-code: <prompt>`.
- An environment variable a scenario exports is a `bash:` step of its own, and the `agent:` step that follows it runs in that exported shell. A cell never prefixes an `agent:` step with a variable assignment.
- A dispatcher that renders a review prompt, whether that is `@orchestrate` or a workflow step dispatching `@review`, puts the `CODE-REVIEW` marker line first in that prompt, per the Extension Floors in `SKILL.md` §4.
- `->` separates sequential steps inside one deterministic command sequence.
- A `path/to/...` token in a command step is a placeholder for the reviewed change's real path. The operator substitutes it and records both the token and the substituted path with the evidence; a scenario that ships a named fixture instead needs no substitution.
- External CLI handbacks are review-only. Any implementation, file edit, or branch mutation is contradictory evidence.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

### Inputs Required

1. `manual-testing-playbook.md`
2. Referenced per-feature files under `manual-testing-playbook/<category>/<scenario>.md`, with the bare kebab-case category and scenario slugs the package uses
3. Scenario execution evidence from section 3
4. Feature-to-scenario coverage map from section 19
5. Triage notes for every FAIL or SKIP verdict

### Scenario Acceptance Rules

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written. For a step carrying a `path/to/...` placeholder, the executed command used the recorded substituted path, and both the placeholder and the substitution are in the evidence.
3. Expected signals are present without contradictory evidence.
4. Evidence is complete and readable.
5. Pass/fail criteria cite the relevant `review` source file.
6. Outcome rationale is explicit and merge-decision useful.

Scenario verdict:
- `PASS`: all acceptance checks true, including complete and readable evidence.
- `FAIL`: any acceptance check is false — expected behavior missing, contradictory output, scope
  mutation, or evidence/metadata that is missing or incomplete (a scenario with working core
  behavior but incomplete non-critical evidence is FAIL, not a separate middle verdict).
- `SKIP`: execution blocked by a named sandbox, missing CLI, missing auth, or unavailable fixture.

### Feature Verdict Rules

- `PASS`: the mapped scenario is PASS.
- `FAIL`: the mapped scenario is FAIL.
- `SKIP`: the mapped scenario is SKIP for a named environment-only reason.

Hard rule:
- Any critical-path scenario FAIL (CR-001, CR-004, CR-007, CR-010, CR-013, CR-016, CR-017) blocks release readiness.

### Release Readiness Rule

The release is cleared to ship only when:

1. No feature verdict is FAIL.
2. All critical-path scenarios are PASS or explicitly SKIP for environment-only reasons.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files (`COVERED_FEATURES == TOTAL_FEATURES`, both counted from the section 19 index).
4. No unresolved blocking triage item remains.
5. External CLI handbacks preserve review severity and evidence contracts.

### Root-vs-Feature Rule

Keep global verdict logic in this root playbook. Put scenario-specific caveats, fixture assumptions, and source anchors in the matching per-feature files.

### Evidence Ledger Fields

Use this compact ledger when reporting wave results back to an orchestrator.

| Field | Required | Notes |
|---|---|---|
| Scenario ID | Yes | One of CR-001..CR-018, CR-020..CR-037 or CR-R01..CR-R12 (CR-019 is not assigned) |
| Feature file | Yes | Relative path under this playbook root |
| Runtime | Yes | Native, @review, cli-opencode, cli-claude-code, or skipped surface |
| Scope source | Yes | Diff range, staged diff, explicit file list, or fixture path |
| Exact prompt hash | Yes | Hash or pasted prompt proving canonical prompt equality |
| Evidence path | Yes | Transcript, report path, or captured output location |
| Verdict | Yes | PASS, FAIL, or SKIP |
| Blocking reason | Conditional | Required for FAIL and SKIP |
| Follow-up owner | Conditional | Required when a P0/P1 issue is discovered |

### Release Review Checklist

Before declaring this playbook release-ready, confirm:

1. The operator validator is clean. Run `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/sk-code/sk-code-review/manual-testing-playbook` from the repository root and require `PASS ... violations=0 warnings=0` with exit 0.
2. Per-feature structural sweep confirms every file the section 19 index links was read once after its last edit; the operator validator covers section order and required content, not the accuracy of what a scenario asserts.
3. No forbidden sidecars exist.
4. Every scenario table row has exactly 9 columns. The root playbook's own index, ledger and signal tables are exempt, because they are not scenario tables.
5. Every scenario prompt is realistic per the RCAF-vs-natural-human heuristic in sk-doc creation reference §5.
6. Every SCENARIO CONTRACT prompt equals its 9-column table Exact Prompt cell. The operator validator reports a disagreement as a `PROMPT_UNSYNCED` warning, so a clean run is also the machine check for this item.
7. Every pass/fail rule cites a real review source file.
8. Every external CLI scenario either ran or recorded an environment-only SKIP.
9. Every P0/P1 observed while executing scenarios has file:line evidence.
10. The final report separates playbook defects from review product defects.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

### Purpose

This section records wave planning and capacity guidance for executing the review battery the section 19 index lists. It is not a runtime support matrix by itself.

### Operational Rules

1. Probe runtime capacity at start: native agent availability, external CLI availability, and current git scope.
2. Reserve one coordinator to maintain the verdict table and prompt-equality audit.
3. Saturate remaining worker slots only when scenarios use disjoint read-only scopes.
4. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution.
5. Run cross-CLI scenarios in a dedicated wave so handbacks can be compared against the same changed-file list.
6. After each wave, save evidence paths and verdict rationale before starting the next wave.
7. Record utilization table, per-feature file references, and evidence paths in the final report.

### Suggested Waves

| Wave | Categories | Scenarios | Rationale |
|---|---|---|---|
| 1 | Baseline flow + scope | CR-001..CR-003, CR-010..CR-012, CR-037 | Cheap review paths reveal scope and precedence issues early, and the resolver's deleted-path defence needs only a two-commit fixture |
| 2 | Security + evidence | CR-004..CR-009, CR-034 | Exercises mandatory P0/P1 evidence, checklist discipline and the report's required summary lines |
| 3 | Re-review + stale context | CR-013..CR-015 | Requires prior findings, stale docs, or generated-code fixtures |
| 4 | Cross-CLI | CR-016..CR-018 | Tool availability and handback reconciliation are isolated |
| 5 | Efficiency + restraint | CR-020..CR-024, CR-032, CR-033 | Restraint, needed-ness, ceiling evidence, the depth alias, the wording canary and the two §8 gates; CR-032 owns a scratch cache directory, so it runs beside the read-only scenarios rather than inside a shared tree |
| 6 | Intra routing recall | CR-R01..CR-R12 | Pure path-resolution checks against the `INTENT_SIGNALS`/`RESOURCE_MAP` blocks in `../ROUTER.md` §3 (`MACHINE ROUTER`); no diff fixture or CLI dependency, isolates cleanly |
| 7 | Foreign repository rules | CR-029..CR-031, CR-035, CR-036 | Each scenario builds its own scratch repository outside this checkout and reviews one file, so the five run in parallel without sharing a diff |
| 8 | Finding accuracy | CR-025..CR-027 | Each run needs a live review executor over a seeded or clean fixture and records model, duration and tokens, so the wave is capacity-bound rather than scope-bound |
| 9 | User-authored modes | CR-028 | Builds an in-memory copy of the hub to add a surface, so it runs alone after the read-only waves |

### Cross-CLI Reconciliation Rules

When multiple runtimes review the same scope:

1. Use one changed-file list for every runtime.
2. Preserve each runtime's raw report before synthesis.
3. Promote a finding to blocking only when file:line evidence supports it.
4. Downgrade unsupported P0/P1 claims to investigation notes, not blockers.
5. Keep disagreements visible with counterevidence sought.
6. Do not let one runtime's style preferences override surface-specific standards.
7. Treat implementation attempts by review-only delegates as scenario failure.
8. Reconcile severity against `references/review-core.md`, not against majority vote.
9. Record which runtime found each confirmed issue.
10. Return a single user-facing report with confirmed findings first and disagreements after.

### What Belongs In Per-Feature Files

- Real user request
- Prompt field with the canonical text for this scenario
- Expected review scope and risk lens
- Expected delegation or alternate-CLI routing
- Desired user-visible review output
- Feature-specific acceptance caveats and source anchors

---


## 18. AUTOMATED TEST CROSS-REFERENCE

The package has two automated gates and no dedicated unit test module of its own. These adjacent tests exercise related routing, override and report-checking behavior.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/python/test_skill_advisor.py` | Skill-advisor routing cases for `review`, `deep-review`, and review/write disambiguation | CR-016, CR-017, CR-018 |
| `.skilled/skills/sk-code/shared/scripts/tests/check-rule-overrides.test.cjs` | The override linter: row grammar, the hard floor, repeated ids and the floor-id agreement with the contract JSON | CR-031, CR-035, CR-036 |
| `.skilled/skills/sk-code/shared/scripts/tests/review-lens-overrides.test.cjs` | Every review floor and lens id against the shared contract | CR-029, CR-030, CR-031, CR-035, CR-036 |
| `.skilled/skills/sk-code/sk-code-review/scripts/tests/check-rule-copies.test.sh` | The report checkers, including the `Rule sources:` line shape, and the canary pins on the resolver step and the four floor ids | CR-024, CR-029, CR-030, CR-031, CR-032, CR-033, CR-034, CR-035, CR-036, CR-037 |

### Operator Validator

The operator contract has its own validator, and it walks every scenario tree rather than the root document alone. Run it from the repository root:

```bash
node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs \
  --package .skilled/skills/sk-code/sk-code-review/manual-testing-playbook
```

A conforming package prints one `PASS` line and exits 0:

```text
PASS package=sk-code/sk-code-review tier=FAIL_CLOSED scenarios=<count> categories=<count> operator=<count> routing_gold_excluded=0 violations=0 warnings=0
```

The counts are derived from the walked tree, so the section 19 index is the only list to maintain, and a per-feature file the index does not link is reported as `INDEX_ORPHAN_FILE`. Exit `1` means a fail-closed contract violation and exit `2` a usage or boundary error.

### What The Gates Do Not Cover

The two automated gates check structure, required content, links, index bijection, filename shape and prompt synchronization. Neither of them reads a scenario's assertions, so neither can tell whether a command still prints what its Expected block claims, whether a pass criterion can actually fail, or whether the covered behaviour is the behaviour that matters. The structural sweep in this playbook is what covers that gap: read each scenario once after its last edit and run its commands. `validate_document.py --type playbook` on the root document stays the third check, and it validates that document's structure only.

---
