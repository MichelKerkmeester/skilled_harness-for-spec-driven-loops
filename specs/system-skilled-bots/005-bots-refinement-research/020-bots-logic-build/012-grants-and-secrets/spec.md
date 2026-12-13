---
title: "Feature Specification: Phase 12: grants-and-secrets"
description: "A send grant approves every send for 24 hours and leaves no trail when replaced or revoked, separation between bots is detection only and the matcher misses encoded leaks, and one stranger in a linked group gets one reply per message. This phase narrows grants by target with a history file, writes down the same-user secrets model with encoded-variant matching, and rate-limits replies to strangers."
trigger_phrases:
  - "grants and secrets"
  - "phase 12 grants and secrets"
  - "narrow standing grant target"
  - "encoded secret leak matcher"
  - "stranger reply cooldown"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: grants-and-secrets

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 14 |
| **Predecessor** | 011-schedule-and-queue-guards |
| **Successor** | 013-spec-kit-and-git-integration |
| **Handoff Criteria** | A narrowed grant refuses a send to another target, every grant event is in the history file, an encoded leak is caught, and a stranger gets one reply per cooldown |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research ranks 19, 20, 27, in build wave 4; effort M, M and S, risk medium, medium and low.

**Scope Boundary**: Standing grants (target and history), the secrets model doc, the secret matcher and keychain preference, and the chat refusal reply. A grant still covers one bot and one kind with a 24-hour bound.

**Dependencies**:
- Wave 4: builds after the wave 3 merges; rank 19 follows 001's grant guard (rank 2).

**Deliverables**:
- A grant target (recipient, channel or domain) checked before a grant answers
- An append-only grant history: issue, replace and revoke events
- The same-user secrets model written down, the keychain backend preferred where available, and base64, hex and URL-encoded variants matched
- A per-actor refusal count and at most one reply to a stranger per cooldown
- One ADR per item in this phase's decision-record.md
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A grant covers one bot and one kind, so a send grant approves every send for 24 hours, and issuing or revoking one leaves no history (no history in state-root.ts). Dispatch states that "any bot child runs as the same OS user" and can read any stored value, so separation is detection, and the matcher has no base64, hex or URL-encoded variant (count 0). `channel-approval.ts` has no cooldown or refusal count, so a stranger in a linked group gets a reply per message.

### Purpose
Standing grants approve only what the operator meant and leave a trail, encoded leaks are caught, and strangers cannot make a bot chatty.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'any bot child runs as the same OS user' .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
378: * one a bot declares, because any bot child runs as the same OS user and
$ rg -c 'history' .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts
(no output, exit 1)
$ rg -c 'base64|hex|encodeURIComponent|decodeURIComponent' .skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts
(no output, exit 1)
$ rg -n 'cooldown|refusedCount' .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts
(no output, exit 1)
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The four empty counts show no grant history, no encoded matching and no refusal cooldown today.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write ADR-001 to ADR-003 before code: the grant target shape, the secrets model and backend preference, and the stranger cooldown.
- Let `answer --scope always` take an optional target, and check it before a grant answers; a grant with no target behaves as today.
- Append issue, replace and revoke events to a grant history file, readable with `bots grants list --history`.
- Write the same-user secrets model into the skill docs, prefer the keychain backend where the OS has one, and match base64, hex and URL-encoded forms of every stored value.
- Count refused chat messages per actor and reply to a stranger at most once per cooldown.
- Keep tests off the real keychain: under a test-runner marker the secret store uses only a scratch keychain the caller passes, and otherwise the file store, so no test run writes to the operator's login keychain.

### Out of Scope
- Separating bots by OS user - the research records same-user as the design; this phase writes it down
- Probing the Codex and Cursor sandboxes live - an operator action that spends runs, on the GPT provider only; the docs mark the answer UNKNOWN until then
- Longer or broader grants - grants stay one bot, one kind, 24 hours

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$P/decision-record.md` | Create | ADR-001 to ADR-003 |
| `$L/state-root.ts`, `$L/answer.ts`, `$L/runner.ts` | Modify | Grant target, its check and the history file |
| `$B` | Modify | answer takes a target; grants list --history |
| `$L/secret-matcher.ts`, `$L/secrets.ts` | Modify | Encoded variants; keychain preference |
| `$K/skilled-bot-execution/references/` (secrets model page) | Modify, Create | The same-user model written down |
| `$L/channel-approval.ts` | Modify | Refusal count and cooldown |
| `$R/tests/state-root.vitest.ts`, `answer.vitest.ts`, `secret-matcher.vitest.ts`, `secrets.vitest.ts`, `channel-approval.vitest.ts` | Modify | One case per behavior |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-001 | ADR-001 to ADR-003 exist before the code they govern. |
| REQ-002 | A grant with a target answers only for an action whose recipient, channel or domain matches; any other action asks. |
| REQ-003 | Every grant issue, replace and revoke appends one line to the history file, and history survives a revoke. |
| REQ-004 | A stored value leaked as base64, hex or URL-encoded text is caught by the matcher. |
| REQ-005 | The skill docs state the same-OS-user secrets boundary and mark the Codex and Cursor sandbox defaults UNKNOWN until probed. |
| REQ-006 | A stranger gets at most one refusal reply per cooldown, and every refused message is counted. |
| REQ-007 | Under a test-runner marker (`VITEST` or `SKILLED_BOTS_TEST`), the secret store never reaches the OS keychain unless the caller passes a scratch `keychainPath`; without one it uses the file store. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run --no-coverage tests/state-root.vitest.ts tests/answer.vitest.ts tests/secret-matcher.vitest.ts tests/channel-approval.vitest.ts` prints 0 failed.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 001's grant guard in the runner | Two grant checks could disagree | Build after the wave 3 merges; the target check sits in the same function as the warning guard. |
| Risk | Encoded matching flags harmless text | Med | Match only encodings of whole stored values at least 12 bytes long, as the ADR fixes. |
| Risk | The keychain preference changes where an existing install reads secrets | Med | Prefer it for new values only; existing values stay where they are until the operator moves them. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Encoded matching adds under 5 ms per 100 KB of output with 20 stored values, measured once and recorded.

### Security
- **NFR-S01**: The history file holds grant ids, bots, kinds, targets and times, never a secret value.
- **NFR-S02**: A target check fails closed: an action with no readable target asks.

### Reliability
- **NFR-R01**: A history append that fails does not block the grant change and logs one line.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No stored secrets: the matcher builds no variants and passes all output.
- Maximum input: A 1 MB output with 50 stored values is matched within the NFR bound.
- Failure path: A malformed target on answer exits 2 with a usage refusal.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 16/25 | About 550 LOC over 10 files |
| Risk | 15/25 | Approval and secret handling |
| Research | 8/20 | Three design notes; one UNKNOWN left to an operator probe |
| **Total** | **39/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Do the Codex and Cursor OS sandboxes deny reads of the state root, or network egress? UNKNOWN; settled by an operator probe, listed in the parent spec, never with a bypass or skip-permission mode.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, ranks 19, 20, 27
