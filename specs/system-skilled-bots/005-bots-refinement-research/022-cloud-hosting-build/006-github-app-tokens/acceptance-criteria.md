---
title: "Acceptance Criteria: Phase 6: github-app-tokens"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "github app tokens acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/006-github-app-tokens"
    last_updated_at: "2026-12-12T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Met every criterion with observed test evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-006"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: github-app-tokens

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-github-app-tokens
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
| AC-001 | REQ-001 | Given the fake API and a test key, When a token is minted, Then the request carries the right claims and one repository | `(cd $R && npx vitest run tests/github-app.vitest.ts)` prints 0 failed, the claims and scope case included. Observed: 14 passed (14); the fake verified the RS256 JWT, `iss` 4242, `exp` at most 600 s out, and recorded `repositories: ["widgets"]`. Cases at `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:235`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:314` | Met | - |
| AC-002 | REQ-002 | Given a run token file, When git asks for the run repo and for another repo, Then only the first is answered | The helper cases print 0 failed. Observed: "answers only the run repository on https://github.com" and "hands git the token through bots git-credential, and nothing for another repository" passed; real `git credential fill` got `username=x-access-token` and the fake's token, and `acme/other` got an empty stdout. Cases at `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:403`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:433`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:466` | Met | - |
| AC-003 | REQ-003 | Given a fixture world after a mint, When every written file is grepped for the token, Then only the 0600 token file holds it | The leak case prints 0 failed. Observed: "finds the token only in the 0600 run token file after a mint and a git fill" passed, walking every file under the state root, the clone (its `.git/config` included) and HOME. Cases at `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:495` | Met | - |
| AC-004 | REQ-004 | Given each failure from the fake, When minting runs, Then the named refusal returns and no token file exists | The three refusal cases print 0 failed. Observed: `github-app-key-missing` (no request sent), `github-installation-not-found` (404), `github-auth-failed` (401, and the unreachable-API case) passed, each asserting no token file. Cases at `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:275`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:284`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:295`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:305` | Met | - |
| AC-005 | REQ-005 | Given a run that fails, When it ends, Then the token file is gone | The cleanup case prints 0 failed. Observed: "removes the run token file when the work fails, and when it succeeds" passed through `withRunToken`. After review, a SIGTERM to the holding process removes the file, and the sweep at each mint and each run start removes expired and dead-holder files. Cases at `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:522`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:372`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:384`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:364`, `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:344` | Met | - |
| AC-006 | REQ-006 | Given a block without appId, When config loads, Then it is refused with a named cause | The config case prints 0 failed. Observed: both `github config block` cases passed; a block without `appId` is refused `github.appId-invalid: required`. Cases at `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts:577` | Met | - |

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

Every row is Met, each by a case observed passing in worktree `700-r022-006` on 2026-12-12. AC-005 is met by `withRunToken`, its signal handlers and the sweep that every mint and every run start runs. The push step wires `withRunToken` into the run.
<!-- /ANCHOR:closure -->
