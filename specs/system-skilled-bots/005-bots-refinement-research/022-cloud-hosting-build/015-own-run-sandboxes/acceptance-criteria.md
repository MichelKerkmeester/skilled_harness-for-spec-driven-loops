---
title: "Acceptance Criteria: Phase 15: own-run-sandboxes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "own run sandboxes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/015-own-run-sandboxes"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-015"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 15: own-run-sandboxes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 015-own-run-sandboxes
**Level:** 3
**Status:** Implemented
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the fake provider, When the bot runs, Then the commit is pushed and the sandbox is destroyed | `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:272`: `npx vitest run --no-coverage tests/sandbox.vitest.ts tests/sandbox-adapters.vitest.ts` passed 2 files, 32 tests, 0 failed, exit 0; the end-to-end case opened the pull request, saw the commit on the remote branch, and left the fake sandbox root empty | Met | - |
| AC-002 | REQ-002 | Given a sandboxed run, When its files and env are listed, Then no state root path, vault file or real key appears | `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:420` and `:504`: the isolation case passed with no state root path, vault sentinel, host model key, App private key or vault file in the sandbox files or environment, and the gateway token case kept the host key out | Met | - |
| AC-003 | REQ-003 | Given each failure, When the run ends, Then destroy was called | `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:547`, `:557`, `:587`, `:604`, `:613`, `:625`, `:650`, `:659`: provider down, executor unavailable, disk limit, non-zero exit, provider throw, abort, retry and sandbox-leaked cases all passed with destroy recorded | Met | - |
| AC-004 | REQ-004 | Given an ordinary bot, When it runs, Then the runner suite is unchanged | `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:301`: absent-provider case passed with the fake provider root beneath a regular file, proving no sandbox was created. This phase changed `dispatch.ts` and `repo-config.ts`; `npx vitest run --no-coverage tests/runner.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts` passed 3 files, 185 tests, 0 failed, exit 0 | Met | - |
| AC-005 | REQ-005 | Given each fake API, When the adapter runs a fixture, Then the recorded requests match the documented shapes | `.skilled/skills/system-skilled-bots/runtime/tests/sandbox-adapters.vitest.ts:152`, `:219`, `:245`, `:316`, `:342`, `:371`: E2B and Daytona create, upload, exec, download and destroy shapes matched the loopback fakes, each API key came only from the vault, and aborted/timed-out and stalled requests were bounded; 9 adapter tests passed | Met | - |
| AC-006 | REQ-006 | Given a hung fake executor, When the bound passes, Then the sandbox is destroyed | `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:638`, `:676`, `:711`, `:727`: the fake-clock bound case passed, returned `timeout`, destroyed the sandbox and left the fake root empty; the E2B abort and create-time abort cases ended `timeout`, and the budget-bound case ended `maxDurationReached` with class `budget` | Met | - |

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

All six criteria are Met: AC-001, AC-002, AC-003, AC-005 and AC-006 on the named sandbox test run (2 files, 32 tests, 0 failed, exit 0) and typecheck (exit 0), and AC-004 on the runner, dispatch and repo-config suite run (3 files, 185 tests, 0 failed, exit 0) with the absent-provider case proving no sandbox is created when `sandbox.provider` is absent. `dispatch.ts` and `repo-config.ts` were changed by this phase and are covered by that suite.
<!-- /ANCHOR:closure -->
