---
title: "Adversarial self-check"
description: "Re-reads blocker evidence before a P0 can shape the verdict."
trigger_phrases:
  - "adversarial self-check"
  - "re-read blocker evidence"
  - "disprove P0 finding"
  - "blocker validation"
  - "overcalling prevention"
version: 1.11.2.0
---

# Adversarial self-check

## 1. OVERVIEW

Re-reads blocker evidence before a P0 can become a confirmed review conclusion.

This control keeps the review loop from overcalling blockers. Before a P0 is treated as real enough to shape the verdict, the workflow requires a deliberate re-check of the cited evidence.

---

## 2. HOW IT WORKS

The skill contract requires an adversarial self-check on every P0 finding. The guidance is simple but strict: re-read the cited code, actively try to disprove the blocker, and only keep the P0 label when the evidence still holds. This guard appears both in the loop rules and in the success criteria for final review completion.

The adversarial re-check is separate from the typed claim-adjudication packet. Self-check focuses on whether the blocker is genuine at all, while adjudication records the evidence trail and the final accepted severity. Together they keep FAIL verdicts from depending on inference-only or weakly supported blockers. At synthesis on a single-executor run, each self-check call is written as a `claim_adjudication` row carrying `findingId` and `finalSeverity`, with `none` for a false positive. The reducer applies it before the verdict is derived, so a downgrade or a false positive lowers the counts the verdict, the report and the closeout use.

On a run with a distinct verifier executor, the self-check runs through `runtime/scripts/adjudicate-claims.cjs`. That script passes each active P0 and P1 claim packet and its cited excerpts, never the iteration narrative, through the blinded-adjudication service with the verifier as judge, then maps the verdict to a check status. Each row records `producer` and `verifier` as `{executor, model}`, `verifierRelation: "cross-executor"` and the service verdict's evidence id. A stable verdict against the claim retires the finding as a false positive, while a confirmed or abstained result keeps its severity. Without a distinct verifier, or when the service throws, the Referee runs the same three roles in the producer's session: the row records `verifierRelation: "same-model"`, and a service failure records `checkStatus: "abstained"` with reason `adjudication-unavailable`, so the run continues without claiming a second opinion it did not get.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` | Skill contract | Requires adversarial self-check on P0 findings in both the loop rules and success criteria. |
| `references/protocol/loop-protocol.md` | Protocol | Places blocker re-read and severity confirmation in the post-iteration evaluation flow. |
| `references/convergence/convergence.md` | Protocol | Treats unresolved active P0 findings as a legal-stop blocker and verdict driver. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md` | Manual playbook | Verifies the blocker re-check path is executed. |
| `manual-testing-playbook/convergence-and-recovery/p0-override-blocks-convergence.md` | Manual playbook | Confirms confirmed P0 findings still block stop after the self-check path. |

---

## 4. SOURCE METADATA

- Group: Severity system
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `severity-system/adversarial-self-check.md`
- Primary sources: `SKILL.md`, `references/protocol/loop-protocol.md`, `references/convergence/convergence.md`
Related references:
- [severity-classification.md](../../feature-catalog/severity-system/severity-classification.md) — Severity classification
- [claim-adjudication.md](../../feature-catalog/severity-system/claim-adjudication.md) — Claim adjudication
