---
title: "Implementation Summary"
description: "The loop runner now grades a noisy item over repeated trials, can score from a pinned copy of the approved bytes, can run a mutating item in a throwaway copy that reaches the live tree only after a pass, and documents a held-out split the runner cannot see."
trigger_phrases:
  - "loop scorer isolation implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/003-loop-scorer-isolation"
    last_updated_at: "2026-12-14T06:45:59Z"
    last_updated_by: "code"
    recent_action: "Closed the packet with all gates green"
    next_safe_action: "None; the packet is closed"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-loop-scorer-isolation"
      parent_session_id: null
    completion_pct: 96
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-loop-scorer-isolation |
| **Completed** | 2026-12-14 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A loop can no longer call an item improved because a flaky verify happened to pass, because the agent edited the scorer that judged it, because the diagnosis and the score shared one data set, or because a failed edit was already sitting in the live tree. Each of those holes now has an opt-in contract line or a documented split, and a packet without the new lines behaves exactly as it did before.

### Phase 3: loop-scorer-isolation

The first rule is `trials: <id> <n>`. It runs a mutating item's verify n times at baseline and again at record, stores `verify.trials` with the runs, the passes and each exit, and counts a timed-out run as a failure. The row is `verified` only when the Wilson lower bound of the record runs clears the Wilson upper bound of the baseline runs at z 1.96. The statistic lives in a new pure module, `trial-stats.cjs`, so the same `wilsonInterval` can serve the later variant comparison. The floor of 4 is the smallest n at which a clean flip from no passes to all passes clears the bound, and 20 caps the cost.

The second rule is `verify from: pinned`. At approval the runner copies every `protected:` file to the packet's `.loop-pinned/` store, and before every verify run it rehashes that copy against the approved digests. A tampered copy refuses the run with the path named. The verify receives the store as `LOOP_PINNED_DIR` and must name it, which makes an unlisted relative import fail closed instead of silently loading live bytes. The row records `verify.scorer: pinned` so a reader can tell which bytes decided the result.

The third rule is `isolate: <id>, <id>`. `start` copies the live tree's tracked and untracked files into a throwaway `loop-workspace-*` directory outside the project root, records the path and a live fingerprint, and prints the path for the executor. `record --run` runs the verify in that copy. On a pass, and only if the live fingerprint has not changed, the runner applies the copy's binary diff to the live tree, stores `workspace` with the path, the diff hash, the files and `applied: true`, and deletes the copy. A failure leaves the live tree untouched, records `applied: false` and removes the copy. A refused apply keeps the copy and prints its path.

The fourth rule is guidance rather than a check. `SKILL.md` gains a Self-Improvement Loops subsection and `README.md` a matching paragraph: split the scored inputs into a diagnosis set and a held-out set, let the diagnosis item read only the diagnosis set, score on the held-out set, and list the held-out files and the scorer under `protected:`. The docs say plainly that the runner cannot see which files an executor reads, so the split is guidance plus the tamper check. The fenced example loop is itself run through `check` by the suite, so the documentation cannot drift into an invalid contract.

The contract doc, the mode docs, the loop workflow asset, the feature catalog and the playbook all describe the three lines, their refusals and their row fields. Three playbook scenarios cover a flaky verify, an unlisted scorer import and an isolated apply.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modified | Parses the three lines, runs trial loops, fills and checks the pinned store, creates and applies the isolated workspace, and records scorer, trials and workspace fields |
| .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs | Created | Pure `wilsonInterval` and `compareTrials`, with no module imports |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs | Created | Known Wilson values and the compare rule |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modified | Trials, pinned, isolate, workflow and doc-example coverage, each with a happy path and a failure case |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Modified | The three lines, their refusals, the new row fields and the cwd and project-root rules |
| .skilled/skills/system-deep-loop/deep-loop/SKILL.md | Modified | Verification Integrity text and the Self-Improvement Loops subsection with its example loop |
| .skilled/skills/system-deep-loop/deep-loop/README.md | Modified | The optional-lines list and the held-out paragraph |
| .skilled/commands/deep/assets/deep-loop.yaml | Modified | Gate offers for the three lines, the workspace as the executor's working directory and the trial verdict in the run rule |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md | Modified | Indexes the two new guard entries |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/noisy-verify-trials.md | Created | The trials rule |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/isolated-workspace.md | Created | The isolate rule |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/protected-files.md | Modified | Pinned mode |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/check-command.md | Modified | Reports trials, isolation and the pinned scorer |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/record-command.md | Modified | Describes the trial verdict and the isolated apply |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/start-command.md | Modified | Describes the workspace path |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/noisy-verify-trials.md | Created | Scenario for a flaky verify that cannot pass and a real change that can |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/pinned-verify-copy.md | Created | Scenario for an unlisted scorer import and a tampered store |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/isolated-workspace-apply.md | Created | Scenario for an applied pass, a discarded failure and live drift |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md | Modified | Registers the three scenarios |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The work landed in two commits on the current branch. `f5efeb70779` built the rules, the statistics module, the tests and the docs. `48ccd917cd4` closed the review gaps: a trials row now records the trial verdict instead of the last run's exit, the refusals print the strings the contract documents, the check, record and start catalog entries describe the new modes, and an isolated pass applies its diff whether the packet is the git root or sits in a subdirectory.

The close-out on 2026-12-14 reran every proof rather than trusting the build log. The deep-loop node suite printed 222 tests, 222 passes and 0 failures, above the 177 recorded after phase 002. Both scripts passed `node --check`. The workflow drift check printed `[CONTRACT DRIFT] OK commands=2`. The playbook package validator printed `PASS ... violations=0 warnings=0`. Strict validation of this packet printed `RESULT: PASSED`, and the completion checker printed `RESULT: READY FOR COMPLETION` with all 13 P0 and all 12 P1 checklist items complete.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Put the noisy-scorer rule in a runner-owned `trials:` line | The runner must observe the pass count itself. A helper the verify calls is invisible to the runner, and the agent can drop it. |
| Compare Wilson bounds at z 1.96 with n from 4 to 20 | Four is the smallest n at which a clean flip from no passes to all passes clears the bound, so a deterministic verify listed by mistake still passes. Twenty bounds the cost under the 120-second ceiling per run. |
| Enforce the held-out split with guidance plus `protected:` | The runner cannot observe reads, so it cannot prove the split. The tamper check still refuses an edit to a held-out file or the scorer, and the runnable outcome fixture belongs to a later packet. |
| Hand the verify a packet-local pinned store through `LOOP_PINNED_DIR` | The verify has to name the store, so a mutating verify that does not read pinned bytes is refused at `check` instead of passing on live bytes. |
| Copy the live tree into a plain directory with a private git repository | A detached worktree starts from a commit and misses the uncommitted edits earlier items left, which are exactly the edits an isolated item must build on. |
| Create the copy in `start` and apply it in `record --run` after an unchanged fingerprint check | The executor needs a stable path to work in, and the live tree must stay untouched until a pass has been observed. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` | PASS: `ℹ tests 222`, `ℹ pass 222`, `ℹ fail 0` |
| `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | PASS: `# tests 210`, `# pass 210`, `# fail 0` |
| `node --check` on `loop.cjs` and `trial-stats.cjs` | PASS: exit 0 with no output |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` | PASS: `[CONTRACT DRIFT] OK commands=2` |
| `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` | PASS: `PASS ... scenarios=36 categories=6 violations=0 warnings=0` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh ... --strict` | PASS: `RESULT: PASSED` |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh ...` | PASS: `RESULT: READY FOR COMPLETION` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **An isolated copy has only tracked and untracked files.** Ignored trees such as `node_modules` are not copied, because copying them is the cost that makes isolation opt-in. Isolate only items whose verify runs from files the copy holds, or the verify will fail on the missing dependency tree.
2. **`.loop-pinned/` lives inside the packet.** It shows in `git status` until it is ignored or the packet is archived. The repository ignore file was out of scope for this phase.
3. **Trials multiply the cost.** A trials item runs its verify n times at baseline and n times at record, up to 20 each. A slow verify can turn one record into a long wait, so keep the line on noisy items that need it.
4. **The held-out split is not machine-checked.** The runner cannot see which files an executor reads. The `protected:` line refuses edits to the held-out files and the scorer, but an executor that reads them anyway is only caught by operator review.
5. **A refused apply keeps the copy on disk.** That is deliberate, so the diff can be inspected, and the printed path names it. The next `start` for the item removes it, but a run that is never restarted leaves one directory behind.
<!-- /ANCHOR:limitations -->

---
