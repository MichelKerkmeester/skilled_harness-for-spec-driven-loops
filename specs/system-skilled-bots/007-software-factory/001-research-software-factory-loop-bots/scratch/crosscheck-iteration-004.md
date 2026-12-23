# Cross-check of iteration 4

Independent read-only check by an Opus 5.6 agent. Where it disagrees with the iteration, reopen the named line.

**Method:** I read the cited lines and the code around them and ran nothing. Paths are shortened: `lib/`, `tests/` = `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/{lib,tests}/`; `bots.cjs` = `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/bin/bots.cjs`; `DL/` = `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-deep-loop/runtime/`; `R/` = `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/`.

**Biggest correction:** the file misses `bots enqueue --key … --prompt …`. It already gives a per-ticket or per-PR key and a payload, which changes findings 3 and 7, three table rows, two additions and the v1 choice.

## Findings

**1. Partly wrong.**
- Confirmed: 3 attempts and 30 s to 15 min (`lib/request-queue.ts:49-58,810`), the no-retry set (`lib/request-drain.ts:220,288`), streak 10 then disabled (`lib/routine-state.ts:480-533`).
- Provider outages do not count as attempts (`lib/request-drain.ts:273-282`). Only the 6 h age bound ends the wait (`lib/request-queue.ts:65`).
- An executor timeout is retried only with `retry_timeout: true` (`lib/request-drain.ts:289`).
- `stuck_repeats` is opt-in and refused for cli-pi and cli-mistral-vibe, as are `stall_minutes` and `max_output_mib` (`lib/definition.ts:233,767-792`).

**2. Partly wrong.**
- Confirmed: `maxCostUsd` needs the gateway (`lib/definition.ts:725`). The window sums only metered records plus the gateway ledger (`lib/spend-window.ts:289,299-301`), so "subscription is invisible" is fact, not inference. `maxIterations` is never enforced: my search of `lib/` found only its type, default and record seed.
- Wrong: the pause does not sit behind a decision item. It sets the `paused` switch and writes a `failure-notice`, which "holds no bot" (`lib/spend-window.ts:469-491`, `lib/routine-state.ts:576`). `needs-you.ts:793` is unrelated.
- The window is checked after a run's record, so one run can overshoot it.

**3. Partly wrong.**
- Confirmed: the lease key (`lib/runner.ts:497`) and the same-head PR check (`lib/pull-request.ts:606`; the cited :619 is the body text).
- Refuted: "nothing keys on ticket". A caller key wins over the event id (`lib/request-record.ts:147`) and the CLI exposes it (`bots.cjs:104,1424`). ClickUp status entries key on task id plus entry time (`lib/event-intake.ts:594`), though re-entering a status makes a new key.
- Correct statement: intake derives no ticket, PR or check key, but an outside producer can supply one.

**4. Confirmed, with a gap.** One field, exact match (`lib/request-record.ts:432-435`); prompt fields are `event`, `action` (`lib/event-adapters.ts:119`). The path can be nested (`lib/request-record.ts:382`), so `pull_request.user.login` can positively select the App's PRs. Exclusion is impossible. A routine takes only one event start (`lib/routine.ts:104-119`), so you cannot OR several filters.

**5. Partly wrong.**
- The same-kind stack check is real (`DL/lib/deep-loop/executor-audit.ts:1090`). Runtime-env, ancestry and lockfile layers also apply (:1104-1139).
- It omits the sandbox, which decides feasibility; see (d).
- A body passing a different `--executor=` to a `/deep:` command is refused (`lib/posture.ts:152-158`).
- `dispatch.ts:389` is the precheck environment, not the child's.

**6. Partly wrong.** Blocking and 60 s are confirmed. "A model review does not fit" is too strong: a short one can. Only a script in the tree is editable by the builder; the command string comes from the definition.

**7. Partly wrong.**
- Confirmed: event and action only, and the tree starts from checkout HEAD (`lib/isolation.ts:506-508`).
- The bot can be told the PR through `enqueue --prompt`. That text reaches the child as an untrusted block (`lib/dispatch.ts:869-881`).
- Filter on the App author, not the body text, which anyone can copy.
- `bots.cjs:4062` is a comment; the refusal is at :4066.

**8. Confirmed.** The chain request has no prompt (`lib/request-drain.ts:591-597`), and only `kind: run` starts a chain (:639). A resume carries source `answer`, so it does not advance one (:568).

**9. Mostly confirmed.**
- Confirmed: SWE-AF 2 cycles, test ban, head guard (`app.py:424`) and no-push stop (:431); Machinist retries and person-pushed guard (`factory.md:621-629`).
- Archon's 4 rounds: confirmed, but the loop then completes rather than failing (`archon-deliver.yaml:86-87`).
- `publication.py`: code derives the verdict from the agent's own assessment, and it can emit `APPROVE` (:38-39).
- ci-coach: cap 8, enforced only on scheduled runs (:14-17).

## Table rows

**Ticket to pull request**
- One ticket, one PR: **partly wrong**. `enqueue --key` exists; native intake lacks it.
- Build rounds, then blocked: **partly wrong**. The reference sends round 3 to a debug subagent, not to blocked (`R/cc-sdd-main/.../kiro-impl/SKILL.md:135-136`).
- Tests before delivery: **confirmed**, with the uncommitted-work gap below.
- Independent review: **confirmed** as absent.
- Plan and PR stops: **partly wrong**. `needs-you.ts:793` supports the hold, but the code already opens a ready PR, since the POST sends no `draft` (`lib/pull-request.ts:615-620`). "Never merges" covers the delivery step only (:8-9); a child with its own GitHub login could merge (inference).

**CI and bug fixer**
- 2 cycles, no test weakening, head moved: **confirmed** as absent. The push is not forced (`lib/pull-request.ts:241`), so git already rejects a diverged remote.
- Flaky or infrastructure: **partly wrong**. `repo-assist.md:527` covers infrastructure only; flaky is `ci_fixer.py:54-56`.
- Existing PR branch: **confirmed** as absent.

**Review and fix rotation**
- Max 4 rounds: **confirmed**.
- Verdict owned by publisher: **confirmed**; "never APPROVE" is your addition, not the reference's.
- Threads and authors: **confirmed**; the access rule is at `forge-delivery.md:280-284`.
- No self-trigger: **partly wrong**. `factory.md:628-629` is the person-pushed guard, not a self-event filter.
- Builder is not reviewer: **confirmed** (`factory.md:635-640`).

**Upkeep**
- Open PR cap: **confirmed**. Precheck runs before the tree and model (`lib/runner.ts:2326`). Print `[SILENT]` to skip.
- One small change, no-op: **resolve the UNKNOWN**. `[NO-UPDATE]` exists (`lib/runner.ts:3203`), and zero commits opens no PR (`lib/pull-request.ts:573`).
- Pause on repeated failure: **partly wrong**. The threshold is already configurable repo-wide (`lib/repo-config.ts:446`); only per-bot needs code. The reference is per-job retries, not a pause.
- Spend cap: **confirmed**. Independent review: **confirmed** as absent.

## Proposed additions

| Addition | Works as written? |
|---|---|
| Work key with stored counts | Partly. Use the existing key for "once". Seen markers from non-timestamped sources are never pruned (`lib/event-adapters.ts:165`), so a permanent ticket key blocks later legitimate runs. Counts need new storage and a per-attempt key. |
| Named event fields | Not by list edit alone. `renderEventFields` reads top-level own fields and drops objects (`lib/request-record.ts:367-369`), so PR number and head SHA need path support. |
| Postcheck timeout key | Yes, but `precheckTimeoutMs` also drives precheck, spec validation and `until_check` (`lib/runner.ts:2327,3190,3459`); add a separate value. The postcheck starts after the child ends, so the run budget does not bound it. |
| Run on an existing PR branch | Needs more than named. Isolation enforces `worktrees/NNN-slug` (`lib/isolation.ts:535`), and delivery looks up by head and base. Allowing outside branches weakens the push guards. |
| Sender filter | Works, but needs negation, or it only selects. |
| Runs-per-window cap | Put it in the runner or drain. `slot-accounting.ts` covers schedule slots only. |
| Diff check in postcheck | Works, but gets no base commit variable; the script must derive it. |

## Direct answers

**(a) Postcheck.**
- 60 s, then SIGTERM, then SIGKILL 2 s later (`lib/runner.ts:197-199,986-992`).
- It runs in the run's working folder, outside the child's sandbox, with a reduced environment (:974, `lib/dispatch.ts:401`).
- A failure really blocks the PR: the run becomes `failed` (:3178-3180) and delivery returns `run-not-completed` (:3376). `tests/postcheck.vitest.ts` proves the failure. I found no test for the PR refusal (searched `tests/` for `run-not-completed`).
- It is skipped when a run parks a question.
- A second model can start from it: PATH, HOME and USER pass through (`DL/lib/deep-loop/executor-audit.ts:143-155`), so a keychain login may work (inference). Limits are 60 s, no spend record and no sandbox. Provider key variables do not pass.

**(b) Reviewer from a `pull_request` event.** Yes. It is told only `event: pull_request` and `action: …`. Comments arrive as other event types, so a comment-only reviewer listening to `pull_request` does not wake itself (GitHub behaviour, not checked here).

**(c) Limits.**
- Per ticket or PR: none, except a caller key.
- Per day: none on runs. The only daily count is crash recovery, twice per request (`lib/request-drain.ts:724-733`). Continuations cap at 10 per series (`lib/routine.ts:25`).
- All bots: `drainLanes` limits queued concurrency, not totals (`lib/repo-config.ts:461`).
- Subscription spend: uncapped.
- Searched `lib/` for per day, daily, rate limit, maxConcurrent, maxPending, maxQueued, perHour and flood.

**(d) In-run second reviewer, by bot kind.** None is enforced, and none was tested live.
- **cli-codex:** runs under Codex's own `--sandbox` (`DL/scripts/fanout-run.cjs:4595`), with no network override found. Codex's default blocks network in workspace-write, so a nested CLI probably fails (inference).
- **cli-claude-code:** write runs need `seatbelt: required` on macOS (`lib/posture.ts:173-188`); the default is off (`lib/repo-config.ts:137`). Its mode is `acceptEdits`, so shell approval is UNKNOWN.
- **cli-opencode:** same seatbelt rule; shell is not denied in write mode, so this is the most plausible. A nested CLI that writes state under HOME may fail.
- **cli-pi:** same seatbelt rule; possible in write mode.
- **cli-mistral-vibe:** no. Bots admit it read-only only, with one file-reading tool (`DL/scripts/fanout-run.cjs:5112`).
- A nested codex inside a seatbelt run would hit the nested-sandbox refusal (`lib/seatbelt.ts:36`).

**(e) Best v1.** A separate comment-only reviewer is right; a bare schedule is not the best start. Better in current code: a small operator-side poller runs `bots enqueue reviewer --source <name> --key pr-<n>-<sha> --prompt "PR <n> head <sha>"`. That gives once-per-head dedupe, the payload, retries and quarantine, with no model run when nothing is new. It must run outside a bot, because children are refused `enqueue` (`bots.cjs:515`). Fallback with no poller: a cron bot whose precheck lists unreviewed heads and prints `[SILENT]` when there are none. Neither blocks a merge; that needs branch protection.

## Important omissions

- **The postcheck can pass work that is never pushed.** It tests the working folder, while delivery pushes the branch tip (`lib/runner.ts:3173`, `lib/pull-request.ts:568`). Require a clean tree in the postcheck.
- **A read-only reviewer may be unable to comment.** Read-only opencode, pi and vibe have no shell (`DL/scripts/fanout-run.cjs:4689-4703,5065,5112`), and claude runs in `plan` mode. Posting needs a write-mode bot or a separate publisher step.
- **An open question quarantines new queued requests for that bot** (`lib/request-drain.ts:293`). A ticket bot with a plan stop would push later tickets into quarantine.
- **Tickets run one at a time per bot, and a request waiting over 6 h is quarantined** (`lib/request-queue.ts:65`, `lib/request-drain.ts:847`).
- **Events for a paused or disabled bot are dropped, not queued** (`lib/event-intake.ts:380-386`).
- **`cursor: true` already stores one value between runs**, for cron bots only (`lib/definition.ts:729`). It could hold a last-reviewed marker.

## Orchestrator correction

Direct answer (b) above is wrong. `definition.ts:43` lists only `clickup` as an event source and `:352` refuses any other, so no bot can be started by a GitHub `pull_request` event today. The poller with `bots enqueue --key --prompt` in answer (e) does not depend on it.
