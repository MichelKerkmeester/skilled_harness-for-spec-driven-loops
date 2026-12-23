# Cross-check of iteration 3

Independent read-only check by an Opus 5.6 agent. Where it disagrees with the iteration, reopen the named line.

# Refutation check of iteration-003 (findings 1 to 13 and the carrier table)

Read-only: nothing was run. **Confirmed** means I opened the line. **Inferred** is marked.

Path prefixes, all under `/Users/michelkerkmeester/MEGA/Development/Skilled/`:
- `BOTS/` = `.skilled/skills/system-skilled-bots/`
- `DL/` = `.skilled/skills/system-deep-loop/runtime/`
- `CMD/` = `.skilled/commands/`
- `SPIKE/` = `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/`

## Main result

The carrier table recommends seatbelt-wrapped claude-code, opencode or pi. As the code stands, none of them can do the job:
- **opencode and pi** exit 1 at start-up under the wrapper (`SPIKE/decision-record.md:96-98`, `SPIKE/implementation-summary.md:168`).
- **claude-code** starts, but its Bash calls are refused in print mode (section b).

The only write-and-commit route the code admits without changes is **cli-codex with `danger-full-access`**, granted by `bots schedule install --full-access`. It has no OS boundary.

## Findings

**1. Confirmed, one omission.**
- `BOTS/runtime/lib/definition.ts:451-481` sets no upper bound on minutes. `DL/lib/deep-loop/executor-config.ts:99` has `.max(3600)`. `BOTS/runtime/lib/runner.ts:2166-2169` takes the smaller value.
- The hour bounds the child, not the whole run. Precheck, postcheck and until_check each get a further 60 s (`runner.ts:197`, `:2327`, `:3173`, `:3459`).

**2. Confirmed, incomplete.**
- `BOTS/runtime/lib/dispatch.ts:911-913` and `DL/lib/deep-loop/executor-audit.ts:143-166` match the claim.
- Also added: `SPECKIT_CLI_DISPATCH_STACK` (`executor-audit.ts:1186`), which drives the recursion guard, plus the UTCP path and commit trailer (`runner.ts` dispatch call, `extraEnv`).

**3. Partly wrong.**
- The missing defaults are real (`CMD/speckit/assets/speckit-plan-presentation.txt:47-51`, `speckit-implement-presentation.txt:30-39`).
- The answers need not sit in a PRE-BOUND block. Arguments and flags bind too (`CMD/speckit/plan.md:33`, `:52`; `implement.md:33`, `:47`). I found no flag for `research_intent`, so use the block for it.

**4. Confirmed.**
- `CMD/speckit/assets/speckit-implement.yaml:70`, `:72`, `:95`. My grep of `CMD/speckit` for git add, commit, push and `gh pr` found only the three "forbidden" lines.
- Autopilot still ends with `uncertainty_blocked` if another required field is unbound.

**5. Partly wrong.**
- `maxIterations` has no default, and plain packets are refused (`CMD/deep/review.md`, PHASED SPEC FOLDER and MODE ROUTING step 3).
- The folder need not already be a child phase. The resolver accepts a track, a phase parent or a child, then **creates the next child**. A rotation therefore adds a phase folder per run, and the run folder differs from the bot's bound `spec_folder`.
- "None blocks a well-written body" fails for claude-code. The same file's `--executor` row says `workspace-write` "cannot run Bash in `-p` mode", so state cannot be recorded.

**6. Partly wrong.**
- The second executor is not mandatory: `--no-review` pins without one (`CMD/deep/assets/deep-loop.yaml`, `step_auto_ready` and `step_pin_contract`; `CMD/deep/loop.md:77`).
- A loop cannot run bots as items through shell verbs either. `.skilled/bin/bots.cjs:5669-5672` refuses writing verbs inside a bot run. The marker is a bar, not authentication (`:668-671`).
- The loop contract and `run-index.cjs:232` do know about bot runs, but only to label the trigger.

**7. Partly wrong, and the most consequential error.**
- The citation `deep-research-strategy.md:252` no longer holds the codex test. It is now at `:282`, as a one-line statement with no output, so I treat it as reported, not proven.
- `danger-full-access` is not a general escape. Only cli-codex can honor it; the others return `posture-unhonorable` (`BOTS/runtime/lib/posture.ts:77-82`; `BOTS/runtime/tests/posture.vitest.ts:58`, `:64-76`).
- "opencode and pi can take a write run" is true of posture only. Both fail at start-up, and `SEATBELT_KIND_WRITABLE_PATHS` is empty (`BOTS/runtime/lib/seatbelt.ts:85`).

**8. Partly wrong.**
- The mode is `acceptEdits` (`executor-config.ts:529`).
- The approval question is not simply UNKNOWN. The repo states the answer and its allow list is empty (section b).
- A live claude child was probed on 2026-12-21 (`SPIKE/decision-record.md:95`). It tested start-up and writes, not a commit.

**9. Partly wrong.**
- Pull requests are opt-in. They need `deliver: pull-request`, a `base`, `isolation: worktree` and a configured GitHub App (`022-cloud-hosting-build/007-push-and-pr-step/implementation-summary.md`, What Was Built).
- No commits means no pull request. Failed or parked runs record none.

**10. Partly wrong.**
- argv denies only AskUserQuestion (`DL/scripts/fanout-run.cjs:4637-4638`).
- The guard is same-kind (`executor-audit.ts:1090-1098`), so a codex bot may dispatch another kind. In-process review is that recipe's choice, not a codex limit.
- The cited `speckit-complete.yaml:694` is the planning explorers. The review dispatch is `speckit-implement.yaml:575-597`.

**11. Partly wrong.**
- The prompt contents are right (`BOTS/runtime/lib/needs-you.ts:852-875`).
- pi and claude reopen the earlier harness session, so the resumed child can see its earlier transcript (`runner.ts:2657-2673`; `BOTS/runtime/tests/session-resume.vitest.ts:95`, `:122`).
- Under the seatbelt, claude probably loses this. Resume needs a transcript in `~/.claude/projects` (`dispatch.ts`, `harnessSessionHeld`), which the profile does not make writable. Inferred.

**12. Confirmed, with an exception.**
- `BOTS/runtime/lib/routine.ts:22-25`, `isolation.ts:490-522`.
- The new branch applies to `isolation: worktree`. A shared-checkout continuation does see earlier commits.
- `until_check` runs in the operator's checkout, not the bot's tree (`runner.ts:3458`), so it cannot see unmerged work.

**13. Confirmed as absence.**
- Both cited summaries say the manual run is not done.
- I also searched `~/.local/state/system-skilled-bots` for `/deep:` and `/speckit:` and for run-record JSON. No hits.

## Carrier table

| Row | Verdict | Correction |
|---|---|---|
| Ticket to pull request | Partly wrong | Park-and-resume in one kept tree is sound (`runner.ts`, `reopenBotWorktree` branch), and each resume gets a new hour. The named kinds do not work today. |
| CI and bug fixer | Partly wrong | Continuations do start from HEAD. No kind is named, and the commit problem applies in full. |
| Review and fix rotation | Refuted as written | "Seatbelt-wrapped kind" fails for all three. "Codex cannot commit" holds only for `workspace-write`; full access is honored. Reviewing and fixing in one run also needs a separate reviewer (section c). |
| Upkeep | Confirmed for the trigger | Any upkeep that commits has the same executor problem. Report-only work fits read-only or codex `workspace-write`. |

"Chain: no payload, stalls after an answer" is confirmed (`BOTS/runtime/lib/request-drain.ts:590-596`, `:639`, `:868-873`).

## (a) The one-hour cap

**No local executor kind gets around it.** The bound becomes the child's kill timer (`dispatch.ts:1411`, `executor-audit.ts:1977`), and the schema cap applies to every kind.

| Route | Effect |
|---|---|
| Remote sandbox (E2B, Daytona) | Same `boundSeconds` (`BOTS/runtime/lib/sandbox.ts:631`) |
| Resume after an answer | New run, new hour, same tree |
| Routine `continue` | Up to 10 further runs, each with an hour, but a fresh tree under worktree isolation, and only after a *completed* run |
| `retry_timeout: true` | Starts the work over; it does not continue (`request-drain.ts:226-230`, `:289`) |
| Delegated (`claude-cloud`, `codex-cloud`) | **The real exception.** Bounded by `maxDurationMinutes`, default 120, no maximum (`runner.ts:2839`, `BOTS/runtime/lib/delegate.ts:856`). Needs `delegate.enabled`. The bots pull request step stays `pending` (`runner.ts:3360-3372`). |
| Detached process | On macOS a `setsid` child is out of the cleanup's reach (`runner.ts:926-936`). A leak, not a supported route. |

Design consequence: split work at human gates, or keep durable state in files.

## (b) Can a live claude-code bot commit in a linked worktree?

**Not with the current configuration.** A live commit attempt has never been recorded, so this rests on code and the repo's own statements.

1. **Without `seatbelt: required`,** the write run is refused before dispatch (`posture.vitest.ts:35`). This repo has no `bots/config.json`.
2. **argv** carries `--permission-mode acceptEdits` and `--disallowedTools AskUserQuestion`, and no `--allowedTools` (`fanout-run.cjs:4622-4639`).
3. **Print mode refuses calls that need approval, yet exits 0.** `fanout-run.cjs:2790-2801` says this mode "cannot run Bash non-interactively". In the spike, Claude's approval check refused a literal shell command (`SPIKE/decision-record.md:113`).
4. **Allow rules:** `.claude/settings.json:4` is `"allow": []`, as is the user-level file. The untracked `settings.local.json` has no git rule. `defaultMode: "auto"` (`:13`) should be overridden by the argv flag (inferred).
5. **Hooks:** a search for `permissionDecision` in `.skilled` and `.claude/hooks` found only denies. I did not inspect the user-level Superset hooks.
6. **Seatbelt is not the git blocker.** It opens the worktree and common git folders (`seatbelt.ts`, `gitConfinement`), and a stub commit landed. But claude's shell tool needs `/private/tmp/claude-<uid>` (`SPIKE/decision-record.md:95`), which is not among the roots at `dispatch.ts:1375` unless `TMPDIR` covers it.
7. **`bypassPermissions` is unreachable** for a local claude bot, because `danger-full-access` is refused or capped.

**Smallest likely fix (untested):** allow rules for the needed Bash commands, plus that temp folder as a writable root. A cleaner alternative is for the runner to commit after the run. Prove either with one live run. A refused commit still exits 0, so check for the commit, not the exit code.

## (c) A review the builder did not steer

**A fresh context is possible in one run. A review the builder cannot influence is not guaranteed there; that needs a second bot.**

- **Task or Agent under claude-code:** not denied by argv. `/deep:review` defaults to `native`, which dispatches a separate `deep-review` agent (`CMD/deep/assets/deep-review.yaml:1878`), and `/speckit:implement` dispatches `@review`. The context is fresh, but the builder writes the prompt and receives the verdict. The reviewer probably also inherits the Bash refusal (inferred). `task-dispatch-guard.cjs` and `fable-subagent-guard.mjs` can deny some dispatches.
- **Recursion guard:** blocks the same kind, and any dispatch from a fan-out lineage (`executor-audit.ts:1080-1098`). Cross-kind is allowed.
- **cli-opencode or cli-pi children:**
  - From a claude bot they need Bash, which is refused, and they inherit the seatbelt that stops them starting.
  - From a full-access codex bot they are plausible but untested.
  - A bot body naming a deep command cannot pass `--executor=` for another kind (`posture.ts:52-63`). `--verifier-executor=` does not match that pattern, so a cross-kind verifier is open.
  - The opencode branch also requires a clean primary worktree (`deep-review.yaml:1923`).
- **Second bot:** the strongest separation, with its own prompt, session and posture. A read-only reviewer is honored on every CLI kind (`posture.vitest.ts:31-39`). The builder cannot start it (`bots.cjs:5669-5672`), so trigger it from the pull request, an event or a cron. A chain carries neither the branch nor a payload.

## Important things the findings missed

1. **opencode and pi do not start under the seatbelt:** `SPIKE/implementation-summary.md:168`.
2. **Full access is codex-only:** `posture.ts:77-82`.
3. **A refused tool call can look like success:** `fanout-run.cjs:2790-2791`.
4. **Codex full access removes the OS boundary,** which matters for a bot reading ticket text. The code offers no middle setting for codex: no `writable_roots` or `network_access` in the fan-out builder or bots lib (searched both).
5. **The seatbelt confines writes only.** Reads, the Keychain and network stay open: `SPIKE/implementation-summary.md:169`.
6. **Prompts are capped at 32,000 characters,** or refused as `prompt-over-budget`: `dispatch.ts:557`. Long tickets need a file.
7. **A timed-out queued run is quarantined,** not retried, by default: `request-drain.ts:289`.
8. **An answered item blocks the bot's other scheduled and queued runs** until its resume runs: `runner.ts:2149-2164`. One waiting ticket can hold up a ticket bot.

## Still UNKNOWN

- Whether claude commits once allow rules and the temp root are added.
- Whether codex `workspace-write` refuses the commit on this machine (reported, not re-tested).
- Whether any full speckit or deep workflow finishes in an hour.

One live scratch run per candidate executor would settle the first two.
