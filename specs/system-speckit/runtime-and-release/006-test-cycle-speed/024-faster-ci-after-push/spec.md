---
title: "Feature Specification: Phase 24: faster-ci-after-push"
description: "Two CI workflows run independent suites one after another in one job, and an edit to a git-hook file starts every bots suite. This phase divides those jobs and gives the git-hook harnesses their own workflow, without dropping a test."
trigger_phrases:
  - "faster ci after push"
  - "phase 24 faster ci after push"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 24: faster-ci-after-push

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-24 |
| **Branch** | `worktrees/828-faster-ci-after-push` |
| **Parent Spec** | ../spec.md |
| **Phase** | 24 of 24 |
| **Predecessor** | 023-ci-sparse-big-suites |
| **Successor** | None |
| **Handoff Criteria** | A push to main runs the split jobs green, with the same test totals as the runs before |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 24** of the Test Cycle Speed specification.

**Scope Boundary**: How three workflows divide their suites over jobs, and which paths start the bots suites. One slow CLI test file is split in two and the CLI shards divide by time. No assertion changes.

**Dependencies**:
- Phase 004 showed that the serial deep-loop files fail when they run beside other files, so they stay serial.
- Phase 018 split the CLI vitest job into three shards by file count and named a time-balanced split as open.

**Deliverables**:
- Two jobs in `opencode-plugin-tests.yml` and two in `deep-loop-runtime.yml`.
- A `bots-git-hooks.yml` workflow for the two git-hook harnesses.
- CLI vitest shards divided by recorded time, with `upgrade-legacy-core-b.vitest.ts` split into two files.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After a push to main, the operator waits for the slowest workflow. `opencode-plugin-tests.yml` and `deep-loop-runtime.yml` run independent suites one after another in one job, and an edit to `hook-flags.sh` starts every bots vitest suite although only two short shell harnesses read that file.

### Purpose
Finish CI sooner after a push while every test still runs.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Step seconds read from the GitHub jobs API for commit `501c9c4380a`, runs 51627928339, 51627928264 and 51627928115, and shard logs of five Spec-Kit Check runs on 2026-12-24:

```text
opencode-plugin-tests, one job
  checkout 55, provision 20, hook node:test 118, .skilled/bin and skill node:test 156,
  headless browser 39, Code Mode 43, other steps 30
deep-loop-runtime, one job
  checkout 57, install 12, ripgrep 7, vitest 600, node:test 50
  sum of file medians: serial 341 s in 11 files, parallel 716 s in 229 files
bots-runtime, macOS shards 1001, 564 and 646 s
  post-commit harness 7, amend and rebase harness 20
CLI vitest shards, wall time of the slowest shard and of upgrade-legacy-core-b.vitest.ts
  run 51570751174  shard 3 190 s, file 190 s (shard 2 took 212 s)
  run 51577508783  shard 3 310 s, file 310 s
  run 51579882362  shard 3 300 s, file 300 s
  run 51627928136  shard 3 187 s, file 187 s
  run 51631109244  shard 3 324 s, file 324 s
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Move the `.skilled/bin` and skill `node --test` suites and the Code Mode steps to a second job in `opencode-plugin-tests.yml`.
- Split `deep-loop-runtime.yml` into a serial part and a part with every other project plus the `node --test` suites.
- Move the two git-hook harnesses to `bots-git-hooks.yml`, and take the four git-hook paths out of the `bots-runtime.yml` filters.
- Move four tests of `upgrade-legacy-core-b.vitest.ts` unchanged into `upgrade-legacy-core-c.vitest.ts`, and divide the CLI shards by recorded time. The operator approved both on 2026-12-24.
- Correct the documents that count or cite these jobs.

### Out of Scope
- Making the slow sidecar test itself faster - the tests move unchanged.
- Splitting the two largest bots test files, a lighter checkout, splitting the advisor job and a larger GitHub plan - the operator did not approve them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.github/workflows/opencode-plugin-tests.yml` | Modify | Second job |
| `.github/workflows/deep-loop-runtime.yml` | Modify | Two-part matrix |
| `.github/workflows/bots-runtime.yml` | Modify | Drop the harness steps and the git-hook paths |
| `.github/workflows/bots-git-hooks.yml` | Create | Without it a hook edit has to start the bots vitest shards to reach the harnesses |
| `.github/workflows/spec-kit-check.yml` | Modify | Comment on how the CLI shards divide |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/upgrade-legacy-core-b.vitest.ts` | Modify | Four tests move out |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/upgrade-legacy-core-c.vitest.ts` | Create | Two files can run on two workers, one cannot |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/helpers/weighted-shard-sequencer.ts` | Create | Vitest divides shards by file count only |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/weighted-shard-sequencer.vitest.ts` | Create | Proves that no file is left out of the shards |
| `.skilled/skills/system-spec-kit/vitest.config.ts` | Modify | Use the sequencer |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/README.md` | Modify | Name the helpers folder |
| `.github/workflows/README.md` | Modify | Rows for the new workflow and the new job shapes |
| `.skilled/skills/sk-code/sk-code-ci/references/job-shape-rules.md`, `ci-workflow-standards.md` | Modify | Counts and cited lines |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modify | Where CI runs the bots checks |
| `.skilled/skills/system-deep-loop/runtime/references/integration-points.md` | Modify | How CI runs the runtime suite |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.github/workflows/opencode-plugin-tests.yml
.github/workflows/deep-loop-runtime.yml
.github/workflows/bots-runtime.yml
.github/workflows/bots-git-hooks.yml
.github/workflows/spec-kit-check.yml
.skilled/skills/system-spec-kit/vitest.config.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Every test still runs | The passed, skipped and file totals of the first run on main equal the run on `501c9c4380a`, apart from tests added since |
| REQ-002 | Serial deep-loop files stay serial | The serial part runs `--project=serial`, and that project keeps `fileParallelism: false` |
| REQ-003 | No path loses its suites | Every tracked path that started `bots-runtime.yml` starts it or `bots-git-hooks.yml` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The split jobs finish sooner | On main the slowest job of each split workflow takes at least 10% less than the single job did |
| REQ-005 | A git-hook edit starts only the harness job | The path filters match the four hook paths in `bots-git-hooks.yml` alone |
| REQ-006 | Every CLI test file runs in exactly one shard | The three shards together run every CLI test file once, and a file without a recorded time still gets a shard |
| REQ-007 | The slowest CLI shard finishes sooner | On main its vitest time is below 187 s, the fastest of the five measured runs |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The first push to main with this change is green, with equal test totals.
- **SC-002**: The slowest deep-loop job takes about 425 s against about 740 s, and the slowest plugin job about 300 s against 461 to 559 s of steps. Both are estimates from step times until a run on main shows them.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | GitHub runs at most 20 jobs of this account at once, 5 of them on macOS | Three extra jobs can wait in the queue on a push that starts everything | Compare finish times over the next pushes and revert a split that does not help |
| Risk | A suite relied on an earlier step of the old single job | A job fails on its own runner | Each job's own steps ran in a fresh worktree before the push |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


