---
title: "Decision Record: Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "005-cli-devin-cursor-dsh-deprecation operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation"
    last_updated_at: "2026-12-13T14:29:42.280Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The removal covers the three executor modes and the .devin, .cursor and .dsh hosting runtimes with all their support. | Not stated. | None | goal.md |
| Q002 | Removed files are hard deleted with git as the only backup, with no archive folder or stubs. | Not stated. | None | goal.md |
| Q003 | New changelog entries record the removal and released changelog entries stay as written. | Not stated. | None | 004-regeneration-changelog-and-sweep |
| Q004 | The planning workflow runs autonomously, with the deep-loop confirm gate as the approval point before any removal. | Not stated. | None | loop.md |
| Q005 | The drafted ten-item graph loop is approved and pinned, with a DeepSeek fan-out on disjoint file sets allowed inside docs-sweep. | Not stated. | None | loop.md |
| Q006 | Drop the `SKILLED_BOT_CURSOR` pattern from the residue checker and re-pin the loop, because the variable is the bots polling cursor, not Cursor. | It was the last deep-loop residue hit and a false positive. | None | scripts/residue-check.cjs |
| Q007 | Cut `mode-registry.json` to five modes inside deep-loop-executors, ahead of the loop order. | A deep-loop test requires the executor roster to equal the hub registry, and the registry cut waited on that item. | None | deep-loop-executors |
| Q008 | Item verifies check a suite gate receipt bound to a tree digest instead of running the suite. | loop.cjs stops a verify after 120 seconds and the suites take 25 to 38 minutes. | Q005 (verify commands only) | loop.md, scripts/gate-receipt.cjs |
| Q009 | The residue checker's dot-folder pattern is tightened so an indented `.cursor` method chain or an `a..cursor` slice is not counted, while paths, prose, quoted and unindented entries still are. | Parent criterion 1 needs hits=0 and phase 001 D5 keeps those Rust calls, so the checker resolves the conflict instead of the code. | None | scripts/residue-check.cjs |
| Q010 | From here every worker is DeepSeek V4.1 Flash max, run in parallel on disjoint file sets as wide as the providers allow: OpenScale through cli-pi for its two slots, then OpenCode Go, and Mistral Vibe's `deepseek-flash` alias (thinking max) when OpenCode Go is at its usage limit. The Luna run already in progress on hosting-hooks finishes. | Faster than Luna. | goal.md D4 (Luna for intricate code) | goal.md D4, loop.md executors |
| Q011 | The residue checker excludes `**/styles/library/**` and ends its dot-folder patterns with `(/|[^-A-Za-z0-9_]|$)`. | sk-design's style library names Cursor and Devin as measured websites, and the `.cursor-guide` chart class is code, so neither is integration residue. | None | scripts/residue-check.cjs |
| Q012 | The residue checker excludes the `.git` file as well as the `.git/` folder. | In a linked worktree `.git` is a gitfile whose gitdir path contains the branch name `deprecate-devin-cursor-dsh`, which the `\bdevin\b` pattern counts as a hit. | None | scripts/residue-check.cjs |
| Q013 | Restore the three released section 9 bodies to the `derived.history` key of `agents-md-manifest.json`, and exclude that file from the residue checker. | The history lets /doctor:agents-md classify a consumer repo on an older release as stale-known, and `agents-md-manifest.cjs --check` fails without them. Released text stays as written, as D3 keeps released changelogs. | None | scripts/residue-check.cjs, .skilled/commands/doctor/assets/agents-md-manifest.json |
| Q014 | Delete the six folders and regenerate the sk-doc baselines before recording bots-advisor-dispatch, hosting-hooks and tooling-ci-doctor, then record all four items in loop order. | The tooling residue verify cannot pass while the sk-doc baselines list READMEs inside the folders, and the baselines only regenerate clean once the folders are gone. One receipt cycle on the final tree replaces two. | Q005 (item order only) | loop.md |
| Q015 | The residue checker excludes the sk-doc baselines `baseline-readme-verdicts.json` and `durable-directory-manifest.json`. | After a clean regeneration every remaining hit in them is a path to a README under `specs/` or `benchmark/reports/`, which the checker already excludes as kept history. Both files are writer output their own tests verify. | None | scripts/residue-check.cjs |
| Q016 | Fix the compiled-routing harness, write the changelog entries and regenerate derived files before the receipt cycle, then run the nine suites once on the final tree and record every item in loop order. | The receipt digest covers the whole tree outside specs, so each of those edits would make an earlier receipt stale and cost a second 40-minute cycle. | Q014 (scope of early work) | loop.md |
| Q017 | The compiled-routing program under `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/` is live build source, so its CLI hub harness, canary cases, compiled policy and activation are edited and rebuilt. D3 keeps spec history only. | `compiled-route-sync.cjs` builds the served copy from that folder and failed on the deleted modes, and the hub-rename commit `5c40528c31d` edited the same folder. | D3 (scope of specs/) | goal.md D3, 004-regeneration-changelog-and-sweep |
| Q018 | Fix the five advisor routing regressions by tuning scoring inputs (graph-metadata keywords, boosts and edges), with test files, fixtures, ledgers and labeled prompts frozen. | Removing about 40 Cursor, Devin and DeepSeek keywords left cli-orchestration's `claude code` keyword dominant, so a Stop-hook coding prompt routes away from sk-code, and four more prompts shifted. Updating the fixtures would lock in worse routing. | None | system-skilled-advisor scoring inputs |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:e319f399-68c8-433c-aeb0-bf9c8b2568a4oolu_015pAm9WH1nhi7BTxWD3qBWT:0 -->

Question:
```text
There is no cli-dsh mode. dsh is DeepSeek Harness, driven by the cli-deepseek-harness mode and the .dsh/ runtime folder. How far should the removal go for devin, cursor and dsh?
```

Options:
```text
Executors + runtimes (Recommended)
Executor modes only
```

Answer:
```text
Executors + runtimes (Recommended)
```

### Q002
<!-- source: claude:e319f399-68c8-433c-aeb0-bf9c8b2568a4oolu_015pAm9WH1nhi7BTxWD3qBWT:3 -->

Question:
```text
Should anything be kept as a fallback?
```

Options:
```text
Hard delete, git is backup (Recommended)
Move to a z_archive folder
```

Answer:
```text
Hard delete, git is backup (Recommended)
```

### Q003
<!-- source: claude:e319f399-68c8-433c-aeb0-bf9c8b2568a4oolu_0155tAq3Z4e2LqEQwL56L92d:0 -->

Question:
```text
You asked to include the changelog folder (.skilled/changelog/, e.g. .skilled/changelog/skilled/). About 40 released entries there mention devin, cursor or dsh. What should happen to them?
```

Options:
```text
New entries, history kept (Recommended)
New entries + scrub old ones
```

Answer:
```text
New entries, history kept (Recommended)
```

### Q004
<!-- source: claude:e319f399-68c8-433c-aeb0-bf9c8b2568a4oolu_01GEJCecSskGR5ryj7c2sMNB:0 -->

Question:
```text
/speckit:plan setup. Already settled from the approved plan: feature = remove cli-devin, cli-cursor, cli-deepseek-harness and the .devin/.cursor/.dsh runtimes; folder C) specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation; intent refactor; phases yes, 4 (001-executor-runtime-code, 002-runtime-hosting-support, 003-packets-folders-and-docs, 004-regeneration-changelog-and-sweep). Which execution mode for planning?
```

Options:
```text
A) Autonomous (Recommended)
B) Interactive
```

Answer:
```text
A) Autonomous (Recommended)
```

### Q005
<!-- source: claude:e319f399-68c8-433c-aeb0-bf9c8b2568a4oolu_0122HVcL69t3UAKt4owP2wdZ:0 -->

Question:
```text
Approve the drafted graph loop (10 items, cap 3 rounds, failure cap 3, protected residue-check.cjs and suite-gate.cjs) in specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/loop.md, so I pin it and start round one? The docs-sweep item fans out several DeepSeek workers on disjoint file sets inside one item.
```

Options:
```text
Approve and start (Recommended)
Approve, no docs fan-out
Edit first
```

Answer:
```text
Approve and start (Recommended)
```

### Q006
<!-- source: claude:ba1f1af3-17d8-4f76-a6e6-b8e866ce90a4:residue-fix -->

Question:
```text
The residue checker pattern `SKILLED_BOT_CURSOR` matches the bots polling-cursor variable (runner.ts:264, `CURSOR_ENV`), not the Cursor IDE. It is the last deep-loop residue hit and it will block the bots item too. The checker is a protected loop file, so removing the pattern needs a `loop.cjs rebind`. Remove it?
```

Options:
```text
Remove + rebind (Recommended)
Keep, exclude file
Leave as is
```

Answer:
```text
Remove + rebind (Recommended)
```

### Q007
<!-- source: claude:ba1f1af3-17d8-4f76-a6e6-b8e866ce90a4:loop-cycle -->

Question:
```text
The deep-loop item cannot pass on its own: test `cli-codex.vitest.ts:161` requires the deep-loop executor roster (now 5) to equal the CLI hub's `mode-registry.json` (still 8), and the loop only cuts that registry in `delete-packets-folders`, which waits on this item. All other deep-loop failures are fixed. How should I break the cycle?
```

Options:
```text
Cut registry now (Recommended)
Repair the verify
Record failed, reorder
```

Answer:
```text
Cut registry now (Recommended)
```

### Q008
<!-- source: claude:ba1f1af3-17d8-4f76-a6e6-b8e866ce90a4:verify-cap -->

Question:
```text
loop.cjs kills every item verify after 2 minutes (DEFAULT_VERIFY_TIMEOUT_MS=120000; LOOP_VERIFY_TIMEOUT_MS can only lower it). Our suite gates take 25-38 min, so deep-loop-executors just recorded a timed-out failure (1 of 3) and no mutating item or alignment-review can ever verify as written. A repaired verify must be an edit to loop.md plus a rebind, which amends the approved loop. Which fix?
```

Options:
```text
Receipt verifies (Recommended)
Raise loop.cjs cap
Residue-only verifies
```

Answer:
```text
Receipt verifies (Recommended)
```

### Q009
<!-- source: claude:ba1f1af3-17d8-4f76-a6e6-b8e866ce90a4:dot-pattern -->

Question:
```text
Phase 001 goal D5 keeps the bots TUI's Rust `.cursor` method calls and `start..cursor` slices. The protected residue checker's dot-folder pattern counts all 7, and parent criterion 1 needs hits=0, so the parent goal and child D5 conflict. How should the checker change (rebind needed)?
```

Options:
```text
Tighten regex (Recommended)
Exclude Rust files
Amend criterion
```

Answer:
```text
Tighten regex (Recommended)
```

### Q010
<!-- source: claude:ba1f1af3-17d8-4f76-a6e6-b8e866ce90a4:executor-direction -->

Question:
```text
(operator direction, unprompted)
```

Options:
```text
none
```

Answer:
```text
Use only deepseek flash max from Here thats faster
Deepseek flash max parallel to the max
```

### Q011
<!-- source: claude:ba1f1af3-17d8-4f76-a6e6-b8e866ce90a4:checker-fix -->

Question:
```text
The docs workers hit two kinds of false positive in the protected residue checker: sk-design's style library entries and brand comparisons for cursor.com and devin.ai, and the `.cursor-guide` chart CSS class matching the line-start pattern. How should the checker change (rebind)?
```

Options:
```text
Exclude + end anchors (Recommended)
End anchors only
Exclude only
```

Answer:
```text
Exclude + end anchors (Recommended)
```

### Q012
<!-- source: claude:33cbffd9-374e-4a3f-9cfb-1db96c1c721a:git-exclude -->

Question:
```text
In worktree 747, `residue-check.cjs --all` will report one hit that is not real residue: the worktree's `.git` gitfile, whose path contains `deprecate-devin-cursor-dsh`. The checker's `!.git/**` exclude only covers a .git folder. How should the goal criterion handle it?
```

Options:
```text
Add `!.git` exclude (Recommended)
Keep checker, check on main
```

Answer:
```text
Add `!.git` exclude (Recommended)
```

### Q013
<!-- source: claude:33cbffd9-374e-4a3f-9cfb-1db96c1c721a:manifest-history -->

Question:
```text
A tooling worker pruned three released AGENTS.md section 9 bodies (v4.0.0.16, v4.0.2.0, v4.1.0.0) from the `derived.history` key of `.skilled/commands/doctor/assets/agents-md-manifest.json`, because each lists `.cursor/agents/` and `.devin/agents/`. Now `agents-md-manifest.cjs --check` fails with three 'released body is not recorded' lines. The history is what lets /doctor:agents-md recognise a consumer repo still on an older release as 'stale-known' rather than 'edited'. How should this be resolved?
```

Options:
```text
Restore + exclude file (Recommended)
Skip retired bodies in code
```

Answer:
```text
Restore + exclude file (Recommended)
```

### Q014
<!-- source: claude:33cbffd9-374e-4a3f-9cfb-1db96c1c721a:loop-order -->

Question:
```text
Loop order knot: `tooling-ci-doctor` can't pass `residue-check --area tooling` while the sk-doc baselines (`baseline-readme-verdicts.json`, `durable-directory-manifest.json`, 217 hits) still list READMEs inside `.devin/`, `.cursor/`, `.dsh/` and the three cli-* packets. Those baselines only regenerate clean after the folders are deleted, yet `delete-packets-folders` is ordered after `tooling-ci-doctor`. How should I proceed?
```

Options:
```text
Delete early, record in order (Recommended)
Exclude baselines from tooling
```

Answer:
```text
Delete early, record in order (Recommended)
```

### Q015
<!-- source: claude:33cbffd9-374e-4a3f-9cfb-1db96c1c721a:baseline-exclude -->

Question:
```text
After the deletion and a clean regeneration, the two sk-doc baselines (`baseline-readme-verdicts.json`, `durable-directory-manifest.json`) still give 43 tooling residue hits, and every one is a path to a README under `specs/` or `benchmark/reports/`, both of which the checker already excludes as kept history. The baselines index every tracked README, so they can't drop those paths. How should the residue checker treat them?
```

Options:
```text
Exclude both baselines (Recommended)
Exclude only history paths
```

Answer:
```text
Exclude both baselines (Recommended)
```

### Q016
<!-- source: claude:33cbffd9-374e-4a3f-9cfb-1db96c1c721a:receipt-cycle -->

Question:
```text
The receipt digest covers the whole tree outside specs/, so any edit after a receipt run makes it stale. Still to change: the compiled-routing harness (`build-artifacts.cjs` maps the deleted cli-cursor/cli-devin/cli-deepseek-harness packets), the 6+ changelog entries and the derived regeneration. Should I finish those first and run the nine suites once on the final tree, then record all items in loop order?
```

Options:
```text
One cycle on final tree (Recommended)
Two cycles, strict order
```

Answer:
```text
One cycle on final tree (Recommended)
```

### Q017
<!-- source: claude:33cbffd9-374e-4a3f-9cfb-1db96c1c721a:authored-routing -->

Question:
```text
LOGIC-SYNC: D3 says specs/ stays as written, but the compiled-routing build source for the CLI hub lives at `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/009-parent-hub-rollout/004-system-cli-orchestration/`. Its harness, canary cases and compiled policy still name the three deleted modes, so `compiled-route-sync.cjs` fails with 'authored closure failed to resolve hubs: system-cli-orchestration', and regenerate-derived can't pass. The hub-rename commit 5c40528c31d edited this same folder. Which truth prevails?
```

Options:
```text
Edit authored program (Recommended)
Keep D3, stop here
```

Answer:
```text
Edit authored program (Recommended)
```

### Q018
<!-- source: claude:33cbffd9-374e-4a3f-9cfb-1db96c1c721a:advisor-regressions -->

Question:
```text
The advisor gate shows 5 real routing regressions after the removal and a fresh skill-graph rebuild (5 more were load flakes that pass alone). Main cause found: cli-orchestration lost ~40 Cursor/Devin/DeepSeek keywords, so its remaining 'claude code' keyword now pulls a Claude Code Stop-hook coding prompt away from sk-code. One shift (a refactor prompt now going to sk-doc) I could not tie to this work. bots-advisor-dispatch can't be recorded until the advisor gate holds. How should I proceed?
```

Options:
```text
Tune routing to fix (Recommended)
Record as follow-up
Update fixtures/ledger
```

Answer:
```text
Tune routing to fix (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
