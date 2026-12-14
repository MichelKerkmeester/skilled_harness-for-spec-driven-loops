---
title: "Review: 003-definition-checks"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "003-definition-checks review"
importance_tier: "normal"
contextType: "general"
---
# Review: 003-definition-checks

First pass: `git diff 0b276ed2397..4d218eff389`. Re-check: `git diff 4d218eff389..HEAD` (fix commit `b9fff6808f4`), both in the build worktree `692-r020-003`. Lens: sk-code review mode (`sk-code-review/references/review-core.md` severity and reach rules), judged against `spec.md` REQ-001 to REQ-005 and `acceptance-criteria.md` AC-001 to AC-006.

## Findings

| ID | Severity | Status | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|--------|-----------|---------------|----------------|---------------|
| F-01 | P0 | Fixed | `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs:347` with `runtime/lib/first-run-setup.ts:1136-1138` | The new hard `trigger.git-hook-disabled` FAIL fires on the checkout first-run setup is built to fix. `firstRunSteps` ran `checkerStep` before `commitTriggerStep`, and `runSteps` returns on the first failed step (`setup-steps.ts:413`). So setup stopped at `checker` and never offered the key. | Setup's commit-trigger offer was unreachable for the only bots it exists for. The FS-06 tests stayed green only because `world()` injects a fake checker that always exits 0. | Fixed in `b9fff6808f4`. `commitTriggerStep` now runs before `checkerStep` (`first-run-setup.ts:1138-1139`). The new FS-06 case uses the real checker on `readyRepo('{kind: git-hook}')` and expects `commit-trigger`, `checker` and `job:drain` all `done`. The step order explains why it would fail under the old order: the checker step fails before the trigger is set. The builder also reports observing that failure. |
| F-02 | P2 | Open, accepted as a known limitation | `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts:780-801` (consequence of `bot-check.cjs:347`) | The installer refuses any install when the checker prints any FAIL in the checkout. After a no to the commit-trigger offer, every other bot in that checkout fails to install. With the new order, a no now stops setup at `commit-trigger`, before the checker and the drain job. | The FAIL is what REQ-002 asks for, and the whole-checkout gate is existing behaviour. The consequence is now written down. | Recorded as known limitation 2 in `implementation-summary.md`. No code change required for this child. |
| F-03 | P2 | Fixed | `.skilled/skills/system-skilled-bots/runtime/lib/posture.ts:45` | `RUNTIME_KEYS` restated posture's forward list as a second literal list. | The two lists could drift apart. | Fixed: `FORWARDED_RUNTIME_KEYS = RUNTIME_KEYS.filter((key) => key !== 'kind')`. |
| F-04 | P2 | Fixed (link); case accepted | `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts:553-556` | The under-`specs/` test was lexical only, so a link out of the checkout passed. | This was hardening only. | Fixed: the check now compares `realpathSync` of the folder with `realpathSync` of `specs/`, and a new `checkSpecFolder` test refuses a link to an outside `spec.md`. The case-sensitive comparison is documented in the doc comment and in known limitation 1. A missing folder makes `realpathSync` throw, and that is caught as `holds no spec.md`. |
| F-05 | P2 | Fixed | `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts:533` | Bidi overrides and isolates, U+2028 and U+2029 were not refused. | The value goes verbatim into the child prompt. | Fixed: the class now includes U+2028, U+2029, U+202A-U+202E and U+2066-U+2069. The parse test adds U+2028, U+202E and U+2066. |
| F-06 | P2 | Fixed (partly) | `.skilled/skills/system-skilled-bots/USER-GUIDE.md:192`, `feature-catalog/definition/definition-checker.md:26` | The docs did not name the three new refusals. | This was descriptive drift. | Fixed: the guide and the checker catalog entry each name all three refusals. `bot-definition-contract.md` still lags, recorded as known limitation 3. |
| F-07 | P2 | Open (new) | `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:100-103, 136-145, 425-428, 456`; `feature-catalog/feature-catalog.md:70`; `feature-catalog/foundations/first-run-setup.md:26`; `runtime/lib/README.md:111` | Only `USER-GUIDE.md:2839` got the new step order. These other places still show `checker`, `job:drain`, `commit-trigger`: the install guide's expected `bots setup --check` output (two text blocks and one `--json` document), its step table, both feature-catalog entries and the lib README row. `implementation-summary.md` says only "the guide's step order". | An operator comparing `bots setup --check` with the install guide sees the rows in a different order from what the command prints. Severity is my judgment: no wrong action follows, so I rated it P2. review-core's documentation-drift rule would allow P1 for expected output a reader checks by running the command. | Move the `commit-trigger` row above `checker` in the four INSTALL-GUIDE spots. Reword the step lists in the two catalog entries and the lib README to "a first bot, the commit trigger offer when a bot starts on a git hook, the definition checker, the drain job". |

## What I verified and how

### First pass, on `4d218eff389`
- **AC-001 (REQ-001), Met.** `parseRuntime` refuses the first key outside `kind`, `model`, `reasoningEffort` and `serviceTier` as `unknown-key`, with the detail `runtime.reasoning_effort; did you mean reasoningEffort?`. A far key gets no hint, and the three forwarded keys still parse. `sandbox` is a top-level key (`definition.ts:462`), and no shipped `runtime:` line carries a key other than `kind` and `model`.
- **AC-002 (REQ-002), Met.** The checker reads the same `readRepoConfig` result and the same falsy test as `enqueueCommit` (`request-queue.ts:295-297`). It selects bots the same way as `commitTriggeredBots`. The real checker on a scratch checkout shaped like `readyRepo('{kind: git-hook}')` printed `FAIL: trigger.git-hook-disabled: bots/one/BOT.md: ...` and exited 1. That output led to F-01.
- **AC-003 and AC-004 (REQ-003), Met.** `spec-folder-missing` covers a folder with no `spec.md`, a `spec.md` that is not a file and a folder outside `specs/`. The parse refuses an absolute path, a `..` segment and control characters.
- **AC-005 (REQ-004), Met.** The template comment names the three keys and the old sentence is gone.
- **Tests on the first pass:** `npx vitest run --no-coverage tests/definition.vitest.ts tests/bot-check.vitest.ts` printed `Tests 105 passed (105)`, exit 0.

### Re-check, on `b9fff6808f4`
- I read the whole diff `4d218eff389..HEAD`: `first-run-setup.ts`, `posture.ts`, `definition.ts`, the four test files, `USER-GUIDE.md`, `definition-checker.md` and `implementation-summary.md`.
- **Tests:** from `runtime/`, `npx vitest run --no-coverage tests/definition.vitest.ts tests/bot-check.vitest.ts tests/posture.vitest.ts tests/first-run-setup.vitest.ts tests/cli-setup.vitest.ts tests/recipe-gate.vitest.ts` printed `Test Files 6 passed (6)`, `Tests 262 passed (262)`, exit 0. This also covers AC-006, the recipe gate. I did not run the whole suite or `npm run typecheck`.
- **The reorder:** `commitTriggerStep` reads only the definitions and the config, and `bot` and `config` still run before it, so moving it ahead of the checker breaks no dependency. A no returns `waiting` (`first-run-setup.ts` commit-trigger apply), so the run stops there, which F-02 now records. FS-10 remove order and FS-09 `--check` row order were updated to match.
- **Doc sweep:** `rg` for the old order found the F-07 spots.
- **Comment hygiene:** the new comments in `definition.ts`, `posture.ts` and `first-run-setup.ts` carry no spec paths, phase numbers or task or finding ids.

COUNTS p0=0 p1=0
