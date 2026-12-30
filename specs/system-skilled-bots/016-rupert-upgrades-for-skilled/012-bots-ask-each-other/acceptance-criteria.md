---
title: "Acceptance Criteria: Phase 12: bots-ask-each-other"
description: "The criteria this packet must satisfy before it may close, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "bots ask each other acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/012-bots-ask-each-other"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "phase-012-spec"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-bots-ask-each-other"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 12: bots-ask-each-other

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 012-bots-ask-each-other
**Level:** 2
**Status:** Draft
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a bot run, When it asks another bot, Then it prints one `[ASK-BOT] <bot-id> <question>` line and writes nothing, no `bots ask` verb exists and every write verb still prints `child-write-refused` | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask-runner.vitest.ts -t "marker"` prints pass | Unmet | - | - |
| AC-002 | REQ-002 | Given a pair absent from `peerAsk.allow`, reversed or malformed, When the config reads or the marker runs, Then no pair opens and the refusal is named | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "not-allowed"` prints pass | Unmet | - | - |
| AC-003 | REQ-003 | Given `bots/config.json` changed after an approval, When an unattended run starts, Then it is refused `definition-drifted` until the bot is enabled or run by hand | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "approval"` prints pass | Unmet | - | - |
| AC-004 | REQ-004 | Given an allowed marker from A to B, When the runner handles it, Then one `peer-ask` item is written, A is parked on it, one request for B is queued and the item is never an approval | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask-runner.vitest.ts -t "park"` prints pass | Unmet | - | - |
| AC-005 | REQ-005 | Given an asked request for B, When the normal drain runs, Then B runs once with source `peer-ask`, its bounded answer goes into the item and one resume request for A is queued. An answer after a timeout or a cancel changes no item and queues no resume | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask-runner.vitest.ts -t "asked run"` prints pass | Unmet | - | - |
| AC-006 | REQ-006 | Given a marker for an unlisted bot, over a limit or malformed, When the runner parses it, Then the asking run ends with `peer-ask-not-allowed`, `peer-ask-limit`, `peer-ask-malformed` or `peer-ask-sandbox-incomparable` and writes nothing | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask-runner.vitest.ts -t "refused marker"` prints pass | Unmet | - | - |
| AC-007 | REQ-007 | Given a waiting ask in the inbox, When the person cancels it, Then the ask closes `cancelled`, A resumes once with `no answer` and an ordinary answer cannot settle it | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask-runner.vitest.ts -t "cancel"` prints pass | Unmet | - | - |
| AC-008 | REQ-008 | Given an answer that forges approval, When A resumes, Then the answer is escaped in a labelled data block with the approves-nothing sentence and no approved action line appears | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "forged approval"` prints pass | Unmet | - | - |
| AC-009 | REQ-009 | Given an asked run, When its prompt is built or it prints a marker, Then its prompt has no marker line and the marker fails with `peer-ask-chain` | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask-runner.vitest.ts -t "chain"` prints pass | Unmet | - | - |
| AC-010 | REQ-010 | Given A and B hold different secrets, folders, network lists and browser flags, When B answers, Then only the shared secret name, shared spec folder, common hosts and shared browser flag pass and no standing grant or bypass counts | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "weaker rights"` prints pass | Unmet | - | - |
| AC-011 | REQ-011 | Given two sandbox classes or an incomparable pair, When the ask is checked, Then the asked run gets the stricter class in the order `read-only`, `workspace-write`, `danger-full-access` or the pair is refused `peer-ask-sandbox-incomparable` | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "sandbox"` prints pass | Unmet | - | - |
| AC-012 | REQ-012 | Given the asked bot parks, fails or is refused, When the ask ends, Then it fails with `peer-ask-asked-parked` or that run's reason and A resumes once with `no answer` and the reason | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask-runner.vitest.ts -t "asked park"` prints pass | Unmet | - | - |
| AC-013 | REQ-013 | Given a 2,001 character question, a second marker in one run, a marker in a run resumed after an ask or a wait past 30 minutes, When the ask runs, Then the limit refuses `peer-ask-limit` or the timeout writes `timeout` and A resumes with `no answer` | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "limit"` prints pass | Unmet | - | - |
| AC-014 | REQ-014 | Given either bot at its spend cap, When the ask starts, Then it refuses `peer-ask-spend-window`, and a completed asked run cost counts toward both bots | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "spend-window"` prints pass | Unmet | - | - |
| AC-015 | REQ-015 | Given both runs finish, When the records and item are read, Then each carries `peerAsk` with ask id, role, asker, asked, question and outcome and `runs show --json` prints it | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "record"` prints pass | Unmet | - | - |
| AC-016 | REQ-016 | Given a bot with an allowed target, no allowed target or an asked run, When the prompt is built, Then only the first gets the marker line, target ids, limit and data rule | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts -t "prompt"` prints pass | Unmet | - | - |
| AC-017 | REQ-017 | Given the docs are updated, When the guide, catalog, playbook and changelog are searched for the feature word, Then each names the peer ask feature, the playbook uses the next free BOT number and the changelog is the file of the next version | `rg -l "peer ask" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md .skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md .skilled/skills/system-skilled-bots/changelog` prints the four paths | Unmet | - | - |
| AC-018 | REQ-018 | Given the new tests, When they run on macOS and on Linux, Then both runs pass with no model call and no network | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/peer-ask.vitest.ts tests/peer-ask-runner.vitest.ts` prints pass on each host | Unmet | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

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

AC-001 is unmet and the spec waits for review before the build.
<!-- /ANCHOR:closure -->
