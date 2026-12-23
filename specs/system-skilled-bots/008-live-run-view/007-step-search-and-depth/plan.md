---
title: "Implementation Plan: Phase 7: step-search-and-depth"
description: "Add run wide Codex diffs in the recorder, then find and copy in the app live view."
trigger_phrases:
  - "step search and depth plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: step-search-and-depth

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime and Rust terminal app |
| **Framework** | ratatui 0.30 and crossterm 0.29 |
| **Storage** | `events.jsonl` in the run folder |
| **Testing** | vitest and cargo test |

### Overview
The recorder adds a diff to Codex edit steps, so the app and `--follow` get it as an ordinary `patch`. The app gets find and copy in the live view. Vitest and cargo tests prove both.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `ls .skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/live_run.rs` prints both paths
- [ ] `rg -n "Ctrl\('f'\)" .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/live.rs` prints nothing
- [ ] The baseline counts of both test suites are written down

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cargo test --locked` for the crate and `npm test` in the runtime show no new failure against the baseline
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Recorder enriches, app reads.

### Key Components
- **`fileDiff`** in `.skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts`. Input: `{ checkoutRoot, treePath, baseCommit, path, change, env, timeoutMs }`. Output: the patch text or `null`
- **Find** in the live view. `LiveFind { query, typing, at, restore }` in `state/live.rs`, `live_matches` returns (step id, line number) pairs oldest first
- **Copy** in the live view. `step_text` returns the title and the whole stored body of one step, then `Effect::Copy { text }` (the path the mouse selection already uses, `update/mod.rs:747`)

### How `fileDiff` works
1. Resolve `path` against `treePath`. Return `null` when the result or its nearest existing parent leaves the real tree path
2. Return `null` when `git -C <checkoutRoot> check-ignore -q --no-index -- <relative>` exits 0
3. Read the new side through one open with `O_NOFOLLOW`. Return `null` for a link, a non-file or more than 1 MB. A deleted file has no new side
4. Read the old side with `git -C <checkoutRoot> cat-file blob <baseCommit>:<relative>`. A new file, or a path the base does not hold, has no old side. The blob read runs no filter
5. Copy both sides into a `mkdtemp` folder under the system temp folder. Run `git diff --no-index --no-ext-diff --no-textconv` there, with `/dev/null` for a missing side. Exit 0 and 1 are normal
6. Return `# all changes so far`, a line break and the text from the first `@@`. Return `null` when there is no `@@`, which is the binary case
7. Remove the temp folder in `finally`

Every git call uses `-c core.fsmonitor=false`, the time that is left as its limit and an environment without the git redirect variables (the list at `.skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:67`). The recorder gives one edit step 1 s in all. When it is used up, the files that are left keep their paths.

### Data Flow
Codex `file_change` item, then the Codex reader of phase 003, then `fileDiff` per file when the step state is `ok`, then the recorder's cleaning and cutting, then `events.jsonl`. The app reads it through `--follow` as before.

### Must not change
- The shape of `events.jsonl`. `v` stays 1. `run.shares.diff` stays `paths` for Codex
- Claude Code, OpenCode, Pi and Vibe steps
- The chat search keys and their meaning
- The recorder's rules in `shared-contract.md` section 3
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Recorder cleaning | Removes secrets from every string | unchanged, the diff passes through it | secret test in `run-steps-diff.vitest.ts` |
| `bots show --follow` | Prints steps | unchanged, it gets the patch from the file | not a consumer of new code |
| `finishBotWorktree` (`runner.ts:3448`) | Removes the tree after the run | unchanged, it runs after the last recorder read (`runner.ts:2957` area) | runtime suite |
| Chat search (`update/chat.rs:187`, `screens/mod.rs:81`) | Finds and marks chat text | marking moves into `mark_rows`, behaviour unchanged | crate tests |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Order: check the built names, contract sentence, runtime diff, app find and copy, docs, gates.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `fileDiff`: changed and new file. Paths only for an escaping link and an ignored file. No repository program runs | vitest |
| Integration | A several line secret in a diff never reaches `events.jsonl` | vitest, through the recorder as phase 003 tests drive it |
| Unit | Find, find with no match, copy, copy on an empty view, label | cargo test |
| Manual | None. No paid model run and no real bot run | |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 003 recorder | Internal | Yellow | No diff can be written |
| Phase 005 live view | Internal | Yellow | No place for find and copy |
| `git` | External | Green | Already required by the runner |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a secret shows in a diff, or find or copy breaks a live view key
- **Procedure**: revert the commit of this phase. Old `events.jsonl` files stay readable because no field changed. A run that already wrote a bad patch is removed with its run folder
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 003, 005 and 006 | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close of the packet |
<!-- /ANCHOR:phase-deps -->

---
