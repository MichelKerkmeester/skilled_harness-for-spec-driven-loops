---
title: "Acceptance Criteria: Phase 2: headless-executor-logins"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "headless executor logins acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/002-headless-executor-logins"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-002"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: headless-executor-logins

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-headless-executor-logins
**Level:** 2
**Status:** In Review
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a fake claude and an empty HOME, When the probe runs with and without the token, Then it passes and fails respectively | Observed: `tests/executor-login.vitest.ts` 19 passed, 0 failed, after the review and re-check fixes. The fake claude passes with `CLAUDE_CODE_OAUTH_TOKEN` and fails `not logged in` without it, HOME an empty folder | Met | - |
| AC-002 | REQ-002 | Given a job env with ANTHROPIC_API_KEY, When it installs without --metered, Then the install is refused and no unit file exists | Observed: `tests/installer.vitest.ts -t "metered provider key"` 6 passed: the refusal for each of the six metered names leaves no file in the agents folder, no scheduler call and no install record, `--metered` installs, and an unreadable scheduler environment refuses `scheduler-env-unreadable`. `tests/systemd-backend.vitest.ts` 15 passed: the systemd case refuses with no unit and no job document | Met | - |
| AC-003 | REQ-003 | Given a linux platform stub and a plain Mistral key, When a Vibe bot dispatches, Then it is refused unless the bot opts in | Observed: in `tests/executor-login.vitest.ts`, platform `linux` with a plain key returns `vibe-metered-key` with no dispatch, and `metered: true` dispatches. Against the base tree the same refusal case fails, the run dispatching clean | Met | - |
| AC-004 | REQ-004 | Given a fake that passes its status check but fails a prompt, When the probe runs, Then it fails | Observed: the status-only case passes its `auth status` check (exit 0, `Logged in`) and the probe still fails `not logged in` | Met | - |
| AC-005 | REQ-005 | Given the amended SKILL.md files, When grepped, Then each names both paths | Observed: `rg setup-token` on cli-claude-code prints 5 lines, `rg -i 'shared host'` on cli-codex prints 1 | Met | - |
| AC-006 | REQ-006 | Given the docs, When grepped, Then both sections exist | Observed: `rg CLAUDE_CODE_OAUTH_TOKEN` on the install guide prints 1 line, `rg LLMGATEWAY_API_KEY` on custom-providers prints 4 | Met | - |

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

Every row is Met, each by a command run in worktree `698-r022-002` on 2026-12-13. The packet itself stays In Review, as in spec.md and goal.md, until goal criterion 4 holds: one full deep-loop suite run with 0 failed.
<!-- /ANCHOR:closure -->
