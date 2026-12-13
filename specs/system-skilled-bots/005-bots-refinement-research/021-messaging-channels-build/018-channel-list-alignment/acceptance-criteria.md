---
title: "Acceptance Criteria: Phase 18: channel-list-alignment"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "channel list alignment acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/018-channel-list-alignment"
    last_updated_at: "2026-12-13T08:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-018"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 18: channel-list-alignment

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 018-channel-list-alignment
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
| --- | --- | --- | --- | --- | --- |
| AC-001 | REQ-001 | Given each `CONFIGURED_CHANNELS` entry with a fake transport, When its listener starts, faults and is refused, Then its health file reads ok, then failed, then halted with the refusal reason | `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts` exits 0, with one case per channel including whatsapp, ntfy, webpush, imessage, sms, email and matrix | Unmet | - |
| AC-002 | REQ-002 | Given the help text, When `bots --help` prints, Then the `channel link` entry names every network channel and the `channel listen` entry names every channel, both from `channelLists()` | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t help` exits 0 | Unmet | - |
| AC-003 | REQ-003 | Given the schedule doc and the three run assets, When the guard reads them, Then each states the registry rule and no hand list of four names remains | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t command`, and `rg -c 'telegram, slack, signal or whatsapp' .skilled/commands/bots` prints nothing | Unmet | - |
| AC-004 | REQ-004 | Given the guard's site table, When a listed site misses a channel that is not excluded, Then the guard fails and names the site and the channel | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts` exits 0, and its `guard fails` case shows a mutated site is reported | Unmet | - |
| AC-005 | REQ-005 | Given the playbook scenario's Turn 6, When it runs, Then it reads the delivery list at runtime and expects `desktop` plus every network channel | `rg -n 'CHANNEL_NAMES\|known:' .skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md` prints the runtime read and no fixed count | Unmet | - |
| AC-006 | REQ-006 | Given the operator docs and the command catalog, When the guard reads their list sites, Then each names every channel it should or points at the channel reference | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t operator` exits 0 | Unmet | - |
| AC-007 | REQ-007 | Given the reference, architecture and catalog sites, When the guard reads them, Then each capability-scoped list equals its `CAPABILITY_MATRIX` or descriptor filter and each full list names every channel | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t reference` exits 0 | Unmet | - |
| AC-008 | REQ-008 | Given the three tests with channel loops, When they run, Then their channel sets come from the registry and include discord, teams, email and matrix where the capability holds | `npx vitest run --no-coverage tests/answer.vitest.ts tests/channel-transports.vitest.ts tests/installer.vitest.ts` exits 0 | Unmet | - |
| AC-009 | REQ-009 | Given the regenerated golden output, When it is diffed against `BASE`, Then only channel-list lines change | The T007 diff check in `tasks.md` prints nothing beyond rewrapped help lines named in `goal.md`, and `npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` exits 0 without `BOTS_GOLDEN_UPDATE` | Unmet | - |
| AC-010 | REQ-010 | Given the audit's 43 confirmed and 10 critic items, When the build closes, Then each has a closed ledger row and no refuted item changed | `rg -c '^\| [CN][0-9]+ ' goal.md` prints 53 with no row `open`, and `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 | Unmet | - |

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

Nothing is built yet; every row is Unmet until the build marks it with observed evidence.
<!-- /ANCHOR:closure -->
