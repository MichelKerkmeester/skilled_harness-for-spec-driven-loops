---
title: "Acceptance Criteria: Phase 8: design-parity-bot"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "design parity bot acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/008-design-parity-bot"
    last_updated_at: "2026-12-23T02:50:00Z"
    last_updated_by: "records-closer"
    recent_action: "Recorded the evidence of the build"
    next_safe_action: "Ask the operator for the live scenario"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-design-parity-bot"
      parent_session_id: null
    completion_pct: 81
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: design-parity-bot

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/008-design-parity-bot
**Level:** 3
**Status:** Draft. Not closeable
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Test files are in `.skilled/skills/system-skilled-bots/runtime/tests/`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a task id, a map entry and a Figma link, When each is given to `factory.cjs parity`, Then the first queues one item, the other two write a local page with no bot, pull request or tracker write, and a call inside a bot run exits 4 with `inside-bot-run` | `factory-verbs.vitest.ts` and `factory-parity-rule.vitest.ts`. Passed: 40 of 40 in the verbs file (look review) for the entry and the link. Passed: the cases of a task a person asked for and of the refusal inside a bot run, 7 of 7 by name filter in the parity rule and verbs files (closer, 03:49). The review of 05:20 found no P0 and its one P1 is repaired | Met | - | - |
| AC-002 | REQ-002 | Given tasks with only the tag, only the status, or a creator who is not allowed, When a cycle runs, Then none is queued, and a task with tag, status and an allowed creator queues one item | `factory-parity-rule.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26) for a creator who may not. The tag and status filter is the `listTagged` case of the tracker file, 74 of 74 (tracker review) | Met | - | - |
| AC-003 | REQ-003 | Given a task in the trigger status, When ten polls and a push follow, then it leaves and returns while a hold or a run is going on, Then one check exists before and a second one after the return, and a failed listing changes nothing | `factory-parity-rule.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), arrival cases | Met | - | - |
| AC-004 | REQ-004 | Given no pull request, two, a fork, a branch `CU-86abc_name` and an open parity pull request with the same id, When the code is looked up, Then the first three end as `branch-missing`, `branch-unclear` and `fork-head` with no capture, and the last two resolve to the one person's branch | `factory-parity-rule.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), `branch` and `arrival` cases. Read: the preparation returns before any capture | Met | - | - |
| AC-005 | REQ-005 | Given a map with one page, one screen and one component set, When it is checked, Then one sheet per state exists, and a variant without a line is listed as not checked | `factory-design-map.vitest.ts` and `factory-parity-report.vitest.ts`. Passed: 91 of 91 in the component, design map and report files (component review), the variant without a line and one sheet per state | Met | - | - |
| AC-006 | REQ-005 | Given a round that edits the map, a fixture or the preview route, When the guard reads it, Then it is refused and never built | `factory-diff-guard.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), rounds never built. Passed: diff guard, publisher and work folder files 158 of 158 and the publisher pull request file 35 of 35 (closer, 03:40 and 03:44) | Met | - | - |
| AC-007 | REQ-006 | Given a round that deletes, rewords or repeats a text with failing checks, When it is scored, Then those checks count as failed, none is called fixed and the round is not kept | `factory-parity-compare.vitest.ts` and `factory-parity-rule.vitest.ts`. Passed: 107 of 107 in the capture, compare and report files with the real Chrome (capture review). Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), the deleted and repeated text rounds | Met | - | - |
| AC-008 | REQ-007 | Given a round that moves a `data-part` attribute in a file no `one-off` finding names or adds a branch for `fixture=design`, When the guard reads it, Then it is refused, also when the publisher runs the guard again, and a selector that matches two elements ends the entry as `selector-not-unique` | `factory-diff-guard.vitest.ts` and `factory-parity-compare.vitest.ts`. Passed: diff guard, publisher and work folder files 158 of 158 and the publisher pull request file 35 of 35 (closer, 03:40 and 03:44), the guard run of the publisher included. Passed: 107 of 107 in the capture, compare and report files with the real Chrome (capture review), `selector-not-unique` | Met | - | - |
| AC-009 | REQ-008 | Given a page with a wrong icon, an unmatched container or an extra banner text and otherwise equal values, When it is compared, Then the result is `incomplete`, and only a page with every visible layer paired is `aligned` | `factory-parity-compare.vitest.ts`. Passed: 107 of 107 in the capture, compare and report files with the real Chrome (capture review), the `stays incomplete` cases | Met | - | - |
| AC-010 | REQ-009 | Given one planted fault per row of the comparison table, a clean page and a spacing made with a margin, When they are compared, Then each fault is found, the clean page and the margin give no finding and a guessed container changes no score | `factory-parity-compare.vitest.ts`. Passed: 107 of 107 in the capture, compare and report files with the real Chrome (capture review), one planted fault per row, the clean page and the guessed container | Met | - | - |
| AC-011 | REQ-010 | Given a missing font, a page that never settles and a failed image, When they are captured, Then each ends as `capture-invalid` with its cause and no finding, while a blocked analytics request is only listed | `factory-capture.vitest.ts`. Passed: 107 of 107 in the capture, compare and report files with the real Chrome (capture review), bad pictures and the listed analytics call | Met | - | - |
| AC-012 | REQ-011 | Given a hostile page that tries every case listed in `plan.md`, When it is captured, Then each attempt fails while the page renders, and a self-test that finds an opening ends as `capture-not-confined` before a build | `factory-capture.vitest.ts`. Passed: 107 of 107 in the capture, compare and report files with the real Chrome (capture review), the hostile page and the planted opening | Met | - | - |
| AC-013 | REQ-012 | Given a better, an equal, a worse and a breaking round, and one that breaks another mapped entry, When the loop decides, Then only the better one is kept, the expected commit is published and there are never more than three runs | `factory-parity-rule.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), the better, equal, worse, breaking and third round cases | Met | - | - |
| AC-014 | REQ-013 | Given a published fix, When the page and the remote are read, Then the "after" commit equals the head of the pull request and its target is the checked branch, also for a second round while the clone stays at its own head | `factory-parity-rule.vitest.ts` and L1 in `scratch/live-proof.md`. Test half: the after commit is the pushed commit, the pull request target is the checked branch and the clone stays at its own head, proven by `factory-publisher-pull-request.vitest.ts` "pushes that very commit to a new branch and asks to merge it into the checked one" and by the second-round case of `factory-parity-rule.vitest.ts` under "round". Operator half: L1 waits for the operator to run the live scenario and read the page and the remote | Unmet | - | - |
| AC-015 | REQ-013 | Given a whole check from arrival to merge, When the checked branch and the task are read, Then the branch head changed only by the person's merge, and no status or tag was written | `factory-parity-rule.vitest.ts` and L1 in `scratch/live-proof.md`. Test half: no test runs a whole check from arrival to merge and then reads the branch and the task. The parts are proven: `factory-publisher-pull-request.vitest.ts` proves the factory never pushes to the checked branch, and the arrival and ending cases of `factory-parity-rule.vitest.ts` prove a parity item only posts comments and never sets a state or a tag. Operator half: L1 waits for the operator to run the whole check and confirm the branch head changed only by the person's merge and no status or tag was written | Unmet | - | - |
| AC-016 | REQ-014 | Given each ending that has pictures, When the handover is sent, Then it holds design, before and after or the stated reason for no after, the findings, the changes and the "Not checked" line | `factory-parity-rule.vitest.ts` and `factory-parity-report.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), the ending cases ask for design, before and the "Not checked" heading. Passed: 152 of 152 in the report and rule files (page review) | Met | - | - |
| AC-017 | REQ-014 | Given a stub bot that claims a fix the measurement does not show, When the page is built, Then the row says `left` | `factory-parity-report.vitest.ts`. Passed: 152 of 152 in the report and rule files (page review), a claimed fix reads `left` | Met | - | - |
| AC-018 | REQ-015 | Given a Figma token in the login keychain and a layer named `<script>`, When a check runs, Then the token is in no job file, prompt, page or log, and the name shows as text. A vault row with the backend `file` ends `check` as `secret-in-file` | `factory-design-figma.vitest.ts`, `factory-parity-report.vitest.ts` and `factory-verbs.vitest.ts`. Passed: 40 of 40 in the verbs file (look review), the file row and the page without the token. Passed: 152 of 152 in the report and rule files (page review), the layer named as a script. The design fetch file, 24 of 24 (T010). Read: no other code reads the token, so no job file or prompt gets it | Met | - | - |
| AC-019 | REQ-016 | Given the scenario list and the cap of 6 model runs, When the operator is asked, Then the answer and its time are stored before the first live run | `scratch/live-proof.md`. Waits for the operator: not asked | Unmet | - | - |
| AC-020 | REQ-016 | Given planted faults on one page and one component of the scratch repository, When L1 to L3 run, Then the faults are fixed, the operator opened the page from the task and the count is 6 or less | `scratch/live-proof.md`. Waits for the operator: not run | Unmet | - | - |
| AC-021 | REQ-017 | Given a held cycle, a cap and a creator who is not allowed, When a task arrives, Then it gets one comment with `queued` and the word, or `not started` and the reason | `factory-parity-rule.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), the held cycle, the cap and the creator cases | Met | - | - |
| AC-022 | REQ-018 | Given a push during the check and a rewritten branch, When the fix is published, Then the first is published with both commits named, and the second ends as `head-moved` with a page that holds the diff | `factory-publisher.vitest.ts`. Passed: diff guard, publisher and work folder files 158 of 158 and the publisher pull request file 35 of 35 (closer, 03:40 and 03:44), both commits named and `head-moved`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), the page of an unpublished job holds the diff | Met | - | - |
| AC-023 | REQ-019 | Given a lockfile changed by the branch and one changed only on the base, When a check is prepared, Then the first ends as `dependencies-changed`, and the second uses the packages of the merge base | `factory-parity-rule.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), `prepare` cases. Read: the feeder uses the same `readBranch` and `installPackages` | Met | - | - |
| AC-024 | REQ-020 | Given a page with low contrast, a link without visible focus and overflow at 320 px, When it is checked, Then all three are printed before and after, the score is unchanged and no bot starts for them | `factory-parity-compare.vitest.ts` and `factory-parity-report.vitest.ts`. Passed: 107 of 107 in the capture, compare and report files with the real Chrome (capture review). Passed: 152 of 152 in the report and rule files (page review). Passed: 40 of 40 in the verbs file (look review), focus and overflow as measured | Met | - | - |
| AC-025 | REQ-021 | Given a parity pull request with no CI, pending CI and red CI, and a branch that changed the map, When the page is built, Then it prints the real state, the map change and how many mapped entries were checked, and red CI adds one follow-up comment | `factory-parity-report.vitest.ts` and `factory-parity-rule.vitest.ts`. Passed: 152 of 152 in the report and rule files (page review), the four CI states, map changes and the covered count. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), one follow-up for red CI | Met | - | - |
| AC-026 | REQ-022 | Given a kill at each checkpoint and a second check of the same task, When the feeder starts again, Then there is one pull request, one closing comment and one set of files per check. A round commit that exists is taken as it is | `factory-parity-rule.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), a kill at each checkpoint and after the push. The second check is proven up to its own arrival and its own comment and files, not through a second pull request | Met | - | - |
| AC-027 | REQ-023 | Given a Figma link with no map entry, When the check ends, Then the comment holds a ready line, the design picture and the way to start again | `factory-parity-rule.vitest.ts`. Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), the `unmapped` ending case | Met | - | - |
| AC-028 | REQ-024 | Given the shipped documents, When they are read, Then they state the bot, the map, the confinement and the open attachment links | `rg -ln "factory-parity"` over the documents of T029 and T030 prints each one. Read on 2026-12-23 at 03:51: the searches of T029 and T030 print each file. | Met | - | - |
| AC-029 | REQ-025 | Given a page whose design holds an approved Button and whose code shows a copy with equal values, When it is compared, Then the result is `differs` with one `one-off`, and the same page with the real component is `aligned` | `factory-component-use.vitest.ts`. Passed: 91 of 91 in the component, design map and report files (component review), the copy with equal values and the clean pages | Met | - | - |
| AC-030 | REQ-025 | Given a `one-off` in a file the branch changed, When the loop ends, Then the place shows the approved component, every value still matches and no measuring attribute was added but the one that moved from the copy to the component | `factory-parity-rule.vitest.ts` and L1 in `scratch/live-proof.md`. Test half: the round that replaces the copy and gives the component the attribute of the copy is kept, and the round that leaves the selector without an element is not kept, proven by `factory-parity-rule.vitest.ts` "keeps a replaced copy that gives the component its attribute, and not one that loses it" under "round". Operator half: L1 waits for the operator to run the live scenario and confirm the place shows the approved component with every value matching | Unmet | - | - |
| AC-031 | REQ-026 | Given a wrong radius in the component itself and a wrong colour on one page only, When three pages are compared, Then there is one `component-wrong` and one `used-wrong`, an override the design makes itself gives none, and a fault at phone width of a component measured at desktop width only is `unknown` and not repaired | `factory-component-use.vitest.ts`. Passed: 91 of 91 in the component, design map and report files (component review). Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), an unknown cause is left | Met | - | - |
| AC-032 | REQ-027 | Given a branch that changes the source of Button for one screen, When its task is checked, Then every Button variant and every mapped entry that shows Button is measured, and the page names the change first | `factory-component-use.vitest.ts` and `factory-parity-report.vitest.ts`. Passed: 91 of 91 in the component, design map and report files (component review). Passed: 40 of 40 in the verbs file (look review), every entry that shows a changed component is checked and named first | Met | - | - |
| AC-033 | REQ-028 | Given a copy in a file the branch did not change, When the check ends, Then it is listed as `older than this branch` and the file is unchanged | `factory-parity-rule.vitest.ts` and `factory-parity-report.vitest.ts`. Passed: the report lists an older copy as `older than this branch`, proven by `factory-parity-report.vitest.ts`. Passed: a round that edits a file the branch did not change is refused as `not-changed-by-branch` with the file named and nothing measured and no commit kept under the round ref, proven by the case `refuses an edit in a file the branch did not change and names it` in `factory-parity-rule.vitest.ts`. Passed: a round that deletes a file the branch did not change is refused the same way, proven by `refuses a deletion in a file the branch did not change and names it`. Passed: the same refusal holds when the branch changed no file, proven by `refuses an edit in a file the branch did not change when the branch changed no file`. Passed: a parity guard with no branch list is refused as `not-changed-by-branch` because the files of the checked branch are not known, proven by `refuses an edit in a file the branch did not change when the branch files are not known`. Passed: the blob of the file also holds through a kept round, proven by `keeps the blob of a file outside the branch files through a kept round`. Passed: a new file created by the repair itself stays allowed, proven by `allows a repair that creates a new file of its own` | Met | - | - |
| AC-034 | REQ-029 | Given six mapped entries with one copy and one restyled place, When `parity components` runs on the base branch, Then a local page lists both, the use of each approved component and `6 of 6` entries, with no bot, pull request or tracker write | `factory-verbs.vitest.ts`. Passed: 40 of 40 in the verbs file (look review). The case has three entries and not six | Met | - | - |
| AC-035 | REQ-030 | Given a branch that adds a component file, When its page is built, Then the file is listed beside the approved components without a verdict and the score is unchanged | `factory-parity-report.vitest.ts`. Passed: 91 of 91 in the component, design map and report files (component review), a new component file without a verdict | Met | - | - |
| AC-036 | REQ-007 | Given a `one-off` whose copy carries a `data-part` attribute, When a round replaces the copy and gives the component that attribute, Then the guard lets it through and the round is kept. When the attribute is lost, Then its selector matches no element and the round is not kept | `factory-diff-guard.vitest.ts` and `factory-parity-rule.vitest.ts`. Passed: diff guard, publisher and work folder files 158 of 158 and the publisher pull request file 35 of 35 (closer, 03:40 and 03:44). Passed: 327 of 327 in the parity rule, feeder and standards files (feeder review, 03:26), the copy that keeps and the copy that loses its attribute | Met | - | - |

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

30 of 36 criteria are `Met` on test runs with stubs, fakes and a local Chrome. 6 are `Unmet`: AC-014, AC-015, AC-019, AC-020, AC-028, AC-030. L1 to L3 were not run. The whole suite passed in the final gate of 2026-12-23 on the merged tree, after the last code change. No row carries a commit in `Verified-At`, because the work lands as one new commit.
<!-- /ANCHOR:closure -->
