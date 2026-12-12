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
    completion_pct: 0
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
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a fake claude and an empty HOME, When the probe runs with and without the token, Then it passes and fails respectively | `(cd $R && npx vitest run tests/executor-login.vitest.ts)` prints 0 failed, both cases included | Unmet | - |
| AC-002 | REQ-002 | Given a job env with ANTHROPIC_API_KEY, When it installs without --metered, Then the install is refused and no unit file exists | `(cd $R && npx vitest run tests/installer.vitest.ts)` prints 0 failed, the refusal and the no-file check included | Unmet | - |
| AC-003 | REQ-003 | Given a linux platform stub and a plain Mistral key, When a Vibe bot dispatches, Then it is refused unless the bot opts in | `(cd $R && npx vitest run tests/executor-login.vitest.ts)` prints 0 failed, both the refusal and the opt-in case included | Unmet | - |
| AC-004 | REQ-004 | Given a fake that passes its status check but fails a prompt, When the probe runs, Then it fails | The probe test case for a status-only fake prints 0 failed | Unmet | - |
| AC-005 | REQ-005 | Given the amended SKILL.md files, When grepped, Then each names both paths | `rg -n 'setup-token' .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md` and `rg -n -i 'shared host' .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md` each print at least one line | Unmet | - |
| AC-006 | REQ-006 | Given the docs, When grepped, Then both sections exist | `rg -n 'CLAUDE_CODE_OAUTH_TOKEN' $S/INSTALL-GUIDE.md` and `rg -n 'LLMGATEWAY_API_KEY' .pi/custom-providers.md` each print at least one line | Unmet | - |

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

**Closeable:** No

Every row is Unmet until the phase is built in its own worktree and each criterion's command prints the stated result there.
<!-- /ANCHOR:closure -->
