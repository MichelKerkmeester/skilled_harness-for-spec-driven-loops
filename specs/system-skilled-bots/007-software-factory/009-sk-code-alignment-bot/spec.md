---
title: "Feature Specification: Phase 9: sk-code-alignment-bot"
description: "Adds a bot that compares code with the sk-code rules that govern it, fixes code that drifted in a pull request and files a rule that went stale as an issue a person approves."
trigger_phrases:
  - "sk code alignment bot"
  - "phase 9 sk code alignment bot"
  - "outdated sk-code rules bot"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: sk-code-alignment-bot

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 9 |
| **Predecessor** | 008-design-parity-bot |
| **Successor** | None |
| **Handoff Criteria** | On the scratch repository a planted code drift gives one pull request, and a planted stale rule gives one issue that becomes a pull request only after a person approved it |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9 of 9** of the software factory packet. It needs phases 003, 004 and 005 and nothing from 006 or 008, so it can be built any time after phase 005.

**Scope Boundary**: One new feeder rule, one recipe, two new calls in the GitHub client and one narrow exception to its author check. Nothing in `runtime/lib/` or in sk-code changes.

**Contract**: `../shared-contract.md`. Section 13 holds what this phase adds.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The sk-code modes tell every bot and session how code is written, but nobody checks on a schedule whether the code still follows them or whether a rule still fits the code. The existing drift checkers read headers, paths and routes and cannot judge the meaning of a rule. So a stale rule keeps steering new work, and code that drifted stays until somebody meets it.

### Purpose
Compare one rule file a day with the code it governs, repair code that drifted and bring each rule that looks stale to a person with its evidence.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ python3 .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify_alignment_drift.py --root . --check-router
[alignment-drift] PASS
Scanned files: 18078
Findings: 0
Errors: 0
Warnings: 0
Violations: 0
$ jq '[.modes[] | select(.quality) | .quality.checklists[]] | length' .skilled/skills/sk-code/mode-registry.json
18
```

Run on 2026-12-22 at `efc712affab`. The mechanical checks are clean, so this bot is only worth its cost for what they cannot judge. The mode registry already maps 18 rule files to the paths and file types they govern.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Pick one rule file a day from sk-code's own mode registry and its default checklists, the one that waited longest.
- Give each mismatch one of three verdicts: the code drifted (`code-drift`), the rule is outdated (`rule-outdated`) or a person must decide (`unclear`).
- Fix drifted code in one pull request that holds no rule change.
- File an outdated or unclear rule as a GitHub issue with the current text, the proposed text and the code that shows it.
- Turn an approved issue into a normal ticket in the Skilled repository, so the ticket bot of phase 005 makes the change behind its plan stop.

### Out of Scope
- An edit to sk-code by this bot - the operator chose to be asked first, and a bot that can loosen a rule can make its own code pass.
- A rule change in another repository - the operator chose report only there, because an edit to a vendored copy can be lost at the next Skilled update.
- Comparing rules with practice outside the repository - the bot sandbox has no network. A new language version or a new best practice is seen only once the repository's own code or settings show it.
- The mechanical checks - the drift checkers and CI own them. The bot runs them first and does not repeat them.
- Skills outside the sk-code hub that declare a surface of their own - later, when a repository asks for it.

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`. Files under `B/runtime/factory/` marked Modify are made by phases 003 to 005. Those of phases 004 and 005 do not exist on 2026-12-22.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/runtime/factory/rules/standards.ts` | Create | Choice of the rule file, parser, verdict checks, issue text and endings. Without it nothing starts a check |
| `B/assets/recipes/factory-standards/bot.txt`, `recipe.json` | Create | The bot and its parameters |
| `B/runtime/factory/profile.ts`, `records.ts`, `factory-state.ts` | Modify | The rule kind `standards`, the item id `rules-<date>`, the reports of an ending and the path of `standards.json` |
| `B/runtime/factory/feeder.ts` | Modify | The rule at the end of the order, the reports and the state of the last checks |
| `B/runtime/factory/person-verbs.ts` | Modify | The last checks of each rule file that `status` prints |
| `B/runtime/factory/diff-guard.ts` | Modify | The refusal `rule-file-edit` |
| `B/runtime/factory/publisher.ts` | Modify | Hands the guard what `rule-file-edit` is decided by |
| `B/runtime/factory/github-client.ts` | Modify | The calls that list and create issues and the exported check for the App's own entry |
| `B/runtime/factory/outgoing-text.ts` | Modify | Build the issue text |
| `B/runtime/factory/tracker-github.ts` | Modify | Call the two issue calls of the client and hold the author exception for a rule issue |
| `B/runtime/tests/factory-standards.vitest.ts` | Create | Choice, parser, verdicts, issues, endings and restart |
| `B/runtime/tests/factory-diff-guard.vitest.ts`, `factory-publisher.vitest.ts`, `factory-github-client.vitest.ts`, `factory-outgoing-text.vitest.ts`, `factory-tracker.vitest.ts`, `recipe-gate.vitest.ts`, `support/fake-github.ts` | Modify | New cases and the issue route |
| `B/assets/recipes/README.md`, `B/USER-GUIDE.md`, `B/runtime/factory/README.md`, `B/feature-catalog/`, `B/manual-testing-playbook/`, `B/changelog/` | Modify | The bot, how to approve a rule issue and what it cannot see |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-code/mode-registry.json
.skilled/skills/sk-code/sk-code-quality/assets/quality-defaults.json
.skilled/skills/sk-code/sk-code-skilled/scripts/run-all-drift-guards.sh
.skilled/skills/sk-code/sk-code-quality/scripts/lib/gate-checklists.cjs
.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/host-index.mjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The rule files come from `quality.checklists` in the mode registry and from the rows with the seat `default` of sk-code's checklist resolution, plus the `SKILL.md` of each workflow mode in the Skilled repository. A rule file is compared only with files for which sk-code's own checklist resolution lists it. In another repository the default rows give `code-quality-standards.md`. A checklist from a repository's own quality config, the seat `repo-config`, is not taken. A mode added to the registry is checked with no change to factory code |
| REQ-002 | At most one check starts a day. It takes the rule file that waited longest, never one checked in the last 7 days and never one with nothing left to do. At least half of the code files of a check come from a rotation over all governed files |
| REQ-003 | A code fix is one pull request that changes no file under `.skilled/skills/sk-code/` and no file that a `default` row of the checklist registry names, wherever it lies. The rows are read at the job's base commit and never from the bot's tree. In a repository that vendors Skilled it changes nothing under `.skilled/`. The publisher refuses such a tree as `rule-file-edit`. With `ruleChanges: true` it refuses a change to that folder or one of those files from every other bot without the stop `plan` too |
| REQ-004 | A rule judged `rule-outdated` or `unclear` becomes a GitHub issue with the current text, the proposed text or the question, the evidence as links to fixed commits and the way to approve it. The bot never opens a pull request for it |
| REQ-005 | Rule changes are on only with `ruleChanges: true` in the bot's profile entry, which is off by default. In such a repository, here called Skilled, a rule issue becomes a ticket when an allowed person sets the trigger label. The exception to the author check holds only for an issue the factory's App wrote with the marker `factory-rule-change` |
| REQ-006 | In any other repository the issue is a report. Its marker is `factory-rule-report`, so the trigger label starts nothing |
| REQ-007 | Findings are parsed strictly. A finding whose rule text is not in the named file, or whose evidence does not exist at the checked commit, makes the whole answer invalid as `finding-invalid` and nothing is posted or published |
| REQ-008 | `rule-outdated` needs a stated basis: `broken` when the rule names something that does not exist, `contradiction` when two rules cannot both hold, or `practice` with at least 5 files that do it another way. A rule under a P0 heading is never outdated by `practice`. The program turns it into `unclear` |
| REQ-009 | The operator agrees to the live runs and their cap before the first paid run |
| REQ-015 | With `ruleChanges: true` the profile's `allowedPaths` must also cover `.skilled/skills/sk-code/`, by that entry or a folder above it, because an approved rule change edits files there. A profile without it is refused as `field-invalid: allowedPaths` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-010 | One finding gives one issue, ever, while the rule text stays the same. A closed issue counts as a no |
| REQ-011 | A run files at most 3 issues, and none while 5 rule issues are open. What was held back is kept, listed by `status` and filed when a place is free |
| REQ-012 | A kill at any point leaves one pull request and one issue per finding |
| REQ-013 | `factory.cjs status` lists each rule file with its last check, its result and the governed files the bot looked at against how many exist |
| REQ-014 | The documents in the scope table state the bot, the approval by label and that it does not see practice outside the repository |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npm test` in `runtime/` reports 0 failed and no fewer passed tests than the baseline of T001.
- **SC-002**: On the scratch repository a planted code drift gives one pull request with no sk-code file in it.
- **SC-003**: On the scratch repository a planted stale rule gives one issue, and the rule changes only through a pull request that followed a person's label and a person's plan approval.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 003 to 005 | Nothing to publish, start or approve with | T002 checks their exports |
| Dependency | This repository as a target. Its `.codex/config.toml` names the server `code_mode`, so the host check of phase 004 may refuse it as `connector-configured` | While it is refused no cycle starts in the Skilled repository, where approved rule changes are made | The paid run of phase 003 decides (Q028, REQ-032 of phase 004). The live scenario uses the scratch repository, which names no server |
| Risk | The entry `.skilled/skills/sk-code/` in `allowedPaths` holds for every bot of the profile, so a fixer or an upkeep bot could change a rule without the plan stop. The spec folder checklist of `system-spec-kit` is a rule outside that folder | High | The guard refuses that folder and every file a `default` row names for this bot and for every bot without the stop `plan` (REQ-003) |
| Dependency | The GitHub tracker in the profile | A rule issue has no trigger label | Without it every issue is a report, and `check` says so |
| Risk | The bot calls a good rule outdated because much code breaks it | High. A rule loosened that way steers every later bot | REQ-008, a person's label and the plan stop of the ticket bot |
| Risk | The bot edits code to satisfy a rule that is itself stale | Med | The body forbids it, and an answer that gives one rule both verdicts is invalid |
| Risk | A check reads 40 of about 2,000 TypeScript files and misses drift | Med | Changed files come first, the rest rotates, and `status` prints the share |
| Risk | Issue text quotes code from the repository | Med | The secret scan of phase 003 runs on it, and the ticket bot reads it as data |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One check costs one model run of at most 3,600 seconds and one of the profile's `runsPerDay`.

### Security
- **NFR-S01**: The bot holds no token. The program creates issues with the `issues` token of the contract.

### Reliability
- **NFR-R01**: A failed GitHub read files nothing and is never read as "no issue yet".

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a rule file that governs no tracked file is skipped as `governs-nothing`, and one that the commit does not hold as `rule-file-missing`.
- Maximum input: 40 governed files a check. Files changed since the last check come first, then the next part of the sorted list.
- The registry does not parse: no check starts, and `status` shows `registry-unreadable`.
- The state file does not read: no check starts, and `status` shows `standards-invalid`.
- The open pull requests cannot be read: no check starts, as `pull-query-failed`.
- Nothing is due: no check starts, as `nothing-due`.
- Git cannot read the checked commit: the cycle stops as `commit-unreadable`, which says nothing about the answer.
- An issue whose rule file and current text do not read back to its marker's key is not filed, as `rule-text-changed`.
- The rule file is deleted or renamed between check and approval: the ticket bot ends `blocked`, because the current text is gone.
- An earlier standards pull request is still open: no new check starts, with the reason `standards-open`.
- Drift in a protected path, such as a workflow file: a report issue, because no bot may change it.
- A run fails: the rule file goes to the back of the line and stays due, so one bad file cannot stop the others.
- The issue is edited by a person before the label: the ticket bot reads the edited text, because a person with write access is allowed to shape it.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | 1 new source file, 9 changed ones, a recipe, tests and documents |
| Risk | 15/25 | Touches the author check that decides who starts work |
| Research | 6/20 | The registry and the ticket path exist. How well the bot judges is unknown |
| **Total** | **33/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- The live tasks of this phase wait for phase 015, where its work goes on under the name `upkeep`.
- Answered by the operator on 2026-12-22, `../decision-record.md` Q022 to Q024: a phase of its own, a question before any rule change and report only outside Skilled.
- UNKNOWN: how often the bot's verdict is right. T013 measures it on ten prepared mismatches before the bot may file a real issue.
- Should a later version compare rules with outside sources, such as release notes of a language? Not decided. It needs a program that fetches them, because the bot has no network.
<!-- /ANCHOR:questions -->

---
