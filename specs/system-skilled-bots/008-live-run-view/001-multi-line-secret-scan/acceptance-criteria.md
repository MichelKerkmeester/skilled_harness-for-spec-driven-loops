---
title: "Acceptance Criteria: Phase 1: multi-line-secret-scan"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "multi line secret scan acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/001-multi-line-secret-scan"
    last_updated_at: "2026-12-22T14:06:32Z"
    last_updated_by: "claude-code"
    recent_action: "Built the phase and verified every acceptance row"
    next_safe_action: "Lead reviews the diff and sets the status"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "32e74bc6-1de8-4ac8-ae97-5e6bc748c039"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: multi-line-secret-scan

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/008-live-run-view/001-multi-line-secret-scan`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

`V` is `npx --no-install vitest run --no-coverage`. Commands run in `.skilled/skills/system-skilled-bots/runtime`.

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a stored value of several long lines, When it is redacted as plain text, Then the result is the text with `[redacted: <name>]` in its place | `V tests/secret-matcher.vitest.ts -t createSecretRedactor` and `V tests/secrets.vitest.ts -t 'several lines'` pass Observed: `-t createSecretRedactor` 6 passed, `-t 'several lines'` 1 passed | Met | - | 88e52e0408b |
| AC-002 | REQ-002 | Given wrapped base64 or hex of a stored value, When the run is scanned, Then it is redacted as before | `V tests/secrets.vitest.ts -t 'wrapped base64'` passes Observed: `-t 'wrapped base64'` 1 passed | Met | - | 88e52e0408b |
| AC-003 | REQ-003 | Given only the lines of a several-line value, When redacted, Then each long line is replaced and armor, separator and short lines stay | The lines apart case and the separator case of `secret-matcher.vitest.ts` pass Observed: both passed | Met | - | 88e52e0408b |
| AC-004 | REQ-004 | Given other line ends or no trailing line break, When redacted, Then the value is found | The line ends case of `secret-matcher.vitest.ts` passes Observed: three line end cases passed | Met | - | 88e52e0408b |
| AC-005 | REQ-005 | Given the final tree, When the scan code is searched, Then one exported function does the redaction and its module imports nothing | `rg -n 'redactText' lib` prints nothing, `rg -c '^import' lib/secret-matcher.ts` prints nothing and `npm run typecheck` exits 0 Observed: `rg` for `redactText` and `^import` print nothing, typecheck exit 0 | Met | - | 88e52e0408b |
| AC-006 | REQ-006 | Given a text of about 8 MB, When redacted in the stress run, Then it finishes under 10 seconds | `npm run test:stress -- tests/secret-matcher.vitest.ts` passes Observed: stress run `22 passed (22)` | Met | - | 88e52e0408b |
| AC-007 | REQ-007 | Given the docs, When read, Then they describe the several-line matching | The three `rg` checks of T008 to T010 print 1 Observed: the three `rg` checks print 1 | Met | - | 88e52e0408b |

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

**Closeable:** Yes

Every row is Met on the uncommitted working tree on `88e52e0408b`. The lead reviewed the diff, added the separator case and reran the whole suite on the final state.
<!-- /ANCHOR:closure -->
