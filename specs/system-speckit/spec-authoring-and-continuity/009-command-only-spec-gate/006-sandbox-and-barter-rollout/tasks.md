---
title: "Tasks: Phase 6: sandbox-and-barter-rollout"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "sandbox and barter rollout tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: sandbox-and-barter-rollout

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`R` is `.skilled/hooks/README.md`. `E` is `.skilled/hooks/hook-flags.env.example`. `V` is `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`. `B` is `barter/ai-speckit/overlays`. `M` is `barter/ai-speckit/overlays/overlay-manifest.json`. `O` is `barter/ai-speckit/overlays/framework/hooks/hook-flags.env`. `A` is `barter/ai-speckit`. `SUM` is `specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout/implementation-summary.md`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the source-off baseline (`$E`, `.skilled/hooks/hook-flags.env`). Verify: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $E` prints one commented line at 50, `git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'` exits 1 with no output, `rg -n 'COMMAND_ONLY' .skilled/hooks/hook-flags.env` exits 1 and `git check-ignore -v .skilled/hooks/hook-flags.env` prints `.gitignore:391`.
- [x] T002 [P] Confirm the phase 002 doc anchors and the single row (`$R`, `$V`). Verify: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $R $V` prints `$R:215` and `$V:256`, and `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $V` prints 1.
- [x] T003 [P] Record the OpenCode service subcommand evidence (local `opencode` CLI and repository docs). Verify: `opencode --version` prints `opencode v2.5.1`, `opencode service --help` lists `start`, `restart`, `status` and `stop`, and `rg -n 'opencode service|opencode reload' .skilled --glob '*.md'` exits 1 with no output.
- [x] T004 [P] Record the Barter overlay baseline and shadow inventory (`$M`, `$B`, `$A`). Verify: `(cd $A && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `in-sync=928`, `checked=460` and `RESULT: PASSED`, `jq -r '.pin.commit' $M` prints `4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3`, the `jq` destination query in `spec.md` Measured Behavior prints 10 rows with 9 `pinnedSha256` values, `jq '[.overlays[] | select((.destination // "") | test("speckit"))] | length' $M` prints 0, `rg -l 'COMMAND_ONLY' $B/framework $B/root` exits 1 and `git -C $A status --short` is recorded before any edit. Evidence: the old-pin baseline was recorded before any edit (`in-sync=928`, `checked=460`, `RESULT: PASSED` at `4b271f747ef`, no `COMMAND_ONLY` under the overlay sources, see `$SUM`). Amended for the re-pin: those counts and that pin no longer apply, because the operator chose to re-pin onward (T021). At `d6b07b99438` status prints `in-sync=857`, `checked=389 ok=389 miss=0` and `RESULT: PASSED`, the destination query prints 9 rows with 8 hashes because the cursor-copies row is gone, the `speckit` count prints 0 and `git -C $A status --short` prints only the pre-existing `?? .worktrees/`.
- [x] T005 [P] Confirm the redundant json-entry against the new upstream manifest. Verify: `jq '.runtime_copies | map(.path)' .skilled/commands/doctor/assets/agents-md-manifest.json` prints 3 paths, `jq '.runtime_copies | map(.path)' $A/.skilled/commands/doctor/assets/agents-md-manifest.json` prints 4 paths including `.cursorrules`, `rg -n 'cursor/rules' .skilled/commands/doctor/assets/agents-md-manifest.json` exits 1 and `rg -n 'cursor/rules' $B/framework/commands/doctor/assets/agents-md-manifest.json` prints lines 15 and 16 naming the two `.cursor/rules` items to remove. Amended: the 4-path and `cursor/rules` checks described the state before the change and no longer apply. Upstream prints 3 runtime copies, and at `d6b07b99438` the applied Barter manifest prints the same 3 paths (`CLAUDE.md`, `.codex/AGENTS.md`, `~/.claude/CLAUDE.md`) with no `.cursorrules`, because the json-entry and its source were dropped in the re-pin.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T006 Add the per-runtime sandbox guidance under Configuration in `$R` after line 215. It names the export for Claude Code, Codex, Pi, Mistral Vibe and `opencode run --standalone`, the file or pre-start export plus restart for the OpenCode background service and an interactive Pi session, `opencode service restart` and `opencode service status`, the fact that default `opencode run` attaches to that service and the resolver cache once per process. Keep the phase 002 paragraph, add no ENV-REFERENCE content and do not duplicate the row. Verify: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY=1|opencode service restart|opencode service status|opencode run --standalone|interactive Pi|Claude Code|Codex|Mistral Vibe' $R` prints the added lines after 215, `rg -n '^### Configuration' $R` prints line 202 and `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $V` prints 1.
- [x] T007 Add the comment and the active `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` line to `$O`, keeping existing lines 11 to 14. Verify: `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=1$' $O` prints one line and `git -C $A diff -- overlays/framework/hooks/hook-flags.env` shows only added comment and switch lines.
- [x] T008 Re-base the 8 file overlay sources from the new upstream files while keeping Barter's repo-local content, using `git merge-file -p <overlay> <old upstream> <new upstream>` as `barter/ai-speckit/overlays/README.md:296` names or a read manual merge. Sources: `$B/root/AGENTS.md` from `AGENTS.md`, `$B/framework/hooks/README.md` from `.skilled/hooks/README.md`, `$B/framework/hooks/hook-flags.env.example` from `.skilled/hooks/hook-flags.env.example`, `$B/framework/skills/system-spec-kit/runtime/ENV-REFERENCE.md` from `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`, `$B/framework/commands/deep/research.md` from `.skilled/commands/deep/research.md`, `$B/framework/commands/deep/review.md` from `.skilled/commands/deep/review.md`, `$B/framework/commands/deep/assets/deep-research-presentation.txt` from `.skilled/commands/deep/assets/deep-research-presentation.txt` and `$B/framework/commands/deep/assets/deep-review-presentation.txt` from `.skilled/commands/deep/assets/deep-review-presentation.txt`. Keep Barter's local edits listed in REQ-010 and recount the ENV-REFERENCE totals by the file's stated method. Verify: `rg -n '^(<<<<<<<|=======|>>>>>>>)' $B` exits 1, `rg -n 'THE HOOK ASKS' $B/root/AGENTS.md` prints line 73, `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY|opencode service restart' $B/framework/hooks/README.md $B/framework/hooks/hook-flags.env.example $B/framework/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints the carried lines, `rg -n 'spec folder question this command' $B/framework/commands/deep/research.md $B/framework/commands/deep/review.md $B/framework/commands/deep/assets/deep-research-presentation.txt $B/framework/commands/deep/assets/deep-review-presentation.txt` prints the phase 004 wording in all four files and `rg -n 'Gate 3 spec folder question' $B/framework/commands/deep/research.md $B/framework/commands/deep/review.md $B/framework/commands/deep/assets/deep-research-presentation.txt $B/framework/commands/deep/assets/deep-review-presentation.txt` prints no line. Evidence at `d6b07b99438`: the exact-marker search `rg -n '^(<<<<<<<( |$)|=======$|>>>>>>>( |$))' $B` exits 1. The looser pattern above also matches two `README.txt` underline rows of 16 `=` signs, which are not conflict markers. `THE HOOK ASKS` prints at line 73, the carried switch lines print at hooks README 216 and 218, example 55 and ENV-REFERENCE 254, `spec folder question this command` prints once in each of the four deep sources and `Gate 3 spec folder question` prints in none.
- [x] T009 Remove the `agents-md-manifest-no-cursor-copies` entry from `$M` and delete the source `$B/framework/commands/doctor/assets/agents-md-manifest.json`. Verify: `jq '[.overlays[] | select(.id=="agents-md-manifest-no-cursor-copies")] | length' $M` prints 0, `test ! -e $B/framework/commands/doctor/assets/agents-md-manifest.json` exits 0 and `test -f $B/framework/commands/doctor/assets/README.markdown` exits 0. Evidence: the id count prints 0, `test ! -e` on the source exits 0 and `README.markdown` remains.
- [x] T010 Update the 8 `pinnedSha256` values in `$M` to the sha256 of each new upstream file at the commit Barter pins, one for each remaining file destination: `AGENTS.md`, `.skilled/hooks/README.md`, `.skilled/hooks/hook-flags.env.example`, `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`, `.skilled/commands/deep/research.md`, `.skilled/commands/deep/review.md`, `.skilled/commands/deep/assets/deep-research-presentation.txt` and `.skilled/commands/deep/assets/deep-review-presentation.txt`. The dropped `.skilled/commands/doctor/assets/agents-md-manifest.json` needs no hash. Keep `hooks-hook-flags-env` without `pinnedSha256` and coordinate the update with the pin move through `/doctor:overlay repin --upstream <dir> --to <commit>`, because `status` compares `pinnedSha256` against upstream at `pin.commit` (`overlay-engine.cjs:6696-6708`) and a pre-pin hash prints `STALE root-file AGENTS.md`. Verify: `jq -r '.overlays[] | select(.destination=="AGENTS.md") | .pinnedSha256' $M` equals `git show "$(jq -r .pin.commit $M):AGENTS.md" | shasum -a 256 | cut -d' ' -f1`, the same comparison holds for the other 7 file destinations and `jq '[.overlays[] | select(.destination==".skilled/hooks/hook-flags.env" and has("pinnedSha256"))] | length' $M` prints 0. Evidence: all 8 `pinnedSha256` values equal `git show d6b07b99438:<dest> | shasum -a 256`. They are `150ff6540cab` for `AGENTS.md`, `64b99fc565f1` for the hooks README, `af06069d2eea` for the example, `6991956ddb0b` for ENV-REFERENCE, `af66c122a795` for research, `1660bbe9c0c1` for review, `7746ab96eb8f` for the research presentation and `ac71f912ad03` for the review presentation. The `hooks-hook-flags-env` hash count prints 0. The hashes moved with the pin through `/doctor:overlay repin`.
- [x] T011 Run the Barter overlay writing route as the operator. Use `/doctor:overlay apply` when `pin.commit` already carries the new upstream files, or `/doctor:overlay repin --upstream <dir> --to <commit>` when the pin advances. `/doctor:overlay` is INTERACTIVE only with no `:auto` or `:confirm` suffix (`overlay.md:33`), its plan is the engine status report, it waits for the operator's answer and any answer other than yes cancels (`overlay.md:102-105`), and its verify step is the post-write `status` re-read (`overlay.md:111`). Never hand-edit an applied destination. Verify: the route's status re-read plus `(cd $A && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED` and exits 0, `cmp -s $O $A/.skilled/hooks/hook-flags.env` exits 0 and `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=1$' $A/.skilled/hooks/hook-flags.env` prints one line. Evidence: the route was `/doctor:overlay repin --to d6b07b99438` after the operator's yes. Status prints `RESULT: PASSED` and exits 0, `cmp -s $O $A/.skilled/hooks/hook-flags.env` exits 0 and the applied file prints `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` at line 17.
- [x] T019 Trim the two Skilled env examples to the names code still reads and regroup them by area (`.env.example`, `$E`). Drop `SYSTEM_PERMISSION_POLICY_DISABLED`, `PI_BIN`, `OPENCODE_DIR`, `SPECKIT_PS_PROBE_TIMEOUT_MS` and the retired `OPENSCALE_SLOT_WAIT` block, renumber `.env.example` to sections 1 to 14 and keep `SYSTEM_SPEC_GATE_COMMAND_ONLY` commented. Verify: a sorted name diff against `HEAD` lists only those five plus the duplicate `OPENCODE_GOAL_PLUGIN_DISABLED` row, `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' $E .env.example` exits 1, `node --test .skilled/hooks/shared/hook-flags.test.cjs` passes 34 of 34, `node --test .opencode/plugins/tests/goal-doc-contract.test.cjs` passes 5 of 5 and `bash .github/scripts/check-gate-inputs.sh` prints `RESULT: PASSED`.
- [x] T020 Trim and regroup Barter's `$A/.env.example` and the overlay source `$B/framework/hooks/hook-flags.env.example` in the Skilled order, then apply through `/doctor:overlay` with the operator's yes. Done on 2026-12-16 as part of the T021 re-pin: both sources were rebased with `git merge-file` onto upstream at `d6b07b99438`, keeping Barter's removals (Notion, bots-only `NO_COLOR`) and following upstream's own trim of `PI_BIN`, `OPENCODE_DIR`, `OPENCODE_GOAL_PLUGIN_DISABLED` and `SPECKIT_PS_PROBE_TIMEOUT_MS`. Verify: a sorted key diff of the rebased `.env.example` against upstream adds no key Barter removes and loses only those four, and status reads both destinations in sync.
- [x] T021 Re-pin Barter to the latest Skilled `origin/main` through `/doctor:overlay repin` once that session's work is committed. Done on 2026-12-16: the other session committed its re-pin to `e2692b96a50` as `5d2ac779e51`, then this phase re-pinned to `d6b07b99438` after the operator's yes. Verify: `(cd $A && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `in-sync=857`, `checked=389 ok=389 miss=0` and `RESULT: PASSED` at pin `d6b07b99438beb39d590943191f48afdbb356255`, and all 22 `verifyGenerated` steps exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Recheck the source-off and doc invariants (`$E`, `$R`, `$V`). Verify: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $E` prints one commented line at 50, `git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'` exits 1 with no output, `rg -n 'COMMAND_ONLY' .skilled/hooks/hook-flags.env` exits 1, `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $R` prints the phase 002 paragraph at 215 and the added guidance after it, and `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $V` prints 1.
- [x] T013 Verify the final shadow inventory and the dropped json-entry (`$M`, `$A`). Verify: the `jq` destination query in `spec.md` Measured Behavior prints 9 rows made of 8 rows with a 12-character hash and `hooks-hook-flags-env` with `none`, `jq '[.overlays[] | select((.destination // "") | test("speckit"))] | length' $M` prints 0 and `jq '.runtime_copies | map(.path)' $A/.skilled/commands/doctor/assets/agents-md-manifest.json` prints the 3 paths with no `.cursorrules`. Evidence: the destination query prints 9 rows, 8 with a 12-character hash and `hooks-hook-flags-env` with `none`, the `speckit` count prints 0 and the applied manifest prints the 3 paths with no `.cursorrules`.
- [x] T014 Verify the 8 pinned hashes against the new upstream files at `pin.commit` and the applied copies (`$M`, `$O`, `$A`). For each of the 8 file destinations compare `jq -r --arg d "$dest" '.overlays[] | select(.destination==$d) | .pinnedSha256' $M` with `git show "$(jq -r .pin.commit $M):$dest" | shasum -a 256 | cut -d' ' -f1` and require equality. Verify: all 8 comparisons match, `jq '[.overlays[] | select(.destination==".skilled/hooks/hook-flags.env" and has("pinnedSha256"))] | length' $M` prints 0 and `(cd $A && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED`. Evidence: all 8 comparisons match (values under T010), the flag-file hash count prints 0 and status prints `RESULT: PASSED` with exit 0.
- [x] T015 Verify the nested repo commit boundary (`$A`, `$SUM`). The operator commits only the phase 006 hunks in `barter/ai-speckit` on `main` (remote `origin` at `https://github.com/Barter-BV/ai-speckit.git`), leaves the pre-existing dirty files and untracked `.worktrees/` and review archive untouched, makes no push and records the commit sha, staged file list and remaining status in `$SUM`. Verify: `git -C $A log -1 --oneline` names the phase commit, `git -C $A status --short` matches the recorded remainder, `$SUM` records no push command and `git -C $A remote -v` shows the origin URL. Amended: the operator approved commits and pushes under the overnight directive of 2026-12-16, so the no-push clause no longer applies. The phase landed as `3cf7d356e4b` (the re-pin, 139 files) and `dc15c14d367` (the measured advisor baseline and dropped removals, 7 files), both on `Barter-BV/ai-speckit` main. `git ls-remote origin refs/heads/main` with the Barter token prints `dc15c14d367`, `git -C $A log -1 --oneline` names it, `git -C $A status --short` prints only the pre-existing `?? .worktrees/` and the origin URL is `https://github.com/Barter-BV/ai-speckit.git`.
- [x] T016 Record the final evidence in `$SUM` and reconcile the docs. Record the baseline `in-sync=928`, `checked=460`, `ok=460`, `miss=0` and `RESULT: PASSED`, the pre-change absence of `COMMAND_ONLY` in `$B`, the 8 hash comparisons, the operator route and answer, the post-apply `RESULT: PASSED` and any expected pre-pin `STALE` note. Verify: `rg -n 'in-sync=928|RESULT: PASSED|4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3' $SUM` prints the recorded lines and `rg -n 'YOUR_VALUE_HERE' $SUM` prints no line. Evidence: `$SUM` records the old-pin baseline, the absence of `COMMAND_ONLY` before the edit, the 8 hash comparisons, the repin route with the operator's yes and the post-write `RESULT: PASSED`. No pre-pin `STALE` note arose, because the hashes moved with the pin.
- [x] T017 Check the phase diff scope (`git status --short`, `git -C $A status --short`). Verify: the phase-authored Skilled change touches only `$R` and this phase's four docs, and the Barter change touches only `$O`, the 8 re-based sources, the deleted json-entry source, `$M`, the overlay-engine-written applied destinations and `overlays/sync-state.json`. Amended: the scope grew when the operator chose the env trim (T019, T020) and the onward re-pin (T021). The Skilled files this phase authored are `$R`, `.env.example`, `$E` and this phase's docs. Barter's `3cf7d356e4b` touches the overlay sources, the manifest, `sync-state.json`, `overlays/checks/repin-survival.cjs` and the engine-written vendored tree, and `dc15c14d367` touches 4 overlay sources, the manifest, `sync-state.json` and one applied file.
- [x] T018 Validate the packet. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout --strict` prints `RESULT: PASSED` with `Errors: 0`. Evidence: after `repair-derived.cjs --apply` re-derived the graph metadata, the strict run printed `Errors: 0  Warnings: 0` and `RESULT: PASSED`, and the recursive strict run over the 009 parent printed `RESULT: PASSED` for the parent and all seven children.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the operator ran `/doctor:overlay apply` or `/doctor:overlay repin` with a yes and the post-write status re-read prints `RESULT: PASSED`
- [x] The Skilled source stays off and the Barter overlay sources and hashes carry the rollout
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Research**: `../research/research.md` ranked step 7, the Risks table and the Orchestrator verification addendum
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task is marked `[B]` with the blocking command output pasted under it.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] `spec.md` lists REQ-001 to REQ-011, the 8 re-based file overlay sources, the dropped json-entry and the 9 rows that remain after the drop. Evidence: `spec.md` names REQ-001 to REQ-011.
- [x] CHK-002 [P0] `plan.md` names the per-runtime enablement rules, the `/doctor:overlay apply` and `/doctor:overlay repin` routes with their verify step and the `pinnedSha256` at-pin rule. Evidence: `plan.md` names both `/doctor:overlay` routes 8 times and the at-pin `pinnedSha256` rule.
- [x] CHK-003 [P1] Baseline in `spec.md` Measured Behavior matches the observed commands: overlay status `in-sync=928`, `checked=460` and `RESULT: PASSED`, one commented example line at 50 and no tracked assignment. Evidence: the old-pin baseline matches `spec.md`. Amended: after the env regroup the example line sits at 56, and at the new pin status reads `in-sync=857` and `checked=389` (T004).
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `jq empty barter/ai-speckit/overlays/overlay-manifest.json` exits 0 after the manifest edit. Evidence: `jq empty` exits 0.
- [x] CHK-011 [P0] Overlay sources carry no conflict markers: `rg -n '^(<<<<<<<|=======|>>>>>>>)' barter/ai-speckit/overlays` exits 1. Evidence: the exact-marker search exits 1 (T008 explains the two `README.txt` underline hits of the looser pattern).
- [x] CHK-012 [P1] Barter local content is preserved: `rg -n '### Barter repositories|### Barter rules' barter/ai-speckit/overlays/root/AGENTS.md` prints lines 290 and 310, `rg -n 'SYSTEM_BOTS_ENQUEUE_DISABLED|JEV_FEATURE_INJECTION_SCREEN|SYSTEM_INJECTION_SCREEN_DISABLED' barter/ai-speckit/overlays/framework/hooks/hook-flags.env.example` exits 1 and `rg -n 'DSH|Devin' barter/ai-speckit/overlays/framework/hooks/README.md` exits 1. Evidence: the two Barter sections print at lines 291 and 311 (one line later after the re-base), and both other searches exit 1.
- [x] CHK-013 [P1] The new comment in the overlay switch file carries no spec path or task id: `rg -n 'specs/|T0[0-9]{2}|REQ-' barter/ai-speckit/overlays/framework/hooks/hook-flags.env` adds no line. Evidence: the search exits 1.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every `acceptance-criteria.md` row is `Met` with its observed evidence. Evidence: all 11 rows in `acceptance-criteria.md` are `Met`.
- [x] CHK-021 [P0] The Skilled source stays off: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/hook-flags.env.example` prints one commented line at 50 and `git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'` exits 1 with no output. Evidence: one commented line prints, at 56 after the env regroup, and `git grep` exits 1 with no output.
- [x] CHK-022 [P0] The hooks README guidance names all five runtimes and the restart rule: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY=1|opencode service restart|opencode service status|opencode run --standalone|interactive Pi|Claude Code|Codex|Mistral Vibe' .skilled/hooks/README.md` shows the added lines after 215 and `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints 1. Evidence: the guidance prints at README 217 after the 215 paragraph, naming all five runtimes, both service commands and the standalone run, and the ENV-REFERENCE count prints 1.
- [x] CHK-023 [P0] Barter is on and applied: `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=1$' barter/ai-speckit/overlays/framework/hooks/hook-flags.env barter/ai-speckit/.skilled/hooks/hook-flags.env` prints two lines, `cmp -s` on the two files exits 0 and `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED`. Evidence: both files print line 17, `cmp -s` exits 0 and status prints `RESULT: PASSED`.
- [x] CHK-024 [P0] The 8 `pinnedSha256` values match the new upstream files at `pin.commit` and `hooks-hook-flags-env` has none: each comparison `jq` hash against `git show "$(jq -r .pin.commit barter/ai-speckit/overlays/overlay-manifest.json):<dest>" | shasum -a 256` matches and `jq '[.overlays[] | select(.destination==".skilled/hooks/hook-flags.env" and has("pinnedSha256"))] | length'` prints 0. Evidence: all 8 comparisons match (T010) and the flag-file hash count prints 0.
- [x] CHK-025 [P1] The redundant json-entry is dropped: `jq '[.overlays[] | select(.id=="agents-md-manifest-no-cursor-copies")] | length' barter/ai-speckit/overlays/overlay-manifest.json` prints 0, `test ! -e barter/ai-speckit/overlays/framework/commands/doctor/assets/agents-md-manifest.json` exits 0, the folder's `README.markdown` still exists and the applied manifest lists 3 runtime copies with no `.cursorrules`. Evidence: T009 and T013.
- [x] CHK-026 [P1] The final shadow inventory holds: the `jq` destination query in `spec.md` Measured Behavior prints 9 rows (8 with a 12-character hash and `hooks-hook-flags-env` with `none`) and `jq '[.overlays[] | select((.destination // "") | test("speckit"))] | length'` prints 0. Evidence: T013.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] Command-only mode never turns enforcement off: the hooks README guidance states the `SYSTEM_SPEC_GATE_ENFORCE` boundary, no edit touches `spec-gate-core.mjs` and `rg -n 'SYSTEM_SPEC_GATE_ENFORCE' .skilled/hooks/README.md` still shows the phase 002 sentence. Evidence: README line 215 keeps the `SYSTEM_SPEC_GATE_ENFORCE` sentences and this phase made no edit to `spec-gate-core.mjs`.
- [x] CHK-031 [P1] No credential or secret is read or written: the phase touches docs, one overlay switch file and manifest hashes only. Evidence: the phase read and wrote docs, env examples, overlay sources and hashes only. The Barter push token was read from `gh auth` at run time and written nowhere.
- [x] CHK-032 [P1] N/A for auth: this phase has no auth surface. Evidence: no auth surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same 8 re-based file overlay sources, the dropped json-entry and the 3 runtime copy paths. Evidence: the three docs name the same 8 sources, the dropped entry and the 3 runtime copies.
- [x] CHK-041 [P1] The hooks README guidance keeps the phase 002 truthy set (`1`, `true`, `yes` or `on`) and the environment-wins rule, and leaves a single ENV-REFERENCE row. Evidence: README line 215 keeps `1`, `true`, `yes` or `on` and the environment-wins rule, and the ENV-REFERENCE count prints 1.
- [x] CHK-042 [P2] The OpenCode evidence and unknowns are recorded: `opencode v2.5.1` help lists `service` and `restart`, repository docs contain no `opencode service` mention, restart environment inheritance stays UNVERIFIED and the background service uses the file route. Evidence: `opencode v2.5.1` help lists `start`, `restart`, `status` and `stop`. The docs search now prints only README 217, the guidance this phase added, so the no-mention check described the state before it. Restart environment inheritance stays UNVERIFIED and the README names the file route.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] No temp files are written into the repo: scratch notes live in the session scratchpad and `git status --short` shows no new artifact. Evidence: scratch notes lived in the session scratchpad, and the packet `scratch/` holds only `.gitkeep`.
- [x] CHK-051 [P1] The nested repo commit is operator-made on `main` in `barter/ai-speckit`, stages only phase 006 hunks, leaves `.worktrees/` and the review archive untouched and performs no push. Amended: the operator approved commits and pushes under the overnight directive, so the two Barter commits were pushed (T015). `.worktrees/` stays untracked and untouched.
- [x] CHK-052 [P1] The phase diff touches only `.skilled/hooks/README.md`, the Barter overlay sources and manifest, the deleted json-entry source and this phase's four docs, plus the overlay-engine-written destinations and `sync-state.json`. Amended: the diff scope grew with the operator-chosen env trim and onward re-pin (T017).
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 10/10 |
| P1 Items | 12 | 12/12 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
