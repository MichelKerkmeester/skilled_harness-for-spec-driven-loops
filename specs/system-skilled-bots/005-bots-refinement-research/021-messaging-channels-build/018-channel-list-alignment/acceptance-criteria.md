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
    last_updated_at: "2026-12-17T00:00:00Z"
    last_updated_by: "build-021-018"
    recent_action: "Built and verified the phase; every criterion met with observed evidence"
    next_safe_action: "Coordinator reviews and merges"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-018"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
| --- | --- | --- | --- | --- | --- |
| AC-001 | REQ-001 | Given each `CONFIGURED_CHANNELS` entry with a fake transport, When its listener starts, faults and is refused, Then its health file reads ok, then failed, then halted with the refusal reason | `npx vitest run --no-coverage tests/listener-health-channels.vitest.ts` exited 0: 16 passed, one case for every configured channel including whatsapp, ntfy, webpush, imessage, sms, email and matrix; `-t "no secret"` exited 0 with 1 passed. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/listener-health-channels.vitest.ts:1`. | Met | - |
| AC-002 | REQ-002 | Given the help text, When `bots --help` prints, Then the `channel link` entry names every network channel and the `channel listen` entry names every channel, both from `channelLists()` | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t help` exited 0: 1 passed; `channelLists().network` equals all 12 network channels and `helpNameList(channelLists().network)` / `.listen` are in `bots.cjs`. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/channel-list-alignment.vitest.ts:1`. | Met | - |
| AC-003 | REQ-003 | Given the schedule doc and the three run assets, When the guard reads them, Then each states the registry rule and no hand list of four names remains | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t command` exited 0: 1 passed; `rg -c 'telegram, slack, signal or whatsapp' .skilled/commands/bots` printed nothing. Evidence citation: `.skilled/commands/bots/schedule.md:17`. | Met | - |
| AC-004 | REQ-004 | Given the guard's site table, When a listed site misses a channel that is not excluded, Then the guard fails and names the site and the channel | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts` exited 0: 8 passed; `-t "guard fails"` exited 0: 2 passed, and the mutation case reported the site and missing channel. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/channel-list-alignment.vitest.ts:1`. | Met | - |
| AC-005 | REQ-005 | Given the playbook scenario's Turn 6, When it runs, Then it reads the delivery list at runtime and expects `desktop` plus every network channel | `rg -n 'CHANNEL_NAMES\|known:' .skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md` printed the runtime read of `CHANNEL_NAMES` and no fixed count. Evidence citation: `.skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md:85`. | Met | - |
| AC-006 | REQ-006 | Given the operator docs and the command catalog, When the guard reads their list sites, Then each names every channel it should or points at the channel reference | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t operator` exited 0: 1 passed. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/channel-list-alignment.vitest.ts:1`. | Met | - |
| AC-007 | REQ-007 | Given the reference, architecture and catalog sites, When the guard reads them, Then each capability-scoped list equals its `CAPABILITY_MATRIX` or descriptor filter and each full list names every channel | `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t reference` exited 0: 3 passed; every capability-scoped reference site matches its matrix or descriptor set. Evidence citation: `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md:31`. | Met | - |
| AC-008 | REQ-008 | Given the three tests with channel loops, When they run, Then their channel sets come from the registry and include discord, teams, email and matrix where the capability holds | `npx vitest run --no-coverage tests/channel-transports.vitest.ts` exited 0: 141 passed; `tests/installer.vitest.ts` exited 0: 136 passed; `tests/answer.vitest.ts` and `tests/command-assets.vitest.ts` exited 0: 90 passed together, with discord, teams, email and matrix covered. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:4050`. | Met | - |
| AC-009 | REQ-009 | Given the regenerated golden output, When it is diffed against `BASE`, Then only channel-list lines change | `BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` exited 0; the diff check printed only the rewrapped continuation line `reads, the channel name by default` named in goal.md, and the golden test passed without BOTS_GOLDEN_UPDATE. Evidence citation: `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt:185`. | Met | - |
| AC-010 | REQ-010 | Given the audit's 43 confirmed and 10 critic items, When the build closes, Then each has a closed ledger row and no refuted item changed | `rg -c '^\| [CN][0-9]+ ' goal.md` printed 53 and no ledger row reads open; `npm run typecheck` exited 0; the final combined acceptance run of 7 files had 392 passed, exit 0 (the worker brief bars the whole suite). Evidence citation: `goal.md:75`. | Met | - |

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

Every row is Met with observed evidence; the named tests, golden check and typecheck passed.
<!-- /ANCHOR:closure -->
