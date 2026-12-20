---
title: "Acceptance Criteria: Approve all from one bot for a few hours"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "bot wide bypass acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/017-bot-wide-bypass"
    last_updated_at: "2026-12-20T07:31:09Z"
    last_updated_by: "claude-code"
    recent_action: "Marked every criterion Met with evidence"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-017-bot-wide-bypass"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Approve all from one bot for a few hours

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `017-bot-wide-bypass`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-20
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a bypass written for 4 hours, When it is read before, at and after its end and when its file is future-dated or 25 hours long, Then only the in-window, well-formed read returns it and history holds issue, replace and revoke lines | Store vitest in `runtime/tests/state-root.vitest.ts` | Met | - | c8e2ce98cae |
| AC-002 | REQ-002 | Given a live bypass, When option-free `other` and `write` questions park, Then the runner answers both; and When the run tripped a high injection rule, Then it parks | Runner vitest | Met | - | c8e2ce98cae |
| AC-003 | REQ-003 | Given a live bypass, When a `send` question, `Deploy the build?` or an `[ACTION: merge]` token parks, Then each stays open with its nonce-bound approval | Runner vitest | Met | - | c8e2ce98cae |
| AC-004 | REQ-004 | Given an open item, When `bots answer <item> approve --scope bypass --expires 4` runs from the terminal, Then the bypass is written and the item answered; and each refusal (chat surface, ungated item, choice question, NO, missing or 25 hours) writes nothing | Answer and CLI vitest | Met | - | c8e2ce98cae |
| AC-005 | REQ-005 | Given a live bypass, When `bots grants list` and `--json` run and then `bots grants revoke <bot>.bypass`, Then the list shows kind `bypass` and the revoke removes it | CLI vitest | Met | - | c8e2ce98cae |
| AC-006 | REQ-006 | Given an option-free, non-ungated decision item, When the card draws, Then it offers `Approve all from <bot>` with a 1, 4, 8 or 24 hour choice behind the confirm step | Crate golden and update tests | Met | - | c8e2ce98cae |
| AC-007 | REQ-007 | Given a live bypass in the grants read, When the panel and bot page draw, Then both show `BYPASS` with its end in the warning ink, and the screen's grants list revokes it | Crate golden and update tests | Met | - | c8e2ce98cae |
| AC-008 | REQ-008 | Given USER-GUIDE.md, When read, Then it describes the bypass scope, reach, refusals and revoke | `rg -n "scope bypass" USER-GUIDE.md` | Met | - | c8e2ce98cae |
| AC-009 | REQ-002 | Given the final state, When the runtime vitest and the crate gate run, Then both report no failure with at least their baseline counts | `V` and `bash $G` | Met | - | c8e2ce98cae |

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
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Yes. Every criterion is met, with its evidence observed at the bypass commit.
<!-- /ANCHOR:closure -->
