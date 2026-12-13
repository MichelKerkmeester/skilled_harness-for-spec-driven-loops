---
title: "Implementation Summary: Phase 7: advisor-routing-and-recipes"
description: "The bots command bridges are generated from command-metadata.json with wider signals, two probe prompts now lead with a bots command, the two risky recipes run in a worktree and a scheduled-deep-review recipe ships. The nightly deep review probe ranks a bots command second, waived to top 3 by ADR-001."
trigger_phrases:
  - "advisor routing and recipes summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes"
    last_updated_at: "2026-12-13T06:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Waived top 1 for the nightly probe under ADR-001"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-007"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "The nightly probe: waived to top 3 by the coordinator, scorer rule proposed as follow-up (ADR-001)"
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 007-advisor-routing-and-recipes |
| **Completed** | 2026-12-13 |
| **Level** | 1 |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

The four `/bots:*` hand rows are gone. `scoring-compatibility.json` gains `metadataBridgedHubs: ["system-skilled-bots"]`, and the deriver builds a listed hub's rows from its `command-metadata.json` the way it already builds a standalone skill's. A listed hub's TypeScript row leads with its own slash command, because without it the four typed `/bots:*` cases in the command routing slice fell to the hub row or to another skill. The deriver refuses a hand row for a listed hub and a listed name that is a standalone skill or has no metadata. `/doctor:bots` stays a doctor bridge, as `_routes.yaml` declares it.

The bots metadata gains `post to slack`, `bot on every commit` and `when a commit lands` on `/bots:create`, `standing approval` plus the two old hand-row phrases `start the bot` and `launch the bot` on `/bots:run`, and `schedule a nightly bot` on `/bots:schedule`. The three probe prompts are golden fixtures. "make my bot post to slack when the commit lands" now leads with `/bots:create`, and "grant the bot standing approval to send" leads with `/bots:run`.

`clickup-code-review` and `review-then-fix` declare `isolation: worktree`. The new `scheduled-deep-review` recipe is a cron bot on `cli-codex` with `timeoutSeconds: 3600` and `isolation: worktree`. It requires a `spec_folder` parameter, binds it as the bot's `spec_folder` and passes it as `--spec-folder`, because `/deep:review` keeps its state under `<spec_folder>/review/`. It follows `.skilled/commands/deep/review.md` on its `:auto` route with `--executor=cli-codex` and a small iteration cap: the bot is already the codex executor, so the workflow's cli-codex branch runs each iteration in that same process. Its body states the 3,600 s ceiling and what to do when time runs short. The deep-review README points to `/bots:create --recipe scheduled-deep-review`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs` | Modified | `metadataBridgedHubs`, `assertNoBridgedHandRows`, the slash command on a bridged hub's row |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/scoring-compatibility.json` | Modified | The four bots rows removed from both lists, `metadataBridgedHubs` added |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json`, `lib/scorer/projection.ts`, `scripts/skill_advisor.py` | Regenerated | Deriver output, never hand-edited |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/README.md` | Modified | Section 5 names the bridged-hub rule |
| `.skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts` | Modified | Bridged hubs in the expectation, no bots hand row, the two refusals |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/fixtures/gate2-golden-prompts.jsonl` | Modified | The three probe prompts |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/command-routing-baseline.json` | Re-captured | One plain bots prompt now reaches `/bots:create` in the top 3; no row lost |
| `.skilled/skills/system-skilled-bots/command-metadata.json` | Modified | Wider signals |
| `.skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/bot.txt`, `review-then-fix/bot.txt`, `README.md` | Modified | Worktree isolation and the gallery row |
| `.skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/` | Created | `bot.txt` and `recipe.json` |
| `.skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts` | Modified | Seventh recipe, the worktree case, the ceiling and spec folder case, the missing spec folder refusal, and the check that no filled recipe pairs a deep-loop workflow with no spec folder or a dispatch ban |
| `.skilled/skills/system-skilled-bots/runtime/lib/posture.ts`, `scripts/bot-check.cjs`, `scripts/fixtures/executor-runtime-mismatch/` | Modified, created | `executor-runtime-mismatch`: the posture check refuses a body that passes `--executor=<kind>` to a deep-loop command while `runtime.kind` is another kind, so the runner, the installer, `bots check` and the recipe gate all refuse it. The checker lists it as a hard invariant with its defect fixture |
| `runtime/tests/posture.vitest.ts`, `runtime/tests/bot-check.vitest.ts` (bots runtime) | Modified | The mismatch refusal, a matching flag and a flag outside a deep-loop command, and the fixture's invariant |
| `INSTALL-GUIDE.md`, `scripts/README.md`, `scripts/fixtures/README.md`, `feature-catalog/runs/executor-posture-and-secret-guard.md` (bots skill) | Modified | The new refusal named where the other posture refusals are |
| `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs` | Modified | The gate makes a recipe's sample spec folder in its temp checkout, so the checker can pass a recipe that binds one |
| `decision-record.md` (this folder) | Created | ADR-001, the nightly probe waiver and the proposed scorer rule |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `feature-catalog/feature-catalog.md`, `skilled-bot-creation/references/bot-definition.md` | Modified | Recipe count, the new row and the clickup example's isolation line, which the change made false |
| `.skilled/skills/system-deep-loop/deep-review/README.md` | Modified | The pointer to `/bots:create` |

No screen file changed, so no screenshot was retaken.

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

In worktree `717-r020-007`, fast-forwarded to `4507185e285`. The golden cases came first and failed on two probes. The worktree recipe case fails when `clickup-code-review` is put back on `isolation: shared`. The advisor was rebuilt with `npm run build` before the live probes and the routing slice.

The review (`review/review.md`) raised two P1s and six P2s, fixed as follows.

| Finding | Fix |
|---------|-----|
| F1, no spec folder | `scheduled-deep-review` takes a required `spec_folder`, written as the bot's `spec_folder` and passed as `--spec-folder`. The copy refuses `parameter-missing` without it, and the checker refuses a folder that holds no `spec.md` |
| F2, dispatch ban | The ban is gone. `/deep:review` has a supported in-process mode for this case: its cli-codex branch tells a run that is itself a codex lineage (`SPECKIT_CLI_DISPATCH_STACK` holds `cli-codex`, which the bots dispatch sets through `buildExecutorDispatchEnv`) to run each iteration in-process and write the record through the append gateway. The recipe passes `--executor=cli-codex` to select it. Nothing in the bots dispatch or runner forbids a child from dispatching, but deep-loop's recursion guard refuses a codex started inside a codex run, which is why the in-process mode is the one that works |
| Contradiction test | `recipe-gate.vitest.ts` reads every filled recipe and fails when a body naming a deep-loop workflow binds no spec folder or bans dispatch. A synthetic copy of the old recipe trips both, and the committed old recipe fails it too |
| F3, wrong offers | `nightly bot` became `schedule a nightly bot` and `on every commit` became `bot on every commit`. "run my nightly bot" now ranks only the hub, and "make a github actions workflow that runs on every commit" offers no bots command. `make a workflow` is the bots owner's own signal from before this phase, and the routing slice gain depends on it, so it stays: "make a workflow for the onboarding docs" still offers `/bots:create` second |
| F4 | The standing-approval golden case expects `command-bots-run` only |
| F5 | ADR-001 adds the hub-vocabulary option with the measured 0.6915 against 0.7296 |
| F6 | The T012 evidence names the one `LEVEL_MATCH` warning |
| F7 | The routing baseline is re-captured after the fix commit, so `capturedAtSha` names a commit that reproduces it |
| F8 | The drift guard asserts the refusal for a listed name with no metadata |
| N1, raised to required by the coordinator | `validatePosture` refuses `executor-runtime-mismatch` when a body passes `--executor=<kind>` to a deep-loop command (`.skilled/commands/deep/` or `/deep:review`, `/deep:research`, `/deep:loop`) and `runtime.kind` differs. It runs before the sandbox check, so `posture-unhonorable` never hides it. The recipe says its runtime must stay `cli-codex`, and a recipe-gate case flips the filled bot to `cli-claude-code` and expects the refusal |
| N2 | Recorded as Known Limitation 6 |
<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The hub opts in through `metadataBridgedHubs` | Activating every hub's metadata would turn on inactive sk-doc, deep-loop and sk-design rows. Those hubs reach their commands through mode attachment, so that change would have reached far outside this phase |
| A bridged hub keeps no hand row, enforced by the deriver | A hand row wins over metadata, so one left behind would quietly undo the move |
| A bridged hub's row leads with its slash command | Without it the routing slice lost all four typed `/bots:*` cases. A standalone skill's rows are unchanged |
| The nightly probe is pinned at top3, not top1 (ADR-001) | The coordinator kept scorer changes out of scope. A failing top1 case would block every merge, and a silent drop would hide the gap |
| `scheduled-deep-review` runs in a worktree | It writes a whole review packet, which should not land in the operator's checkout |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Bots baseline: recipe-gate, first-run-setup | 2 files, 119 passed |
| Bots after: recipe-gate, first-run-setup, capability-report (it reads the feature catalog) | 3 files, 128 passed, 0 failed (recipe-gate 29, +5 cases; capability-report 4) |
| Bots after the executor check: recipe-gate, first-run-setup, capability-report, bot-check, definition, posture | 6 files, 261 passed, 0 failed (recipe-gate 30) |
| Advisor baseline: 14 routing and bridge files | 651 passed, 0 failed |
| `routing-golden-prompts`, drift guard and `command-routing-slice` after the review fixes and a rebuild | 62 passed, 0 failed (golden 42, drift guard 8, slice 12) |
| `command-routing-slice` after the rebuild | 12 passed, 0 failed, with the re-captured baseline |
| Whole advisor suite, final state | 3595 passed, 3 failed, 4 skipped (195 files). The settings-driven hook parity case also fails on `4507185e285`. `command-behaviour-guards` (a 30 s timeout) and `directive-lifecycle` (a temp-file assertion) failed only in the full run and pass rerun alone on this commit (3 files, 90 passed with `command-routing-slice`). Both are flaky on `4507185e285` too: with every changed file put back to its base content, `command-behaviour-guards` alone gave 52 passed then 1 failed of 52, and `directive-lifecycle` alone gave 26 passed four times and 1 failed of 26 once. Baseline with only the bridge change: 3580 passed, 8 failed, 6 of those also failing on `4507185e285`, 5 of them from a stale dist that the rebuild fixed |
| `test_skill_advisor.py` (pytest) | 25 passed, before and after |
| `derive-command-bridges.cjs --check` | `fresh` |
| `npm run typecheck`, bots and advisor runtimes | exit 0 |
| `verify_alignment_drift.py` on `command-bridges/` and the bots tests | 0 findings |
| Live probes after `npm run build` | "post to slack": `command-bots-create /bots:create 0.9161` first. "standing approval": `command-bots-run /bots:run 0.8527` first. `/bots:run nightly-report`: `command-bots-run` first. Nightly: `system-deep-loop /deep:review 0.95` first, `command-bots-schedule /bots:schedule 0.8368` second |
| Whole bots suite | Not run here. The build brief bars it, and the coordinator runs it once at merge |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The nightly probe ranks bots second (ADR-001).** "schedule a nightly bot to run the deep review" gives system-deep-loop its whole explicit lane on the phrase deep review (raw sum near 2.8, clamped to 1) and its whole lexical lane, 0.728 in all. A command row gets no graph or derived lane, so `/bots:schedule` tops out at 0.70 minus the 0.08 command penalty, 0.62, and scores 0.56 now. A `PHRASE_BOOSTS` demotion is capped at -1.0 and cannot bring a 2.8 sum below the clamp. The coordinator kept the scorer out of scope, so ADR-001 waives top 1 (AC-002, AC-008) and proposes a scorer rule in `lib/scorer/fusion.ts` or `lib/scorer/lanes/explicit.ts` that reads a scheduled bot's job as the bot's work.
2. **Out-of-scope files.** Besides the scope table: the deriver and its README, the compatibility file, the routing baseline, and three bots docs whose recipe lines the change made false. `projection.ts` and `skill_advisor.py` changed only through the deriver.
3. **Can a full loop fit in one bot run?** Still UNKNOWN. One manual run of a `scheduled-deep-review` bot settles it, and that is an operator action because it spends a run.
4. **Seams for the merge.** Regenerate with `node .skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs` after merging any other metadata change, then `npm run build`. Re-capture the command routing baseline if a sibling also moves command routing.
5. **Likely conflicts.** `runtime/lib/posture.ts` and the bot-check hard invariant list (bots), `command-metadata.json` (bots), `projection.ts` and `skill_advisor.py` generated blocks, `command-routing-baseline.json`, `USER-GUIDE.md` recipe table and clickup example, `feature-catalog.md` recipe entry, `recipe-gate.vitest.ts`.
6. **Known coupling with deep-loop.** The recipe relies on the PRE-DISPATCH RULE in the cli-codex branch of `.skilled/commands/deep/assets/deep-review.yaml`, written for fan-out lineages: a run whose `SPECKIT_CLI_DISPATCH_STACK` holds `cli-codex` does each iteration itself. A bot child matches it only through that stack variable. If deep-loop narrows the rule to true lineages, for example by checking `SPECKIT_FANOUT_LINEAGE_ID` alone, every iteration of the recipe would hit the recursion guard's refusal. The guards today are the `executor-runtime-mismatch` check and the open manual run. The lasting fix is for the deep-loop owner to name a non-lineage executor child in the rule's contract.

<!-- /ANCHOR:limitations -->
