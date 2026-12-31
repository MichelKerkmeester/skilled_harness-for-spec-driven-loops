---
title: "Feature Specification: Phase 8: design-parity-bot"
description: "Adds a bot that checks running pages, screens and components against their Figma design, repairs what differs in a separate pull request and hands a person design, before and after side by side."
trigger_phrases:
  - "design parity bot"
  - "phase 8 design parity bot"
  - "figma to code parity bot"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core + level2-verify + level3-arch | v2.4 -->
# Feature Specification: Phase 8: design-parity-bot

<!-- SPECKIT_LEVEL: 3 -->

---

## EXECUTIVE SUMMARY

Nobody in the factory looks at the running interface, so a screen that drifts from its Figma design reaches a person unseen. This phase adds a trusted program that freezes the design, runs the branch on this Mac, photographs and measures it, and a bot, `factory-parity`, that repairs what differs. The proof is a set of tests with planted faults and a live run on the scratch repository, ending in a page with design, before and after side by side.

**Key Decisions**: The program measures and judges, and the bot only edits code. The fix arrives as a separate pull request into the person's branch.

**Critical Dependencies**: Phases 003, 004 and 006, and three live measurements that can stop the design (T003 to T005).

---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 9 |
| **Predecessor** | 007-recipes-and-repository-fit |
| **Successor** | 009-sk-code-alignment-bot |
| **Handoff Criteria** | On the scratch repository, planted faults on one page and one component are fixed in a pull request into the checked branch, and the operator opened the side by side page from the ClickUp task |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8 of 9** of the software factory packet.

**Scope Boundary**: One new feeder rule, seven new modules under `runtime/factory/` and one recipe. Nothing in `runtime/lib/` changes and there is no new package.

**Dependencies**:
- Phase 003: publisher, diff guard, commit builder and records.
- Phase 004: feeder, ClickUp adapter and clone preparation.
- Phase 006: the `workCommit` key and the release of bot trees.
- `../shared-contract.md`. Section 12 holds what this phase adds to it.

**Sources**: the design and its critique are `../002-factory-live-probe/scratch/design-parity-synthesis.md` and `design-parity-critic.md`. Where the two differ, this folder follows the critique.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The factory reviews code and repairs checks, but it never opens the interface it changes. A person who reviews a branch has to put the Figma frame beside the running screen by hand, for every page, state and component. The method for that comparison exists in `sk-code-frontend` only as a document, so nothing runs it.

A screen can also match its design and still be built wrong. The operator reports that approved components collect visual mistakes over time, because developers build a one-off copy, restyle the component on one page or change the component itself for one screen. A comparison of pictures and values does not show that.

### Purpose
On a command or a marked ClickUp task, compare the running code with its Figma design, check that approved components are used where the design uses them, repair what differs and always hand a person the design, before and after side by side with the findings and the changes.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -l 'api\.figma\.com' .skilled; echo "exit $?"
exit 1
$ rg -n "allow default" .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts
154:  const lines = ['(version 1)(allow default)(deny file-write*)'];
```

No program here calls Figma's API today. The existing sandbox profile allows everything except file writes, so it cannot confine a preview.

Measured by hand with `sandbox-exec` on 2026-12-22, with a trivial page and no bot: Node served one named port, while another local port, an outside address and a listing of the home folder were refused. Chrome took a picture only with `--no-sandbox` and `MAC_CHROMIUM_TMPDIR` inside the capture folder. A name lookup got through until the `com.apple.dnssd.service` lookup was denied. A real project build was not tried.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Check whole pages, screens in one state and Figma component variants against running code.
- Start on `factory.cjs parity` or when a tagged ClickUp task reaches `ready for code review`.
- Repair differences in at most three rounds and keep only rounds that measure better.
- Open a separate pull request into the checked branch. A person merges it.
- Attach a side by side page with findings, changes and what was not checked to the ClickUp task.
- Report contrast, visible focus and overflow at one narrower and one wider width, without repairing them.
- Find one-off copies of approved components, approved components restyled in one place and approved components a branch changed.
- List component use over all mapped pages with one command, so mistakes that built up before this check are found too.

### Out of Scope
- A push onto a person's branch - the operator chose a separate pull request.
- A deployed preview or a public site - the operator chose the branch's code on this Mac first.
- Pictures inside the pull request - the operator chose the ClickUp task.
- Pages behind a login, native apps and motion - a preview uses fixture data and no account.
- Repairs for contrast, focus and overflow findings - Figma holds no correct value for them.
- A full accessibility review - the three checks above are the first set.
- A repair of component misuse that is older than the checked branch - it would widen a person's pull request. It is listed.
- Component use on pages without a map entry - nothing renders them. The list names how many entries it covered.
- Judging icons, photos and gradients - they are listed for a person and make the result incomplete.
- Figma variable names - that API needs an Enterprise plan.
- Editing Figma, moving the task's status or removing its tag - those belong to people.
- Hosts other than macOS - the confinement uses `sandbox-exec`.

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`. Files under `B/runtime/factory/` marked Modify are made by phases 003 to 006 and do not exist on 2026-12-22.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/runtime/factory/rules/parity.ts` | Create | Arrival, branch lookup, round decision and endings. Without it no check starts |
| `B/runtime/factory/design-map.ts` | Create | Parser of `bots/design-map.json`. Without it nothing says which code shows which frame |
| `B/runtime/factory/design-figma.ts` | Create | The two Figma calls and the frozen snapshot. No program here reads Figma |
| `B/runtime/factory/capture.ts` | Create | Export, confinement, preview, Chrome and measured values. The bot sandbox cannot open a port |
| `B/runtime/factory/parity-compare.ts` | Create | Pairing, tolerances, score and the three report-only checks |
| `B/runtime/factory/component-use.ts` | Create | Component findings and their cause. Without it a copy that looks right passes as `aligned` |
| `B/runtime/factory/parity-report.ts` | Create | HTML page, picture sheets and the pull request part as plain text columns, because the publisher quotes it as code |
| `B/assets/recipes/factory-parity/bot.txt`, `recipe.json` | Create | The bot and its parameters |
| `B/runtime/factory/profile.ts`, `records.ts`, `factory-state.ts` | Modify | New fields, the parity block of an item and the evidence folder |
| `B/runtime/factory/feeder.ts` | Modify | Arrival listing, rule order, `prepare`, evidence upload and tree sweep |
| `B/runtime/factory/commit-build.ts` | Modify | The ref name of a round commit, whose parent is not the HEAD of its tree |
| `B/runtime/factory/diff-guard.ts` | Modify | One new optional field, then refuses changed measuring attributes, the fixture switch and preview files |
| `B/runtime/factory/publisher.ts` | Modify | `sourceCommit` and `baseBranch`, the clone check at the recorded head and the new guard field |
| `B/runtime/factory/clone-prep.ts` | Modify | Fetch the head of a person's pull request, and the package cache |
| `B/runtime/factory/tracker.ts`, `tracker-clickup.ts` | Modify | Tag filter and `attachFile` |
| `B/runtime/factory/github-client.ts` | Modify | Open pull requests by task id, and the CI state of a parity pull request |
| `B/runtime/factory/host-check.ts` | Modify | Chrome, the resolved Node and the confinement self-test |
| `B/scripts/factory.cjs` | Modify | The `parity` verb |
| `B/runtime/tests/factory-parity-*.vitest.ts`, `factory-design-*.vitest.ts`, `factory-capture.vitest.ts` | Create | One suite per new module. The capture suite runs on macOS only |
| `B/runtime/tests/support/fake-figma.ts`, `B/runtime/tests/fixtures/parity/` | Create | Fake API, one clean page and pages with planted faults |
| `B/runtime/tests/recipe-gate.vitest.ts` and the suites of the modified modules | Modify | New cases |
| `B/assets/recipes/README.md`, `B/runtime/factory/README.md`, `B/ARCHITECTURE.md`, `B/USER-GUIDE.md` | Modify | The bot, the map and the confinement |
| `B/feature-catalog/`, `B/manual-testing-playbook/` | Modify | One feature page and one scenario, with their index rows |
| `B/changelog/` | Create | The next release entry after 1.1.0.0 |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts
.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs
.skilled/skills/sk-code/sk-code-frontend/references/figma-to-code.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | `factory.cjs parity <task id>` queues a full check. `factory.cjs parity <map entry or Figma link> --branch <name>` measures at once and writes a local page, with no bot, no pull request and no tracker write | AC-001 |
| REQ-002 | A ClickUp task starts a check only with the profile's tag and status together and a creator from `allowedAuthors` | AC-002 |
| REQ-003 | A check starts on arrival in that status, once. A push or another poll starts none. The listing is recorded in every cycle before the hold and the caps, and during a long run, so a task that left and came back is seen | AC-003 |
| REQ-004 | The code under test is the one open pull request that names the task. None, two or a fork ends the check with its word and no capture. Pull requests a parity check opened are left out | AC-004 |
| REQ-005 | `bots/design-map.json` maps pages, screens and component variants to running addresses. The bot cannot change the map, the fixtures or the preview route | AC-005, AC-006 |
| REQ-006 | A check that was measured before and cannot be measured after counts as failed. `fixed` is given only when both sides were measured | AC-007 |
| REQ-007 | A round whose diff adds, removes or moves an attribute named in `root` or `parts`, or adds the fixture switch to product code, is refused. In a file that a `one-off` finding names, such an attribute may move from the copy to the approved component. The capture after the round then decides: each selector matches exactly one element | AC-008, AC-036 |
| REQ-008 | `aligned` means that every visible design layer was paired and matched, and no extra visible text was found. Any unjudged image, unmatched container or extra text makes the result `incomplete` | AC-009 |
| REQ-009 | Every compared property is detected when it is wrong, and the clean page gives no finding. A guessed container never counts | AC-010 |
| REQ-010 | A bad picture is never compared. A missing font, an unsettled page or a failed asset ends as `capture-invalid` and names the cause | AC-011 |
| REQ-011 | Preview, build and Chrome run confined: one port, no other network, no name lookup, no home folder, no vault, no keychain and writes only in the capture folder. A self-test runs before each capture, and a failure starts nothing | AC-012 |
| REQ-012 | At most three rounds. A round is kept only when fewer checks fail and none that passed fails now, other mapped entries included | AC-013 |
| REQ-013 | The commit in the "after" picture is the pushed commit. The pull request goes into the checked branch, which the factory never pushes to | AC-014, AC-015 |
| REQ-014 | Every ending that has pictures sends the full handover: design, before and after side by side, findings, changes and what was not checked. The program's numbers win over the bot's claims | AC-016, AC-017 |
| REQ-015 | The Figma token lives in the login keychain and never in a file. No secret reaches the bot, the page or a log, and design text is only ever data | AC-018 |
| REQ-016 | The live scenario runs only after the operator's yes to it and to a cap of model runs | AC-019, AC-020 |
| REQ-025 | Where the design holds an instance of an approved component, the running element must come from that component. Anything else is a `one-off` finding that counts as a difference, also when every value matches | AC-029, AC-030 |
| REQ-026 | A wrong value on an approved component names its cause: `component-wrong` when the component's own entry has it too, or `used-wrong` when only this place has it. Without a component entry for the same variant, state and responsive width the cause is `unknown` and the place is not repaired | AC-031 |
| REQ-027 | When a branch changes the code of an approved component, every variant of it and every mapped entry that shows it is checked, and the page names the change first | AC-032 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-017 | One comment on arrival says `queued` with the reason for any wait, or `not started` with the reason | AC-021 |
| REQ-018 | A push during the check loses no work. The fix is published while the start commit is still an ancestor of the branch head, and the page names both commits | AC-022 |
| REQ-019 | Only a lockfile the branch itself changed ends as `dependencies-changed`. When only the base moved, the check uses the packages of the merge base | AC-023 |
| REQ-020 | Contrast, visible focus and overflow at 320 px and 1920 px are reported before and after. They never change the score and start no repair | AC-024 |
| REQ-021 | The page prints the real CI state of the pull request, `n of m mapped entries checked` and every map change of the branch against its base | AC-025 |
| REQ-022 | A restart at any step ends with one pull request, one closing comment and one set of attachments. A second check of the same task gets its own comment | AC-026 |
| REQ-023 | An unmapped link ends with a ready line to paste, the design picture and the exact way to start the check again | AC-027 |
| REQ-024 | The documents in the scope table state the bot, the map, the confinement and that ClickUp attachment links open without an account by default | AC-028 |
| REQ-028 | The bot replaces a `one-off` or repairs a `used-wrong` place only in a file the branch changed. Older ones are listed as `older than this branch` | AC-033 |
| REQ-029 | `factory.cjs parity components --branch <name>` checks component use on every mapped entry and writes a local page. It starts no bot, pull request or tracker write | AC-034 |
| REQ-030 | New component files of a branch are listed for a person beside the approved components, without a verdict | AC-035 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npm test` in `runtime/` reports no failed test and no fewer passed tests than the baseline of T001.
- **SC-002**: Each planted fault in `fixtures/parity/` is found, and the clean page gives zero findings.
- **SC-003**: On the scratch repository, planted faults on one page and one component are fixed, and the operator opened the page from the ClickUp task.
- **SC-004**: After the live scenario the checked branch has the same head as before, and the task's status and tag are unchanged.
- **SC-005**: A one-off copy that looks exactly like the design is found and replaced by the approved component.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 003, 004 and 006 | Nothing to publish, feed or release | T002 checks their exports |
| Dependency | A first project with Storybook or fixture preview routes | Nothing can be measured without a login | The operator names it (open question 1) |
| Risk | The real project does not build or serve under the strict profile | High | T003 measures it first. A failure stops the phase and goes to the operator |
| Risk | The Figma seat allows only 20 calls a month | High | T005 reads the limit headers. One check costs at least two calls |
| Risk | Web fonts from a network do not load in the confined preview | Med | Local fonts are a precondition, and the ending names the blocked address |
| Risk | Tolerances give false alarms | Med | T021 calibrates on five right and five wrong screens |
| Risk | Figma's documentation does not say that a component keeps its key across files | Med. Without it a page cannot be matched to a library in another file | T005 measures it. If it fails, the match goes by the node name and is shown as a guess that never counts |
| Accepted | ClickUp attachment links open without an account while "Private Attachment Links" is off | Unreleased designs are visible to anyone with a link | The operator accepted this on 2026-12-22. The user guide names it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One check makes at most two Figma content calls per file. All rounds use the same snapshot.
- **NFR-P02**: At most 20 other map entries are measured per round (`limits.parityEntries`).

### Security
- **NFR-S01**: Code from a branch or a bot runs outside the bot sandbox only through `capture.ts`, after its self-test.
- **NFR-S02**: Layer names and design text are escaped in HTML and never form a command, a path or a selector.

### Reliability
- **NFR-R01**: A capture only reads and rewrites its own folder, so a killed one is done again.
- **NFR-R02**: A failed Figma, GitHub or ClickUp read starts nothing and is never read as "no difference" or "task gone".

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: a task without a Figma link ends as `no-design-link`, and a link without a map entry as `unmapped`.
- Nothing differs: no bot runs. The handover holds design and before.
- Deleted text: the bot removes a text with three wrong values. Its checks count as failed and the round is not kept.
- Figma limit or outage: the item waits as `design-unavailable` until the time Figma names.
- Branch rewritten during the check: the job ends as `head-moved` and the page is sent as not published.
- The earlier fix is still open: a second check of the task ends as `previous-fix-open` and links it.
- Pull request cap or day cap: the item stays `queued`, and the arrival comment names the cap.
- `factory.cjs parity` with a link while the feeder works: it refuses as `locked`, which can last up to an hour.
- The preview breaks after a fix: the round is not kept and the best earlier round counts.
- A run dies in round two: round one is still published under the job id `<item>-<check>`.
- The ending words of a parity item are `aligned`, `incomplete`, `round`, `published`, `partial`, `no-change`, `gave-up`, `head-moved`, `refused:<rule>`, `branch-missing`, `branch-unclear`, `no-design-link`, `unmapped`, `selector-not-unique`, `design-missing`, `dependencies-changed`, `previous-fix-open`, `fork-head`, `branch-instructions`, `preview-failed`, `capture-invalid`, `capture-not-confined`, `capture-failed`, `design-unavailable`, `merged` and `pull-request-closed`. Section 12 of `../shared-contract.md` holds what each one means and sends.
<!-- /ANCHOR:edge-cases -->

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 23/25 | 7 new source files, 13 changed ones, a recipe, tests and documents |
| Risk | 22/25 | Runs branch code outside the bot sandbox and sends pictures to a tracker |
| Research | 15/20 | Three live questions can stop the design |
| Multi-Agent | 4/15 | Compare, report and Figma modules can be built side by side |
| Coordination | 12/15 | Rests on three phases, Figma and ClickUp |
| **Total** | **76/100** | **Level 3** |
<!-- /ANCHOR:complexity -->

<!-- ANCHOR:questions -->
## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---------|-------------|--------|------------|------------|
| R-001 | Code from a branch reads a secret or calls out while it is previewed | H | M | Deny rules, an empty environment, a self-test and a hostile fixture |
| R-002 | The bot changes the measurement and not the product | H | M | REQ-006, REQ-007 and protected fixtures. The page asks the reader to check the diff for special cases |
| R-003 | A wrong screen is called right | H | M | `aligned` is strict, and what was not judged is always printed |
| R-004 | A person merges while a check still waits | M | M | The arrival comment says that it waits and why |
| R-005 | Correct code is rewritten because spacing was built another way | M | M | The visible distance is compared, never the CSS property |
| R-006 | A justified special case is forced back into the approved component | M | M | An `accepted` line in the map with a name, a reason and a date ends the finding |

## 11. USER STORIES

### US-001: See the difference at a glance (Priority: P0)

**As a** reviewer, **I want** design, before and after side by side with numbered findings, **so that** I judge a screen without opening Figma and the app myself.

**Acceptance criteria:** see `acceptance-criteria.md` (AC-016 and AC-017).

---

### US-002: Start it from my task (Priority: P0)

**As a** developer, **I want** the check to start when my marked task is ready for code review, **so that** the comparison is there before anyone reviews.

**Acceptance criteria:** see `acceptance-criteria.md` (AC-002, AC-003 and AC-021).

---

### US-003: Keep my branch mine (Priority: P0)

**As a** developer, **I want** the fix as a pull request into my branch, **so that** I decide what lands in it.

**Acceptance criteria:** see `acceptance-criteria.md` (AC-014 and AC-015).

---

### US-004: Keep approved components healthy (Priority: P0)

**As a** design system owner, **I want** to see where approved components are copied, restyled or changed for one screen, **so that** they stop collecting mistakes.

**Acceptance criteria:** see `acceptance-criteria.md` (AC-029 to AC-034).

---

## 12. OPEN QUESTIONS

- The live tasks of this phase wait for phase 011, where its work goes on under the name `design-check`.
1. Which repository and Figma file go first? The recommendation is one that already has Storybook or fixture preview routes. T003 to T005 wait for the answer.
2. Which Figma plan and seat own that file? UNKNOWN. T005 reads it from the limit headers.
3. Does CI run on a pull request into a branch that is not the base? UNKNOWN. T006 settles it.
4. Answered by the operator on 2026-12-22, `../decision-record.md` Q018 to Q021: a separate pull request, the branch's code on this Mac, pictures on ClickUp with open links accepted and the three UI/UX checks as report only.
5. Which components count as approved? Only those with a `code` line in the map. The operator fills that list for the first repository, and `parity components` prints what is missing.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
