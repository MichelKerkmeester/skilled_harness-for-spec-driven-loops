---
title: "Feature Specification: Phase 2: evidence-state-fingerprint"
description: "Evidence rows and acceptance rows record no commit, so a green row survives the state it checked. A warn-only validator rule compares each row's verified_at commit against one packet watch set."
trigger_phrases:
  - "evidence state fingerprint"
  - "phase 2 evidence state fingerprint"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: evidence-state-fingerprint

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 5 |
| **Predecessor** | 001-phase-map-status-drift |
| **Successor** | 003-cli-fanout-output-audit |
| **Handoff Criteria** | The rule runs on a packet that declares a watch set and reports `warn` with code `stale` for a row whose watched file moved, while `validate.sh --strict` still prints `RESULT: PASSED`; the three templates carry the marker so phase 003 can record `verified_at` on its rows. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Hapimatic learnings: five spec-kit improvement phases specification.

**Scope Boundary**: In: the marker convention, the watch-set declaration, the comparison rule and the template text that carries the convention. Out: any runner that re-executes a `Verify:` command, and any change to `check-completion.sh`'s counting behaviour.

**Dependencies**:
- `EVIDENCE_STATE_FINGERPRINT` must be registered before its compiled file is dispatched, because `resolveRegistryRuleScript` resolves `validation/*.ts` to `runtime/cli/dist/validation/*.js` (`orchestrator.ts:280-286`).
- The acceptance-criteria table has two consumers with different parse rules, so the new column is appended and never inserted (see Risks).

**Deliverables**:
- One rule at `runtime/cli/validation/evidence-state-fingerprint.ts` registered as `EVIDENCE_STATE_FINGERPRINT`.
- One watch-set block and one `verified_at` marker carried by the three templates that produce the rows.
- One test file proving fresh, stale and unrecorded rows each reach their own code.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A `[x]` task row asserts that a `Verify:` command printed something, and an `Acceptance` row asserts a `Met` status, but neither records the repo state it was observed at. When that state moves, the row keeps its tick and nothing reports the drift.

The stale rows are already on disk. In `006-sandbox-and-barter-rollout/tasks.md` row 39 asserts `jq -r '.pin.commit' $M` prints `4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3` and then says "Amended for the re-pin: those counts and that pin no longer apply ... At `d6b07b99438` status prints `in-sync=857`". Row 40 says its checks "described the state before the change and no longer apply". The packet needed seven hand-written `Amended` notes to stay honest, and the only detector is a reader noticing.

`check-completion.sh` cannot notice. It counts tick boxes (`count_checklist_items`, `check-completion.sh:124`), accepts an evidence token as proof (`line_has_evidence_marker`, `check-completion.sh:235`), and reads an acceptance row's status and waiver cells (`count_acceptance_rows`, `check-completion.sh:278`). Every one of those reads the packet's own prose.

### Purpose
Make a green row carry the commit it was green at, and have one validator rule say so when a watched file moved past that commit.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ rg -c 'Amended' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout/tasks.md
7
$ rg -c '4b271f747ef' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout/tasks.md
2
$ rg -c 'verified_at|VERIFIED_AT' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout/tasks.md
(no output, exit 1)
$ rg -c 'git ' .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh
(no output, exit 1)
```

Those four results are the whole problem in numbers. Seven amendments were typed by hand, two rows still print a pin that moved, no row carries a state marker of any kind, and the completion checker holds no git reference at all, so it has nothing to compare a row against.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `## Watch Set` block to the packet's `spec.md`, holding one fenced list of repo-relative paths the packet's evidence depends on.
- Add a `[VERIFIED_AT:<sha>]` marker to the task-line format so a `[x]` row records the commit its `Verify:` command was run at.
- Add a `Verified-At` column to the acceptance-criteria table, appended after `Waiver`.
- Add one warn-only validator rule, `EVIDENCE_STATE_FINGERPRINT`, that reports `warn` with code `stale` when `git rev-list --count <verified_at>..HEAD -- <path>` is non-zero for any watched path.
- Reuse the docs-fingerprint digest so a row whose own text changed without the commit moving is caught. A marker may carry an optional second field, `[VERIFIED_AT:<sha>:<digest12>]`, holding the first 12 hex characters of `buildContinuityFingerprint` over the row's own text with the marker removed. The rule recomputes it and reports `stale` on a mismatch. For a row without the field, the rule prints the digest it would expect in a `detail` line, so an author copies it rather than computing it.

### Out of Scope
- A runner that re-executes each `Verify:` command - today's lines use shell variables, prose expectations and other-repo paths, so re-execution is a separate change to the task-line contract. Recorded as a later opt-in in `goal.md`.
- Making the rule block validation - this phase ships `warn` only. The registry ceiling stays `error` so a later enforce flag can escalate without a second registry edit.
- Changing `check-completion.sh` counting - it stays the fast toolbar over the same rows. The rule is a second, independent reader.
- Fetching the Hapimatic implementation - it is recorded as the inspiration for the idea and read no further.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/cli/validation/evidence-state-fingerprint.ts` | Create | The rule: read the watch set, read each row's `verified_at`, compare against git, report pass/warn plus a code |
| `.skilled/skills/system-spec-kit/runtime/cli/dist/validation/evidence-state-fingerprint.js` | Create | Build output the orchestrator actually spawns; `resolveRegistryRuleScript` maps the `.ts` name to this `.js` (`orchestrator.ts:280-286`) |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Modify | Register `EVIDENCE_STATE_FINGERPRINT` beside `CONTINUITY_FRESHNESS` at line 410 |
| `.skilled/skills/system-spec-kit/templates/core/spec.md.tmpl` | Modify | Add the `Watch Set` block and its fill note |
| `.skilled/skills/system-spec-kit/templates/core/tasks.md.tmpl` | Modify | Add `[VERIFIED_AT:<sha>]` to the task-format line |
| `.skilled/skills/system-spec-kit/templates/addons/acceptance-criteria.md.tmpl` | Modify | Append the `Verified-At` column |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts` | Create | Fresh, stale, missing-marker and unknown-commit cases |
| `.skilled/skills/system-spec-kit/runtime/cli/validation/README.md` | Modify | List the new rule in the directory tree and the responsibilities |
| `.skilled/skills/system-spec-kit/README.md` | Modify | Move both `44-rule registry` claims to 45, which `validator-registry-doc-count.vitest.ts` holds to the registry's length |
| `.skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md` | Modify | Name the `[VERIFIED_AT:<sha>]` marker in the task-line section |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set

This packet's own declaration, written in the format REQ-001 asks for, so the rule can be run against the packet that designs it.

```text
.skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh
.skilled/skills/system-spec-kit/runtime/cli/validation/continuity-freshness.ts
.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json
.skilled/skills/system-spec-kit/runtime/lib/validation/spec-doc-structure.ts
.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `spec.md` carries one `Watch Set` block listing repo-relative paths, and the rule reads only those paths, never a glob of its own. |
| REQ-002 | A task row that is `[x]` records `[VERIFIED_AT:<sha>]` naming a commit that exists in the repository, and the rule reports code `missing_verified_at` rather than failing when the marker is absent. |
| REQ-003 | The rule reports `warn` with code `stale` when `git rev-list --count <verified_at>..HEAD -- <watched-path>` is non-zero for any path in the watch set, and `pass` with code `fresh` when every count is zero. |
| REQ-004 | With no watch set, no git command runs, and the rule reports `pass` with code `missing_watch_set`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `acceptance-criteria.md` carries a `Verified-At` column appended after `Waiver`, so `check-completion.sh:286-287` still reads status from `$6` and waiver from `$7`. |
| REQ-006 | The rule reports `warn` only. `validate.sh --strict --quiet` keeps printing `RESULT: PASSED` for a packet with a stale row. |
| REQ-007 | A marker carrying `:<digest12>` is checked against the row's current text: a mismatch reports `warn` with code `stale`, and the all-zero placeholder `000000000000` reports `pass` with code `zero_fingerprint`. A marker without the field is compared by commit alone. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: On a fixture packet holding one stale row, `node runtime/cli/dist/validation/evidence-state-fingerprint.js --folder <fixture>` prints `status	warn` and `code	stale`.
- **SC-002**: On the same fixture with the row's `verified_at` moved to `HEAD`, the same command prints `status	pass` and `code	fresh`.
- **SC-003**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <fixture> --strict` prints `RESULT: PASSED` with `Errors: 0` whether the row is fresh or stale.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `git` on `PATH` inside the validator | The rule cannot compare anything | Report `pass` with code `not_a_git_repo`, mirroring the `findGitRoot` null return (`continuity-freshness.ts:315`), so a non-repo checkout is never a false failure |
| Dependency | Build step producing `cli/dist/validation/*.js` | A registered rule silently resolves to `null` and never runs | `resolveRegistryRuleScript` returns `null` for a missing file and the orchestrator drops the rule (`orchestrator.ts:443-444`); T010 checks the compiled file exists |
| Risk | The acceptance table has two consumers with different parse rules | Inserting the new column shifts `$6`/`$7` and breaks the shell counter silently | Append after `Waiver` only; `check-ac-closure.sh:108-110` locates columns by header, `check-completion.sh:286-287` locates them by position |
| Risk | A row claims a commit that a rebase or squash removed | The row reads as unverifiable, not as stale | Resolve the sha with `git cat-file -e` first; a miss reports `pass` with code `unknown_commit` |
| Risk | A watch set grows until every row is permanently stale | The warn becomes noise and authors ignore it | Keep the set to paths a `Verify:` line actually reads; this packet's own set holds five |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: One `git rev-list --count` call per watched path, so a five-path watch set costs five calls and no directory walk.
- **NFR-P02**: Short-circuit before any git call when the packet declares no watch set, so an unadopted packet adds no measurable cost.

### Security
- **NFR-S01**: N/A: the rule reads repo-relative paths from the packet and runs no network call and no shell interpolation of packet text.
- **NFR-S02**: N/A: the rule writes nothing, so it holds no credential and no persistence surface.

### Reliability
- **NFR-R01**: A missing `verified_at`, a zero fingerprint, a missing watch set and a non-repo checkout each report `pass` with their own code, so no unverifiable row becomes a failure.
- **NFR-R02**: Pinned `core.fsmonitor=false` on every git call, matching `GIT_NO_FSMONITOR` (`continuity-freshness.ts:38`), so a hung file-system monitor cannot stall the validator.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a packet with no watch set and no rows reports `pass` with code `missing_watch_set`, and runs no git command.
- Maximum input: a watch set naming a path outside the repository resolves to no commits and reports `pass` with code `path_outside_repo` rather than counting every commit.
- Failure path: a task row whose `[VERIFIED_AT:<sha>]` names a commit that is not in the repository reports `pass` with code `unknown_commit` and names the sha in a detail line, never `stale`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | One new rule file plus its compiled output, one registry entry, three template edits, one test file and one README row. No existing rule changes behaviour. |
| Risk | 6/25 | Warn-only, so no packet's pass/fail verdict moves. The one real hazard is the acceptance table's positional reader, handled by appending the column. |
| Research | 8/20 | The model rule, the registry shape and the orchestrator's resolution rule were all read; the remaining question is whether a template-side anchor needs registration anywhere else. |
| **Total** | **22/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Where does a watch set belong: the packet's `spec.md` as planned here, or a sibling `watch-set.json`? Decision: `spec.md`, because it is already required at every level, so no `FILE_EXISTS` change follows, and the watch set is a property of the packet's claim, which is what `spec.md` holds.
- Does the compiled rule need a second test location under `runtime/tests/` as `continuity-freshness` has? Decision: one location, `runtime/cli/tests/`, because that is the tree the `test:cli` script walks and a second copy is a second answer to the same question.
- Does a row's own text change count as drift when its commit did not move? Decision: yes, through the optional `:<digest12>` field REQ-007 defines. The only digest already stored, `implementation-summary.md`'s `session_dedup.fingerprint`, covers that one file and never a task or acceptance row, so the row carries its own short digest instead. It is optional so a commit-only marker stays valid.
<!-- /ANCHOR:questions -->

---
