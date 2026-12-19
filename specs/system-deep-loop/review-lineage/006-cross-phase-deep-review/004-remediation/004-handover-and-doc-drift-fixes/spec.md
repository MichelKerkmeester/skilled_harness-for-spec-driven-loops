---
title: "Feature Specification: Phase 4: handover-and-doc-drift-fixes"
description: "A loop whose first turn is a session-handover nudge stores the nudge as the operator's instruction, and seven docs still describe the old pane tabs or cite lines, counts and names the code no longer has."
trigger_phrases:
  - "handover and doc drift fixes"
  - "phase 4 handover and doc drift fixes"
  - "nudge first turn operator instruction"
  - "stale chat tab inbox tab playbook"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: handover-and-doc-drift-fixes

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-spec-kit-validator-fixes |
| **Successor** | None |
| **Handoff Criteria** | Every acceptance row is Met, `relaunch-core.test.cjs` passes, the stale tab-name inventory prints nothing, and `validate.sh --strict` prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Remediate the confirmed cross-phase deep review findings specification.

**Scope Boundary**: The handover finding P2-14 and the doc-drift findings P1-6 and P2-15 to P2-19 of `../../review-synthesis.md` §3.

**Dependencies**:
- The review synthesis, which cites each finding at file:line.

**Deliverables**:
- `resolveOperatorInstruction` reads the shared session-handover tag, with a test that fails on revert.
- The bots manual testing playbook names the bot page, the bots panel and the question card where it named the old tabs.
- Six spec and reference docs corrected to the code they cite.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`resolveOperatorInstruction` in `.skilled/hooks/session-handover/lib/relaunch-core.cjs` swaps a captured first turn for the claimed note's instruction only when that turn starts with the claim seed. The nudge forms `lib/nudge.cjs` prints share only the `[session-handover]` tag, so a loop whose first turn is a nudge stores the nudge text as the operator's instruction and hands it to every later hop. Separately, the one-screen redesign removed the Chat, Inbox and Activity tabs, yet the bots playbook root, its `conversations/` pages and its `bot-identity/` pages still send the operator to them, and five more docs cite line numbers, row counts, reasons, names or test files that the code no longer has.

### Purpose
A first turn carrying any session-handover form never becomes the stored instruction, and every doc in scope describes the screen and code as they are.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ sed -n 1706p .skilled/hooks/session-handover/lib/relaunch-core.cjs
  if (captured.startsWith(CLAIM_SEED_PREFIX)) {
$ sed -n 19p .skilled/hooks/session-handover/lib/nudge.cjs
const SEED_PREFIX = '[session-handover]';

$ node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs
ℹ tests 189
ℹ pass 189
ℹ fail 0

$ cd .skilled/skills/system-skilled-bots/manual-testing-playbook && rg -c "\b(Chat|Inbox|Activity|Routines) (tab|tabs)\b" manual-testing-playbook.md conversations bot-identity
manual-testing-playbook.md:6
conversations/live-bot-multi-turn-markdown.md:7
bot-identity/screen-alias-rows-and-notices.md:4
(20 files in all)
```
The `Activity pane` at `manual-testing-playbook.md:1223` is the same stale name. The 019/008 review still says F-09 "is not fixed" at lines 280 and 292, while its F-09 block carries a `fixed` line and its COUNTS read `p1=0`.

The five other docs, read against their code:
- 061-hapimatic-lessons 002 `acceptance-criteria.md` AC-001 says the `decideArm` truth table has 12 rows; `tests/relaunch-core.test.cjs:1174` has 11. AC-002 cites `bin/session-handover.cjs:544`, `:568`, `:612` and `:642`; the code has `armRefusal` at `:547`, `declineAtHopCap` at `:571` and `decideArm` calls at `:615`, `:628` and `:650`. 002 `spec.md` REQ-001 names four refusal reasons; `decideArm` returns five, including `hop-count-invalid`. 001 `spec.md` NFR-P01 says claim renders from the relaunch record; `printOperatorHistory` at `bin/session-handover.cjs:399` renders the note frontmatter.
- 029-test-suite-slimming-pass-2 `implementation-summary.md:146` says no test asserts the `bots: ` prefix; `tests/cli-logic.vitest.ts:257` asserts `bots: unknown verb: teleport`. Its T019 row at `:88` claims `rg 120_000` prints only the afterEach limit, which holds only over `tests/shared-lease.vitest.ts tests/race.vitest.ts`.
- `cli-pi/references/cli-reference.md:243` names only GPT-6 and GPT-6.1, while `providers-and-models.md:154-158` also maps `gpt-6.2-sol` and `gpt-6.3-astra`.
- 024-omega-recs-build/011 `spec.md:93` names `parent-skill-check-invariants.test.cjs` for the README marker; `README.md:104` names `doc-truth-markers.vitest.ts`.
- 021-messaging-channels-build/018 `spec.md:154` REQ-008 omits `CONFIGURED_CHANNELS`, which `tests/installer.vitest.ts:72` and `:1978` loop over, and `:124` says the backoff header names channels, while `lib/listener-backoff.ts` states a rule.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Export one `SEED_TAG` from `relaunch-core.cjs`, build `CLAIM_SEED_PREFIX` from it, have `nudge.cjs` read it, and make `resolveOperatorInstruction` check the tag.
- Replace every stale `Chat tab`, `Inbox tab`, `Activity tab` and `Activity pane` in the playbook root, `conversations/` and `bot-identity/` with the wording the swept `terminal-screen/` pages use, and keep `Chat pane`.
- Reconcile the 019/008 review's two F-09 lines with its `fixed` line.
- Correct the counts, line numbers, reasons, model names, test names and channel list in the five other docs.

### Out of Scope
- The `terminal-screen/` pages, which the redesign sweep already corrected.
- Rewriting the historical test totals inside the 061 acceptance rows, which record what ran at that time.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Modify | `SEED_TAG` constant and export, tag check in `resolveOperatorInstruction` |
| `.skilled/hooks/session-handover/lib/nudge.cjs` | Modify | `SEED_PREFIX` read from `core.SEED_TAG` |
| `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` | Modify | A nudge-form first turn returns the claimed note's instruction |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Stale tab names at the inventory lines |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/*.md` | Modify | Stale tab names, per the inventory |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/*.md` | Modify | Stale tab names, per the inventory |
| `specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/review/review.md` | Modify | F-09 fix-pass and NOT DONE lines |
| `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/002-decide-arm-truth-table/{spec,acceptance-criteria}.md` | Modify | Row count, line numbers, five reasons |
| `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/001-carry-operator-instruction/spec.md` | Modify | NFR-P01 names the note frontmatter |
| `specs/system-skilled-bots/005-bots-refinement-research/029-test-suite-slimming-pass-2/implementation-summary.md` | Modify | Limitation 1 and the T019 row |
| `.skilled/skills/system-cli-orchestration/cli-pi/references/cli-reference.md` | Modify | Name every GPT-6 row the table maps |
| `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/011-eval-labels-and-doc-markers/spec.md` | Modify | README marker test name |
| `specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/018-channel-list-alignment/spec.md` | Modify | REQ-008 and the backoff scope row |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/hooks/session-handover/lib/relaunch-core.cjs
.skilled/hooks/session-handover/lib/nudge.cjs
.skilled/hooks/session-handover/tests/relaunch-core.test.cjs
.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With `hops: 0`, a claimed note and a first turn that starts with a nudge form, `resolveOperatorInstruction` returns the claimed note's instruction, and the test proving it fails with the check reverted to the claim seed. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | `rg -n "\b(Chat|Inbox|Activity|Routines) (tab|tabs)\b|Activity pane" manual-testing-playbook.md conversations bot-identity` run from the playbook folder prints nothing, and `validate_document.py` exits 0 on every edited playbook file. |
| REQ-003 | The 019/008 review's fix-pass and NOT DONE lines agree with its F-09 `fixed` line. |
| REQ-004 | Each claim named under Measured Behavior for the five other docs matches the code it cites. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` prints 190 tests and 0 failures, and the new case fails with the fix reverted.
- **SC-002**: The stale tab-name inventory prints nothing over the playbook root, `conversations/` and `bot-identity/`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The swept `terminal-screen/` pages fix the replacement wording | Med | Each root line copies its own page's sentence |
| Risk | A plain hop-0 session whose first turn quotes the tag carries the note's instruction instead | Low | Only text the hook prints starts with the tag, and with no claimed note `carriedOperatorInstruction` returns an empty string |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A: one string prefix check replaces another.

### Reliability
- **NFR-R01**: A first turn that is the claim seed resolves exactly as before.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty first turn returns an empty string, as before.
- Maximum input: a nudge longer than the instruction budget still matches on its tag.
- Failure path: a nudge first turn with no claimed note returns an empty string rather than the nudge.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | Three code files and about 28 doc files, mostly one-line edits |
| Risk | 5/25 | One prefix check, the rest is prose |
| Research | 6/20 | Each cited line was read against the code |
| **Total** | **23/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
