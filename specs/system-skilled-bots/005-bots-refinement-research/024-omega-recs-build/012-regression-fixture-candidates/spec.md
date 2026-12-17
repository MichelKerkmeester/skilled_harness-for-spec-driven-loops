---
title: "Feature Specification: Phase 12: regression-fixture-candidates"
description: "Bots has no way to keep a finished run as a regression fixture or to show that a change broke a run that used to pass. This phase lets the operator propose a finished run as a fixture candidate, review it through one needs-you item, and run a check whose report shows no previously passing fixture now fails."
trigger_phrases:
  - "regression fixture candidates"
  - "phase 12 regression fixture candidates"
  - "bots fixture propose"
  - "no lost pass report"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: regression-fixture-candidates

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 12 |
| **Predecessor** | 011-eval-labels-and-doc-markers |
| **Successor** | None |
| **Handoff Criteria** | With fakes only, a finished run is proposed, confirmed through `bots answer` and checked, and a check that turns one passing fixture into a failing one prints `lost-pass` and exits non-zero |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the Omega recommendations build. It plans Omega research rank 17 (section 2.17), reviewed regression-fixture candidates. The research defers it (effort M, risk Medium, because of review load), so this plan keeps the scope to the smallest loop that works: propose, review, check.

**Scope Boundary**: A state-root fixture store fed only by operator-proposed finished runs, one review item per candidate, and a check that compares paired samples against the last baseline. No live model run, no status screen change and no automatic proposal.

**Dependencies**:
- 004-recipe-smoke-and-acceptance, merged: the codex stub harness with the network denied and the on-request acceptance run that this phase's check drives.
- Deep-loop phases 010/011 and 010/003 present on this branch: 011's ADR-003 is the paired sign rule with a regression cap this check reuses, and 003's `trial-stats.cjs` owns `wilsonInterval`.

**Deliverables**:
- `bots fixture propose <run-id>` writes a candidate and raises one `fixture-candidate` review item.
- A `confirm` answer promotes the candidate, and a `reject` answer retires it.
- `bots fixture check <bot-id> [--repeats <n>] [--json]` runs every promoted fixture of one bot, pairs the samples with the baseline and prints a no-lost-pass report.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Bots keeps a record of every finished run but has no path that turns one into a regression fixture. A grep for `regression` over the runtime library, the scripts and the CLI finds nothing (Measured Behavior below), and the review kinds a needs-you item may carry are `decision`, `memory-proposal`, `skill-proposal` and `failure-notice` only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:60]. The recipe gate fills each recipe and runs the checker but never runs a bot [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts:4-7] [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts:86-91]. So after a BOT.md edit, a skill change or a runtime merge, nothing tells the operator that a run which used to pass now fails.

Omega keeps candidate, reviewed, rejected and promoted packs with their `sourceRunIds` (`packages/core/src/regression-packs.ts:11-12,22-23`, REPORTED in research section 2.17), and its self-improving agent README says "Promotion requires more matching answers and no loss of a previous match" (`hub/self-improving-agent/README.md:31`, REPORTED). The research corrects v1: the right reuse is not 010/010's planted-defect fixtures but 010/011's ADR-003, a paired sign rule with a regression cap, because a stub run cannot test prompt behaviour and a live run is not deterministic.

### Purpose
An operator can keep a reviewed set of fixtures per bot, and one command shows, with paired repeats, that no fixture which passed at the last baseline fails now.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'regression' .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-skilled-bots/scripts .skilled/bin/bots.cjs; echo "exit $?"
exit 1
$ rg -n "export const ITEM_KINDS" .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts
60:export const ITEM_KINDS = ['decision', 'memory-proposal', 'skill-proposal', 'failure-notice'] as const;
$ ls .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs; echo "exit $?"
ls: .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs: No such file or directory
ls: .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs: No such file or directory
exit 1
```
The third command shows the deep-loop dependency has not reached this branch at HEAD `3dde91c9091`.
<!-- /ANCHOR:measured-behavior -->

### Seams at HEAD

The skill proposal flow is the model this phase copies. It turns one finished run into a draft in the state root and raises one needs-you item that `confirm` or `reject` answers [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:5-13]. Its writer reads the run record, scans the draft for known secrets and hidden characters, and refuses when the run already has an item [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:405-450].

| Seam | Where | What this phase adds |
|------|-------|----------------------|
| Review kinds | `needs-you.ts:60` | `fixture-candidate` |
| Review queue bot ids | `label.ts:57-60` | `FIXTURE_CANDIDATES_BOT_ID`, reserved like `skill-proposals` |
| Answer handlers | `answer.ts:223-265`, `REVIEW_KINDS` at `:265` | a `FIXTURE_CANDIDATE_REVIEW` entry |
| CLI verb parse and dispatch | `bots.cjs:945-951`, `:1384`, `:4896` | a `fixture` verb beside `skill` |
| Child-run refusal | `bots.cjs:434` `CHILD_REFUSED_VERBS` | `fixture`, so a bot cannot promote its own fixture |
| Help text and its golden | `bots.cjs:107-111`, `tests/fixtures/golden/cli-plain-output.txt:125` | two help lines |
| Run identity and exit | `run-record.ts:112-119` (`definitionDigest`), `:213-219` (`exit.class` null for a run that did not fail) | read only |
| Stub executor on `PATH` | `tests/runner-support.ts:26`, `:57` | read only, used by the check's tests |

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `bots fixture propose <run-id>`: read a finished run's record, refuse a refused or still-parked run, write `candidate.json` under the identity's state folder and raise one `fixture-candidate` review item.
- Add the `fixture-candidate` review kind: `confirm` promotes the candidate, `reject` retires it, and both record who answered.
- Add `bots fixture check <bot-id> [--repeats <n>] [--json]`: run each promoted fixture n times through 004's on-request acceptance run, pair sample i with the baseline's sample i, and print a no-lost-pass report.
- Reuse ADR-003's regression cap at 0 and `wilsonInterval` from deep-loop's `trial-stats.cjs` for the interval line, with no copy of either.
- Document the two verbs in `USER-GUIDE.md`.

### Out of Scope
- Proposing a run automatically, or turning every failed run into a candidate - the research marks the idea deferred for review load, so only the operator proposes.
- A live model run inside the check - a live run costs money and is not deterministic. 004 owns any live option, and this phase never adds one.
- Rendering fixtures in `bots status` or the terminal screen - 020/014-style status edits and the screen crate stay untouched, and the report is the check's own output.
- Writing fixtures into the repository beside BOT.md - fixtures stay in the state root, so a confirm never writes to the operator's checkout.
- Scoring prompt behaviour or comparing output text - a stub run cannot test it, and the research drops Omega's recorded-demo compare.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/fixture-candidate.ts | Create | Candidate writer, review item, promote and retire, the pure pairing rule, the check that writes results and moves the baseline |
| .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts | Modify | Add `fixture-candidate` to `ITEM_KINDS` |
| .skilled/skills/system-skilled-bots/runtime/lib/label.ts | Modify | Add `FIXTURE_CANDIDATES_BOT_ID` and reserve it |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Modify | Add `FIXTURE_CANDIDATE_REVIEW` to `REVIEW_KINDS` |
| .skilled/bin/bots.cjs | Modify | The `fixture` verb with `propose` and `check`, help lines, child refusal, module load |
| .skilled/skills/system-skilled-bots/runtime/tests/fixture-candidate.vitest.ts | Create | Rule, propose, review, check and CLI cases on fakes |
| .skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt | Modify | Regenerated for the two new help lines |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | A section on fixture candidates and the check |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | For a finished run (exit `class` null or a failure class, with no `refusal` and no open needs-you item id), `bots fixture propose <run-id>` exits 0, writes `candidate.json` holding `botId`, `sourceRunId`, `definitionDigest`, the request prompt or null and `state: "candidate"`, and raises one needs-you item with `kind: "fixture-candidate"`, `botId: "fixture-candidates"` and options `confirm` and `reject`. |
| REQ-002 | A refused run, a run still awaiting a decision, an unknown run id and a run id that is not a safe path segment are each refused with exit 4 and a named reason (`fixture-source-refused`, `fixture-source-parked`, `run-record-missing`, `run-id-invalid`), and no file is written. |
| REQ-003 | `bots answer <item> confirm` on a `fixture-candidate` item sets the candidate's state to `promoted` with `reviewedBy` and `reviewedAt`, and `reject` sets it to `rejected`. A rejected candidate is never run by the check. |
| REQ-004 | The pure pairing rule: given baseline and current samples per fixture, it counts `c`, the pairs that passed at the baseline and fail now, and `b`, the pairs that failed and pass now. The verdict is `lost-pass` when `c` is above the cap of 0, `no-lost-pass` when `c` is 0, and `baseline-recorded` when no baseline exists. A promoted fixture with a baseline pass and no current sample counts as a lost pass. |
| REQ-005 | `bots fixture check <bot-id>` runs each promoted fixture `--repeats` times (default 3, whole numbers 1 to 10, else exit 2), writes the results under the bot's fixture folder, prints one line per fixture and a verdict line, and exits 0 on `no-lost-pass` or `baseline-recorded` and 1 on `lost-pass`. Only a `no-lost-pass` or first run becomes the new baseline. |
| REQ-006 | A candidate whose prompt holds a known secret literal is refused `fixture-secret` naming the secret's name only, and no candidate file, result file, report line or stderr line ever holds a secret value or a fixture's prompt text. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | `fixture` is refused inside a bot run with the same child refusal the `skill` verb gets, and `fixture-candidates` is refused as a bot id by the definition checker. |
| REQ-008 | A run that already carries a needs-you item of any kind is refused `review-already-exists`, and a bot already holding 50 promoted or candidate fixtures is refused `fixture-limit`. |
| REQ-009 | The report prints the Wilson interval of `b / (b + c)` from deep-loop's `wilsonInterval`, and the bots runtime holds no copy of that function. |
| REQ-010 | `USER-GUIDE.md` describes both verbs, the review step, the stub-only check and the meaning of each verdict, and the golden help output matches the new help lines. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: On fakes, a fixture that passed at the baseline and fails now makes `bots fixture check` print `lost-pass` with `c 1` and exit 1.
- **SC-002**: On fakes, a check where every baseline pass still passes prints `no-lost-pass`, exits 0 and moves the baseline.
- **SC-003**: No written file or printed line from the new verbs holds the planted fake secret or the fixture prompt text.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 004-recipe-smoke-and-acceptance merged with an on-request acceptance run | Without it the check has no runner | The check takes the runner as an injected function, so the rule, propose and review land and test on a fake runner. The CLI wiring waits for 004 |
| Dependency | Deep-loop 010/003 and 010/011 on this branch | No `wilsonInterval` to import and no ADR-003 to cite | The gate check in `goal.md` blocks the build until both files exist |
| Risk | Review load: every candidate is one more needs-you item | Med | Only the operator proposes, a bot holds at most 50, and a reject retires a candidate for good |
| Risk | A stub pass means only that the plumbing works, not that the prompt still behaves | Med | The guide and the report both say the check is stub-only. Prompt behaviour stays out of scope |
| Risk | A flaky fixture reports a lost pass that is noise | Low | Paired repeats. A stub run is deterministic, and a lost pass never moves the baseline, so the operator sees it again |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The pure pairing rule decides 50 fixtures at 10 repeats in under 50 ms in a unit case.
- **NFR-P02**: `bots fixture propose` adds no executor run and no network call.

### Security
- **NFR-S01**: Secrets are never logged: no candidate, result, report or error line holds a secret value or a prompt's text, checked by a planted fake secret grep over every written file and both output streams.
- **NFR-S02**: Every id from the command line passes `isSafeSegment` before any path is built, so no id leaves the fixture folder.
- **NFR-S03**: Tests use the stub executor first on `PATH`, a temp state root and a fake runner only: no paid API, no real credential, no real message and no real host.

### Reliability
- **NFR-R01**: Every file write goes through the state-root writer with the state file mode, and a damaged `candidate.json` is reported and never overwritten.
- **NFR-R02**: A check interrupted before its verdict leaves the previous baseline in place.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a bot with no promoted fixture: `bots fixture check` prints `no fixtures` and exits 0 with no baseline written.
- Maximum input: 50 fixtures at `--repeats 10` run 500 samples; a 51st propose is refused `fixture-limit`, and `--repeats 11` exits 2.
- Failure path: a fixture whose run is refused at check time (bot disabled, lease held) counts as a failed sample, so a baseline pass reads as a lost pass and the check exits 1.
- A newly promoted fixture has no baseline sample: it is listed `new`, adds nothing to `b` or `c`, and joins the baseline on the next `no-lost-pass`.
- The bot's BOT.md changed since the source run: the check runs the current definition and the report shows both digests.
- The bot was removed: the check is refused `bot-missing` and the baseline stays.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | Files: 8, LOC: about 450, Systems: needs-you review, CLI, state root |
| Risk | 9/25 | Auth: N, API: a new CLI verb and review kind, Breaking: N |
| Research | 6/20 | The runner seam 004 exposes is not yet planned |
| **Total** | **27/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- What entry does 004 expose for an on-request acceptance run? Decision for now: the check takes an injected `runFixture` function, and the builder wires the CLI to whatever 004 merged.
- Should a fixture carry an expected outcome other than a completed run? Decision: no. A fixture passes when its stub run ends completed, which is all a stub run can show.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Research**: `../../023-omega-research/research/research.md` section 2.17
