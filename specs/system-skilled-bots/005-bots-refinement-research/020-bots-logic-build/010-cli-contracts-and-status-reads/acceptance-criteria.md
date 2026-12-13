---
title: "Acceptance Criteria: Phase 10: cli-contracts-and-status-reads"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "cli contracts and status reads acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/010-cli-contracts-and-status-reads"
    last_updated_at: "2026-12-13T06:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with its evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-010"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: cli-contracts-and-status-reads

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-cli-contracts-and-status-reads
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given bots inbox --json --bogus, When it runs, Then stdout is one JSON object with refusal usage and the exit is 2 | `npx vitest run --no-coverage tests/cli-json-error.vitest.ts -t 'usage'` 5 passed, 0 failed; stdout is `{"version":1,"ok":false,"refusal":"usage","detail":"unknown option: <value>"}`, stderr empty, exit 2 | Met | - |
| AC-002 | REQ-001 | Given bots inbox --bogus without --json, When it runs, Then the output is unchanged from the snapshot | The snapshot diff prints nothing; the `inbox --bogus` entry in `scratch/human-output.txt` is the same prose and short help, exit 2, and a cli-json-error case pins it. `cli-golden-output.vitest.ts` now holds 57 plain calls to a committed golden file | Met | - |
| AC-003 | REQ-002 | Given an error thrown inside a verb, When it reaches the top, Then the exit is the internal-error code, not 1 | `npx vitest run --no-coverage tests/cli-json-error.vitest.ts -t 'internal'` 3 passed, 0 failed; a state root that is a file makes `status --json` throw, and it exits 70 with one stderr line where the base exited 1; a throw in a timer and a rejection nobody awaits, preloaded into `bots help`, each exit 70 with one stderr line where Node's own exit is 1 | Met | - |
| AC-004 | REQ-003 | Given the survey, When the code changes, Then each listed reader is updated or shown unaffected | `scratch/exit-readers.md` lists 15 readers with file and line; the two run workflows and their exit table now name 70; `cargo test --locked --no-fail-fast` 1311 passed, 0 failed, 1 ignored, as at the base; `command-assets.vitest.ts` 9 passed, 0 failed | Met | - |
| AC-005 | REQ-004 | Given bots help run, When it runs, Then it prints run's help and exits 0 | `npx vitest run --no-coverage tests/cli-logic.vitest.ts -t 'verb help'` 3 passed, 0 failed; `bots help run` and `bots run --help` print the same run lines and exit 0 | Met | - |
| AC-006 | REQ-005 | Given each of the five write verbs with --json, When it runs, Then stdout is one JSON document | `npx vitest run --no-coverage tests/cli-run.vitest.ts -t 'json'` 6 passed, 0 failed, one case per write verb plus the existing inbox grant row case | Met | - |
| AC-007 | REQ-006 | Given the /bots:status mode, When its allowlist is read, Then it holds runs, grants list, channel list, remember --list, workflow check and help | `npx vitest run --no-coverage tests/hub-routing.vitest.ts` 4 passed, 0 failed; each added read, plain and with `--json`, changes no file on a world with a finished run | Met | - |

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

Every criterion is Met with the evidence observed on 2026-12-13 from the final state. The whole runtime suite is the coordinator's merge gate by the build brief, so the evidence here is the targeted files the change could reach.
<!-- /ANCHOR:closure -->
