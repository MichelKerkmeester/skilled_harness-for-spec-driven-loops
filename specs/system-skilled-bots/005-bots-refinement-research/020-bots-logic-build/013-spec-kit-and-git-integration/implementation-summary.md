---
title: "Implementation Summary: Phase 13: spec-kit-and-git-integration"
description: "A spec-bound bot's prompt now carries its packet goal slice, an opt-in spec_validate postcheck fails a run that left its packet invalid, an amend or rebase supersedes the old commit's waiting request, and bot commits carry a Skilled-Bot trailer."
trigger_phrases:
  - "spec kit and git integration summary"
  - "bot goal slice built"
  - "post-rewrite supersede built"
  - "skilled-bot trailer built"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/013-spec-kit-and-git-integration"
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified all four items"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts"
      - ".skilled/scripts/git-hooks/post-rewrite"
      - ".skilled/scripts/git-hooks/prepare-commit-msg"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-013"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Rebase and cherry-pick fire post-commit once per replayed commit (git 2.50.1); only amend and rebase fire post-rewrite"
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 013-spec-kit-and-git-integration |
| **Completed** | 2026-12-13 |
| **Level** | 1 |
| **Status** | Complete |
| **Base** | `753c7b3b39c` (integration head after the run cost capture merge) |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

**Goal slice.** When a run builds a fresh prompt for a bound `spec_folder`, the runner asks the goal hook (`goal.cjs packet <folder> --workspace <checkout>`) for the packet's durable `chat_slice` and puts it in a `goal` block right after the spec folder line, under a header naming `goal.md`. A slice over 4,096 bytes is replaced by a line naming the file. A folder with no goal, a missing hook or a failed or slow read (5 s bound) adds nothing and refuses nothing.

**Spec postcheck.** `spec_validate: true` (refused `spec_validate-needs-spec_folder` without a `spec_folder`) fingerprints the bound folder in the working folder before the child starts. After a clean run that passed its own postcheck, a changed fingerprint runs `validate.sh <folder> --strict` from the Skilled tree under the precheck's bound, and a run whose output has no `RESULT: PASSED` line fails as `postcheck-failed`, which the drain already never retries. The record's detail names the folder.

**Rewrite leg.** post-rewrite gains a bots leg, gated like the post-commit leg, that pipes git's pairs to the new `bots enqueue --git-rewrite <amend|rebase>`. `supersedeRewritten` claims each waiting request of an old SHA, quarantines it as `superseded` with `rewritten as <new sha>`, and enqueues the new SHA's request, a duplicate when post-commit queued it already. Claimed, finished and quarantined requests are left alone. The scratch repository settled the open question: an amend and every replayed commit of a rebase fire post-commit, then post-rewrite fires once with all pairs; a cherry-pick fires post-commit only (ADR-002 quotes the trace).

**Commit trailer.** Each run hands its child `SKILLED_BOT_COMMIT_TRAILER=Skilled-Bot: <id> run <runId>`, admitted by one alternation in the deep-loop caller namespace. The prompt asks the child to pass `--trailer "$SKILLED_BOT_COMMIT_TRAILER"` to `git commit`, and prepare-commit-msg stamps the line into the machine paragraph when the variable is set, well formed and not yet present. `Skilled-Bot` joins the commit contract's `strictKeys`, so the commit-msg hook reads it as a trailer beside `Commit-Id:`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/dispatch.ts` | Modified | `readGoalSlice`, the `goal` and `commit-trailer` prompt blocks, the trailer constants |
| `runtime/lib/definition.ts` | Modified | The `spec_validate` key and its refusal |
| `runtime/lib/runner.ts` | Modified | Goal read before the prompt, trailer env, folder fingerprint, validate check, `runPrecheck` positional args |
| `runtime/lib/request-queue.ts` | Modified | `supersedeRewritten`, `SUPERSEDED_REASON`, one shared commit request builder |
| `.skilled/bin/bots.cjs` | Modified | `enqueue --git-rewrite <amend|rebase>`, its usage refusals and help lines |
| `.skilled/scripts/git-hooks/post-rewrite` | Modified | The bots supersede leg |
| `.skilled/scripts/git-hooks/prepare-commit-msg` | Modified | The `Skilled-Bot` stamp, gated on the repository's rules, and block recognition |
| `.skilled/scripts/git-hooks/lib/message-contract-gate.sh`, `lib/README.md` | Modified | `mcg_rules_dir` split out of `mcg_repo_declares_rules`, and `mcg_rules_allow_trailer_key` |
| `.skilled/skills/sk-git/assets/commit-message-template.md` | Modified | `Skilled-Bot` in `strictKeys`, one prose sentence |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modified | `SKILLED_BOT_COMMIT_TRAILER` in the caller namespace |
| `assets/bot-template.txt`, `skilled-bot-creation/references/bot-definition.md`, `.skilled/scripts/git-hooks/README.md` | Modified | The new key, the goal block and the two hook legs documented |
| `runtime/tests/post-rewrite-leg.test.sh` | Created | Amend, claimed, rebase, cherry-pick, guards, refusal and untrusted rows through the real hooks |
| `runtime/tests/dispatch.vitest.ts`, `postcheck.vitest.ts`, `request-queue.vitest.ts`, `runner.vitest.ts`, `cli-run.vitest.ts` | Modified | Goal slice, validate, supersede, trailer and CLI cases |
| `runtime/tests/definition.vitest.ts`, `apps.vitest.ts`, `command-assets.vitest.ts` | Modified | The new `specValidate` default, the trailer key beside `UTCP_CONFIG_FILE`, a hook-only waiver for `--git-rewrite` |
| `runtime/tests/fixtures/golden/cli-plain-output.txt` | Regenerated | Only the four new help lines differ |
| `.skilled/scripts/git-hooks/tests/prepare-commit-msg.test.sh`, `commit-msg.test.sh` | Modified | Stamp, malformed value, real commit under the real contract; trailer beside `Commit-Id:` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baselines ran on the untouched base, the ADRs were written, then each item landed with its tests. The rewrite leg test failed on the base hook (9 of 38 rows) and passes with the leg; the commit-msg and stamper rows fail without the contract key (2 and 4 rows) and pass with it. Every probe ran in a throwaway repository with its own `HOME`, state root and git config.

### Seams for the merge

- `.skilled/bin/bots.cjs`: `ENQUEUE_OPTIONS` gained `git-rewrite`; two constants after it; a `--git-rewrite` branch in `checkEnqueue`; `readRewritePairs` and `rewriteVerb` before `enqueueVerb`, whose first line dispatches to it; four help lines after the `--git-commit` entry; one word in the `VERB_ALIASES` comment.
- `runtime/lib/runner.ts`: the `dispatch.js` import list; `runPrecheck` gained a trailing `args` parameter; `specValidatorPath`, `SPEC_VALIDATE_SCRIPT` and `folderFingerprint` before section 5; the fingerprint before `mkdirSync(evidence.receiptDir ...)`; the goal read and two keys in the `buildBotPrompt` call; one key in `extraEnv`; the spec validate block after the existing postcheck block.
- `runtime/lib/dispatch.ts`: a `spawnSync` import; constants and helpers after `PROMPT_BUDGET_CHARS`; two `buildBotPrompt` inputs and two blocks.
- `runtime/lib/definition.ts`: one field, one frontmatter key, one boolean key, one refusal, one value.
- `runtime/lib/request-queue.ts`: one constant, a new block before section 4, and `enqueueCommit` now calls the shared builder.
- `system-deep-loop/.../executor-audit.ts`: one alternation in `CALLER_DISPATCH_ENV_KEY`.
- `sk-git/assets/commit-message-template.md`: `strictKeys` and one sentence.
- Likely conflicts with 011 (queue guards: `request-queue.ts`, `runner.ts`) and 012 (grants and secrets: `runner.ts`, `dispatch.ts`, `executor-audit.ts` if it widens the secret namespace).
### Review fixes

- **F1 (P1)**: the spec postcheck now passes only when validate exits 0, prints a `RESULT: PASSED` line and prints no other `RESULT:` line, so a phase parent with one broken child fails. Three new stub cases (passed plus failed with exit 2, passed only with exit 1, passed plus failed with exit 0) failed on the earlier script and pass now.
- **F2 (P2)**: a replay test pins that the same rewrite applied twice supersedes nothing and changes no queue folder.
- **F3 (P2)**: left open. No retention prunes request quarantine anywhere in the runtime, so there is no existing mechanism to reuse; ADR-002 records that the superseded count grows without bound.
- **F5 (P2)**: the stamper's id class is now the bot id grammar with no length cap, and it stamps only when the repository's commit rules list `Skilled-Bot` (or it declares none), printing why otherwise; `message-contract-gate.sh` gained `mcg_rules_dir` and `mcg_rules_allow_trailer_key` for that. A bot's commit under older rules lands without the line. ADR-003 records the vendor-name and older-rules interactions.
- **F4 (P2)**: left open as directed; ADR-003 and the hooks README say the trailer is attribution only.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Goal through `goal.cjs packet`, 4,096-byte cap | One goal reader (decision D1); the cap keeps a long goal from crowding the body (ADR-001) |
| Validate only when the bound folder changed | A read-only run pays nothing, and a run is never failed for a packet it did not touch (ADR-001) |
| Superseded requests go to quarantine, not deletion | Status shows why a queued commit never ran, and the detail names the new SHA (ADR-002) |
| Replace as well as supersede | The new SHA keeps a request even if a git stops firing post-commit during a rebase (ADR-002) |
| Trailer stamped by prepare-commit-msg from env, named in the prompt by variable | Deterministic where the Skilled hooks run; a resumed run's parked prompt stays true (ADR-003) |
| `Skilled-Bot` as a contract `strictKeys` entry | Without it the commit-msg hook reads the line as prose and refuses it beside `Commit-Id:` (ADR-003) |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Command | Result |
|-------|---------|--------|
| Targeted vitest, 20 files, after the review fixes | same 20 files | 605 passed, 0 failed, exit 0 |
| Targeted vitest, 20 files, first build | `npx vitest run --no-coverage tests/{dispatch,postcheck,request-queue,runner,definition,bot-check,cli-golden-output,cli-logic,bot-identity,cli-json-error,cli-verb-aliases,command-assets,import-closure,suite-shape,queue-property,cli-run,apps,secrets,until-continue,hub-routing}.vitest.ts` | 598 passed, 3 failed (expected-shape rows); after updating those rows, `definition`, `apps`, `command-assets` rerun: 79 passed, 0 failed. Baseline on the base: 16 of these files, 500 passed, 0 failed |
| Goal slice | `npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'goal slice'` | 4 passed, 0 failed |
| Spec postcheck | `npx vitest run --no-coverage tests/postcheck.vitest.ts -t 'validate'` | 7 passed, 0 failed (the three mixed-output cases fail on the earlier script) |
| Supersede | `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'supersede'` | 4 passed, 0 failed, replay included |
| Trailer | `npx vitest run --no-coverage tests/runner.vitest.ts -t 'trailer'` | 2 passed, 0 failed |
| CLI rewrite verb | `npx vitest run --no-coverage tests/cli-run.vitest.ts -t 'git-rewrite'` | 2 passed, 0 failed |
| Typecheck | `npm run typecheck` | exit 0 (baseline exit 0) |
| Rewrite leg | `bash tests/post-rewrite-leg.test.sh` | 38 passed, 0 failed, exit 0; on the base hook 29 passed, 9 failed, exit 1 |
| Commit leg | `bash tests/post-commit-leg.test.sh` | 34 passed, 0 failed (baseline 34) |
| Stamper | `bash .skilled/scripts/git-hooks/tests/prepare-commit-msg.test.sh` | PASS=107 FAIL=0 after the review fixes (baseline 87); without the contract key 4 rows fail |
| Commit rules | `bash .skilled/scripts/git-hooks/tests/commit-msg.test.sh` | PASS=50 FAIL=0 (baseline 48); without the contract key 2 rows fail |
| Other hook harnesses | `autostash-orphan-guard`, `gate-config`, `source-root-selection` | 14, 25 and 74 passed, 0 failed (unchanged from baseline) |
| sk-git contract | `node --test .skilled/skills/sk-git/scripts/lib/message-contract.test.mjs` | 41 pass, 0 fail (baseline 41) |
| Deep-loop audit | `npx vitest run --no-coverage tests/unit/executor-audit-async-parity.vitest.ts` in deep-loop runtime | 5 passed, 0 failed |
| Golden CLI output | `BOTS_GOLDEN_UPDATE=1` regenerate, then diff | Only the four new `--git-rewrite` help lines differ |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Trailer outside Skilled repositories**: a repository without the Skilled hooks gets the trailer only when the child follows the prompt's `--trailer` line.
2. **Whole suite not run here**: the builder brief forbids the whole vitest suite on a worker (disk use); the coordinator's integration run is the gate for SC-002 and T009's whole-suite clause.
3. **Process note**: an early baseline attempt was stopped with `pkill -f` on its command line; that pattern could also have matched a sibling worker's identical vitest command. Nothing in this worktree depends on it, but a sibling that saw its run end at that moment should rerun.
<!-- /ANCHOR:limitations -->
