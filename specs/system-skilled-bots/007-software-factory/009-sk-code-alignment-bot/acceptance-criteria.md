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
    last_updated_at: "2026-12-22T08:35:19Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-sk-code-alignment-bot"
      parent_session_id: null
    completion_pct: 0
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
| AC-001 | REQ-001 | Given a registry fixture with a new mode and one rule file, When a cycle runs, Then that file is chosen with no change to factory code, and a workflow mode is chosen in Skilled only | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given files that were never checked, checked 3 days ago and unchanged since a good check, When three cycles run on one day, Then one check starts and it takes the first of these | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given a tree of this bot that changes a file under `.skilled/skills/sk-code/`, a file outside it that a `default` row names at the base commit, or any file under `.skilled/` in a vendoring repository, and with `ruleChanges: true` a tree of a fixer or an upkeep bot that changes one of these rule files, When each is published, Then it is refused as `rule-file-edit`, also when the tree takes the row out of the registry, for a path without an entry or under `.skilled/bin/` | `factory-diff-guard.vitest.ts` and `factory-publisher.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given an answer with one outdated and one unclear rule, When it is stored, Then two issues hold the text, the proposal or question, the links and the next step, no `@` name, link or HTML of the model acts in them and no pull request holds a rule | `factory-standards.vitest.ts` and `factory-outgoing-text.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given a rule issue of the App and the trigger label, When an allowed person set the label, Then the ticket rule starts with the App configured by number or by client id, and with another person, another App or a copied marker it does not | `factory-tracker.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given a repository that vendors Skilled, When a rule is judged outdated, Then the issue is a report and the trigger label starts nothing | `factory-standards.vitest.ts` and `factory-tracker.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-007 | Given a finding with invented rule text, a missing file, a line past the end or a rule text that the quoted form would change, When the answer is parsed, Then the item ends `finding-invalid` with no issue and no publish job | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-008 | REQ-008 | Given `practice` with 4 files, `practice` on a P0 rule and `broken` with a `missing` path that exists, When they are checked, Then the first and the last are invalid and the second becomes `unclear` | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-009 | REQ-009 | Given the scenario and the cap of 6 runs, When the operator is asked, Then the answer and its time are stored before the first paid run | `scratch/live-proof.md` | Unmet | - | - |
| AC-010 | REQ-009 | Given ten prepared mismatches, a planted drift and a planted stale rule on the scratch repository, When the judgement check and L1 to L3 run, Then at least 8 verdicts are right with no serious miss, and each step has its links | `scratch/live-proof.md` | Unmet | - | - |
| AC-011 | REQ-010 | Given an open and a closed issue for a rule text, When the same finding returns, Then none is added, and a changed rule text may add one | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-012 | REQ-011 | Given an answer with 5 outdated rules, and later 5 open issues, When they are stored, Then 3 issues are filed first and none later, and `status` lists the rest | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-013 | REQ-012 | Given a kill after each write, When the feeder starts again, Then there is one pull request and one issue per finding | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-014 | REQ-013 | Given checked and unchecked rule files, When `status` runs, Then each has its last check, its result and the share of governed files looked at | `factory-verbs.vitest.ts` | Unmet | - | - |
| AC-015 | REQ-014 | Given the shipped documents, When they are read, Then they state the bot, the approval by label and the missing outside view | The searches of T015 and T016 print each file | Unmet | - | - |
| AC-016 | REQ-001 | Given a vendoring repository with its own `src/a.ts`, When a check is chosen, Then no rule of `sk-code-skilled` is compared with that file | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-017 | REQ-002 | Given 60 changed files and an unchanged rest, When checks follow each other, Then every governed file was handed over once before the rule file is skipped as done | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-018 | REQ-005 | Given a committed copy of `.skilled/` without an index folder and no `ruleChanges`, When a rule is judged outdated, Then the issue is a report and an edit under `.skilled/` is refused | `factory-standards.vitest.ts` and `factory-diff-guard.vitest.ts` | Unmet | - | - |
| AC-019 | REQ-008 | Given a rule that names a flag its script no longer has and two rules that exclude each other, When they are reported with `missing` and `otherRule`, Then both pass, and a flag the script still has is invalid | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-020 | REQ-011 | Given two issues the caps held back and a rule file that did not change, When an open issue closes, Then the next is filed without a model run | `factory-standards.vitest.ts` | Unmet | - | - |
| AC-021 | REQ-015 | Given a profile with `ruleChanges: true`, When `check` reads it without and with the entry `.skilled/skills/sk-code/` in `allowedPaths`, Then the first is refused as `field-invalid: allowedPaths` and the second is accepted | `factory-profile.vitest.ts` | Unmet | - | - |
| AC-022 | REQ-001 | Given a vendoring repository with its own `src/a.ts` and a quality config that lists a checklist of its own, When a check is chosen, Then the rule file is `code-quality-standards.md` with the mode `sk-code-quality`, and neither the spec folder checklist nor the repository's own one is chosen | `factory-standards.vitest.ts` | Unmet | - | - |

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

Nothing is built yet, so no criterion has evidence.
<!-- /ANCHOR:closure -->
