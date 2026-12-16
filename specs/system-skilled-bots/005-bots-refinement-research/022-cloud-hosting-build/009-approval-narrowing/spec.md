---
title: "Feature Specification: Phase 9: approval-narrowing"
description: "Grants carry no digest of the arguments they approved, so an approval for one external send could be replayed for another message. This phase binds approvals for actions with no later gate to their exact arguments and to one use."
trigger_phrases:
  - "approval narrowing"
  - "phase 9 approval narrowing"
  - "approval argument digest nonce"
  - "ungated action approval"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: approval-narrowing

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 15 |
| **Predecessor** | 008-vendor-sandbox-delegate |
| **Successor** | 010-credential-gateway |
| **Handoff Criteria** | A reused or argument-mismatched approval for an ungated action kind is refused in a test, and standing grants for those kinds come only from the terminal |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 9 of the cloud hosting research (wave 3, effort M, risk Low).

**Scope Boundary**: Approval binding for action kinds with no later gate. Chat answers stay once-only as today, and code changes stay gated by pull request review.

**Dependencies**:
- 005-host-deploy-routine (redeploy is the drift path this hardening leaves alone)
- 007-push-and-pr-step (it decides which actions keep a later gate)

**Deliverables**:
- An argument digest and a one-time nonce on needs-you items of ungated action kinds
- Refusals `approval-reused` and `approval-args-mismatch` at the point of use
- `always` grants for ungated kinds accepted only from the terminal surface
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Chat approvals are already once-only, but nothing binds an approval to the exact arguments it approved: grant keys are kind, action, rung, scope, granted-by and granted-at. Once 007 lands, code changes are gated again by pull request review, so the remaining exposure is the action kinds with no later gate (an external send, a merge, a deploy, a secret use), where an approval could be reused for different arguments.

### Purpose
An approval for an action with no later gate is valid for exactly the arguments shown and for one use, and only the terminal can grant such an action standing.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'const GRANT_KEYS' .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts
166:const GRANT_KEYS = ['kind', 'action', 'rung', 'scope', 'grantedBy', 'grantedAt'] as const;
$ rg -c 'argsDigest' .skilled/skills/system-skilled-bots/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Name the ungated action kinds in `lib/action-kind.ts`: external send, merge, deploy and secret use.
- Store `argsDigest` (sha256 of the canonical JSON of the arguments) and a random one-time `nonce` on a needs-you item of those kinds when it is asked, and show the arguments in the question.
- At the point of use, refuse a spent nonce with `approval-reused` and a different digest with `approval-args-mismatch`, marking the nonce spent atomically with the use.
- Refuse the `always` scope for ungated kinds from any channel surface; the terminal keeps it.
- Wire the binding into the run path (operator decision, 2026-12-16): a parked question may carry one `[ARGS] <json>` line after its options, the runner binds the item to those arguments (an empty object when the line is absent) before it writes the item, and the resume of an answered ungated item spends the nonce under the item lock before the child starts, so one approval releases exactly one resumed run with exactly the arguments shown. The resume prompt carries the approved arguments verbatim.

### Out of Scope
- Hardening every remote answer - eliminated; chat answers are already once-only.
- A phone re-approve for definition and skill drift - a later follow-up the parent spec records.
- Action kinds that keep a later gate, such as a code change behind pull request review.
- Policing what the resumed child then does with the approved arguments: the executor performs the action itself, so the binding holds at the runtime's gated step (park and resume), not inside the child.
- Recovering an approval after the runner process itself dies between spending it and starting the child: the approval stays spent, which fails closed, and the operator approves again. The operator chose this over a claim-and-recover record. A dispatch that returns or throws without starting a child still gives the approval back.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/action-kind.ts | Modify | The ungated kinds |
| .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts | Modify | `argsDigest` and `nonce` on items |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Modify | The `always` refusal from channels for ungated kinds |
| .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts | Modify | The use-time digest and nonce check |
| .skilled/skills/system-skilled-bots/runtime/tests/approval-narrowing.vitest.ts | Create | Reuse, mismatch, terminal-only always |
| .skilled/skills/system-skilled-bots/runtime/tests/answer.vitest.ts | Modify | Existing once-only cases stay green |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | The `[ARGS]` line in the decision marker and the instruction that teaches it |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Modify | Bind at park, spend at resume, approved arguments in the resume prompt |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | Ungated approvals, the `[ARGS]` line and the deploy grant change |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A second use of an approved ungated action with the same nonce is refused `approval-reused`. |
| REQ-002 | Using an approval with arguments whose digest differs from the approved digest is refused `approval-args-mismatch`. |
| REQ-003 | An `always` answer for an ungated kind from a channel surface is refused; the same answer from the terminal writes the grant as today. |
| REQ-004 | Action kinds outside the ungated list classify and answer as before. One change is intended (operator decision, 2026-12-16): a standing grant no longer auto-answers a question that also names `merge` or `deploy`, because that question asks for a second action the grant was never given for. |
| REQ-006 | A real parked run of an ungated kind writes an item that carries the digest and nonce of the arguments its `[ARGS]` line declared (an empty object when absent) and shows them in the question; a malformed `[ARGS]` line fails the run `args-invalid` rather than parking. |
| REQ-007 | The resume of an answered ungated item spends its nonce before the child starts; a second resume of the same item is refused `approval-reused`, and an item whose stored arguments no longer match its digest is refused `approval-args-mismatch`, each with no child started. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The question for an ungated item shows the arguments the digest covers, so the operator approves what they read. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A reused or mismatched approval is refused in a test, matching the research's wave 3 exit.
- **SC-002**: No existing answer or channel approval test changes.
- **SC-003**: An end-to-end test parks an ungated question through the runner, resumes it once, and has the second resume refused.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Which actions keep a later gate after 007 | The ungated list could be wrong | The list is one exported constant with a test naming each kind |
| Risk | A canonical-JSON difference makes a true match look mismatched | Low | One canonicaliser with sorted keys, tested on reordered input |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The digest check adds under 1 ms per use.

### Security
- **NFR-S01**: The nonce is 128 random bits and is marked spent in the same atomic write as the use.

### Reliability
- **NFR-R01**: A crash between check and use leaves the nonce unspent and the action not done, never both done and reusable.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: An ungated action with no arguments: the digest covers the empty object and still binds the nonce.
- Maximum input: Arguments larger than 64 KB: the digest covers them all and the question shows the first 2 KB with a note.
- Failure path: A torn approval file: the use is refused `approval-unreadable`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 9/25 | About 400 LOC over 6 files |
| Risk | 9/25 | Authorisation path; additive for ungated kinds only |
| Research | 4/20 | Read the answer and ladder modules |
| **Total** | **22/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which existing action kinds are ungated? T002 lists them from `lib/action-kind.ts` in goal.md before any code changes.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
