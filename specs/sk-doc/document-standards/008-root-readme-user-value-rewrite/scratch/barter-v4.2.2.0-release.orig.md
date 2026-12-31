The spec folder question is now off by default on ordinary turns.

- An ordinary turn never stops to ask which spec folder the work belongs to.
- Every spec-kit command still asks for its folder in its own setup, so `/speckit:plan`, `/speckit:implement`, `/speckit:complete`, `/deep:research` and `/deep:review` work as before.
- To have the question on every turn again, run `/doctor:env SYSTEM_SPEC_GATE_COMMAND_ONLY` and set it to `0`.

A new `/deep:loop` command builds and runs bounded, verified loops.

- Each loop is built on demand inside the packet that owns the work.
- It takes one of three shapes: a list, a rotation or a graph.
- An item counts as verified only when its verify command exits 0.
- A fan-out worker that meets a provider limit now waits instead of stopping.

Claude Code sessions can hand off again.

- The handover `prepare` step no longer stops on git's daemon.
- Skilled now starts handover on for OpenCode and Pi, with a 0.70 threshold.
- This repository keeps it off for both in `.skilled/hooks/hook-flags.env`.

The spec gate asks far less often and binds only a folder you chose.

- Only its hook asks, and a worktree remembers its packet.
- A quoted path, an agent report or an unrelated question no longer binds it.

Devin, Cursor and `DeepSeek Harness` no longer work with Skilled.

- Their runtime folders, `cli-*` modes, hooks, doctor checks and CI steps are deleted.
- Five CLIs remain: `cli-opencode`, `cli-claude-code`, `cli-codex`, `cli-pi` and `cli-mistral-vibe`.

The CLI hub is now `system-cli-orchestration`, and the cli-classifier skill is gone.

- Callers that name the old hub id or path must switch to the new one.
- The `cli-classifier` skill and its `cli-jev` route are deleted.

Retired model ids no longer resolve.

- OpenScale, llmgateway and GLM 5.3 ids are gone.
- Unpinned `cli-opencode` and `cli-pi` dispatches run `opencode-go/deepseek-v4.1-flash`.
- The Vibe roster keeps only the `deepseek-flash` alias.

Style queries now read one set of flat files.

- The SQLite database is gone.
- Some default queries now show different top cards.
- The library holds 1,341 styles, all in Refero's current format.

The Obsidian mode is retired, and two Code Mode manuals go with it.

- `mcp-tooling` runs five modes, and `.utcp_config.json` ships 14 manuals.

> [!IMPORTANT]
> Eleven changes can break an existing setup. Read these before you update.
>
> 1. Devin, Cursor and `DeepSeek Harness` no longer run Skilled, and their settings are gone. [Three runtimes leave](#c-three-runtimes-leave)
> 2. The hub id and its paths changed, so callers must use the new name. [The CLI hub takes the system name](#c-the-cli-hub-takes-the-system-name)
> 3. The `cli-classifier` skill and its `cli-jev` route are gone. [The cli-classifier skill is removed](#c-the-cli-classifier-skill-is-removed)
> 4. Vibe dispatches that name GLM Flash or `deepseek-flash-1214` now fail closed. [Vibe keeps two roster aliases](#c-vibe-keeps-two-roster-aliases)
> 5. OpenScale, llmgateway and GLM 5.3 model ids no longer resolve, and the slot script is gone. [Retired model ids stop resolving](#c-retired-model-ids-stop-resolving)
> 6. Obsidian vault prompts no longer reach a mode, and two manuals stop shipping. [Obsidian mode leaves](#c-obsidian-mode-leaves)
> 7. A stub executor that writes state rows straight to the log now fails its lane. [A row needs its lane's frame](#c-a-row-needs-its-lanes-frame)
> 8. Scripts that pass the removed database options no longer reach a database. [Database switches are removed](#c-database-switches-are-removed)
> 9. Prompts tuned to the BM25 order can return different top cards. [Top cards can rank differently](#c-top-cards-can-rank-differently)
> 10. Code that imports `rank-fts.mjs` fails to load. [The ranker module is renamed](#c-the-ranker-module-is-renamed)
> 11. Paths under `styles/library/bundles/` or `styles/library/manifests/` no longer exist. [The library folder is flat](#c-the-library-folder-is-flat)

&nbsp;

## Why This Release

The spec folder question interrupted ordinary turns that never needed a spec folder.

Bounded loops of work had no command of their own, and one provider limit could end a whole run. A Claude Code session could not hand off while git's daemon ran. The spec gate could bind a folder nobody chose. Skilled also carried three CLI integrations it no longer supports and a style database it never needed. The retired classifier still had hooks, guards and routes pointing at it.

- No command could build a loop, run it and stop it.
- One provider limit ended a whole fan-out run, and a second account sat unused.
- A direct `opencode` or `pi` call stayed on a spent account.
- The handover check read git's daemon as running work.
- OpenCode and Pi kept handover off.
- The spec gate asked on nearly every turn on some providers.
- It could bind a folder nobody chose.
- Three runtimes carried their own hooks, readers and mirrors.
- The CLI hub did not use the `system-*` naming.
- The retired classifier still had hooks and routes.
- OpenScale, llmgateway and GLM 5.3 routes stayed wired across every CLI.
- Vibe named a row Mistral does not serve.
- Every style reader, test run and fixture carried database code it never needed.
- A hub routed a mode whose manual no longer shipped.

&nbsp;

## What's New at a Glance

| Change | What It Means | Section |
|---|---|---|
| [The spec folder question is off by default](#c-command-only-mode-leaves-the-question-to-commands) | Ordinary turns never ask, and every spec-kit command still asks in its setup. `/doctor:env` turns the question back on. | Spec Gate |
| [The hook is the only asker](#c-the-hook-is-the-only-asker) | The agent asks only when the hook says so. A worktree remembers its packet. | Spec Gate |
| [Only a chosen folder binds](#c-only-a-chosen-folder-binds) | A quoted path or an unrelated question no longer binds the gate. | Spec Gate |
| [Worktree sessions record and detect their packet](#c-worktree-sessions-record-and-detect-their-packet) | Stop records worktree answers. No-dialog runtimes auto-bind. | Spec Gate |
| [Windows paths bind and classify](#c-windows-paths-bind-and-classify) | Containment and typed spec paths accept backslashes. | Spec Gate |
| [A new command runs bounded loops](#c-a-new-command-runs-bounded-loops) | `/deep:loop` shows ready items and the current stop state. | Dynamic Deep Loops |
| [Goal lint reads the loop cap](#c-goal-lint-reads-the-loop-cap) | A goal's `Loop:` row needs a round cap and a no-progress exit. | Dynamic Deep Loops |
| [Fan-out workers recover from limits](#c-fan-out-workers-recover-from-limits) | A 429 is retried on a ladder, and a spent account moves to a second pool. | Dynamic Deep Loops |
| [Calls move to the next account](#c-calls-move-to-the-next-account) | A spent OpenCode Go account is skipped by every `opencode`, `pi` and fan-out call until it resets. | Dynamic Deep Loops |
| [Vibe runs move to a second account](#c-vibe-runs-move-to-a-second-account) | A spent Vibe account hands the run to a second signed-in account. | Dynamic Deep Loops |
| [Every run lives in a phase child](#c-every-run-lives-in-a-phase-child) | A plain packet is refused. Each run gets its own phase child. | Dynamic Deep Loops |
| [A row needs its lane's frame](#c-a-row-needs-its-lanes-frame) | A state row written straight to the log now fails its lane. | Dynamic Deep Loops |
| [Research drops its cost cap](#c-research-drops-its-cost-cap) | `maxCostUsd`, `maxCostReached` and the ledger leave the loop. | Cost Tracking |
| [Old cost artifacts stay readable](#c-old-cost-artifacts-stay-readable) | An old config key, summary or run row still reads without error. | Cost Tracking |
| [Handovers start again in Claude Code](#c-handovers-start-again-in-claude-code) | The prepare step skips git's file-monitor daemon shell. | Session Handover |
| [OpenCode and Pi handover stays off here](#c-opencode-and-pi-hand-over-by-default) | Skilled starts it on for both, and this repository keeps it off. The threshold is 0.70 and the ceiling 500000 tokens. | Session Handover |
| [A loop keeps its first message](#c-a-loop-keeps-its-first-message) | A claim prints the operator's first message as history, and every hop carries it. | Session Handover |
| [A phase map must match its children](#c-a-phase-map-must-match-its-children) | `PHASE_MAP_STATUS_DRIFT` warns when a map row disagrees with its child. | Spec Validation |
| [A verified row names its commit](#c-a-verified-row-names-its-commit) | `EVIDENCE_STATE_FINGERPRINT` warns when a watched path moved past it. | Spec Validation |
| [Parallel tasks wait for shared files](#c-parallel-tasks-wait-for-shared-files) | `/speckit:implement` runs tasks that claim one file one at a time. | Spec Validation |
| [A repeated failure gets one advisory](#c-a-repeated-failure-gets-one-advisory) | The third failure in a row from one tool adds one note for the agent. | Runtime Hooks |
| [Prompts reach the skill that owns them](#c-prompts-reach-the-skill-that-owns-them) | Spec gate and doctor questions, review rounds and labelled Mobbin prompts go to their owning skill. | Skill Advisor |
| [Prompt work routes to sk-prompt](#c-prompt-work-routes-to-sk-prompt) | A request that opens by asking to improve a prompt routes to prompt work, even for an executor prompt. | Skill Advisor |
| [Plain words change environment settings](#c-plain-words-change-environment-settings) | A plain-language change-setting request now reaches `system-skilled-doctor` and surfaces `/doctor:env`. | Environment Settings |
| [Three runtimes leave](#c-three-runtimes-leave) | Their folders stop existing, and five CLIs remain. | Runtimes And CLI Bridges |
| [Their hooks and readers are gone](#c-their-hooks-and-readers-are-gone) | 149 hook files and the three session readers are deleted. | Runtimes And CLI Bridges |
| [Doctor and CI stop checking them](#c-doctor-and-ci-stop-checking-them) | The mirror checks, workflows and issue template no longer name them. | Runtimes And CLI Bridges |
| [The CLI hub takes the system name](#c-the-cli-hub-takes-the-system-name) | Callers that name the old hub id or path must switch to the new one. | CLI Hub |
| [The cli-classifier skill is removed](#c-the-cli-classifier-skill-is-removed) | The skill and its `cli-jev` route are deleted. | CLI Dispatch |
| [Vibe keeps two roster aliases](#c-vibe-keeps-two-roster-aliases) | The Vibe roster holds `deepseek-flash` and `mistral-5-flash`. | CLI Dispatch |
| [Retired model ids stop resolving](#c-retired-model-ids-stop-resolving) | OpenScale, llmgateway and GLM 5.3 leave every roster, and Pi and OpenCode default to OpenCode Go. | CLI Dispatch |
| [Muse Ember 1.1 joins both rosters](#c-muse-ember-11-joins-both-rosters) | `opencode-go/muse-ember-1.1` takes every effort level up to `max`. | CLI Dispatch |
| [GPT-6.3 Astra and GPT-6.2 Sol join](#c-gpt-63-astra-and-gpt-62-sol-join) | Three rosters gain the newest OpenAI models, and Astra now carries a price. | CLI Dispatch |
| [Natural executor names authorize Pi dispatch](#c-natural-executor-names-authorize-pi-dispatch) | "use cli claude code" now passes the Pi dispatch gate. | CLI Dispatch |
| [Codex runs use code mode only](#c-codex-runs-use-code-mode-only) | ChatGPT connectors stay off in the repo and headless runs can call code mode. | CLI Dispatch |
| [Obsidian mode leaves](#c-obsidian-mode-leaves) | The packet, its router signal and its mirror are deleted. | Obsidian Retirement |
| [Two manuals stop shipping](#c-two-manuals-stop-shipping) | `.utcp_config.json` ships 14, and the third-party example now searches Refero. | Obsidian Retirement |
| [Style lookups read one set of files](#c-style-lookups-read-one-set-of-files) | Queries and hydration no longer touch a database. | Style Library |
| [Top cards can rank differently](#c-top-cards-can-rank-differently) | Default ranking moved from BM25 to weighted term counts. | Style Library |
| [The library holds 1,341 styles](#c-the-library-holds-1341-styles) | 51 new Refero styles are captured and ranked. | Style Library |
| [The library folder is flat](#c-the-library-folder-is-flat) | Styles and manifests sit directly in `styles/library/`. | Style Library |
| [Database switches are removed](#c-database-switches-are-removed) | The old flags and environment setting no longer change the answer. | Style Library |
| [The ranker module is renamed](#c-the-ranker-module-is-renamed) | Code that imports `rank-fts.mjs` must switch to `rank-lexical.mjs`. | Style Library |
| [Signed-in browsing opens no window](#c-signed-in-browsing-opens-no-window) | A shared script starts a signed-in headless browser on port 9333. | Browser Use |
| [Code Mode ships Peekaboo and the headless manual](#c-code-mode-ships-peekaboo-and-the-headless-manual) | The provider config gains both manuals, and `/doctor:mcp` checks Peekaboo. | Browser Use |
| [Swift files get the comment check](#c-swift-files-get-the-comment-check) | The comment checker reads `.swift` files instead of skipping them. | Code Quality |
| [Three DeepSeek V4.1 Flash legs](#c-three-deepseek-v41-flash-legs) | The benchmark runs OpenCode Go, Mistral Vibe and Pi routes. | Behavior Benchmark |

&nbsp;

## Spec Gate

The spec gate asks far less often. It binds only a folder you chose. It acts the same in a worktree and on every runtime. Windows paths work too.

#### The Hook Is the Only Asker <a id="c-the-hook-is-the-only-asker"></a>

- The agent asks only on a `SPEC FOLDER QUESTION` notice or a denied write, or in command-only mode in a spec-kit command's setup.
- `AGENTS.md` no longer tells the model to run Gate 3 before every tool call.
- A packet chosen in a numbered worktree is remembered for later sessions there.
- One packet changed on the branch binds with a one-line notice.
- An edit to one existing file of 10 lines or fewer passes as a logged skip.

&nbsp;

#### Command-Only Mode Leaves the Question to Commands <a id="c-command-only-mode-leaves-the-question-to-commands"></a>

- `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` turns the mode on. This repository ships it on in `.skilled/hooks/hook-flags.env`.
- Run `/doctor:env SYSTEM_SPEC_GATE_COMMAND_ONLY` and set it to `0` to have the question on every turn again.
- An ordinary turn is never asked and never denied.
- Each spec-kit command asks for and binds its own folder in its setup.
- With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`.
- Set it in the environment or in `.skilled/hooks/hook-flags.env`, and the environment wins.
- The `system-spec-kit` v2.19.0.0 entry records the switch.

&nbsp;

#### Only Answer-Shaped Replies Bind <a id="c-only-answer-shaped-replies-bind"></a>

- The agent asks again when new work starts mid-session.
- A question-tool answer binds when it has the menu's shape.
- Recommended labels and menu echoes count as answers.
- A typed rebind must look like an answer. A path cited in passing never moves a session.

&nbsp;

#### Agent Reports Stay Out of the Gate <a id="c-agent-reports-stay-out-of-the-gate"></a>

- Claude's `<task-notification>` blocks are dropped before the gate reads a turn.
- A turn that holds only a report leaves the gate untouched.
- A first turn binds only one existing folder named alone. A report that quotes several keeps the question.

&nbsp;

#### Stop Records Answers Only in the Bound Packet <a id="c-stop-records-answers-only-in-the-bound-packet"></a>

- Stop files a session's queued answers only in the packet the gate bound.
- Paths are compared as real paths. A project reached through a symlink still matches.

&nbsp;

#### Only a Chosen Folder Binds <a id="c-only-a-chosen-folder-binds"></a>

- A first prompt binds a quoted spec path only after a placement cue, such as `use <path>`.
- A pasted report that quotes one packet keeps the question open.
- A question-tool answer binds only when its question asks where work goes.
- An answer to "Which spec folder should I validate?" no longer moves the session.

&nbsp;

#### Worktree Sessions Record and Detect Their Packet <a id="c-worktree-sessions-record-and-detect-their-packet"></a>

- Stop now reads the session's own checkout.
- An answer given in a linked worktree is recorded into the packet bound there.
- OpenCode, Vibe and headless Pi auto-bind the one packet a worktree changed.
- Detection runs once per open gate. Git does not run on every write.

&nbsp;

#### Adapters Name Their Report Wrappers <a id="c-adapters-name-their-report-wrappers"></a>

- Each classify adapter passes the report wrappers its runtime uses.
- The Claude adapter passes `task-notification`. Claude reports still never move the gate.
- The shared core names no wrapper.

&nbsp;

#### Windows Paths Bind and Classify <a id="c-windows-paths-bind-and-classify"></a>

- Containment checks use the path API instead of `/` prefixes.
- Exempt paths and packet detection read separators the same way on every host.
- A typed path such as `specs\track\001-x` binds like its forward-slash form.
- The fixes ship in `system-spec-kit` 2.18.0.1.

&nbsp;

## Dynamic Deep Loops

The deep-loop hub adds `loop` beside research and review. Build the plan in the owning packet. Record proof for each item. The runner reports ready work and the current stop state. Its fan-out runtime now recovers a throttled worker and admits a lane only with its own ledger.

#### A New Command Runs Bounded Loops <a id="c-a-new-command-runs-bounded-loops"></a>

- `/deep:loop` drafts a loop and runs `loop.cjs check`. `next` returns ready items. The orchestrator verifies each item and records its result.
- The loop lives in the packet that owns the work, as a `Loop:` row, a `loop.md` item table and a `loop-state.jsonl` log.
- Lists and graphs run each item once. `next` offers work after dependencies verify. It returns all ready items if none mutate. Otherwise, it returns only the first ready mutating item in table order. Rotations repeat selected items across areas.
- Each item has a verify command that must exit nonzero when its evidence bar is unmet.
- `LOOP_VERIFY_TIMEOUT_MS` raises the verify timeout up to 30 minutes. The default stays 120 seconds.
- Only rotations stop as `capped` or `no_progress`. Lists and graphs stop as `done` when every item is verified. A failed latest record stops any shape as `blocked`.
- `loop.md` opens with a frontmatter block, so strict spec validation accepts the packet.
- `/deep:loop:confirm` shows one setup prompt. `/deep:loop:auto` asks only for a missing situation.
- The hub is now at 2.3.0.3 and the loop mode has its own changelog.
- `system-spec-kit` documents the loop files in its folder structure reference and is now at 2.18.0.1.

#### Goal Lint Reads the Loop Cap <a id="c-goal-lint-reads-the-loop-cap"></a>

- A `Loop:` row names the shape, a round cap and a no-progress exit.
- Write the cap after a `Cap:` or `Round cap:` key. The first key decides.
- The runner and the goal lint read the cap with the same grammar.
- The `sk-create-goal` mode that owns the lint is now at 1.4.8.0.

#### The Advisor Offers /deep:loop <a id="c-the-advisor-offers-deep-loop"></a>

- `bounded loop`, `deep loop mode` and `/deep:loop` name the loop mode.
- Verification phrases also route, such as `deep loop with a verification command`.
- `research loop` and `review loop` still offer `/deep:research` and `/deep:review`.
- Unqualified `deep loop`, `create a loop` and `clear stop condition` name no mode.
- The advisor is now at 2.1.5.0.

#### Fan-Out Workers Recover From Limits <a id="c-fan-out-workers-recover-from-limits"></a>

- `detectQuotaExhaustion` returns a `kind` beside its cause.
- Exhaustion wording is read before any 429. Output that says both stays `quota`.
- A `rate_limit` is retried. A `quota` stays terminal.
- A throttled lineage backs off for 1, 5 then 15 minutes.
- One lineage takes three recoveries an hour at most. A failure names the cap.
- A known reset is waited out. A reset past six hours fails the lineage.
- Only a `quota` failure moves accounts. The move keeps the model and the new login only.
- A waiting lineage holds no pool slot. Each recovery writes a `retry_scheduled` event.

#### Quota Pools Load From One File <a id="c-quota-pools-load-from-one-file"></a>

- A config with no `quotaPools` key reads `$HOME/.local/share/opencode-pools/quota-pools.json`.
- `DEEP_LOOP_QUOTA_POOLS_FILE` names another file. An empty value turns the file off.
- A config's own list wins. An empty list turns pools off.
- OpenCode 2 keeps a login in the `opencode.db` credential table. Older clients used `auth.json`.
- Either store counts. The database is opened read only.
- A data home with no login refuses at start and prints the login command.
- Pools cover `cli-opencode` lineages, and `cli-pi` lineages whose data home holds a pi key.
- A duplicate id, a bad fallback or a missing login refuses the run.

#### Calls Move to the Next Account <a id="c-calls-move-to-the-next-account"></a>

- `quota-failover-run.cjs` wraps one `opencode` or `pi` call with its usual arguments.
- It runs the call on the first account in the pools file with quota left.
- A usage-limit reply marks the account and retries on the next one.
- Marks live in `$HOME/.local/share/opencode-pools/exhausted.json`, shared by every caller.
- A mark holds until the stated reset, a printed `resets in` time or six hours.
- A fan-out lineage starts past a marked account and never reroutes onto one.
- Each `quota` failure writes a `quota_account_exhausted` row.
- An OpenCode attempt runs `--standalone`.
- A pool with its own data home drops `OPENCODE_API_KEY`. One without sets it from its own key variable.
- Pi ignores `OPENCODE_API_KEY`, so a pi account reads `<data home>/pi-agent/auth.json`.
- A non-limit failure is not retried. A model no pool declares runs unchanged.

#### Vibe Runs Move to a Second Account <a id="c-vibe-runs-move-to-a-second-account"></a>

- A pool can name a `vibeHome`, a Vibe home you signed in to once.
- A usage limit or a 402 budget reply moves the run to the next pool's account.
- Each attempt runs on a copy of that sign-in and writes a refreshed one back.
- `quota-failover-run.cjs` gains a `vibe` executor. The cli-mistral-vibe docs carry the setup guide.

#### Every Run Lives in a Phase Child <a id="c-every-run-lives-in-a-phase-child"></a>

> [!WARNING]
> A deep-loop command now refuses a plain packet. Answer setup with a phase parent, or resume a folder that already holds this mode's run.

- `/deep:research`, `/deep:review` and `/deep:loop` place each run in a child of a phase parent.
- The first workflow step refuses any other folder.
- A folder that already holds this mode's run state resumes in place.
- Completion scaffolds up to four follow-up phases beside the run.

#### A Row Needs Its Lane's Frame <a id="c-a-row-needs-its-lanes-frame"></a>

> [!WARNING]
> A stub executor that writes state rows straight to the log now fails its lane. Write one frame per iteration row, scoped to the lane's session.

- A row naming a `sessionId` or `runId` must name this lane's session.
- Every iteration row needs an iteration event from that session.
- The event must pass its mode's ledger schema field rules.
- The lane fails with `record_admission_failed`. The message names the first bad row.
- The failure is final, so a retry reads the same rows.
- A lineage missing from the runner summary reads as `unreported`, which vouches for nothing.
- A delta finding row with no string id is rejected at merge. It writes a `delta_finding_rejected` warning.
- These rules ship in `system-deep-loop` v2.3.4.0.

&nbsp;

## Cost Tracking

The deep-loop research run carried a dollar cap. Fan-out, dispatch and the run index also carried provider cost fields. Both left the hub and its commands.

#### Research Drops Its Cost Cap <a id="c-research-drops-its-cost-cap"></a>

- `deep-research-config.json` no longer carries `maxCostUsd`.
- `run-cost-budget.ts` and `cost-budget.cjs` are deleted.
- Three workflow steps are gone from `deep-research.yaml`.
- `maxCostReached` left the shared stop taxonomy and both workflow stop lists.
- No run creates a `cost-budget-ledger/` folder.
- The capped-run cost stop scenario is deleted. The playbook now lists 77 scenarios and 16 in convergence.
- The research docs, catalog and compiled contracts no longer name a cap or ledger.

#### Provider Cost Fields Leave Every Run <a id="c-provider-cost-fields-leave-every-run"></a>

- `orchestration-summary.json` no longer carries `provider_cost_usd`.
- A Claude single-executor dispatch writes no `iteration-NNN.cost.json` sidecar.
- `fanout-salvage.cjs` drops its three cost readers and their exports.
- `run-index.cjs` accepts no `--cost-usd` flag and stores no `cost_usd`.
- `executor-config.ts` drops `ExecutorCostSource` and `costSource`.
- `bench-fanout-overhead.cjs` reports no provider cost.
- `loop.cjs` drops `cost_usd` from its finished run-index row.
- The state-log digest index and retry lineage stay unchanged.
- The fan-out cost-unit budgets remain. They count work units, not dollars.

#### Old Cost Artifacts Stay Readable <a id="c-old-cost-artifacts-stay-readable"></a>

- An old research config that still sets `maxCostUsd` runs uncapped. The key is ignored.
- An old run-index row that carries `cost_usd` still folds without error.
- An old summary that carries `provider_cost_usd` is read. The field is ignored.
- An old `cost-budget-ledger/` or `iteration-NNN.cost.json` stays on disk unread.

The cost removal has its own entries. They are `deep-research` v1.16.1.0, `deep-review` v1.13.1.0, `deep-loop-runtime` v1.10.1.0, `deep-loop` v1.0.1.0 and `system-deep-loop` v2.3.2.0.

&nbsp;

## Session Handover

The handover `prepare` step checks for live shell children before it hands off a session. Claude Code's git daemon no longer counts as one. Handover is now on by default for OpenCode and Pi too. A loop also keeps the first message its operator sent, across every hop.

#### Handovers Start Again in Claude Code <a id="c-handovers-start-again-in-claude-code"></a>

- Claude Code keeps git's file-monitor daemon running in a shell.
- Before, `prepare` stopped with `Claude still has a live shell child (sh, pid ...)`.
- The check now skips a shell that runs `git fsmonitor--daemon`.
- Every other live shell still stops a handover.

#### OpenCode And Pi Handover Stays Off Here <a id="c-opencode-and-pi-hand-over-by-default"></a>

- Skilled now starts handover on for OpenCode and Pi, as it does for Claude Code.
- This repository keeps it off for both with `SYSTEM_SESSION_HANDOVER_OPENCODE_ENABLED=0` and `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0`.
- Run `/doctor:env` on either switch to turn it on.
- The default nudge threshold is `0.70`, down from `0.80`.
- `SESSION_HANDOVER_MAX_TOKENS` caps the measured window at `500000` tokens by default.
- Unset, invalid or non-positive values use the `500000` default.
- A larger positive value raises the ceiling.
- A 1M-window model now nudges at 350,000 tokens.

#### A Loop Keeps Its First Message <a id="c-a-loop-keeps-its-first-message"></a>

- The first `prepare` in a loop stores the operator's first message on the handover note.
- Every later hop copies it from the note its session claimed, including a loop started from a claim command.
- `claim` prints it inside a fenced block, under a line that marks it as history.
- The block opens with `<<< OPERATOR HOP-0 HISTORY <token> >>>`, and each print draws a new token.
- The text is cut at 2,000 characters, so a long opening prompt stays bounded.
- A session whose transcript cannot be read stores nothing, and the handover runs as before.

&nbsp;

## Spec Validation

Two new rules compare a packet with itself. A phase parent's map can disagree with its children. A verified row can sit on a commit the work has moved past. A separate check runs tasks that share a file one at a time.

#### A Phase Map Must Match Its Children <a id="c-a-phase-map-must-match-its-children"></a>

- `PHASE_MAP_STATUS_DRIFT` runs the phase-map sync in dry-run mode and reads each child's own status.
- It reports a row only when the map cell and the child's status fall in different buckets.
- It warns by default, because 89 of 312 phase parents already drift.
- `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true` makes a `--strict` run fail.
- A stale or broken sync build warns instead of passing clean.
- `/speckit:complete` now repairs a phase parent's map when the finished folder is a child.

#### A Verified Row Names Its Commit <a id="c-a-verified-row-names-its-commit"></a>

- A packet declares a Watch Set in `spec.md`.
- A completed task or a `Met` row records `[VERIFIED_AT:<sha>]` and an optional 12-character digest.
- `EVIDENCE_STATE_FINGERPRINT` warns when git shows a watched path changed after that commit.
- It also warns when the row text no longer matches its digest.
- It is warn-only and on by default. `SPECKIT_EVIDENCE_STATE_FINGERPRINT=0` turns it off.
- The rule reads the last marker on a line. A row that quotes the convention no longer warns.
- A fresh packet prints one summary line instead of one digest line per row.
- `--digests` lists a copy-ready digest for each fresh row.

#### Parallel Tasks Wait for Shared Files <a id="c-parallel-tasks-wait-for-shared-files"></a>

- `/speckit:implement` runs `parallel-task-overlap.mjs` on `tasks.md` before it fans `[P]` tasks out.
- Tasks whose claimed files overlap form one group.
- Every grouped task runs alone, in ascending id order, whatever its severity.
- A `[P]` task with no readable `touched-files` list stays parallel and is counted as unchecked.
- The guard's output lists every shared group, never a cut-down list.

The two rules and the parallel-task check ship in `system-spec-kit` v2.19.1.0.

&nbsp;

## Runtime Hooks

Runtime hooks drop the classifier screen. Generated settings follow. A repeated tool failure also gets one advisory.

#### The Injection Screen Leaves Every Runtime <a id="c-the-injection-screen-leaves-every-runtime"></a>

- The hook registry no longer lists the screen.
- The Claude Code settings are regenerated without it.
- The Vibe hook is removed.
- The Pi extension and the OpenCode plugin are removed.

<details>
<summary><b>Smaller fixes</b></summary>

- The env templates drop the Jev switches.

</details>

#### A Repeated Failure Gets One Advisory <a id="c-a-repeated-failure-gets-one-advisory"></a>

- The third failure in a row from one tool sends one advisory into the agent's context.
- The advisory asks the agent to stop local retries and escalate, if the attempts share one symptom.
- The advisory reads `[retry-loop-stall] The <tool> tool has failed 3 times in a row in this session.`
- A success from that tool clears its count, so a later streak can advise again.
- Claude Code, OpenCode, Pi and Vibe send it. Codex has no adapter, because its payload reads the same for a failed call and a successful one.
- A fresh clone now ships the OpenCode `retry-loop-stall.js` and `native-mcp-advisory.js` plugins.
- `SYSTEM_RETRY_LOOP_STALL_DISABLED=1` silences it, and so does the master `SYSTEM_HOOKS_DISABLED=1`.

&nbsp;

## Skill Advisor

The rename touched the advisor graph.

#### The Advisor Keeps the Hub's Routes <a id="c-the-advisor-keeps-the-hubs-routes"></a>

- Two graph edges now carry higher weights.
- The renamed hub keeps the routes it had before.
- A dispatch request still routes to `cli-opencode`.
- New intent signals send an `external cli` request to the hub instead of `mcp-code-mode`.
- A request to change advisor routing now goes to `system-skilled-advisor`.
- The top match is unchanged in every probe.

#### A Closing List Verb Still Routes <a id="c-a-closing-list-verb-still-routes"></a>

- A prompt can end with `list` or `show`.
- If it names a skill's own multi-word signal, it now routes like the same request with the verb first.
- Before, it abstained at confidence 0.25.
- Routing accuracy holds at 161/196, 49/63 and 21/24.

#### A Three-Word Signal Lifts the Read-Only Floor <a id="c-a-three-word-signal-lifts-the-read-only-floor"></a>

- A list or show prompt now reaches any skill whose own intent signal has three or more words.
- The signal must match at phrase boundaries.
- A longer word no longer carries the phrase.
- A two-word signal still needs the skill id noun.
- A read-only command bridge still answers first.
- The route-gate suite pins the rule with a generic fixture.
- The advisor is now at 2.1.5.0.

#### Prompts Reach the Skill That Owns Them <a id="c-prompts-reach-the-skill-that-owns-them"></a>

- A spec gate question routes to `system-spec-kit`.
- A read-only question about the gate routes there too, such as `explain why the spec gate asked`.
- A doctor command question about the spec gate stays with `system-skilled-doctor`.
- The doctor command question lifts the doctor skill and keeps the spec gate lift and phrase boost off.
- The Vibe spec-gate manual test routes to `system-cli-orchestration`.
- A review with a spelled-out round count, such as `review the diff over three rounds`, ranks `system-deep-loop` first.
- Four doc-drift signals left `system-deep-loop`, so it stops claiming doctor prompts such as `runtime mirror drift`.
- A labelled Mobbin design prompt routes to `mcp-tooling`, since `macos screen automation` no longer pulls it away.

#### Prompt Work Routes To sk-prompt <a id="c-prompt-work-routes-to-sk-prompt"></a>

- A request that opens by asking to improve a prompt now routes to prompt work.
- This holds when that prompt is meant for a CLI executor.
- A request that opens by naming the executor stays a handoff to `system-cli-orchestration`.
- An improvement verb within three words before `prompt` counts.
- A leading `please` or question phrase counts, and a possessive target such as `Improve Codex's prompt` counts.
- The resolver returns no handoff, and a CLI hub that led drops below the next passing skill.
- The Python fallback mirrors the guard and the CLI-hub demotion.

&nbsp;

## Environment Settings

A plain-language request to change a setting Skilled owns now routes to `system-skilled-doctor`, and `/doctor:env` shows behind it. Requests such as `change a skill setting` and `change session handover threshold` reach the doctor skill.

#### Plain Words Change Environment Settings <a id="c-plain-words-change-environment-settings"></a>

- Setting-change phrasing accepts `change`, `update`, `set` and `modify` around the setting name.
- Articles such as `a`, `the` and `my` count, across the session handover threshold, skill settings and environment switches.
- A generic setting, config value or environment variable in your own code stays off the doctor skill.
- The doctor skill owns the setting change, and `/doctor:env` follows as a runnable line.
- Examples include `change a skill setting`, `set the environment switch` and `update the session handover threshold`.
- `/doctor:env <VARIABLE>` shows the setting and saves a confirmed preference.
- The advisor bridge and scorer projections carry the new phrases.
- The Python fallback matches the doctor ownership rule.
- `doctor-phrase-reach.cjs` prints `STATUS=OK phrases=313 bridges=36`.

&nbsp;

## Runtimes And CLI Bridges

Skilled used to host eight CLIs. It now hosts five. Devin, Cursor and `DeepSeek Harness` are gone from the repository.

Everything built to serve them is gone too. The five that remain keep their bridges and their routes.

#### Three Runtimes Leave <a id="c-three-runtimes-leave"></a>

> [!WARNING]
> A session in `.devin/`, `.cursor/` or `.dsh/` no longer gets Skilled. Move to one of the five CLIs that remain.

- The three runtime folders held 305 files.
- All 305 are deleted.
- `ls .devin` returns `No such file or directory`.
- Nothing is archived, so git history is the only copy.
- The 40 released entries under their changelog folders went with them.

#### Five CLI Bridges Remain <a id="c-five-cli-bridges-remain"></a>

- `cli-opencode`, `cli-claude-code`, `cli-codex`, `cli-pi` and `cli-mistral-vibe` remain.
- `mode-registry.json` lists exactly five modes.
- The three removed modes held 629 files.
- A request that names a removed CLI finds no route.
- Name one of the five instead.
- A deep-loop Pi fan-out with no model set now runs `opencode-go/deepseek-v4.1-flash`.

#### Their Hooks And Readers Are Gone <a id="c-their-hooks-and-readers-are-gone"></a>

- 149 hook files across 24 hook families are deleted.
- The `cursor`, `devin` and `dsh` session readers are gone.
- Their tests went with them.
- Devin's permission policy and post-compaction recovery hooks are gone.
- Cursor's spec-gate prebind hook is gone.
- So are `goal-cursor` and `goal-dsh`.
- The `sync-agents-dsh`, `sync-prompts-dsh` and `sync-skills-dsh` mirrors are gone.

#### Doctor And CI Stop Checking Them <a id="c-doctor-and-ci-stop-checking-them"></a>

- `doctor runtime-mirrors` no longer runs the `DeepSeek Harness` mirror checks.
- The hook wiring, agent roster and orphan sweeper checks drop them.
- Four workflows and the bug report template no longer name them.
- Two feature catalog pages are deleted, and so are the three Vibe skill links.

Five components carry their own entry. They are `system-cli-orchestration` v2.1.4.0, `system-deep-loop` v2.3.1.0, `sk-code` v3.12.11.0, `sk-git` v1.11.18.0 and `mcp-tooling` v1.10.3.0.

&nbsp;

## CLI Hub

The CLI hub now uses the `system-*` name. Its skill, changelog folder and spec track moved with it.

#### The CLI Hub Takes the System Name <a id="c-the-cli-hub-takes-the-system-name"></a>

> [!WARNING]
> Callers that name `cli-external-orchestration` must use `system-cli-orchestration` instead.

- The skill folder is now `.skilled/skills/system-cli-orchestration/`.
- The changelog folder is now `.skilled/changelog/system-cli-orchestration/`.
- The spec track is now `specs/system-cli-orchestration/`.
- Every runtime link points at the new folder.

&nbsp;

## CLI Dispatch

The classifier leaves CLI dispatch, Vibe keeps one roster alias, retired model ids stop resolving, and the newest models join three rosters.

#### The cli-classifier Skill Is Removed <a id="c-the-cli-classifier-skill-is-removed"></a>

> [!WARNING]
> Any workflow that calls `cli-classifier` or the `cli-jev` route must stop making those calls.

- The `cli-classifier` skill folder is deleted.
- The `cli-jev` route no longer exists.
- The CLI dispatch guards no longer recognize `jev`.
- The `cli-pi` skill drops its Classifier Calls section.

#### Vibe Keeps Two Roster Aliases <a id="c-vibe-keeps-two-roster-aliases"></a>

> [!WARNING]
> Dispatches that name `glm-flash` or `deepseek-flash-1214` now fail closed. Name `deepseek-flash` instead.

- The Vibe roster is closed at two aliases, `deepseek-flash` and `mistral-5-flash`.
- The alias maps to the `deepseek-v4-1-flash-1017` row on `mistral`.
- The `deepseek-flash-1214` row leaves `.vibe/config.toml` and `allowed_models`.
- GLM Flash eligibility leaves the sk-prompt model-eligibility table.
- `mistral-5-flash` runs at thinking `max`. The catalog alias `mistral-5-0-flash` stays refused.

#### Retired Model Ids Stop Resolving <a id="c-retired-model-ids-stop-resolving"></a>

> [!WARNING]
> A dispatch that names an `openscale/*`, `llmgateway/*` or GLM 5.3 id now fails. Pin `opencode-go/deepseek-v4.1-flash` instead.

- `openscale/*`, `llmgateway/*` and GLM 5.3 ids no longer resolve in any allowlist or runtime config.
- `mistral/deepseek-v4-1-flash-1214` leaves Pi's enabled model list.
- `openscale-slot.sh` is deleted, so no dispatch runs through a slot lock.
- Unpinned `cli-opencode` and `cli-pi` dispatches now run `opencode-go/deepseek-v4.1-flash`.

The roster changes have their own entries. They are `system-cli-orchestration` v2.1.5.0, `cli-mistral-vibe` v1.0.2.0, `cli-opencode` v2.0.6.0, `cli-pi` v1.5.25.0, `sk-prompt` v4.0.7.0 and `system-deep-loop` v2.3.2.0. The natural executor change has its own entry too, `system-cli-orchestration` v2.1.6.0.

&nbsp;

#### Muse Ember 1.1 Joins Both Rosters <a id="c-muse-ember-11-joins-both-rosters"></a>

- `opencode-go/muse-ember-1.1` joins `cli-opencode` and `cli-pi` as the second opencode-go id.
- Both rosters cover every effort level from `minimal` to `max`.
- `#ultra` is refused as an unavailable variant, and the reference says so.
- Each level answered one live turn on 2026-12-17.
- `.pi/models.json` declares the model under its builtin `opencode-go` block.
- It carries Meta's list price and the identity thinking map.
- `.pi/settings.json` shows it in the model picker.
- The deep-loop Pi allowlist, provider map and selector map route it. The allowlist expects nine ids.
- The free ids stay off both rosters. They are deprecated or refused outside OpenCode.

#### GPT-6.3 Astra And GPT-6.2 Sol Join <a id="c-gpt-63-astra-and-gpt-62-sol-join"></a>

- `cli-codex` grows from five models to seven. Both take `low` through `ultra`.
- Neither has a config profile, so call each with `-m`.
- Astra also documents a `persistent` effort. The reference reads it as a mode, not a depth tier.
- `cli-opencode` grows from six GPT slugs to ten. Both `-fast` slugs count.
- `cli-pi` grows from three OpenAI ids to five. Its effort map stops at `max`.
- The deep-loop Pi allowlist and provider map route both ids to `openai`.
- `.pi/settings.json` adds both to the picker.
- `gpt-6.3-astra` now carries a rate.
- The rate is `$8.00` input, `$0.40` cached input and `$40.00` output per million tokens.

The new roster rows have their own entries. They are `cli-pi` v1.5.26.0 and v1.5.27.0, `cli-opencode` v2.0.7.0 and v2.0.8.0 and `cli-codex` v1.9.17.0.

&nbsp;

#### Natural Executor Names Authorize Pi Dispatch <a id="c-natural-executor-names-authorize-pi-dispatch"></a>

- A multi-word name such as "cli claude code" authorizes a direct dispatch wherever a skill name does.
- A one-word name (claude, codex, opencode, pi, vibe) authorizes only right after an intent verb such as "use".
- A name inside a path, or followed by a word such as hooks or extension, never counts.
- Every existing refusal still holds.

&nbsp;

#### Codex Runs Use Code Mode Only <a id="c-codex-runs-use-code-mode-only"></a>

- The repo's `.codex/config.toml` turns ChatGPT app connectors off with `apps = false`.
- A one-word prompt sent 426,833 input tokens of connector schemas before. It now sends about 104 KB.
- The project key wins even when your user config turns connectors on.
- `code_mode` tools are pre-approved, so headless `codex exec` can call them. Before, each call failed with `MCP tool call requires approval, but approval policy is never`.
- `/doctor:mcp` writes the same approval when it registers code mode in another repo.

&nbsp;

#### Redirected Dispatches Pass With a Variable Target <a id="c-redirected-dispatches-pass-with-a-variable-target"></a>

- A dispatch that writes to a `$VAR` path, such as `codex exec ... </dev/null > $D/run.log`, no longer trips the stdin rule.
- The resolver's retry used to strip every redirection, `</dev/null` included, before the rule read the text.
- It now puts the stripped redirections back.
- A dispatch with no stdin redirect is still refused.

<details>
<summary><b>Smaller fixes</b></summary>

- The cli-codex troubleshooting table names both Codex symptoms and their fixes.
- The deep-loop fan-out scorer drops its Jev arm.
- The citation drift scan drops its Jev advisory.

</details>

&nbsp;

## Obsidian Retirement

The `obsidian` manual left Skilled's shipped config, and the mode that used it went with it. The `webflow` manual left too, because nothing in Skilled used it.

#### Obsidian Mode Leaves <a id="c-obsidian-mode-leaves"></a>

> [!WARNING]
> A request about an Obsidian vault no longer routes to a mode. Run the vault tools yourself, or point the automation at another mode.

- `mode-registry.json` lists five modes, down from six.
- `hub-router.json` drops its six obsidian vocabulary classes and its tie-break entry.
- `ROUTER.md` drops the `OBSIDIAN` intent signal and its two leaf resources.
- `.skilled/skills/mcp-tooling/mcp-obsidian/`, its changelog link and its `.vibe` mirror are deleted.
- The delete is hard, so git history is the only copy.
- A compiled route on `create a note in my obsidian vault` now returns `defer`.
- The doctor mutation-class manifest drops its `mcp-obsidian` entry.
- The hub playbook holds 10 scenarios where it held 12. The vault scenario and its holdout are gone.

#### Two Manuals Stop Shipping <a id="c-two-manuals-stop-shipping"></a>

- `.utcp_config.json` ships 14 manuals, down from 16.
- `.env.example` drops three `obsidian_` keys and `webflow_WEBFLOW_TOKEN`.
- The Code Mode install guide lists 14 manuals and 493 tools.
- The third-party Code Mode example now searches Refero sites through `refero.refero_refero_search_sites()`.
- Its file is renamed to `third-party-via-cm/refero-search-sites.md`, and the `refero` manual ships disabled.
- A new example lists Mobbin collections through `mobbin.mobbin_list_collections()`.
- `mcp-notion` drops its Obsidian cross-references.
- A local config that keeps an `obsidian` or `webflow` entry still works.

The retirement has its own entries. They are `mcp-tooling` v1.10.4.0, `mcp-code-mode` v1.0.25.0 and `mcp-notion` v0.1.6.0.

&nbsp;

## Style Library

The `sk-design-md-generator` skill now answers style queries from one set of flat files. Its one ranker is a bounded source scan. The old database options no longer change the answer.

#### Style Lookups Read One Set of Files <a id="c-style-lookups-read-one-set-of-files"></a>

- Queries and hydration read the committed flat files only.
- No file under the skill imports `node:sqlite` anymore.
- A default query reports `"rankingMode": "source-scan"`.

#### Top Cards Can Rank Differently <a id="c-top-cards-can-rank-differently"></a>

> [!WARNING]
> Top cards can change for some text. Rerun the prompts you rely on and compare their top three cards.

- Default queries rank by weighted term counts, not BM25.
- Each query term counts five times in a title, three in a thesis and once in the body.
- The query `product interface restrained motion` now returns a different top three.

#### The Whole Corpus Is Ranked <a id="c-the-whole-corpus-is-ranked"></a>

- The byte limit does not cut the scan by default.
- One scan covers up to 1,290 styles.
- A larger library reports `degraded: true` until the record limit is raised.

#### Every Document Is Read Whole <a id="c-every-document-is-read-whole"></a>

- The scan no longer stops reading a DESIGN.md at 64 KiB.
- `reflect-notes`, at 145,551 bytes, is now read whole.
- Only the record and byte limits remain, and either one sets `degraded: true` when it cuts the scan.
- The query `surface-testimonial-card` now ranks the Reflect Notes style first.

#### The Library Holds 1,341 Styles <a id="c-the-library-holds-1341-styles"></a>

- 51 styles Refero published between 20 and 24 September 2026 are now captured.
- The record limit rose from 1,290 to 1,341, so a full query is still not degraded.
- All 1,290 older styles were recaptured in Refero's current export format, so every style now uses one format.
- That format adds a note on measured versus interpreted values, and Family and Weight columns in the type scale.
- Every DESIGN.md links to its Refero page on a `**Source:**` line under the theme.

#### The Library Folder Is Flat <a id="c-the-library-folder-is-flat"></a>

- Style folders now sit directly in `styles/library/`, not in `library/bundles/`.
- `crawl-manifest.json` and `retrieval-manifest.json` sit beside them, not in `library/manifests/`.
- The engine scans folders only, so the manifests are never read as styles.

#### Database Switches Are Removed <a id="c-database-switches-are-removed"></a>

> [!WARNING]
> A call that passes `--backend persistent` or `--database` no longer reaches a database. Remove those options from the call, since they have no effect.

- `--backend` and `--database` are no longer read by the CLI.
- `useFts` and `acceleratorGenerationHash` are no longer read from query requests.
- `SK_DESIGN_STYLE_DB_MODE` is no longer read from the environment.

#### The Ranker Module Is Renamed <a id="c-the-ranker-module-is-renamed"></a>

> [!WARNING]
> Code that imports `rank-fts.mjs` fails to load. Change the import to `rank-lexical.mjs`.

- The module holds only the source scan, with no SQLite index.

<details>
<summary><b>Smaller fixes</b></summary>

- The extractor now writes new captures and its crawl state into `library/bundles/`.

</details>

The style library has its own entry at `.skilled/skills/sk-design/sk-design-md-generator/changelog/v1.2.0.0.md`.

&nbsp;

## Browser Use

Agent browsing ran in a visible window, which could land on a screen the user was looking at. A headless route now keeps the user's logins and shows no window.

#### Signed-In Browsing Opens No Window <a id="c-signed-in-browsing-opens-no-window"></a>

- `mcp-browser-use` ships `shared/scripts/headless-profile.sh`.
- It starts a signed-in browser with no window on `127.0.0.1:9333`.
- Its commands are `start`, `status`, `stop`, `refresh`, `login` and `wipe`.
- Aside runs from an instant copy of its real profile, so every Aside login works at once.
- Chrome runs from a dedicated agent profile. The user signs in once with `login`, the only command that opens a window.
- The profile folders hold live cookies, so they sit in a `0700` folder outside any repository. `SKILLED_HEADLESS_STATE` moves that folder.
- A usage error exits 2, and a failed start stops the browser and removes its pid file.
- A pid counts only when its command line names the profile folder.
- A new test runs the script against a fake browser and passes 36 of 36.
- A browser request that asks for no window now routes to Aside.
- `mcp-browser-use` is now at 1.2.3.0.

&nbsp;

#### Each Browser Mode Names Its No-Window Route <a id="c-each-browser-mode-names-its-no-window-route"></a>

- `mcp-aside-devtools` drives the Aside copy through the `chrome_devtools_headless` manual, with a catalog entry and a playbook scenario. It is now at 2.0.3.0.
- `mcp-bladebro` runs its `rb` clone lane with `rb visible off`, with a playbook scenario. It cannot drive Aside's binary. It is now at 1.2.4.0.
- `mcp-chrome-devtools` lists four manuals, the headless one among them, with a catalog entry and a playbook scenario. It is now at 1.0.31.0.

&nbsp;

#### Code Mode Ships Peekaboo and the Headless Manual <a id="c-code-mode-ships-peekaboo-and-the-headless-manual"></a>

- `.utcp_config.json` gains `peekaboo` for macOS screen automation and `chrome_devtools_headless` for the headless browser.
- `mcp-code-mode` adds a playbook scenario for each. It is now at 1.0.22.0.
- `/doctor:mcp debug` reports Peekaboo as PASS when registered, WARN when it cannot launch and SKIP when it is absent. A SKIP changes no exit code.
- `system-skilled-doctor` adds a playbook scenario, and one existing scenario now accepts SKIP. It is now at 2.0.3.0.

&nbsp;

## Code Quality

The comment checker now reads Swift.

#### Swift Files Get the Comment Check <a id="c-swift-files-get-the-comment-check"></a>

- `sk-code-quality` maps `.swift` files to a new Swift comment family.
- A prompt naming swift comment hygiene, swift comment check or check comments in swift files reaches `sk-code-quality`.
- Before, it skipped them as having no comment family.
- Nested block comments keep the text after an inner closer inside the outer comment.
- Multi-line strings and hash-delimited raw strings are read as text, not comments.
- `sk-code-quality` is now at 1.13.22.0.

&nbsp;

## Behavior Benchmark

The shared behavior benchmark adds three DeepSeek V4.1 Flash legs. It also keeps sealed answer keys out of reach and records how each run started. Each keyed run snapshots and restores its fixture, and a non-pristine fixture refuses with exit code 4. A fresh deep-loop state write counts as watchdog progress.

#### Three DeepSeek V4.1 Flash Legs <a id="c-three-deepseek-v41-flash-legs"></a>

- `opencode-go-flash` runs `opencode run --standalone` on `opencode-go/deepseek-v4.1-flash#max`.
- `vibe-flash` runs Mistral Vibe on its `deepseek-flash` alias.
- `pi-opencode-go-flash` runs `pi -p --offline` on the same OpenCode Go model.
- Each leg probes its binary, version and required flags before spawn.
- A missing binary, drifted version or unconfirmed flag refuses with exit 2.
- `opencode-go-flash` and `pi-opencode-go-flash` double their budget and watchdog window.

#### The Benchmark Sets Effort and Command Start <a id="c-the-benchmark-sets-effort-and-command-start"></a>

- `--effort max|high` sets the reasoning effort for the Flash legs, default `max`.
- OpenCode Go carries the effort as the `#effort` suffix on the model id.
- Pi passes `--thinking <effort>`. Vibe stays on its max-only `deepseek-flash` alias.
- Every result and aggregate records the effective `effort`.
- Every result carries `commandStart`. `prompt` is the scenario prompt unchanged.
- `prompt-slash` is `claude-cli` only, for a command-kind contract.
- `inline-command-body` runs every other leg with the command body inlined.
- A missing command file or a path that escapes `.skilled/commands` exits 2 before spawn.

#### The Watchdog Counts State Writes <a id="c-the-watchdog-counts-state-writes"></a>

- The no-progress watchdog resets on a new child output event or a fixture file change.
- It also resets on the newest file under `<repository root>/.skilled/skills/.state/deep-loop` when that folder exists.
- The walk is bounded and counts only files modified after the run started.
- Pre-existing or skewed state cannot keep a stalled run alive.
- A fresh subagent iteration write counts as progress.
- A watchdog kill for a full effective window with none of these signals is `stuck_no_progress`.

#### Sealed Keys Move to a Private Vault <a id="c-sealed-keys-move-to-a-private-vault"></a>

- For each keyed run, the outcome key tree moves to a runner-private vault outside the repository root.
- The runner restores the tree after scoring on every exit path.
- `SIGINT` and `SIGTERM` restore the vault and exit 130 and 143.
- Startup `recoverOutcomeKeyTree` self-heals a dead owner's missing tree after checking files and hashes.
- It refuses with exit 2 when neither the tree nor a recoverable vault marker exists.
- In a git checkout tracked key files carry `--skip-worktree` while staged.
- The vault hides the working tree only. The keys stay readable through git history.

#### Keyed Fixtures Restore Exactly <a id="c-keyed-fixtures-restore-exactly"></a>

- Before a keyed run spawns, the runner snapshots the fixture directory into a private temp copy.
- It restores the fixture exactly in the same cleanup path that restores the key vault.
- The restore rewrites changed files, deletes run-created files and recreates deleted ones.
- A disposable staged copy is deleted after that restore and writes no fixture baseline.
- A keyed run refuses a fixture that is not pristine with exit code 4.
- The diagnostic reads `outcome fixture is not pristine`.
- In a git checkout, `git status --porcelain -- <fixture>` must be empty.
- Outside git, the previous run's snapshot is the comparison when one exists.
- A git probe that fails to answer refuses with exit code 4 instead of treating the fixture as pristine.

#### A Voided Run Can Keep a Private Copy <a id="c-a-voided-run-can-keep-a-private-copy"></a>

- `BEHAVIOR_BENCH_PRIVATE_DIR` names an absolute path outside the repository root.
- When set, a run with a `void` outcome also writes an unredacted transcript and raw stdout there.
- The public transcript stays redacted, and the private path is not in the result JSON.
- A relative path or a path inside the repository root is refused with exit 2 before spawn.

#### Isolation Quarantine Keeps Evidence <a id="c-isolation-quarantine-keeps-evidence"></a>

- A keyed run that writes outside its fixture and output directory is voided.
- The outcome reads `status: "void"` and `reason: "isolation_violation"`.
- Each created path moves under `--out-dir/quarantine/` instead of being deleted.
- Any changed file is restored to its pre-run content.

The benchmark changes ship in `system-deep-loop` v2.3.2.0.

&nbsp;

## How It Was Checked

The style library was checked with its CLI queries and engine suite. The handover fix was checked with a reproduced refusal and its CLI test file. The model retirement, handover defaults and doctor route were checked by their own suites. The removal and the rename were checked against main, with each test suite run on both trees and each difference explained. Each spec-gate fix has a test that fails without it. The hook suites ran on merged main. The CLI removal was checked with a residue sweep and one gate receipt per test suite. The Obsidian retirement was checked with its route probes and both playbook validators. The fan-out recovery and the admission rule each have a new suite. The two validation rules have their own suite, and both typechecks now exit 0. The carried instruction has cases in the handover suites. The tool-failure advisory has its own suite. The overlap guard has a Vitest file.

#### Before and After <a id="c-before-and-after"></a>

| Check | Before | After |
|---|---|---|
| `git ls-files .devin .cursor .dsh` | 305 paths | No paths |
| Hook files under the three host folders | 149 | 0 |
| Modes listed by `mode-registry.json` | 8 | 5 |
| `rankingMode` for `product interface restrained motion`, limit 3 | `fts5-bm25` | `source-scan` |
| `prepare` with only the git daemon shell running | Refused, exit 2 | Skips the daemon shell |
| `ls .skilled/skills/cli-classifier` | Listed the skill | `No such file or directory` |
| A fresh session gets an agent report quoting one folder | Binds that folder | No state written |
| `A) specs/x` answering "Which spec folder should I validate?" | Binds `specs/x` | Gate stays open |
| `C:\repo\src\a.ts` checked against `C:\repo` | Outside | Inside |
| A typed spec path with backslashes | Gate stays open | Binds |
| `maxCostReached` in the stop taxonomy and both workflows | Present | Absent |
| Providers reachable from `cli-opencode` and `cli-pi` | 6 | 4 |
| Handover defaults with no flag set | Claude Code only, threshold `0.80` | Claude Code, OpenCode and Pi, threshold `0.70` and ceiling `500000` |
| `advisor_recommend "change a setting"` | No `/doctor:env` result | `system-skilled-doctor` first, `/doctor:env list` behind it |
| Repo Codex request with connectors on in the user config | 1,618,905 bytes, 28 tools | 104,263 bytes, 13 tools |
| Headless `codex exec` calling `code_mode` `list_tools` | Refused, approval policy `never` | Completed, 336 tools |
| Stdin rule on `codex exec ... </dev/null > $D/run.log 2>&1` | Refused | Allowed |
| Modes in `mcp-tooling`'s `mode-registry.json` | 6 | 5 |
| Manuals in `.utcp_config.json` | 16 | 14 |
| `compiled-route.cjs` on "create a note in my obsidian vault" | Routes to `mcp-obsidian` | `defer` |

<details>
<summary><b>What it costs</b></summary>

- The style database removal deletes 43 tracked files and 6,731 lines of code.
- The Devin, Cursor and `DeepSeek Harness` removal deletes 1,158 tracked files.
- The Obsidian retirement deletes 15,193 lines across 179 files.
- A waiting lineage holds no pool slot, and a wait stops at six hours.
- Since v4.2.1.0, 13,480 files outside `specs/` changed, with 559,853 lines added and 400,408 removed.
- 8,107 of those files are style library entries.
- No timing was recorded, so no speed change is claimed.

</details>

<details>
<summary><b>Tests and scenarios</b></summary>

- Style library engine suite: 22 passed, 0 failed, up from 20.
- Build check: `style-library.mjs build --check` exits 0.
- Legacy call: `--backend persistent` and `useFts` exit 0 and rank from flat files.
- Handover CLI test file: 209 passed, 0 failed.
- Live shell child tests: 7 passed, 0 failed, including the git daemon case.
- Advisor Vitest: 3,596 passed, 4 skipped and 0 failed. Before the routing fix, six advisor tests failed on main.
- Advisor Python suite: 138 passed and 0 failed.
- Citation drift scan: 23 of 23 pass, down from 67 after Jev tests were deleted.
- Citation drift gate: 5 of 5 pass.
- Fan-out scorer: 143 of 143 pass, down from 158 after Jev tests were deleted.
- Compiled routing: `compiled-route-sync.cjs --check` and `--verify` both pass.
- Compiled routing serves 8 of 8 hubs.
- Residue sweep: `residue area=all hits=0`, exit 0.
- Deep-loop suite: 4,174 passed, 0 failed, against a baseline of 4,145 passed and 6 failed.
- Cost removal runtime group: 10 files, 492 passed and 9 skipped, 0 failed.
- Loop runner suite after cost removal: 222 passed, 0 failed.
- Full runtime suite after cost removal: 4,459 passed and 16 skipped, 0 failed.
- Kept recovery pair after cost removal: 58 passed and 9 skipped, 0 failed.
- The other eight suites each have a fresh gate receipt with no new failure.
- `validate.sh --strict`: 1,256 of 1,258 changed packets pass. The two failures fail the same way on main.
- Spec-gate hook suites at the ask reduction: 227 of 227, up from 178.
- Spec-gate core suite on merged main: 176 passed, 3 skipped, 0 failed.
- Other spec-gate hook test files: 83 passed, 0 failed.
- Stop hook suite after a rebuild: 37 passed, 0 failed.
- `cli-opencode` script tests: 23 passed, 0 failed.
- Deep-loop runtime suite: 4,469 passed, 0 failed.
- Dispatch-rule tests: 59 passed, 0 failed, up from 58.
- Behavior benchmark tests: 65 passed, 0 failed.
- Session handover suite: 1,080 passed, 0 failed, up from 1,054 before the carried instruction.
- Pi session-handover Vitest: 70 passed, up from 69.
- Tool-failure advisory suite: 16 passed, 0 failed.
- Parallel task overlap Vitest: 17 passed, 0 failed.
- Hook-flags suite: 34 passed, 0 failed.
- Doctor phrase reach: `STATUS=OK phrases=313 bridges=36`.
- Doctor route validation: 32 routes validated.
- Doctor routing Vitest: 7 passed, 0 failed.
- Headless profile script test: 36 passed, 0 failed. The script as first shipped fails 10 of them.
- `/doctor:mcp` script test: 25 passed, 0 failed, with a new Peekaboo section.
- Dispatch audit suite: 132 passed, 0 failed, as before.
- The quota class suite passed 26 tests. The decider passed 14 and the pool suite 59.
- The failover suites passed 94 tests. Live calls moved opencode and pi off a spent account.
- The compiled-route guard reports every hub fresh, and all 63 served copies match.
- Both deep-loop typechecks exit 0, after 111 test type errors.
- Deep-loop suite: 4,470 passed, 0 failed.
- Pi allowlist suites: 366 of 366 pass.
- Run cost tests: 22 of 22 pass.
- Compiled-route suite: 134 pass and 5 fail, against a baseline of 133 and 6. The 5 also fail on clean `HEAD`.
- Playbook validators: 0 violations on the hub package.
- A saved Code Mode run passed the Refero and Mobbin examples.

</details>

&nbsp;

## Upgrade Notes

Most readers need no change. Anyone on a removed CLI must move first. Anyone who routed Obsidian work at a mode must repoint it. Anyone who runs style queries or names the CLI hub needs the steps below. Anyone with a cost cap or provider cost script needs the steps below too. Anyone who dispatches a retired model or relies on the old handover defaults needs the steps below too. The folded groups name the rest.

#### Before You Start <a id="c-before-you-start"></a>

1. If you work in Devin, Cursor or `DeepSeek Harness`, move to a remaining CLI. Those are `cli-opencode`, `cli-claude-code`, `cli-codex`, `cli-pi` and `cli-mistral-vibe`.
2. Rerun the style queries you rely on and compare their top three cards.
3. Search your setup for `cli-external-orchestration`. Replace it with `system-cli-orchestration` wherever it names the hub, its path or its spec track.
4. Search your setup for `cli-classifier` and `cli-jev`. Remove every call to them.
5. Add a `Cap:` key, a round cap and a no-progress exit to any goal `Loop:` row before you run `/deep:loop`.
6. Remove any `obsidian` entry from your `.utcp_config.json`, and repoint automation that named `mcp-obsidian`.

<details>
<summary><b>Spec Gate</b></summary>

- Run `/doctor:agents-md` to bring an embedded `AGENTS.md` copy to the new Gate 3 text.
- A custom classify adapter must pass its own `reportWrappers`. The core no longer drops `<task-notification>` blocks for it.
- Run `npm run build` in `.skilled/skills/system-spec-kit/runtime` after you pull. The Stop hook runs from the built `dist/`.

</details>

<details>
<summary><b>Runtimes And CLI Bridges</b></summary>

- Drop `DEVIN_PROJECT_DIR` and `DEVIN_API_KEY` from your env files.
- Drop `CURSOR_AUTH_TOKEN` and `CURSOR_API_ENDPOINT` from your env files.
- Drop `LLMGATEWAY_API_KEY` and `DSH_HOME` from your env files.
- Drop the six `DSH_` sync variables, such as `DSH_SKILLS_OUTPUT_DIR`.
- Drop `SYSTEM_SESSION_HANDOVER_CURSOR_ENABLED` and `SYSTEM_SESSION_HANDOVER_DEVIN_ENABLED`.
- Point any script that calls a removed mode at one of the five bridges.
- Set a Pi model by hand if a fan-out relied on the old llmgateway default.

</details>

<details>
<summary><b>CLI Dispatch</b></summary>

- Remove `jev` from any dispatch request.
- Change any saved Vibe dispatch that names `glm-flash` or `deepseek-flash-1214` to `deepseek-flash`.
- Change any dispatch that names an `openscale/*`, `llmgateway/*` or GLM 5.3 id to `opencode-go/deepseek-v4.1-flash`.
- Remove any call to `openscale-slot.sh`. The script is gone.
- A project repo may already wire code mode into Codex. Add `default_tools_approval_mode = "approve"` to its `[mcp_servers.code_mode]` table, or rerun the `/doctor:mcp` install step.
- Name `opencode-go/muse-ember-1.1` or an OpenAI id on a dispatch that wants one. None of them is a default.
- Call the new OpenAI models with `-m` in Codex. Neither has a config profile.

</details>

<details>
<summary><b>Obsidian Retirement</b></summary>

- Remove the three `obsidian_` keys and `webflow_WEBFLOW_TOKEN` from your `.env`.
- Enable the `refero` manual before you run the Refero example. It ships disabled.
- A local `obsidian` or `webflow` entry still works, so removing it is optional.

</details>

<details>
<summary><b>Dynamic Deep Loops</b></summary>

- Add `quotaPools` to a fan-out config that should reroute accounts.
- Point `DEEP_LOOP_QUOTA_POOLS_FILE` elsewhere when the default file is not yours.
- Log in once per data home with `XDG_DATA_HOME=<home> opencode --standalone auth login`.
- Dispatch `opencode-go` calls through `quota-failover-run.cjs` to switch accounts on a limit.
- Put each account's pi key in `<data home>/pi-agent/auth.json` to let pi switch too.
- Write one frame per iteration row if you run a stub executor.
- Read `record_admission_failed` as a lane finding, not a provider failure.

</details>

<details>
<summary><b>Cost Tracking</b></summary>

- Remove `maxCostUsd` from a research config. An old key that stays is ignored.
- Remove `--cost-usd` from any run-index call.
- Drop any script that reads `provider_cost_usd`, `cost_usd`, `costSource` or a `cost.json` sidecar.
- Remove `maxCostReached` from any stop-reason switch.

</details>

<details>
<summary><b>Style Library</b></summary>

- Remove `--backend`, `--database` and `useFts` from scripts and calls.
- Remove `SK_DESIGN_STYLE_DB_MODE` from your `.env` files.
- Change any import of `rank-fts.mjs` to `rank-lexical.mjs`.
- Update prompts tuned to the BM25 order.
- Change any path under `styles/library/bundles/` or `styles/library/manifests/` to `styles/library/`.

</details>

<details>
<summary><b>Session Handover</b></summary>

- Set `SYSTEM_SESSION_HANDOVER_OPENCODE_ENABLED=0` or `SYSTEM_SESSION_HANDOVER_PI_ENABLED=0` to turn handover off for that runtime.
- Set `SESSION_HANDOVER_THRESHOLD` or `SESSION_HANDOVER_MAX_TOKENS` to override the new defaults.

</details>

<details>
<summary><b>Spec Validation</b></summary>

- Add a Watch Set block to `spec.md`. Fill the Verified-At column the templates now carry.
- Record `[VERIFIED_AT:<sha>]` on a completed task or a `Met` row. Append it, so it is the last marker on the line.
- Run the check with `--digests` when you need the copy-ready digest for each fresh row.
- Set `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true` when a `--strict` run should fail on a drifted map.
- Run `/speckit:complete` on a finished phase child to repair its parent's map.
- Give each `[P]` task row a `touched-files` list in its comment, so the overlap check can read what it claims.

</details>

<details>
<summary><b>Runtime Hooks</b></summary>

- Remove any Jev switch from your own env file.

</details>

<details>
<summary><b>Environment Settings</b></summary>

- Ask `change my setting` or name a switch in plain words, and the assistant routes it to `system-skilled-doctor`, with `/doctor:env` behind it.
- Run `/doctor:env <VARIABLE>` to show a setting and save a confirmed preference.

</details>

&nbsp;

<details>
<summary><b>Spec folders (30)</b></summary>

> Spec folders: `specs/sk-design/md-generator/003-remove-style-database`, `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/057-ignore-harness-git-daemon`, `specs/system-cli-orchestration/dispatch-surface-maintenance/006-classifier-removal-and-hub-rename`, `specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode`, `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs`, `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/014-remove-cost-tracking`, `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends`, `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/016-calibration-isolation-rerun`, `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction`, `specs/hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding`, `specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter`, `specs/hooks-plugins-extensions/decision-capture/001-decision-capture/018-auto-record-bound-packet`, `specs/hooks-plugins-extensions/spec-gate/006-open-gaps-fixes`, `specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation`, `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/059-handover-max-tokens`, `specs/system-skilled-advisor/routing-and-scoring/015-doctor-env-change-setting-routing`, `specs/system-cli-orchestration/opencode-platform/002-opencode-v1-v2-dual-compat/071-deepseek-v4-1-flash-1214-alongside`, `specs/system-cli-orchestration/opencode-platform/002-opencode-v1-v2-dual-compat/072-retire-openscale-llmgateway-glm`, `specs/system-cli-orchestration/dispatch-surface-maintenance/007-codex-connectors-and-mcp-approval`, `specs/mcp/mcp-tooling/mcp-obsidian/003-retire-obsidian-and-webflow-manuals`, `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery`, `specs/system-cli-orchestration/model-rosters/012-gpt-6-3-astra-6-2-sol-roster`, `specs/system-cli-orchestration/model-rosters/013-muse-ember-1-1-roster`, `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift`, `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint`, `specs/system-skilled-advisor/codebase-conformance/002-advisor-test-drift/004-vitest-suites-green-on-main`, `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/001-carry-operator-instruction`, `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/002-decide-arm-truth-table`, `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/004-parallel-task-overlap-check`, `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector`

</details>

&nbsp;

Full changelog: `overlays/framework/changelog/skilled-coder/v4.2.2.0.md`


