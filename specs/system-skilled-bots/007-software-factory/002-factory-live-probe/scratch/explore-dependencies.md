# Plan explorer: affected modules and command output

A native explorer agent's report from 2026-12-22, copied as returned and not yet verified line by line.

## Context Package: G1 work folder, `factory` config block, outside-caller CLI

**Path key.** R = `/Users/michelkerkmeester/MEGA/Development/Skilled`, S = `R/.skilled/skills/system-skilled-bots`, L = `S/runtime/lib`, B = `R/.skilled/bin/bots.cjs`.

### Memory Context
- `R/specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/research.md`: read sections 4, 5, 6, 9 and 10. Its findings are not repeated here.

### Codebase Findings

#### A) G1 surfaces

**Request and enqueue**
- `L/request-record.ts:50-53,56-109,111-131,259-275,286-287`: target (`path` is the checkout), types, closed key list, builder, unknown-key refusal. No branch or commit field.
- `buildRequest` callers: `L/answer.ts:683`, `event-intake.ts:389,730`, `needs-you.ts:943`, `request-drain.ts:591`, `request-queue.ts:273,343`, `runner.ts:3475`.
- `validateRequest` callers: `L/request-queue.ts:212,776`, `status.ts:836`.
- `B:104,409,462,760-770,1294-1300,1419-1428`: usage, options, argument checks, exit mapping, fields passed on.

**Drain**
- `L/request-drain.ts:809-819`: copies named request fields into the run input, so a new field has to pass here.
- `L/request-drain.ts:475-493`: worktree bots get their own lane.

**Runner (`L/runner.ts`)**
- Uses the checkout root: definition `:1817`, precheck `:2327`, apps `:2354`, `AGENTS.md` `:2435`, secrets `:2440`, goal slice `:2611`, until-check `:3458-3459`, continuation target `:3480`.
- Uses the work folder: `:2582` (choice), `:2676` (spec validate), `:2812` (child cwd), `:3173,3190` (postcheck), `:3395-3397` (pull request).
- Branch and prompt: `:2585-2587`, `:2618`.
- Tree is made only for `isolation: worktree` (`:2490`, `:2539-2546`); `apps` requires it (`:2344`).
- Resume and recovery: `:850-858`, `:1342-1380`, `:1494,1516`, `:2498-2524`.
- Config passed from context: `:2853`. Without it, `L/dispatch.ts:1127` and `sandbox.ts:579` read config from `cwd`. `sandbox.ts:662` takes HEAD from `cwd`.

**Isolation (`L/isolation.ts`)**
- Create: base is checkout HEAD `:506-508`; naming script `:523`; required branch shape `worktrees/NNN-bot-<id>` `:535`.
- Reopen requires the recorded branch: `:596`.
- `checkoutBranch` `:612`. Removal compares tip with `baseCommit` `:692`, then runs `branch -d` `:732`.
- Export callers: create, reopen, finish, inspect and `checkoutBranch` are used by `runner.ts:97,852,1398,2498,2539,2585,3448`. `resolveSharedPaths` is also used by `S/scripts/bot-check.cjs:291,403`. Tests: `S/runtime/tests/isolation.vitest.ts`.
- Retention: the defaults at `L/repo-config.ts:170-177` have no tree entry. `runner.ts:1811` sweeps config baselines, keyed by path and branch (`pull-request.ts:306`).

**Approval, pull request, record, display**
- `L/approval.ts:101-102,137-138,279-285`: `AGENTS.md` and config digests read `checkoutRoot`.
- `L/pull-request.ts:563-571,599`: branch pattern, protected branches, commit count from `baseCommit`, push of `refs/heads/<branch>`.
- `L/run-record.ts:277-280,352,713`: tree evidence requires string `worktreePath` and `branch`.
- `L/status.ts:108-111,364-365,1099-1100`; `run-history.ts:147,196-214,241`; `delivery.ts:280-282`.
- Terminal screen under `S/runtime/bots-tui/src/`: `model.rs:686,741-742`, `state/health.rs:412,464`, `state/context.rs:208`, `components/header.rs:228`.

**Docs**
- `S/ARCHITECTURE.md:104,486,640`, `INSTALL-GUIDE.md:258,733`, `USER-GUIDE.md:2402,2767-2805`, `README.md:194`.
- `S/feature-catalog/runs/worktree-isolation.md`, `runs/run-control-and-recovery.md:61`, `feature-catalog.md:384`, `S/assets/recipes/README.md:39`.
- `S/manual-testing-playbook/working-place/` and `worktree-and-delivery/`.

#### B) `factory` block
- **Parser:** `L/repo-config.ts:110-145` (type), `:191-209` (keys), `:228-240` (defaults), `:380-386` (check), `:519` (read).
- **`readRepoConfig` callers:**
  - `L/channel-queue.ts:1835`, `dispatch.ts:1127`, `first-run-setup.ts:366,581`, `identity.ts:113`
  - `L/installer.ts:746,1251,1969,2008`, `request-queue.ts:252,307,374`, `run-context.ts:134,146`, `sandbox.ts:579`
  - `B:1202,2286,3642,3875,4123,4507,4638,4691,4735,5478`
- **Other readers:** `L/status-index.ts:561`; `R/.skilled/scripts/git-hooks/post-commit:134-135` and `post-rewrite:87-88` (grep the file for `gitHookTrigger`).
- **Writers:** `L/first-run-setup.ts:303-324,420-444` keeps existing keys and adds `defaultIsolation`, `skilledTree`, `identity`. `S/scripts/recipe-instantiate.cjs:294` writes a scratch config.
- **Digest:** `L/approval.ts:137,211,282`; `readiness.ts:256-270`; `needs-you.ts:652`.
- **Schema:** no config schema file found.
- **Setup screen:** `first-run-setup.ts`. No config reference found in the terminal screen source.
- **Doctor:** `S/scripts/bot-check.cjs:281-293`; `R/.skilled/commands/doctor/bots.md:33,72`; `doctor/assets/doctor-setup-presentation.txt:41`.
- **Docs:** `S/INSTALL-GUIDE.md:721-733,866`, `USER-GUIDE.md:511,1105`, `ARCHITECTURE.md`, `runtime/lib/README.md`, `feature-catalog/foundations/repository-config-and-identity.md`.

#### C) Outside caller
Exit codes (`L/run-context.ts:39-48`): 0 ok, 1 run failure, 2 usage, 4 refused.

| Command | Flags | Exits | Output |
|---|---|---|---|
| `enqueue <bot>` | `--source`, one of `--event-id`/`--key`, `--prompt`, `--origin`, `--fired-slot`, `--json` | 0 (including duplicate), 2, 4 | `{version, requests:[{botId, ok, status, requestId}]}` (`B:1346-1350,1433`) |
| `drain` | `--scheduled` only, no `--json` | 0, 1 (work remaining or stopped), 4 | text `<requestId> <outcome>` (`B:463,1473-1490`; `request-drain.ts:320-323`) |
| `inbox` | `--json`, `--all`, `--with` | 0, 1, 4 | items: `id, botId, kind, question, state, at, options, createdAt, expiresAt, answer, grants` (`B:4252-4270`) |
| `answer <item> <text>` | `--as`, `--scope`, `--expires`, `--target`, `--json` | 0, 2, 4 | `{itemId, status, requestId, kind, grant, installedSkill}` (`B:1523-1532`) |
| `show <bot>` | `--json`, `--answered` | 0, 2, 4 | entries by kind (`L/timeline.ts:39-93`) |

- `answer` object: `text, answeredAt, by, scope, surface, grantId` (`L/needs-you.ts:86-97`).
- A drain run that ends in any run outcome prints `ran`. The exit logic at `B:1486-1490` does not read the run's result.
- Unreadable inbox items go to stderr and the exit stays 0 (`B:4294-4295`).
- `--json` refusals are `{version, reason, class, detail}` on stderr (`B:1318-1323`). Usage errors go to stdout (`B:596-598`).
- Inside a bot run, write verbs exit 2 (`B:5669-5671`).

**Not in the output of these five**
- **Run id from a request id:** `enqueue`, `drain` and `answer` give no `runId`. The record holds `requestId` (`run-record.ts:164`), but `RunHistoryEntry` (`run-history.ts:34-54`) and `RunDetail` (`:129-154`) omit it.
- **Run id in the inbox:** there is no `runId` field. The type comment says `id` is the parked run's id (`needs-you.ts:121-123`).
- **Work folder, branch, commit:** absent from all five. `runs show <run-id> --json` has `worktree.path` and `branch` only for a kept tree (`run-history.ts:197,214`), and no commit.
- **Run result:** `drain` gives none. `show` has run `state, reason, detail`.

### Pattern Analysis
- Closed key lists refuse unknown keys (`request-record.ts:286-287`, `repo-config.ts:384-386`).

### Nested Dispatch Status
No delegation or mutation was requested or performed.

### Gaps & Unknowns
- The `readRepoConfig` search was cut off at 90 hits, so callers in files sorting after `slot-lister.ts` may be missing.
- Doc line numbers come from search hits, and most were not opened.
- I did not check where the setup proposal is written to disk, or the exit codes of `runs show`.
- Nothing was run.

### Recommendation
- **Verdict:** proceed.
- **Suggested next:** during planning, decide how a caller links a `requestId` to a `runId`, since none of the five commands does.
