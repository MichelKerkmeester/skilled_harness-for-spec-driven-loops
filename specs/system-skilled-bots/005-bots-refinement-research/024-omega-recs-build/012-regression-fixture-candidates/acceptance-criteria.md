---
title: "Acceptance Criteria: Phase 12: regression-fixture-candidates"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "regression fixture candidates acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/012-regression-fixture-candidates"
    last_updated_at: "2026-12-13T08:27:49Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-regression-fixture-candidates"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 12: regression-fixture-candidates

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 012-regression-fixture-candidates
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

Every named test lives in `tests/fixture-candidate.vitest.ts` unless the row says otherwise, and every one must fail on the code before the change, since the module, the `fixture` verb and the `fixture-candidate` kind do not exist at HEAD. Commands run from `.skilled/skills/system-skilled-bots/runtime`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a temp state root holding one completed and one failed run record, When `bots fixture propose <run-id>` runs on each, Then each exits 0, writes `candidate.json` with `state: "candidate"` and raises one item of kind `fixture-candidate` | Test `propose writes a candidate and one review item`. `npx vitest run tests/fixture-candidate.vitest.ts -t "propose writes"` prints 0 failed. Before the change the verb is unknown and the case fails | Pending | - |
| AC-002 | REQ-002 | Given a refused run, a parked run, a missing id and `../x`, When each is proposed, Then each exits 4 with its named reason and no file is written | Test `propose refuses a run that is not finished`. `-t "propose refuses"` prints 0 failed | Pending | - |
| AC-003 | REQ-003 | Given an open `fixture-candidate` item, When `bots answer` sends `confirm`, Then the candidate reads `promoted` with `reviewedBy`, and When another sends `reject`, Then it reads `rejected` and the check never runs it | Test `review promotes or retires a candidate`. `-t "review promotes"` prints 0 failed. Before the change the item kind fails validation | Pending | - |
| AC-004 | REQ-004 | Given a baseline pass and a current fail on one pair, When `pairSamples` runs, Then it returns `c 1` and `lost-pass`, and Given all baseline passes still pass, Then `no-lost-pass`, and Given no baseline, Then `baseline-recorded`, and Given a baseline pass with no current sample, Then `lost-pass` | Test `pairing rule counts lost passes`. `-t "pairing rule"` prints 0 failed | Pending | - |
| AC-005 | REQ-005 | Given two promoted fixtures and a fake runner, When `bots fixture check <bot-id> --repeats 3` runs twice and the second run flips one sample to fail, Then the first prints `baseline-recorded` and exits 0, the second prints `lost-pass`, exits 1 and leaves `baseline.json` unchanged, and `--repeats 11` exits 2 | Test `check reports a lost pass and keeps the baseline`. `-t "check reports"` prints 0 failed | Pending | - |
| AC-006 | REQ-006 | Given a planted fake secret in the env and in a run's request prompt, When the run is proposed, Then it is refused `fixture-secret` naming only the secret's name, and a grep over every file the case wrote and both output streams finds neither the fake value nor the prompt text | Test `no secret or prompt text is written or printed`. `-t "no secret"` prints 0 failed | Pending | - |
| AC-007 | REQ-007 | Given the CLI started inside a bot run, When `bots fixture propose` runs, Then it is refused as a child verb, and Given a BOT.md with `id: fixture-candidates`, When the checker runs, Then it is refused as reserved | Test `fixture verb is refused inside a run`. `-t "refused inside"` prints 0 failed | Pending | - |
| AC-008 | REQ-008 | Given a run that already carries a skill proposal item, When it is proposed, Then it is refused `review-already-exists`, and Given a bot with 50 fixtures, When a 51st is proposed, Then it is refused `fixture-limit` | Test `propose refuses a second item and the limit`. `-t "second item"` prints 0 failed | Pending | - |
| AC-009 | REQ-009 | Given b 2 and c 0, When the report prints, Then its interval line equals the value deep-loop's `wilsonInterval` returns, and `rg -n 'function wilson' lib` prints nothing | Test `report interval comes from the shared function`. `-t "report interval"` prints 0 failed | Pending | - |
| AC-010 | REQ-010 | Given the new help lines, When the golden runs, Then it matches, and Given the guide, When grepped, Then both verbs and the word stub appear in one section | `npx vitest run tests/cli-golden-output.vitest.ts` prints 0 failed after regeneration, and `rg -n 'bots fixture (propose\|check)' ../USER-GUIDE.md` prints at least two lines. Before the change the grep prints nothing | Pending | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Pending` | Planned and not yet built. Blocks closure. |
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Unmet` or `Pending`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

Every row is Pending until the phase is built in its own worktree and each named test prints 0 failed there.
<!-- /ANCHOR:closure -->
