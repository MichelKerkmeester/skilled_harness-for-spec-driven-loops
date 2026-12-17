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
    last_updated_at: "2026-12-17T00:40:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Marked every acceptance criterion Met with observed evidence"
    next_safe_action: "Conductor runs the wider suites, commits the phase and closes it after review"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/fixture-candidate.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-regression-fixture-candidates"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Implemented
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

Every named test lives in `tests/fixture-candidate.vitest.ts` unless the row says otherwise, and every one must fail on the code before the change, since the module, the `fixture` verb and the `fixture-candidate` kind do not exist at HEAD. Commands run from `.skilled/skills/system-skilled-bots/runtime`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a temp state root holding one completed and one failed run record, When `bots fixture propose <run-id>` runs on each, Then each exits 0, writes `candidate.json` with `state: "candidate"` and raises one item of kind `fixture-candidate` | Test `propose writes a candidate and one review item`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "propose writes"` prints 0 failed. Before the change the whole file failed at import (`Cannot find module '../lib/fixture-candidate.js'`) and the verb was unknown. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; both runs exited 0, wrote `candidate.json` with `state: "candidate"` and raised one `fixture-candidate` item with options `confirm` and `reject` (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:156`). | Met | - |
| AC-002 | REQ-002 | Given a refused run, a parked run, a missing id and `../x`, When each is proposed, Then each exits 4 with its named reason and no file is written | Test `propose refuses a run that is not finished`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "propose refuses"` prints 0 failed. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 3 passed, 14 skipped (17)`, 0 failed, exit 0; the four refusals exited 4 with `fixture-source-refused`, `fixture-source-parked`, `run-record-missing` and `run-id-invalid`, and the fixtures folder did not exist after them (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:194`). | Met | - |
| AC-003 | REQ-003 | Given an open `fixture-candidate` item, When `bots answer` sends `confirm`, Then the candidate reads `promoted` with `reviewedBy`, and When another sends `reject`, Then it reads `rejected` and the check never runs it | Test `review promotes or retires a candidate`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "review promotes"` prints 0 failed. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; `bots answer ... confirm` printed `fixture-candidate review recorded`, the candidate read `promoted` with a non-empty `reviewedBy` and an ISO `reviewedAt`, the rejected candidate read `rejected`, and the check's runner saw only the promoted source run (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:308`). | Met | - |
| AC-004 | REQ-004 | Given a baseline pass and a current fail on one pair, When `pairSamples` runs, Then it returns `c 1` and `lost-pass`, and Given all baseline passes still pass, Then `no-lost-pass`, and Given no baseline, Then `baseline-recorded`, and Given a baseline pass with no current sample, Then `lost-pass` | Test `pairing rule counts lost passes`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "pairing rule"` prints 0 failed. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 3 passed, 14 skipped (17)`, 0 failed, exit 0; the rule returned `c 1` with `lost-pass`, `no-lost-pass` with `c 0`, `baseline-recorded` with no baseline, `lost-pass` with `c 2` for two baseline passes with no current samples, and listed a fixture with no baseline as `new` (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:350`). | Met | - |
| AC-005 | REQ-005 | Given two promoted fixtures and a fake runner, When `bots fixture check <bot-id> --repeats 3` runs twice and the second run flips one sample to fail, Then the first prints `baseline-recorded` and exits 0, the second prints `lost-pass`, exits 1 and leaves `baseline.json` unchanged, and `--repeats 11` exits 2 | Test `check reports a lost pass and keeps the baseline`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "check reports"` prints 0 failed. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; with the fake runner flipping one sample of one fixture the second check returned `lost-pass`, `b 0`, `c 1`, left `baseline.json` byte-identical and printed `c 1` and `stub-only`; on the CLI with the codex stub the first `bots fixture check manual-ok --repeats 3` printed `baseline-recorded` and exited 0, the second, after the stub expectation became unsatisfiable, printed `lost-pass`, exited 1 and left the baseline unchanged, and `--repeats 11` exited 2 (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:446`). | Met | - |
| AC-006 | REQ-006 | Given a planted fake secret in the env and in a run's request prompt, When the run is proposed, Then it is refused `fixture-secret` naming only the secret's name, and a grep over every file the case wrote and both output streams finds neither the fake value nor the prompt text | Test `no secret or prompt text is written or printed`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "no secret"` prints 0 failed. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; propose exited 4 with `fixture-secret` whose detail named only `PLANTED_FIXTURE_SECRET`, neither the fake value nor the prompt marker appeared in any file under the state root or in stdout or stderr, no candidate file was written, and a promoted candidate's results file and baseline carried neither its prompt marker nor the fake secret (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:517`). | Met | - |
| AC-007 | REQ-007 | Given the CLI started inside a bot run, When `bots fixture propose` runs, Then it is refused as a child verb, and Given a BOT.md with `id: fixture-candidates`, When the checker runs, Then it is refused as reserved | Test `fixture verb is refused inside a run`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "refused inside"` prints 0 failed. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; `fixture propose` and `fixture check` under `SKILLED_BOT_RUN_ID` exited 2 with `child-write-refused`, the checker printed `FAIL: reserved-id:` for `bots/fixture-candidates/BOT.md` and exited 1, `RESERVED_BOT_IDS` contains `fixture-candidates` and `buildBotLabel` refused `bot-id-reserved` (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:733`). | Met | - |
| AC-008 | REQ-008 | Given a run that already carries a skill proposal item, When it is proposed, Then it is refused `review-already-exists`, and Given a bot with 50 fixtures, When a 51st is proposed, Then it is refused `fixture-limit` | Test `propose refuses a second item and the limit`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "second item"` prints 0 failed. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; a run carrying a `skill-proposal` item exited 4 with `review-already-exists` and wrote no candidate, a second propose of the same run refused the same way, and a bot with 50 candidate or promoted fixtures refused the 51st with `fixture-limit` and wrote no candidate (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:237`). | Met | - |
| AC-009 | REQ-009 | Given b 2 and c 0, When the report prints, Then its interval line equals the value deep-loop's `wilsonInterval` returns, and `rg -n 'function wilson' lib` prints nothing | Test `report interval comes from the shared function`. `npx vitest run --no-coverage tests/fixture-candidate.vitest.ts -t "report interval"` prints 0 failed. Observed 2026-12-17: `Test Files 1 passed (1)`, `Tests 1 passed, 16 skipped (17)`, 0 failed, exit 0; `pairSamples` returned `b 2`, `c 0`, `no-lost-pass` and an interval equal to `wilsonInterval(2, 2, 1.96)`, the report line carried the same lower and upper values, and the case asserted no `.ts` file under `runtime/lib` matches `function wilson` (`.skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts:405`). `rg -n 'function wilson' .skilled/skills/system-skilled-bots/runtime/lib` printed nothing, exit 1. | Met | - |
| AC-010 | REQ-010 | Given the new help lines, When the golden runs, Then it matches, and Given the guide, When grepped, Then both verbs and the word stub appear in one section | `BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` then `npx vitest run --no-coverage tests/cli-golden-output.vitest.ts` both printed `Test Files 1 passed (1)`, `Tests 1 passed (1)`, 0 failed, exit 0; the golden diff added only the `fixture propose` and `fixture check` help entries; `rg -n 'bots fixture (propose\|check)' .skilled/skills/system-skilled-bots/USER-GUIDE.md` printed lines 3159, 3163, 3170 and 3171, and section 14.2 holds `stub-only` and `stub` (`.skilled/skills/system-skilled-bots/USER-GUIDE.md:3174`). | Met | - |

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

**Closeable:** Yes

Every row is `Met` with its observed command result from the final tree. The named three-file run (`tests/fixture-candidate.vitest.ts`, `tests/cli-golden-output.vitest.ts`, `tests/command-assets.vitest.ts`) printed `Test Files 3 passed (3)`, `Tests 29 passed (29)`, 0 failed, exit 0; `npm run typecheck` exited 0; `validate.sh --strict` printed `RESULT: PASSED`. The worker ran only its named three test files; `tests/needs-you.vitest.ts` and `tests/cli-run.vitest.ts` stay for the conductor's wider run.
<!-- /ANCHOR:closure -->
