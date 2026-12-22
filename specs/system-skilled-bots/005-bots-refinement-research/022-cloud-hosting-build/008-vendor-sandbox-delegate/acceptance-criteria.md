---
title: "Acceptance Criteria: Phase 8: vendor-sandbox-delegate"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "vendor sandbox delegate acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/008-vendor-sandbox-delegate"
    last_updated_at: "2026-12-16T09:40:00Z"
    last_updated_by: "opencode-worker"
    recent_action: "Built the delegated executor and met every criterion with observed test evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/delegate.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/delegate.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-008"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: vendor-sandbox-delegate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 008-vendor-sandbox-delegate
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the claude fake, When the delegated bot runs, Then the record holds the id and URL and ends finished | `(cd $R && npx vitest run tests/delegate.vitest.ts)` prints 0 failed, the claude case included. Observed: 13 passed (13), exit 0; "claude-cloud: records the vendor session id and URL and ends finished with pr pending" passed, recording `session_01FAKECLOUDSPIKE0001` and `https://claude.ai/code/session_01FAKECLOUDSPIKE0001` with `pr: pending` and an empty lease folder | Met | - |
| AC-002 | REQ-002 | Given the codex fake, When the delegated bot runs, Then the record holds the task id and ends finished | The codex case prints 0 failed. Observed: "codex-cloud: starts with codex exec --cloud, records the task id and URL and ends finished" passed, recording `task_e_fakecloudspike0001` and `https://chatgpt.com/codex/tasks/task_e_fakecloudspike0001` with `pr: pending` and an empty lease folder | Met | - |
| AC-003 | REQ-003 | Given a fake stuck in running, When the bound passes, Then the run ends timeout and the lease is free | The timeout case prints 0 failed with a fake clock. Observed: the claude and codex timeout cases passed with `minuteMs: 100`, and "timeout: ends at the poll bound with a fake clock when the reply never appears" passed with `now`/`sleep` seams, `state: "timeout"`, `polls: 2`, `now: 30000`; `leases(world)` was empty after each | Met | - |
| AC-004 | REQ-004 | Given a recorded delegated run, When a matching and an unmatched event arrive, Then only the match updates | `(cd $R && npx vitest run tests/event-intake.vitest.ts)` prints 0 failed, both cases included. Observed: 48 passed (48), exit 0; the matching `fix-parser` event wrote `pr: opened #7 https://github.com/acme/tool/pull/7` and a delivered `pull-request` entry to that run, leaving the other branch pending; the unmatched event left the record byte-for-byte unchanged | Met | - |
| AC-005 | REQ-005 | Given each vendor argv, When asserted, Then no bypass flag and no foreign provider appear | The argv case prints 0 failed. Observed: both argv/env cases passed; claude argv carried `--cloud=<task>` and `--output-format json`, codex argv began `exec --cloud`, carried `--env=env-fake`, `--` and the task, with no retired `cloud` subcommand, no provider/model/DevPass flag, no bypass flag, and no GitHub token or helper in the child environment | Met | - |
| AC-006 | REQ-006 | Given no switch, When the bot runs, Then it is refused and the fake records no call | The disabled case prints 0 failed. Observed: "disabled: refuses delegate-disabled and starts no vendor binary when the switch is absent or false" passed for absent and false; the probe recorded no call, the outcome was refused `delegate-disabled`, and no lease was held | Met | - |
| AC-007 | REQ-007 | Given an existing fixture bot, When it runs, Then the dispatch suite is unchanged | `(cd $R && npx vitest run tests/runner.vitest.ts)` prints 0 failed unchanged. Observed: 98 passed (98), 0 failed, exit 0, with `tests/runner.vitest.ts` unmodified | Met | - |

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

Every row is Met in worktree `750-r022-008` on 2026-12-16, each by a case observed passing in the named test file. The builder brief left the whole bots suite to the coordinator, so this phase ran the named acceptance files plus `tests/command-assets.vitest.ts` and `tests/cli-golden-output.vitest.ts`. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
<!-- /ANCHOR:closure -->
