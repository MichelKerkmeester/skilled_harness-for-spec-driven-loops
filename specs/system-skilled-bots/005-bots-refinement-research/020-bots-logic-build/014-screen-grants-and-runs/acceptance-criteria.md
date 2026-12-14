---
title: "Acceptance Criteria: Phase 14: screen-grants-and-runs"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "screen grants and runs acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/014-screen-grants-and-runs"
    last_updated_at: "2026-12-13T09:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with its evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 14: screen-grants-and-runs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 014-screen-grants-and-runs
**Level:** 1
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a live grant, When the operator picks revoke in the palette and confirms, Then the grant is gone on the next read | `cargo test --locked --test render_keys -- revoke` prints 2 passed, 0 failed. `revoke_a_grant_waits_on_its_confirm_line_then_reads_again` sends `Effect::RevokeGrant { grant_id: "g-7f3a" }` on the second Enter, the landed revoke issues a new `FetchGrants`, and once that read lands without the grant the reopened menu lists no `revoke` entry. `grants_revoke_and_run_show_pass_their_ids_after_the_double_dash` in `tests/cli_client.rs` logs `grants revoke --repo <repo> -- -g1` | Met | - |
| AC-002 | REQ-001 | Given the revoke command, When the operator presses Enter once, Then nothing is revoked until the confirm | The same test asserts the first Enter returns no effect and holds `palette.revoke`, with the confirm line drawn whole at 80x24, 70x16 and 60x14; `revoke_steps_back_on_esc_and_a_refusal_keeps_the_grant` shows Esc steps back with no effect. Picture 129 shows the confirm line | Met | - |
| AC-003 | REQ-002 | Given a run event, When the operator opens it, Then the detail view shows the reason, times and steps | `cargo test --locked --test panes -- run_detail` prints 2 passed, 0 failed: the menu's `run detail` entry issues `Effect::FetchRun` for the page's run, and the sheet draws `reason · timeout (budget)`, `started` with `10m ago`, `ran 30.0 min, cost $0.0123` and `steps · 4` with each step at 80x24, 70x16 and 60x14, nothing cut. Picture 128 shows the sheet | Met | - |
| AC-004 | REQ-003 | Given 30 expired questions, When the screen draws, Then one folded group shows 30 | `cargo test --locked --test panes -- expired` prints 3 passed, 0 failed: exactly one row holds `30 expired questions` and no question draws as a card at 80x24, 70x16 and 60x14, until the `expired` command opens the group. Picture 127 shows the folded line | Met | - |
| AC-005 | REQ-004 | Given the crate, When the gates run, Then cargo test prints no FAILED line and clippy exits 0 | `cargo clippy --locked --all-targets -- -D warnings` exit 0; `cargo fmt --check` exit 0; `cargo test --locked --no-fail-fast` 1153 passed, 0 failed, no FAILED line on the final state (baseline 1143). Two earlier full runs failed only the pty flake `interposer_passes_a_paste_with_escapes_whole`, which fails 1 of 10 alone on the unchanged base and passed 10 of 10 alone here | Met | - |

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

Every criterion is Met with the evidence observed in its row, from the final state of the build worktree on 2026-12-13.
<!-- /ANCHOR:closure -->
