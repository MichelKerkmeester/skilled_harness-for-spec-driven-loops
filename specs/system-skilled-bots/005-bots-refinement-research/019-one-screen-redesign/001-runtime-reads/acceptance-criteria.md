---
title: "Acceptance Criteria: Phase 1: runtime-reads"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "runtime reads acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/001-runtime-reads"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with its evidence"
    next_safe_action: "Commit the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: runtime-reads

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-runtime-reads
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
| AC-001 | REQ-001 | Given the fixture repo, When `node $B list --json` runs, Then each bot id appears once and its group follows the precedence | `node $B list --json --repo <fixture> \| jq -r '.rows[].id' \| sort \| uniq -d` prints nothing; the board vitest case passes. Observed: `list --json` on the fixture world: 15 rows, 0 duplicate ids; `board.vitest.ts` precedence cases pass | Met | - |
| AC-002 | REQ-002 | Given a bot with a chat-origin question, When `node $B show <bot> --json` runs, Then the question appears as one `item` entry | `npx vitest run tests/timeline.vitest.ts` prints 0 failed. Observed: `timeline.vitest.ts` dedup case passes, 0 failed | Met | - |
| AC-003 | REQ-003 | Given an answered item, When `show --answered` or `inbox --json --all --with status` runs, Then the answer is printed and the exit is 0 | The T008 command prints exit 0 with an `answer` key. Observed: `inbox --json --all --with status` exit 0 with an `answer` key; `show --answered` case passes | Met | - |
| AC-004 | REQ-004 | Given the saved old outputs, When the four old reads run again, Then each prints the same bytes | T011: four `diff` runs exit 0. Observed: four `diff` runs against `scratch/before/` exit 0 | Met | - |
| AC-005 | REQ-005 | Given documents with and without `answer`, When the crate parses them, Then both parse | `cargo test --locked --lib model` prints 0 failed. Observed: `cargo test --locked --lib model` 17 passed, 0 failed | Met | - |
| AC-006 | REQ-006 | Given the new verbs, When the drift test runs, Then usage and `VERB_SPECS` agree | `npx vitest run` prints 0 failed, the drift test included. Observed: `command-assets.vitest.ts` passes with `list` and `show` recorded; whole vitest 1990 passed | Met | - |
| AC-007 | REQ-002 | Given an unknown bot id, When `node $B show <id> --json` runs, Then it exits 2 with the CLI contract's usage object on stdout (`../../020-bots-logic-build/010-cli-contracts-and-status-reads/`), the typed id masked as `<value>` and nothing on stderr; the plain form keeps `bots: no bot named <id>` on stderr, exit 2. The coordinator chose the contract over this phase's first edge-case line after the post-merge review | `npx vitest run tests/timeline.vitest.ts` prints 0 failed. Observed: the unknown-bot case runs `show tok_ghp_SECRETVALUE123 --json`: exit 2, stdout `{"version":1,"ok":false,"refusal":"usage","detail":"no bot named <value>"}`, stderr empty; 7 passed, 0 failed | Met | - |
| AC-008 | REQ-001 | Given a state root with no index, one where a run ended after the last read, and an index left behind by a run, When `list` and `show` run, plain and `--json`, Then no file under the state root is added, removed or changes size or mtime, and a failed source prints one prose refusal line unless `--json` was asked | `npx vitest run tests/board.vitest.ts` prints 0 failed. Observed: the write-nothing case fingerprints every file's path, size and mtime before the first read and failed on the old code (one file more after the first `list --json`); after the fix 7 passed, 0 failed, the plain-refusal case included | Met | - |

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

Every row is Met with evidence observed from the final state on 2026-12-12. AC-007 and AC-008 were added on 2026-12-13 by the post-merge fix of the review's three P1 findings, with evidence from that fix's final state.
<!-- /ANCHOR:closure -->
