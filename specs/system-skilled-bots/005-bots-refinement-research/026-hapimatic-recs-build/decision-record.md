---
title: "Decision Record: hapimatic recommendations build"
description: "Operator answers and build-time choices for the four hapimatic-core recommendations built on the bots integration branch overnight 2026-12-17 to 18."
trigger_phrases:
  - "hapimatic recs build decisions"
  - "026 decision record"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build"
    last_updated_at: "2026-12-18T01:00:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Recorded the operator answers and the overnight build choices"
    next_safe_action: "Operator reviews the open ends in ADR-002 to ADR-004"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "03d2c2b4-99d0-49fc-9a41-f3ed5dcfbfc2"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: hapimatic recommendations build

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

## Operator Answers

| ID | Date | Topic | Question | Options | Answer |
|----|------|-------|----------|---------|--------|
| Q001 | 2026-12-17 | Final push | Once all four 026 phases are built, reviewed, merged into 679 and the whole gate is green, may I run sk-git's finish flow to merge 679 into main and push origin main without stopping to ask? | Ask me before main (Recommended); Pre-approve main + push | Pre-approve main + push |
| Q002 | 2026-12-17 | Overnight autonomy | How should the build proceed while the operator sleeps? | Stop on each question; Continue on the recommended path | "continue autonomously and finish all phases dont stop and wait for me to answer stuff, do as reccomended according to plans / goals" |
| Q003 | 2026-12-18 | Open ends | Which of the open items from the hapimatic build should I fix? | fanout-pool type errors; Two review P2s; Worktree cleanup; Answers + keychain sweep | All four picked |
| Q004 | 2026-12-18 | Push main | Once the post-merge gate on main is fully green, may I push main to origin? | Push if green (Recommended); Don't push | Push if green |
| Q005 | 2026-12-18 | Sweep | Delete the four skilled-bots keychain test items, and what of the 439 orphaned pending answers? | Delete all four / Keep; Leave them / Delete orphan queues | Delete all four; Leave them |
| Q006 | 2026-12-18 | Worktrees | Worktrees 679 and 726 hold only untracked mirrors and 763 holds one report: what should happen? | Remove, save report (Recommended); Remove all, drop report; Keep all three | Remove, save report |

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Build 004 beside 002 instead of after it

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-18 |
| **Deciders** | Orchestrating session, under the operator's overnight grant |

---

<!-- ANCHOR:adr-001-context -->
### Context

The hand-over note ordered 004 after 002 because both change `runner.ts`. The parent decision D3 only requires 001 to merge before 002.

### Constraints

- The 002 edit sits in the failed `RunOutcome` type and its builder. The 004 edit sits in `buildRecord`.
- No question could be asked overnight.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: build 004 inline on its own worktree while DeepSeek built 002, then merge 004 first.

**How it works**: both worktrees branched from the integration branch after 001 merged. 002 merged on top of 004 with no conflict, and the whole gate ran on the result.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Build in parallel** | Saves the length of one build | A merge conflict was possible | 8/10 |
| Build in sequence | No conflict risk | One more build waits | 6/10 |

**Why this one**: the two edits touch different functions, so the risk was small and a conflict would have been found at merge time.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- The build finished sooner.

**What it costs**:
- None observed. The merge was clean.

| Risk | Impact | Mitigation |
|------|--------|------------|
| Hidden interaction in `runner.ts` | M | The whole bots suite ran after both merges |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The night was time-bound |
| 2 | **Beyond Local Maxima?** | PASS | Both orders were weighed |
| 3 | **Sufficient?** | PASS | The gate covers both changes together |
| 4 | **Fits Goal?** | PASS | D3 holds |
| 5 | **Open Horizons?** | PASS | No lasting effect |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- Merge order on the integration branch became 003, 001, 004, 002.

**How to roll back**: revert the merge commits on the integration branch.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Leave the deep-loop typecheck:tests failure out of scope

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Superseded: `005-open-ends` fixed the `fanout-pool.vitest.ts` type errors on 2026-12-18 |
| **Date** | 2026-12-18 |
| **Deciders** | Orchestrating session, under the operator's overnight grant |

---

<!-- ANCHOR:adr-002-context -->
### Context

002's goal asks `npm run typecheck:tests` in the deep-loop runtime to exit 0. It exits 2 with four errors in `tests/unit/fanout-pool.vitest.ts`, where `pool` is not a property of `PoolItem`.

### Constraints

- The same four errors appear on `main` and on the integration branch without 002.
- That file is outside every 026 phase's scope.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: leave the file alone and report the failure as an open end.

**How it works**: 002's task T016 stays unticked and its goal log names the cause. The parent completion criteria do not include `typecheck:tests`.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Leave it and report** | Keeps the scope lock | One child row stays open | 8/10 |
| Fix the test types | Child row closes | Changes a file no phase owns | 4/10 |

**Why this one**: the scope lock forbids changing files outside the phase, and the failure predates the build.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- The merged change stays inside its named files.

**What it costs**:
- `typecheck:tests` stays red until someone fixes `fanout-pool.vitest.ts`.

| Risk | Impact | Mitigation |
|------|--------|------------|
| The red check hides a new error | L | The error count is four on main and stays four |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | A child criterion could not be met in scope |
| 2 | **Beyond Local Maxima?** | PASS | Fixing it was weighed |
| 3 | **Sufficient?** | PASS | Main and the branch both checked |
| 4 | **Fits Goal?** | PASS | Parent criteria do not name it |
| 5 | **Open Horizons?** | PASS | A later fix is unblocked |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- Nothing in code. The open end is reported to the operator.

**How to roll back**: not applicable.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Keep the double-space search result in 003

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Superseded: on 2026-12-18 the operator chose to fix the P2, and `005-open-ends` folds whitespace runs in both the text and the query |
| **Date** | 2026-12-18 |
| **Deciders** | Orchestrating session, under the operator's overnight grant |

---

<!-- ANCHOR:adr-003-context -->
### Context

The review of 003 raised one P2: a message with two spaces between words that wraps at that point does not match a search phrase with one space.

### Constraints

- An unwrapped line with two spaces does not match a one-space phrase either.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: keep the behavior, since wrapped and unwrapped text now agree.

**How it works**: no change. The finding is recorded here.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Keep it** | Wrapped and unwrapped search agree | Two-space text needs a two-space phrase | 7/10 |
| Collapse whitespace | Looser match | Differs from unwrapped search | 5/10 |

**Why this one**: the change set out to make wrapped rows behave like one line, and they do.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- No new behavior to explain.

**What it costs**:
- A rare two-space message needs an exact phrase.

| Risk | Impact | Mitigation |
|------|--------|------------|
| A user misses a hit | L | Search the shorter phrase |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | A review finding needs a disposition |
| 2 | **Beyond Local Maxima?** | PASS | Collapsing was weighed |
| 3 | **Sufficient?** | PASS | Matches unwrapped behavior |
| 4 | **Fits Goal?** | PASS | The goal is wrapped rows |
| 5 | **Open Horizons?** | PASS | A later change can collapse spaces |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- Nothing.

**How to roll back**: not applicable.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->
