---
title: "Acceptance Criteria: Detached loop runs: a deep loop led by a process of its own that goes on after a session handover"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "detached loop runs acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/012-detached-loop-runs"
    last_updated_at: "2026-12-24T20:16:31Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-detached-loop-runs"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Detached loop runs: a deep loop led by a process of its own that goes on after a session handover

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 012-detached-loop-runs
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-24
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a packet that fails a start precondition, When `detached.cjs start` runs, Then it refuses with exit 1 and names the reason | The start refusal cases in `deep-loop/scripts/tests/` cover each precondition of REQ-001 and print 0 failed | Unmet | - | - |
| AC-002 | REQ-002 | Given a start without `--allow-unattended`, When the flag is missing, Then it exits 2 with the reason, and a start with the flag stores the words in `driver.json` | The flag cases in the tests print 0 failed | Unmet | - | - |
| AC-003 | REQ-003 | Given a valid packet, When `start` runs, Then it spawns the driver detached with the allow list env, writes the pid file before it returns, prints the named JSON fields and returns at once | The spawn, env and output cases in the tests print 0 failed | Unmet | - | - |
| AC-004 | REQ-004 | Given a recorded run whose start time no longer matches, When `stop` runs, Then it sends no TERM and never searches for a process by name | The stop cases with a mismatched start time print 0 failed | Unmet | - | - |
| AC-005 | REQ-005 | Given a wake, When the driver runs it, Then `claude -p` gets the flags and env of REQ-005. With lead `one` it gets `--session-id` first and `--resume` after. With lead `fresh` it gets a new `--session-id` each time. Output goes to a file | The wake argv cases print 0 failed with a fake `claude` first in `PATH` | Unmet | - | - |
| AC-006 | REQ-006 | Given a finished wake, When the driver reads `loop.cjs status`, Then each end state of REQ-006 ends the run as named | The end-state cases print 0 failed with the waits shortened | Unmet | - | - |
| AC-007 | REQ-007 | Given a packet, When `status` runs, Then it prints the state object of REQ-007 and exits 0 for each state | The status cases print 0 failed for `alive`, `dead`, `reused` and `none` | Unmet | - | - |
| AC-008 | REQ-008 | Given a live run, When `stop` runs, Then it makes `STOP`, waits up to the grace, sends TERM only on a matching start time, prints how it ended and exits 0 when it no longer runs | The stop cases print 0 failed | Unmet | - | - |
| AC-009 | REQ-009 | Given a recorded run, When `note-line` runs, Then it prints one plain line for `Running workers:` with no entry separator inside and it exits 1 when no run is recorded | The note-line cases print 0 failed | Unmet | - | - |
| AC-010 | REQ-010 | Given a packet with a run, When `git status` runs, Then no `.detached` file shows | `git status` on a packet with a run prints no `.detached` file | Unmet | - | - |
| AC-011 | REQ-011 | Given `driver.json` exists, When `loop.cjs status` runs, Then it prints a `detached` block, and without the file the output is unchanged | The status cases of `loop.test.cjs` print 0 failed | Unmet | - | - |
| AC-012 | REQ-012 | Given a lead kind other than `claude-code`, When `start` runs, Then it is refused with exit 2 and a message that says so | The lead kind refusal case prints 0 failed | Unmet | - | - |
| AC-013 | REQ-013 | Given `:confirm`, When the setup prompt runs, Then it asks where the loop should run and with B the form of the lead and its model, and the approval display asks for the yes to run without permission prompts | The command contract tests print 0 failed | Unmet | - | - |
| AC-014 | REQ-014 | Given `:auto`, When no `--detached` was given, Then it runs attached, and with `--detached` and no recorded yes it stops and asks once | The command contract tests print 0 failed | Unmet | - | - |
| AC-015 | REQ-015 | Given a started run, When the chat answers and when a resume runs, Then the chat prints the state and how to look and how to stop, dispatches no item itself and starts no second lead | The command docs and tests name one lead per packet | Unmet | - | - |
| AC-016 | REQ-016 | Given a handoff note with the `note-line` entry, When the receiver reads it, Then it compares the start time when the entry carries one, treats a mismatch as dead and starts a dead run again only when its status names no end | The handover tests exit 0, and `rg -n 'pid <digits>'` on the parser prints the unchanged rule | Unmet | - | - |
| AC-017 | REQ-017 | Given the research and review docs, When they are searched, Then each says in one line that detached runs are not supported in this version | `rg -n 'detached'` on both SKILL.md files prints the line | Unmet | - | - |
| AC-018 | REQ-018 | Given the deep-loop docs, When they are searched, Then they say plainly that a worker in a session of its own watches `DEEP_LOOP_STOP_FILE` | `rg -n 'DEEP_LOOP_STOP_FILE'` on the docs prints the line | Unmet | - | - |
| AC-019 | REQ-019 | Given the tests, When they run, Then the waits are shortened by `DEEP_LOOP_DETACHED_TEST_` variables and a fake `claude` stands first in `PATH`, and no test calls a model | `rg -n 'DEEP_LOOP_DETACHED_TEST_'` on the tests prints the uses, and the suite exits 0 | Unmet | - | - |
| AC-020 | REQ-020 | Given the version files, When the build ends, Then `deep-loop` reads 1.0.2.0 and the hub reads 2.3.19.0, and the changelogs exist | The version greps print the new values, and the changelog files exist | Unmet | - | - |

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

The build is under way and no criterion has evidence yet.
<!-- /ANCHOR:closure -->
