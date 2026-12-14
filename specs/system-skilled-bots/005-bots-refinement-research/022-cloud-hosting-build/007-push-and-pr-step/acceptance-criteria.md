---
title: "Acceptance Criteria: Phase 7: push-and-pr-step"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "push and pr step acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/007-push-and-pr-step"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with the observed test result"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-007"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: push-and-pr-step

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 007-push-and-pr-step
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a bare remote and the fake API, When the bot runs and commits, Then the branch is on the remote and one PR is created | `(cd $R && npx vitest run tests/pull-request.vitest.ts)` prints 0 failed, the push-and-open case included. Observed: 30 passed (30) after the fifth review round; "pushes the bot branch to the remote and opens one App pull request for it" shows the branch on the bare remote at the local tip and exactly one create call with head the branch and base `main` | Met | - |
| AC-002 | REQ-002 | Given an open PR for the branch, When the bot runs again, Then no second create call is made | The update case prints 0 failed. Observed: "pushes a second run on the same branch and updates the open pull request without a second create" passed: second step `updated` #1, remote at the new tip, one create call in total | Met | - |
| AC-003 | REQ-003 | Given a bot whose branch is main, When the step runs, Then it is refused and the remote is unchanged | The protected-branch case prints 0 failed. Observed: "refuses to push the base or a default branch and leaves the remote unchanged" passed: `main` and a branch equal to its base both refused `push-protected-branch`, remote holds no ref, the fake saw no request | Met | - |
| AC-004 | REQ-004 | Given the worktree after a push, When its config is read, Then the remote URL equals the one before | The remote URL case prints 0 failed. Observed: "leaves the remote URL as it was and writes no credential or token into the checkout config" passed: `remote.origin.url` equals the URL before, no `credential.` key, no issued token in `git config --list` | Met | - |
| AC-005 | REQ-005 | Given a run that made no commit, When the step runs, Then nothing is pushed | The no-commit case prints 0 failed. Observed: "pushes nothing and opens nothing for a run that made no commit" passed: record `pr: none (no commits)`, bare remote empty, the fake saw no request | Met | - |
| AC-006 | REQ-006 | Given a chat-linked bot, When the PR opens, Then the message holds the URL | The delivery case prints 0 failed. Observed: "puts the pull request URL in the message a chat-linked bot is sent" passed: the queued telegram notice holds `pr: opened #1 https://github.com/acme/tool/pull/1` | Met | - |
| AC-007 | REQ-007 | Given an existing fixture bot, When it runs, Then its record matches today's shape | `(cd $R && npx vitest run tests/runner.vitest.ts)` prints 0 failed unchanged. Observed: `runner.vitest.ts` passed unchanged in the final targeted run, and "keeps the record of a bot that does not opt in free of any pull request field" passed. After the fifth round, "takes no baseline and raises no config notice for a bot that does not opt in" passed: a bot without `deliver` that writes the shared config raises no item, and its parked tree keeps no baseline | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every row is Met in worktree `706-r022-007`. The whole bots vitest suite is the coordinator's merge gate under the builder brief, so this phase ran the targeted files its change reaches.
<!-- /ANCHOR:closure -->
