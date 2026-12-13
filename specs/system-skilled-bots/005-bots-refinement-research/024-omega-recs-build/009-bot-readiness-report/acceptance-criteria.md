---
title: "Acceptance Criteria: Phase 9: bot-readiness-report"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "bot readiness report acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/009-bot-readiness-report"
    last_updated_at: "2026-12-13T08:27:42Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Build the phase in its own worktree after 022/004 merges, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-024-009"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: bot-readiness-report

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 009-bot-readiness-report
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a bot declaring `secrets: deploy-key`, When the vault index has no row, a file row, or a keychain row with no keychain program, Then the report shows `secret-missing`, no secret gap, and `secret-unreadable` in turn | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "secret gap")` prints 0 failed. It fails before the change, because `lib/readiness.ts` does not exist | Pending | - |
| AC-002 | REQ-002 | Given an enabled cron bot, When it has no approval and then a drifted one, Then the report shows `definition-unapproved` and then `definition-drifted` naming `bots/<id>/BOT.md`, and a manual bot shows no approval gap | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "approval gap")` prints 0 failed. It fails before the change, because `lib/readiness.ts` does not exist | Pending | - |
| AC-003 | REQ-003 | Given a setup record proving `cli-claude-code` only, When a `cli-codex` bot and a `cli-claude-code` bot are read, Then only the first shows `login-unproven` and the spy prober is called 0 times | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "executor-login gap")` prints 0 failed. It fails before the change, because `lib/readiness.ts` does not exist | Pending | - |
| AC-004 | REQ-004 | Given targets `telegram:123` with no config, an unlinked SMS number, and a linked ntfy reply path with no answer key, When each bot is read, Then the report shows `telegram-not-set-up`, `channel-not-linked` and `ntfy-answer-key-unset`, and a `local-only` bot shows none | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "channel gap")` prints 0 failed. It fails before the change, because `lib/readiness.ts` does not exist | Pending | - |
| AC-005 | REQ-005 | Given enabled cron bots with no install record, a `needs-reinstall` row and a held record, When each is read, Then the report shows `schedule-not-installed`, `schedule-needs-reinstall` with its reasons and `schedule-held`, and manual or queue bots show none | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "schedule gap")` prints 0 failed. It fails before the change, because `lib/readiness.ts` does not exist | Pending | - |
| AC-006 | REQ-006 | Given the host check faked to return one unsettled row, When the report is read, Then `host` holds that row with its fix and every bot reads `ready: false`, and with every row settled `host` is empty | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "host leg")` prints 0 failed. It fails before the change, because `lib/readiness.ts` does not exist | Pending | - |
| AC-007 | REQ-007 | Given a temp checkout with one ready and one gapped bot, When `bots status --ready`, `--json`, `--bot <id>`, `--bot nosuch` and `--ready --rebuild` run, Then the exits are 1, 1, 0 for the ready bot, usage and usage, and the JSON has `version`, `host` and `bots` | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "cli")` prints 0 failed. It fails before the change, because `bots status` refuses `--ready` as an unknown option | Pending | - |
| AC-008 | REQ-008 | Given a fake file-backed secret value in the vault, When every readiness case runs, Then the value appears in no stdout, stderr or JSON, and the state root file list and modification times are equal before and after | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "no leak and no write")` prints 0 failed. It fails before the change, because `lib/readiness.ts` does not exist | Pending | - |
| AC-009 | REQ-009 | Given one BOT.md that does not parse beside a valid bot, When the report is read, Then the broken bot has one `definition-unreadable` gap naming `/doctor:bots` and the valid bot is still reported | `(cd $R && npx vitest run tests/readiness.vitest.ts -t "definition gap")` prints 0 failed. It fails before the change, because `lib/readiness.ts` does not exist | Pending | - |
| AC-010 | REQ-010 | Given the doctor route, When its auto and confirm workflows are read, Then each runs `bots status --ready --json --repo "{root}"` once after the listener leg and says the leg never changes STATUS | `rg -n 'status --ready' .skilled/commands/doctor/assets/doctor-bots-auto.yaml .skilled/commands/doctor/assets/doctor-bots-confirm.yaml` prints one line per file. It exits 1 before the change | Pending | - |
| AC-011 | REQ-011 | Given the start commit's status payload, When `bots status` and `bots status --json` run without `--ready`, Then the output equals the golden and the JSON keys equal the existing key test | `(cd $R && npx vitest run tests/status.vitest.ts tests/cli-golden-output.vitest.ts tests/readiness.vitest.ts -t "status unchanged")` prints 0 failed. This is a guard: the `status unchanged` case is new and fails before only for its missing name, so its proof is that the existing status and golden suites still pass | Pending | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Pending` | Not yet built or checked. Blocks closure like `Unmet`. |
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

Every row is Pending until the phase is built in its own worktree after 022/004 merges and each criterion's command prints the stated result there.
<!-- /ANCHOR:closure -->
