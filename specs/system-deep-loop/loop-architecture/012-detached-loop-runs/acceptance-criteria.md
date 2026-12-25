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
    last_updated_at: "2026-12-25T00:03:17Z"
    last_updated_by: "scaffold"
    recent_action: "Met all criteria with observed evidence"
    next_safe_action: "Try one run with a real lead after the operator agrees"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-detached-loop-runs"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-24
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a packet that fails a start precondition, When `detached.cjs start` runs, Then it refuses with exit 1 and names the reason | `detached.test.cjs`: the five `start refuses when` cases for the loop status, the loop stop, the rebind row, STOP and a live run pass | Met | - | 45a2a42cfc48 |
| AC-002 | REQ-002 | Given a start without `--allow-unattended`, When the flag is missing, Then it exits 2 with the reason, and a start with the flag stores the words in `driver.json` | `detached.test.cjs`: `start exits 2 when --allow-unattended is missing` and `start writes the driver record before returning` pass | Met | - | 45a2a42cfc48 |
| AC-003 | REQ-003 | Given a valid packet, When `start` runs, Then it spawns the driver detached with the allow list env, writes the pid file before it returns, prints the named JSON fields and returns at once | `detached.test.cjs`: `start writes the driver record before returning`, `the driver survives the exit of the process that started it` and `the driver starts with an allow list of variables` pass | Met | - | 45a2a42cfc48 |
| AC-004 | REQ-004 | Given a recorded run whose start time no longer matches, When `stop` runs, Then it sends no TERM and never searches for a process by name | `detached.test.cjs`: `stop never signals a reused pid` and `status and stop fail closed for a record without a start token` pass | Met | - | 45a2a42cfc48 |
| AC-005 | REQ-005 | Given a wake, When the driver runs it, Then `claude -p` gets the flags and env of REQ-005. With lead `one` it gets `--session-id` first and `--resume` after. With lead `fresh` it gets a new `--session-id` each time. Output goes to a file | `detached.test.cjs`: `lead one resumes the same session id across wakes` and `lead fresh takes a new session id each wake` pass with a fake `claude` | Met | - | 45a2a42cfc48 |
| AC-006 | REQ-006 | Given a finished wake, When the driver reads `loop.cjs status`, Then each end state of REQ-006 ends the run as named | `detached.test.cjs`: the cases for `stuck`, `needs-sign-in`, `wrong-model`, the usage limit, the hour cap and STOP pass with short waits | Met | - | 45a2a42cfc48 |
| AC-007 | REQ-007 | Given a packet, When `status` runs, Then it prints the state object of REQ-007 and exits 0 for each state | `detached.test.cjs`: the status cases for `none`, `alive`, `dead`, `reused` and `unverified` pass | Met | - | 45a2a42cfc48 |
| AC-008 | REQ-008 | Given a live run, When `stop` runs, Then it makes `STOP`, waits up to the grace, sends TERM only on a matching start time, prints how it ended and exits 0 when it no longer runs | `detached.test.cjs`: `stop by file lets the driver end its own child group` and `stop by group sends TERM when the driver does not see STOP in time` pass | Met | - | 45a2a42cfc48 |
| AC-009 | REQ-009 | Given a recorded run, When `note-line` runs, Then it prints one plain line for `Running workers:` with no entry separator inside and it exits 1 when no run is recorded | `detached.test.cjs`: the five note line cases pass, exit 1 without a run included | Met | - | 45a2a42cfc48 |
| AC-010 | REQ-010 | Given a packet with a run, When `git status` runs, Then no `.detached` file shows | The start writes `.detached/.gitignore` with `*`, asserted in `start writes the driver record before returning` | Met | - | 45a2a42cfc48 |
| AC-011 | REQ-011 | Given `driver.json` exists, When `loop.cjs status` runs, Then it prints a `detached` block, and without the file the output is unchanged | `detached.test.cjs`: `loop.cjs status is unchanged when no detached run exists` and `loop.cjs status carries the detached block when a run is recorded` pass, `loop.test.cjs` has 0 failed | Met | - | 45a2a42cfc48 |
| AC-012 | REQ-012 | Given a lead kind other than `claude-code`, When `start` runs, Then it is refused with exit 2 and a message that says so | `detached.test.cjs`: `start exits 2 for an unknown lead` passes | Met | - | 45a2a42cfc48 |
| AC-013 | REQ-013 | Given `:confirm`, When the setup prompt runs, Then it asks where the loop should run and with B the form of the lead and its model, and the approval display asks for the yes to run without permission prompts | Read in `deep-loop-presentation.txt` and `deep-loop.yaml`: setup question 5, its follow-up and the approval display. No automated test covers the prompt texts | Met | - | 45a2a42cfc48 |
| AC-014 | REQ-014 | Given `:auto`, When no `--detached` was given, Then it runs attached, and with `--detached` and no recorded yes it stops and asks once | Read in `.skilled/commands/deep/loop.md` and `deep-loop.yaml`: the `:auto` rule stands there. No automated test covers it | Met | - | 45a2a42cfc48 |
| AC-015 | REQ-015 | Given a started run, When the chat answers and when a resume runs, Then the chat prints the state and how to look and how to stop, dispatches no item itself and starts no second lead | Read in `.skilled/commands/deep/loop.md`: the rule `One lead per packet` and the Detached Run Status display | Met | - | 45a2a42cfc48 |
| AC-016 | REQ-016 | Given a handoff note with the `note-line` entry, When the receiver reads it, Then it compares the start time when the entry carries one, treats a mismatch as dead and starts a dead run again only when its status names no end | The handover tests: 1113 of 1113 passed. `bin/session-handover.cjs` is unchanged against main | Met | - | 45a2a42cfc48 |
| AC-017 | REQ-017 | Given the research and review docs, When they are searched, Then each says in one line that detached runs are not supported in this version | `rg -n 'detached'` prints one line in each of the two SKILL.md files | Met | - | 45a2a42cfc48 |
| AC-018 | REQ-018 | Given the deep-loop docs, When they are searched, Then they say plainly that a worker in a session of its own watches `DEEP_LOOP_STOP_FILE` | `rg -n 'DEEP_LOOP_STOP_FILE'` prints the warning in `deep-loop/SKILL.md` and `references/detached-runs.md` | Met | - | 45a2a42cfc48 |
| AC-019 | REQ-019 | Given the tests, When they run, Then the waits are shortened by `DEEP_LOOP_DETACHED_TEST_` variables and a fake `claude` stands first in `PATH`, and no test calls a model | The whole folder `deep-loop/scripts/tests/`: 315 of 315 passed. Every wake runs the fake `claude` | Met | - | 45a2a42cfc48 |
| AC-020 | REQ-020 | Given the version files, When the build ends, Then `deep-loop` reads 1.0.2.0 and the hub reads 2.3.19.0, and the changelogs exist | The two SKILL.md files read 1.0.2.0 and 2.3.19.0, both changelogs exist and pass the layout check | Met | - | 45a2a42cfc48 |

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

Every criterion is met with the evidence its row names. Not tried yet: a run with a real lead. It works without permission prompts and calls a model, so it waits for the yes of the operator.
<!-- /ANCHOR:closure -->
