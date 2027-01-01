---
title: "DRV-012 -- Adversarial self-check runs on P0 findings"
description: "Verify that the Hunter/Skeptic/Referee adversarial self-check runs on P0 candidates before recording them as confirmed findings, and that a distinct verifier, the refutation pass and an optional reproduction follow the same claim path."
version: 1.11.5.0
---

# DRV-012 -- Adversarial self-check runs on P0 findings

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `DRV-012`.

---

## 1. OVERVIEW

This scenario validates adversarial self-check runs on P0 findings for `DRV-012`. The objective is to verify that the Hunter/Skeptic/Referee adversarial self-check runs on P0 candidates before recording them as confirmed findings, and that a distinct verifier, the refutation pass and an optional reproduction follow the same claim path.

### WHY THIS MATTERS

P0 findings block convergence and trigger FAIL verdicts. A false-positive P0 wastes remediation effort and erodes trust. The adversarial self-check is the quality gate that prevents phantom P0 findings from reaching the final report.

A check by the producer alone cannot prove independence, and a clean verdict is never challenged. A run with a distinct `--verifier-executor` sends every active P0 and P1 claim through `adjudicate-claims.cjs`, which records who produced and who checked the claim and whether the check confirmed, refuted or abstained. A provisional PASS or CONDITIONAL then spends exactly one refutation iteration on the dimension its checks read least convincingly, and a correctness or security P0 may carry a reproduction that runs only in a scratch copy. `--no-refutation` lets an operator skip that iteration while still recording why.

---

## 2. SCENARIO CONTRACT

Operators should run this as a real orchestrator-led check rather than a synthetic command-matrix exercise. The scenario is only complete when the operator can explain the behavior back to a user in plain language.

- Objective: Verify that the Hunter/Skeptic/Referee adversarial self-check runs on P0 candidates before recording them as confirmed findings, that a distinct verifier records cross-executor identities and a check status, that the refutation pass is recorded and can be disabled, and that an optional reproduction runs only in a scratch copy.
- Real user request: How does the review make sure a P0 finding is real and not a false positive, and who checks it besides the reviewer that wrote it?
- Prompt: `Validate that deep-review runs adversarial self-checks on P0 findings before accepting them, including the cross-executor verifier, the refutation pass and an optional reproduction.`
- Expected execution process: Inspect ALWAYS rule 5 in SKILL.md, then item 4 of the quick reference iteration checklist, then the YAML self-check, claim adjudication and refutation steps, then the agent definitions for the self-check protocol, then the flag rows and the runtime scripts the workflow calls.
- Desired user-facing outcome: The user is told that every P0 finding is re-read and challenged before being confirmed, that a configured second executor checks each active P0 and P1 claim and records whether the check confirmed, refuted or abstained, that a clean provisional verdict gets one recorded refutation iteration, and that a reproduction claim runs once in a scratch copy.
- Expected signals: ALWAYS rule 5 in SKILL.md requires a re-read of the cited code before recording a P0. The iteration checklist runs the self-check as item 4. The YAML has a claim adjudication step that checks for P0/P1 self-check evidence. The agent definitions describe the Hunter/Skeptic/Referee roles. `--verifier-executor`, `--verifier-model` and `--no-refutation` appear in the review command's flag surface. With a distinct verifier, `step_adversarial_selfcheck` calls `adjudicate-claims.cjs` and the service returns `checkStatus`, both identities and the verdict evidence id; every `deep_review.claim_adjudication` row records `verifierRelation` of `cross-executor` or `same-model`, and a `refuted` row is written as `finalSeverity: none` while `confirmed` and `abstained` keep the severity. `step_refutation_pass` follows the self-check and precedes `step_derive_verdict`; a provisional PASS or CONDITIONAL dispatches one iteration whose row carries `kind: refutation`, a FAIL, a zero-iteration stop or `--no-refutation` dispatches nothing, a fan-out root and a dry run reach no dispatch, and every single-executor outcome records a `deep_review.refutation_pass` event with `dimension`, `outcome` (`none-found`, `finding-raised` or `skipped`) and `findingIds`. The reproduction validator accepts one optional `reproduction` object on a correctness or security P0 packet, refuses an incomplete one and refuses it on any other packet, and `run-reproduction.cjs` runs a complete one in a scratch copy under `{artifact_dir}/repro/<findingId>`.
- Pass/fail posture: PASS if the adversarial self-check is documented, enforced in the iteration checklist, and checked in the YAML, and the cross-executor, refutation and reproduction behavior matches the workflow and scripts. FAIL if P0 findings can be recorded without a self-check, a distinct verifier writes no identity or check status, a clean verdict gets no recorded refutation pass, or a reproduction runs in the live tree.

---

## 3. TEST EXECUTION

### RECOMMENDED ORCHESTRATION PROCESS

1. Restate the user request in plain language before inspecting implementation details.
2. Follow the listed command sequence in order so higher-level docs are checked before lower-level workflow contracts.
3. Capture evidence that would let another operator reproduce the verdict without re-deriving the scenario.
4. Return a short user-facing explanation, not just raw implementation notes.
### Prompt
Validate that deep-review runs adversarial self-checks on P0 findings before accepting them, including the cross-executor verifier, the refutation pass and an optional reproduction.
### Commands
1. `bash: rg -n -i 'adversarial|self-check|Hunter|Skeptic|Referee|re-read.*P0' .skilled/skills/system-deep-loop/deep-review/SKILL.md`
2. `bash: rg -n 'adversarial|self.check|P0.*check|claim_adjudication' .skilled/commands/deep/assets/deep-review.yaml`
3. `bash: rg -n 'adversarial|self.check|P0|Hunter|Skeptic|Referee' .skilled/skills/system-deep-loop/deep-review/references/protocol/quick-reference.md .skilled/agents/deep-review.md .claude/agents/deep-review.md`
4. `bash: rg -n -- '--verifier-executor|--verifier-model|--no-refutation' .skilled/commands/deep/review.md`
5. `bash: rg -n 'adjudicate-claims.cjs|verifierRelation|checkStatus' .skilled/commands/deep/assets/deep-review.yaml`
6. `bash: rg -n 'step_refutation_pass:|refutation_pass|--no-refutation' .skilled/commands/deep/assets/deep-review.yaml`
7. `bash: rg -n 'reproduction_object|run-reproduction.cjs' .skilled/commands/deep/assets/deep-review.yaml`
8. `bash: .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts .skilled/skills/system-deep-loop/runtime/tests/unit/adjudicate-claims.vitest.ts .skilled/skills/system-deep-loop/runtime/tests/unit/run-reproduction.vitest.ts .skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts --no-coverage`
### Expected
Command 1 prints the adversarial self-check wording in the verdict and quality-gate sections, and ALWAYS rule 5 that requires the cited code to be re-read before a P0 is recorded. Command 2 prints the claim adjudication gate lines, the post-iteration claim adjudication step and the adversarial self-check step with its verifier bindings. Command 3 prints item 4 of the iteration checklist and the Hunter/Skeptic/Referee lines in both agent definitions. Command 4 prints the argument hint, the setup bindings and the three flag rows, including the `6 x ceil(claims / 20)` dispatch cost. Command 5 prints the `adjudicate-claims.cjs` call, the `verifierRelation` row contract and the heredoc field that writes `checkStatus`, `producer` and `verifier`. Command 6 prints the `step_refutation_pass` heading, both `deep_review.refutation_pass` event heredocs and the `--no-refutation` binding. Command 7 prints the `reproduction_object` and `reproduction_result` validators and the `run-reproduction.cjs` call. Command 8 prints `Test Files  3 passed (3)` and `Tests  28 passed (28)` with no failed count.
### Evidence
Capture ALWAYS rule 5 and the verdict wording from command 1, the claim adjudication and self-check lines from command 2, the checklist item and agent roles from command 3, the flag rows from command 4, the call and row fields from command 5, the refutation step and event heredocs from command 6, the reproduction validators and call from command 7, and the vitest summary and exit status from command 8.
### Pass/Fail
PASS if the adversarial self-check is documented, enforced in the iteration checklist, and checked in the YAML, and the cross-executor, refutation and reproduction behavior matches the workflow and scripts. FAIL if P0 findings can be recorded without a self-check, a distinct verifier writes no identity or check status, a clean verdict gets no recorded refutation pass, or a reproduction runs in the live tree.
### Failure Triage
If the agent definition lacks explicit Hunter/Skeptic/Referee roles, check whether ALWAYS rule 5 in SKILL.md is sufficient to trigger the behavior implicitly. If a distinct verifier still writes `same-model`, confirm the verifier executor differs from `config.executor.kind` and that the YAML bound `verifier_executor`. If no refutation event appears, confirm `step_refutation_pass` follows the self-check and that the provisional verdict is PASS or CONDITIONAL. If a reproduction reports `not-run`, read its `reason` before treating it as counterevidence.
---

## 4. SOURCE FILES

### PLAYBOOK SOURCES

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page, integrated review protocol, and scenario summary |
| `references/feature-catalog/feature-catalog.md` | No dedicated feature catalog exists yet for `deep-review`, use the live docs below as the implementation contract |

### IMPLEMENTATION AND RUNTIME ANCHORS

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-review/SKILL.md` | ALWAYS rule 5: re-read the cited code before recording a P0, use `ANCHOR:rules` |
| `.skilled/skills/system-deep-loop/deep-review/references/protocol/quick-reference.md` | Iteration checklist item 4, use `ANCHOR:agent-iteration-checklist` |
| `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md` | Self-check, check status and refutation steps |
| `.skilled/skills/system-deep-loop/deep-review/references/state/state-format.md` | Claim row fields and the `deep_review.refutation_pass` record |
| `.skilled/commands/deep/review.md` | Flag surface for `--verifier-executor`, `--verifier-model` and `--no-refutation` |
| `.skilled/commands/deep/assets/deep-review.yaml` | Self-check, claim adjudication and refutation steps |
| `.skilled/skills/system-deep-loop/runtime/scripts/adjudicate-claims.cjs` | Cross-executor claim check and its status mapping |
| `.skilled/skills/system-deep-loop/runtime/scripts/run-reproduction.cjs` | Scratch-copy reproduction runner |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/adjudicate-claims.vitest.ts` | Cross-executor, refuted, abstained and refusal cases |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-reproduction.vitest.ts` | Reproduced, not-reproduced, timeout and live-tree protection cases |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts` | Step placement, branches, zero-iteration and fan-out skips |
| `.opencode/agents/deep-review.md` | OpenCode runtime agent, inspect adversarial self-check protocol |
| `.claude/agents/deep-review.md` | Claude runtime agent, inspect adversarial self-check protocol |

---

## 5. SOURCE METADATA

- Group: ITERATION EXECUTION AND STATE DISCIPLINE
- Playbook ID: DRV-012
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md`
- Feature catalog status: `references/feature-catalog/feature-catalog.md` exists under `.skilled/skills/system-deep-loop/deep-review/`; this scenario does not currently cite a specific catalog entry.
