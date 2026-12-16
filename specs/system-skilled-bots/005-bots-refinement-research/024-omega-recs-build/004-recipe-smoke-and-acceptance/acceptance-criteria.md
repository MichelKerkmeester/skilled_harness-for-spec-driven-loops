---
title: "Acceptance Criteria: Phase 4: recipe-smoke-and-acceptance"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "recipe smoke and acceptance acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/004-recipe-smoke-and-acceptance"
    last_updated_at: "2026-12-13T13:57:00Z"
    last_updated_by: "implementer"
    recent_action: "Re-measured every row after the review fixes and kept each Met on its own evidence"
    next_safe_action: "Merge the review fixes once the conductor commits"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-recipe-smoke-and-acceptance"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: recipe-smoke-and-acceptance

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-recipe-smoke-and-acceptance
**Level:** 2
**Status:** Met
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. `R` is `.skilled/skills/system-skilled-bots/runtime`. Every Verification cell names a test that fails on HEAD before the change, and why.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given every recipe folder filled with its samples in a temp world, When each runs once as a manual run with the codex stub first on `PATH`, Then each ends `completed` with a run record holding `posture.executorKind` `cli-codex` and a stub receipt for its run id | `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts -t 'runs every recipe')` prints 0 failed with one case per folder. Fails before: the file does not exist, so vitest prints `No test files found` and exits 1. Observed on the final tree: the named command printed 7 passed and 5 skipped (12), 0 failed, exit 0, one case per recipe folder, and that same filtered run printed `network-off: sandbox-exec` in 84.84 s, inside NFR-P01's 120 s. | Met | - |
| AC-002 | REQ-002 | Given a listener on 127.0.0.1, When the probe connects under the chosen network-off mode and again without it, Then the first is refused, the second connects, and the smoke prints `network-off: <mode>` and never skips | The `network-off probe` case in `tests/recipe-smoke.vitest.ts` prints 0 failed. Fails before: the file does not exist. Observed: the case passed in `npx vitest run tests/recipe-smoke.vitest.ts`, which printed 12 passed, 0 failed, exit 0 on the final tree, and the file printed `network-off: sandbox-exec`. The `the Node guard, which is the mode a host without an OS sandbox falls back to` cases force the mode no probe on this host would choose: one asserts the wrapper each mode builds, one connects for real and is refused off-host while loopback answers, and one runs a recipe to completion under the guard, so the fallback the row promises is executed rather than only described. | Met | - |
| AC-003 | REQ-003 | Given `scheduled-deep-review`, whose body names `.skilled/commands/deep/review.md`, When it is smoked, Then the record and posture are asserted and the stub receipt's prompt holds the workflow line, with no answer assertion | The `scheduled-deep-review` case of the `runs every recipe once as a manual run with the network off` block carries the admission claim, selected from the recipe's own body by the same rule the recipe gate uses, so it costs no second run. Fails before: the file does not exist. Observed: `npx vitest run tests/recipe-smoke.vitest.ts -t 'runs every recipe'` printed 7 passed, 0 failed, exit 0 including that case, and the `the gallery still ships the recipes those rules select` case fails if no shipped recipe matches the rule, so the claim cannot silently stop applying. | Met | - |
| AC-004 | REQ-004 | Given a fake `github-token` value stored for `commit-reviewer`, When its smoke run ends, Then no file under the run folders, no run record and no printed line holds the value | The `commit-reviewer` case of the `runs every recipe once as a manual run with the network off` block carries the leak scan, selected from the recipe's own body so it costs no second run, and asserts the run was handed the secret before it scans for it. Fails before: the file does not exist. Observed: `npx vitest run tests/recipe-smoke.vitest.ts -t 'runs every recipe'` printed 7 passed, 0 failed, exit 0 including that case. | Met | - |
| AC-005 | REQ-005 | Given a bot with a valid `acceptance.json`, When `bots run <id> --acceptance` runs with no `--yes`, Then it prints the cost line with the kind and billing basis, prints `REFUSED: acceptance-needs-yes`, exits 2 and the stub receipt count is 0 | `(cd $R && npx vitest run tests/acceptance.vitest.ts -t 'preview')` prints 0 failed. Fails before: the CLI exits with `unknown option: --acceptance` (`bots.cjs:888`), so the cost line assertion fails. Observed: the named command printed 1 passed and 21 skipped (22), 0 failed, exit 0. | Met | - |
| AC-006 | REQ-006 | Given a stub expecting `completed` with `answerContains: ["stub done"]`, the closing line the codex stub prints, When `bots run <id> --acceptance --yes` runs, Then it prints `ACCEPTANCE: PASS <id>` and exits 0, and Given a stub expecting `completed` whose prompt holds `STUB:decide=Ship it?`, Then it prints `ACCEPTANCE: FAIL <id>: expected completed, got awaiting-decision` and exits 1 | The `pass verdict` and `fail verdict` cases in `tests/acceptance.vitest.ts` print 0 failed. Fails before: `unknown option: --acceptance`. Observed: both cases passed in the three-file gate, which printed 113 passed, 0 failed, exit 0. | Met | - |
| AC-007 | REQ-007 | Given no stub, a non-JSON stub, a stub with an unknown key, a bad `expect.outcome` and a 4097-byte prompt, When `--acceptance --yes` runs on each and the checker runs on the bots folder, Then each run exits 2 with `acceptance-missing` or `acceptance-invalid: <detail>` and no receipt, the checker prints `FAIL: acceptance-invalid` for the bad file and `PASS: acceptance` for a good one | The refusal cases in `tests/acceptance.vitest.ts` and `(cd $R && npx vitest run tests/bot-check.vitest.ts)` with the `acceptance-invalid` fixture print 0 failed. Fails before: unknown option, and the checker prints no `acceptance` line. All five inputs now run through `bots run <id> --acceptance --yes`: a missing stub and an unknown key in the `refuses a missing stub, an invalid stub and an option only a hand-typed run takes` case, and a non-JSON stub, a bad `expect.outcome` and a 4097-byte prompt in the `refuses every malformed stub before the cost line, starting nothing` case, which asserts exit 2, an empty stdout and a stub receipt count of 0 for each. Observed: those cases and the checker cases over the new fixture passed in the three-file gate, which printed 113 passed, 0 failed, exit 0. | Met | - |
| AC-008 | REQ-008 | Given a bot whose stub prompt holds `STUB:marker=acceptance-only`, When a scheduled run, a drained queued request and a checker pass run, and then `--acceptance --yes` runs, Then only the last leaves a stub receipt whose prompt holds the marker | The `never automatic` case in `tests/acceptance.vitest.ts` prints 0 failed. Fails before: its final on-request step exits with `unknown option: --acceptance`. Observed: the case passed in the three-file gate, which printed 113 passed, 0 failed, exit 0. | Met | - |
| AC-009 | REQ-009 | Given the docs, When they are searched, Then the stub keys, both options, the cost line and the create mode's write-but-never-run rule are described, and the test README lists both new files | `rg -n 'acceptance.json' .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints a line per file, and `rg -n -e 'recipe-smoke.vitest.ts' -e 'acceptance.vitest.ts' $R/tests/README.md` prints two lines. Fails before: each search exits 1. Observed: the first search printed three lines from `bot-definition.md` (`:42`, `:72`, `:85`) and one from `USER-GUIDE.md` (`:632`), and the second printed the two README rows at `:73` and `:139`. Both docs also state that `answerContains` is judgeable only on a `completed` run and is refused on the other two outcomes. | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Pending` | Not yet built or checked. Blocks closure like `Unmet`. |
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

Every row is `Met`, and each one names the command that printed its result on the final tree.
<!-- /ANCHOR:closure -->
