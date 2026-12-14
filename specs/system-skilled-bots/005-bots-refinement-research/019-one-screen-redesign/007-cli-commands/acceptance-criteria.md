---
title: "Acceptance Criteria: Phase 7: cli-commands"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "cli commands acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/007-cli-commands"
    last_updated_at: "2026-12-12T19:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked each criterion with the evidence from the build"
    next_safe_action: "Merge into the redesign branch after 005"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-007"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: cli-commands

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 007-cli-commands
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
| AC-001 | REQ-001 | Given the CLI, When `bots --help` runs, Then at most 40 lines print; When `bots help all` runs, Then every verb is listed | `node $B --help \| wc -l` printed 20; `cli-verb-aliases.vitest.ts` checks every `VERB_SPECS` verb against `help all`, passed | Met | - |
| AC-002 | REQ-002 | Given each alias, When it runs, Then stdout and exit status equal the same call's without the notice, and stderr holds one notice (reworded 2026-12-12 after the operator answered "Keep own output", D011 in the parent decision record) | Each old name prints exactly one notice and the same stdout and exit status as its silent run (`cli-verb-aliases.vitest.ts`, passed), and `channel setup` equals `setup channel` byte for byte | Met | - |
| AC-003 | REQ-003 | Given `--json`, `SKILLED_BOTS_SCHEDULED_FIRE` or a job form, When it runs, Then no notice prints | The silence cases in `cli-verb-aliases.vitest.ts`: four `--json` reads, the `--with` refresh, a scheduled fire, a bot run and the five job forms print none, passed | Met | - |
| AC-004 | REQ-004 | Given /bots:status, When it runs its read, Then it calls `list` or `show` | `rg -n 'bots list' .skilled/commands/bots/status.md` printed 4 lines with `bots show`; `command-assets.vitest.ts` parses the route's `list` and `show` calls through the CLI, passed; the registry allowlist keeps the four old reads | Met | - |
| AC-005 | REQ-005 | Given a tty, When bare `bots` runs, Then the screen opens; piped, Then `bots list` prints | The bare cases in `cli-verb-aliases.vitest.ts`: `bareVerb` picks `ui` only with both ends a terminal, and piped bare `bots` prints the same stdout as `bots list`, passed. The screen itself was not opened, no real terminal was used | Met | - |
| AC-006 | REQ-006 | Given `bots setup channel telegram --check --json`, When it runs, Then it matches `channel setup` | The setup case in `cli-verb-aliases.vitest.ts`: same stdout and exit on a fixture world, the notice only on the old form, the same bot-run bar, passed | Met | - |
| AC-007 | REQ-007 | Given a contract-1 release manifest, When `ui --download` checks it, Then it refuses | `ui-release.vitest.ts` case `refuses a release built for contract 1`: `ui-contract-mismatch`, passed | Met | - |
| AC-008 | REQ-008 | Given the routing baselines, When the canaries and fixtures replay, Then no metric falls | Canaries 84 of 86 before and 88 of 90 after with the same two pre-existing failures; advisor fixtures 88/88, top-1 1.0, P0 24/24 before and after | Met | - |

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

Every criterion is met with the evidence named in its row. AC-002 was reworded on 2026-12-12 after the operator answered "Keep own output" (D011 in the parent decision record): an old read keeps its own output and adds one notice.
<!-- /ANCHOR:closure -->
