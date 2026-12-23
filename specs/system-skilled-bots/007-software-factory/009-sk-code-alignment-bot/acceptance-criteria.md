---
title: "Acceptance Criteria: Phase 9: sk-code-alignment-bot"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "sk code alignment bot acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/009-sk-code-alignment-bot"
    last_updated_at: "2026-12-23T02:50:00Z"
    last_updated_by: "close-009"
    recent_action: "Recorded evidence for the criteria after the build"
    next_safe_action: "Ask the operator for the live runs"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-sk-code-alignment-bot"
      parent_session_id: null
    completion_pct: 70
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: sk-code-alignment-bot

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/009-sk-code-alignment-bot
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Test files are in `.skilled/skills/system-skilled-bots/runtime/tests/`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a registry fixture with a new mode and one rule file, When a cycle runs, Then that file is chosen with no change to factory code, and a workflow mode is chosen in Skilled only | `factory-standards.vitest.ts`. Run of 03:39: `factory-standards.vitest.ts` passed, with 'takes a rule file that the registry gained' and 'adds the workflow modes only where rule changes are on' (T005) | Met | - | - |
| AC-002 | REQ-002 | Given files that were never checked, checked 3 days ago and unchanged since a good check, When three cycles run on one day, Then one check starts and it takes the first of these | `factory-standards.vitest.ts`. Same run, `factory-standards.vitest.ts`: 'waits 7 days, takes the oldest first', 'starts no second check on one day' and 'skips a rule file with nothing left to do' (T005) | Met | - | - |
| AC-003 | REQ-003 | Given a tree of this bot that changes a file under `.skilled/skills/sk-code/`, a file outside it that a `default` row names at the base commit, or any file under `.skilled/` in a vendoring repository, and with `ruleChanges: true` a tree of a fixer or an upkeep bot that changes one of these rule files, When each is published, Then it is refused as `rule-file-edit`, also when the tree takes the row out of the registry, for a path without an entry or under `.skilled/bin/` | `factory-diff-guard.vitest.ts` and `factory-publisher-guard.vitest.ts`. Both files passed whole in the final gate of 2026-12-23. The `rule-file-edit` cases of `factory-diff-guard.vitest.ts` passed in the run of 03:39. The publisher cases passed before they moved to `factory-publisher-guard.vitest.ts` (`publisher-review.md`) and passed there again in the final gate | Met | - | - |
| AC-004 | REQ-004 | Given an answer with one outdated and one unclear rule, When it is stored, Then two issues hold the text, the proposal or question, the links and the next step, no `@` name, link or HTML of the model acts in them and no pull request holds a rule | `factory-standards.vitest.ts` and `factory-outgoing-text.vitest.ts`. Run of 03:39: the `rule issue` cases of `factory-outgoing-text.vitest.ts` and the `issue` and `restart` cases of `factory-standards.vitest.ts` passed (T010) | Met | - | - |
| AC-005 | REQ-005 | Given a rule issue of the App and the trigger label, When an allowed person set the label, Then the ticket rule starts with the App configured by number or by client id, and with another person, another App or a copied marker it does not | `factory-tracker.vitest.ts`. Run of 03:39: the `rule issue` cases of `factory-tracker.vitest.ts` passed. By reading, `feeder.ts` passes `isOwnRules` to the adapter (T009) | Met | - | - |
| AC-006 | REQ-006 | Given a repository that vendors Skilled, When a rule is judged outdated, Then the issue is a report and the trigger label starts nothing | `factory-standards.vitest.ts` and `factory-tracker.vitest.ts`. Run of 03:39: 'only reports in a repository that vendors the rules' in `factory-outgoing-text.vitest.ts` and the `rule issue` cases of `factory-tracker.vitest.ts` passed (T009, T010) | Met | - | - |
| AC-007 | REQ-007 | Given a finding with invented rule text, a missing file, a line past the end or a rule text that the quoted form would change, When the answer is parsed, Then the item ends `finding-invalid` with no issue and no publish job | `factory-standards.vitest.ts`. The parser cases of `factory-standards.vitest.ts` passed (T006). The cycle case with an invented rule text ends `finding-invalid` with no issue and no job (58 of 58, 2026-12-23 at 03:59). | Met | - | - |
| AC-008 | REQ-008 | Given `practice` with 4 files, `practice` on a P0 rule and `broken` with a `missing` path that exists, When they are checked, Then the first and the last are invalid and the second becomes `unclear` | `factory-standards.vitest.ts`. Run of 03:39, `factory-standards.vitest.ts`: 'needs 5 different governed files for a practice', the P0 heading cases and 'believes a broken rule only when what it names is gone' (T006) | Met | - | - |
| AC-009 | REQ-009 | Given the scenario and the cap of 6 runs, When the operator is asked, Then the answer and its time are stored before the first paid run | `scratch/live-proof.md`. Waits for the operator (T013) | Unmet | - | - |
| AC-010 | REQ-009 | Given ten prepared mismatches, a planted drift and a planted stale rule on the scratch repository, When the judgement check and L1 to L3 run, Then at least 8 verdicts are right with no serious miss, and each step has its links | `scratch/live-proof.md`. Waits for the operator, needs live runs (T013, T014) | Unmet | - | - |
| AC-011 | REQ-010 | Given an open and a closed issue for a rule text, When the same finding returns, Then none is added, and a changed rule text may add one | `factory-standards.vitest.ts`. Run of 03:39: 'leaves 5 open at most, and none is filed twice or against a closed one' and 'gives one key to a rule however its spaces run, and sees a rule text a person changed' (T010) | Met | - | - |
| AC-012 | REQ-011 | Given an answer with 5 outdated rules, and later 5 open issues, When they are stored, Then 3 issues are filed first and none later, and `status` lists the rest | `factory-standards.vitest.ts`. Run of 03:39: 'files at most 3 at once' and 'leaves 5 open at most' (T010). `status` lists held-back ones: `factory-verbs.vitest.ts` 40 of 40 (`lead-last-look-review.md`, T011) | Met | - | - |
| AC-013 | REQ-012 | Given a kill after each write, When the feeder starts again, Then there is one pull request and one issue per finding | `factory-standards.vitest.ts`. Run of 03:39: the `restart` cases of `factory-standards.vitest.ts` leave one pull request and one issue per finding (T010) | Met | - | - |
| AC-014 | REQ-013 | Given checked and unchecked rule files, When `status` runs, Then each has its last check, its result and the share of governed files looked at | `factory-verbs.vitest.ts`. `factory-verbs.vitest.ts` 40 of 40, with the cases 'of the rule files' (`lead-last-look-review.md`, T011) | Met | - | - |
| AC-015 | REQ-014 | Given the shipped documents, When they are read, Then they state the bot, the approval by label and the missing outside view | The searches of T015 and T016 print each file. Read on 2026-12-23 at 03:51: the searches of T015 and T016 print each file. | Met | - | - |
| AC-016 | REQ-001 | Given a vendoring repository with its own `src/a.ts`, When a check is chosen, Then no rule of `sk-code-skilled` is compared with that file | `factory-standards.vitest.ts`. Run of 03:39: 'never gives a project's own TypeScript a rule of the hub's own surface' (T005) | Met | - | - |
| AC-017 | REQ-002 | Given 60 changed files and an unchanged rest, When checks follow each other, Then every governed file was handed over once before the rule file is skipped as done | `factory-standards.vitest.ts`. The case with 60 changed files passed, but it stops after two checks. Two cases run on until the rule file is skipped as done, and every governed file was handed over before that (58 of 58, 2026-12-23 at 03:59). | Met | - | - |
| AC-018 | REQ-005 | Given a committed copy of `.skilled/` without an index folder and no `ruleChanges`, When a rule is judged outdated, Then the issue is a report and an edit under `.skilled/` is refused | `factory-standards.vitest.ts` and `factory-diff-guard.vitest.ts`. Run of 03:39: the vendoring cases of `factory-standards.vitest.ts` and `factory-outgoing-text.vitest.ts` report only, and `factory-diff-guard.vitest.ts` refuses an edit under `.skilled/` (T007, T010) | Met | - | - |
| AC-019 | REQ-008 | Given a rule that names a flag its script no longer has and two rules that exclude each other, When they are reported with `missing` and `otherRule`, Then both pass, and a flag the script still has is invalid | `factory-standards.vitest.ts`. Run of 03:39: 'believes a broken rule only when what it names is gone' and 'believes a contradiction only when the other text exists' (T006) | Met | - | - |
| AC-020 | REQ-011 | Given two issues the caps held back and a rule file that did not change, When an open issue closes, Then the next is filed without a model run | `factory-standards.vitest.ts`. Run of 03:39: 'files what was held back when a place is free' and 'files an issue that was held back once a place is free, without a run and only once' (T010) | Met | - | - |
| AC-021 | REQ-015 | Given a profile with `ruleChanges: true`, When `check` reads it without and with the entry `.skilled/skills/sk-code/` in `allowedPaths`, Then the first is refused as `field-invalid: allowedPaths` and the second is accepted | `factory-profile.vitest.ts`. `factory-profile.vitest.ts` 163 of 163 (`docs-readmes-review.md`), with 'takes rule changes only when the allowed paths cover the rules' (T003) | Met | - | - |
| AC-022 | REQ-001 | Given a vendoring repository with its own `src/a.ts` and a quality config that lists a checklist of its own, When a check is chosen, Then the rule file is `code-quality-standards.md` with the mode `sk-code-quality`, and neither the spec folder checklist nor the repository's own one is chosen | `factory-standards.vitest.ts`. Run of 03:39: 'adds the default rows after the registry' and 'never chooses a checklist of the repository's own config' (T005) | Met | - | - |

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

17 of 22 rows are Met and 5 are Unmet. The evidence is a run of four test files at 03:39 (237 of 237 passed) and the build and review reports of 2026-12-23. Another unit edited `runtime/factory` and four test files after that run started, and the final gate then ran the whole suite on the merged tree with 0 failed. No row names a commit in Verified-At, because the work lands as one new commit.

Open: AC-009 and AC-010 wait for the operator.
<!-- /ANCHOR:closure -->
