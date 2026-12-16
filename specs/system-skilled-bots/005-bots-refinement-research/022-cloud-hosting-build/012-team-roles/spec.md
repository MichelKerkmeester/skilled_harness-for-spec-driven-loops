---
title: "Feature Specification: Phase 12: team-roles"
description: "The roster is an owner plus equal members, and a definition approval records only the act, so with a second person every member can approve every kind and no record says who approved a definition. This phase adds per-bot owners, per-kind approvers and an actor on every approval, off until a second approver exists."
trigger_phrases:
  - "team roles"
  - "phase 12 team roles"
  - "bots team roles approvers"
  - "per kind approver list"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: team-roles

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 15 |
| **Predecessor** | 011-egress-allowlist |
| **Successor** | 013-shared-state-lease |
| **Handoff Criteria** | With per-kind approver lists set, only listed approvers can answer that kind, every definition approval names its actor, and with no lists the behaviour is today's |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 10 of the cloud hosting research (wave 4, effort M (about 1 week), risk Medium).

**Scope Boundary**: Roster roles, per-kind approvers, the actor on definition approvals and per-owner credentials. Built default-off: the research starts this recommendation only on a named trigger, so the build ships switched off and the operator's decision (see the parent spec's operator actions) is what turns it on.

**Dependencies**:
- 002-headless-executor-logins (API keys on a shared host)
- 009-approval-narrowing (the ungated kinds the approver lists cover)
- Turning roles on waits for operator action OA9: a second approver exists

**Deliverables**:
- Roster schema 2: a per-bot owner and approvers per action kind, defaulting to today's flat roster
- An approver check per action kind in the answer path
- `approvedByActor` on every definition approval
- Executor credentials looked up in the bot owner's vault namespace
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The roster is one owner plus members who are all equal approvers, and a definition approval records only the act (`install`, `enable` or `manual-run`), not who did it, though the install record does name the installing operator. With a second person, every member could approve every action kind on every bot, and no approval record would say who approved a definition. The terms also forbid sharing one subscription account between people.

### Purpose
Once a second approver exists, each bot has an owner, each action kind its approvers, every definition approval names its actor, and each owner's runs use that owner's own keys.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'roster.members.includes' .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts
103:  return roster.members.includes(name) ? 'approver' : 'not-approver';
165:      if (roster.owner === name || roster.members.includes(name)) return { ok: true, value: { written: false } };
207:      if (!roster.members.includes(name)) return { ok: true, value: { removed: false } };
$ rg -n "export type ApprovalSource" .skilled/skills/system-skilled-bots/runtime/lib/approval.ts
28:export type ApprovalSource = 'install' | 'enable' | 'manual-run';
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add roster schema 2 with a per-bot `owner` and `approvers` per action kind; a schema 1 roster reads as today: the owner and every member approve everything.
- Check the answering actor against the action kind's approver list in the answer path, refusing `not-approver-for-kind`.
- Write `approvedByActor` (the OS user or `--as` name) on every definition approval, alongside the existing `approvedBy` act.
- Look up executor credentials in the bot owner's vault namespace on a host with more than one owner, refusing a run whose owner has none.

### Out of Scope
- A shared control plane - phases 013 and 014.
- Sharing one subscription between people - the terms forbid it; a shared host uses each owner's API keys.
- Turning roles on - operator action OA9.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts | Modify | Roster schema 2 and the per-kind check |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Modify | Call the per-kind check |
| .skilled/skills/system-skilled-bots/runtime/lib/approval.ts | Modify | `approvedByActor` |
| .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts | Modify | Owner vault namespaces |
| .skilled/skills/system-skilled-bots/runtime/tests/team-roles.vitest.ts | Create | Per-kind check, schema 1 default, actor, owner keys |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | Team roles |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With a schema 2 roster that lists only `alice` for `external-send`, an answer by `bob` to an external-send item is refused `not-approver-for-kind` and one by `alice` is accepted. |
| REQ-002 | A schema 1 roster behaves exactly as today: the owner and every member approve every kind. |
| REQ-003 | Every definition approval written by install, enable or a manual run carries `approvedByActor`, and an approval file without it still reads. |
| REQ-004 | On a host with two owners, a run of a bot owned by `alice` reads executor credentials only from alice's vault namespace, and is refused `owner-credential-missing` when she has none. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The user guide describes owners, per-kind approvers and the rule that each person uses their own keys. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With no schema 2 roster, every existing roster and approval test passes unchanged.
- **SC-002**: With one, only listed approvers answer their kinds.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | A second approver (OA9, open question 8) | Roles have nothing to govern | Built default-off: the research starts this recommendation only on a named trigger, so the build ships switched off and the operator's decision (see the parent spec's operator actions) is what turns it on. |
| Risk | An approver without a kind list locks a bot | Med | A kind missing from the list falls back to the bot owner, never to nobody |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The per-kind check adds under 1 ms per answer.

### Security
- **NFR-S01**: An actor name comes from the terminal user or the chat link, never from the answer text.

### Reliability
- **NFR-R01**: A torn roster file refuses answers with `roster-unreadable` instead of granting.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: An empty approver list for a kind: the bot owner approves it.
- Maximum input: Fifty approvers: the check is a set lookup.
- Failure path: A roster naming an unknown bot: that entry is ignored with a warning in `bots channel --check`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 11/25 | About 550 LOC over 6 files |
| Risk | 12/25 | Authorisation for every answer |
| Research | 5/20 | Read roster and approval code |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Is a second approver coming (open question 8)? UNKNOWN; operator action OA9. The build is default-off until then.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
