---
title: "Session Handover Runtime Behavior"
description: "Per-runtime adapter matrix, model and effort carry, Codex triggers, limits and the shell shim that starts a runtime under the loop."
trigger_phrases:
  - "session handover runtime matrix"
  - "model and effort across a hop"
  - "codex session handover hooks"
  - "skilled-loop shell shim"
importance_tier: "normal"
contextType: "reference"
---

# Session Handover Runtime Behavior

## 1. OVERVIEW

This document covers how each runtime adapter starts a handover. It lists the seed syntax, the model carry and the mirror form. It covers the Codex triggers and the runtime limits. It ends with the shell shim that starts a runtime under the loop.

---

## 2. RUNTIME ADAPTER MATRIX

| Runtime | Trigger | Relaunch seed syntax | Model carry | Mirror form | Verdict |
|---|---|---|---|---|---|
| Claude | automatic | `claude [--model <model>] "<seed>" [--name <name>]` | `--model`, `--model=` | [.claude/settings.json](../../../.claude/settings.json) hook entries | AUTO |
| Pi | automatic | `pi [--provider <p>] [--model <model>] [-ne] [-e <path>] [--name <name>] "<seed>"` | `--model`, `--provider`, extension flags | `.pi/extensions/` entry file that imports `pi/session-handover.ts` | AUTO |
| OpenCode | automatic | `opencode --standalone --prompt "<seed>"` | a hop carries the model in `OPENCODE_CONFIG_CONTENT` | `.opencode/plugins/` plugin plus `opencode/` browsability symlink | AUTO |
| Codex | automatic | `codex --no-daemon [-m <model>] "<seed>"` | `-m`, `--model`, `--model=` | [.codex/hooks.json](../../../.codex/hooks.json) hook entries plus `.codex/hooks/` symlinks | AUTO |
| Vibe | automatic from a context nudge, and under `skilled-loop` a typed `/speckit-handoff` arms too | `vibe "<seed>"` | none, because `--model` is headless-only | [.vibe/hooks.toml](../../../.vibe/hooks.toml) entries for `turn-start`, `turn-end` and `compaction-post-tool`, plus [.vibe/prompts/speckit-handoff.md](../../../.vibe/prompts/speckit-handoff.md) for the manual start | AUTO |

The OpenCode 2 root command has no model flag, so a hop carries the model in `OPENCODE_CONFIG_CONTENT` rather than on the command line.

On Vibe under `skilled-loop`, a typed `/speckit-handoff` arms, because the session reads its id from the `session-id` command. Outside the loop it prepares a manual start with a `uuidgen` id. That id is never armed, so the route prints the claim command.

`skilled-loop` exports `SKILLED_LOOP_RUNTIME` with the selected runtime. It carries the first launch's model for every runtime except Vibe, whose `--model` is headless-only; OpenCode 2 has no model flag, so the model rides in `OPENCODE_CONFIG_CONTENT`. Pi also carries its provider. Claude and Pi carry their name. Pi carries its extension flags. Relative Pi extension paths resolve against the wrapper's starting directory.

`prepare` and `claim` require `--session <id>`. Claude can omit it and use `CLAUDE_CODE_SESSION_ID`, and Codex can omit it and use `CODEX_THREAD_ID`. On Codex, `prepare` and `keep` refuse any other id, because the Stop hook would never arm it. Vibe under `skilled-loop` can omit it for `prepare` only. `claim` has no Vibe fallback, so a Vibe claim passes `--session`.

Vibe gives its tools no session id, so the turn-start hook records the id it sees for the loop, and `session-id --runtime vibe` prints it. Other runtimes pass the id directly. Vibe outside the loop runs `uuidgen` once and reuses the value. `CLAUDE_PID` supplies Claude's process id for the shell-child check, and Stop keeps it as the killer target while it descends from the loop. `complete` requires only the note path.

---

## 3. MODEL AND EFFORT ACROSS A HOP

A relaunched session starts on the model and effort the sender was using, where the runtime can be told them at launch. The wrapper replays the first launch's model and effort flags on every relaunch, in each runtime's own syntax.

At `prepare` the CLI also reads the sender's latest values from its own session log on Claude and Codex and from the OpenCode database on OpenCode. The Pi extension adds them when it arms. All of them keep the values on the relaunch record, never in the note.

`consume` hands them to the wrapper, and a value read from the log beats the launch flag for that hop. The value that was used then carries to later hops that record none.

Model and effort move as one set, because an effort is chosen for one model and another model may reject it. When the hop's model differs from the launch model and the record carries no usable effort, the wrapper drops the launch effort. The receiver then starts on the runtime's default effort.

An arm that records a new model without an effort removes the effort the record held. A launch with no model flag has no model to compare, so its effort stands. A live model equal to the launch model keeps the launch effort too.

- **Claude:** model from `--model`, effort from `--effort` (`low`, `medium`, `high`, `xhigh`, `max`). The session log's last main-chain assistant entry supplies `requestedModel` or the response model, plus `effort`. A `/model` or `/effort` switch is written to the log as soon as it is confirmed. It lands as a local command entry and its stdout. A switch confirmed after that assistant entry wins for its field, so it reaches the relaunch without another turn. `/effort` takes the level from its `Set effort level to <level>` line. `/model` takes the id typed after it, and the picker leaves that empty. The picker confirms with a display name such as `Opus 5.5`, which proves a switch but not an id. The model then reads as unproven and the launch model stands. A new model drops the old turn's effort, while an `/effort` switch of its own still counts. A cancelled command changes nothing.
- **Codex:** model from `-m`, effort from `-c model_reasoning_effort=<level>` or `--config`. The wrapper replays it as `-c model_reasoning_effort="<level>"`. The rollout's last `turn_context` supplies `model` and `effort`.
- **Pi:** model and provider as before, effort from `--thinking` (`off` up to `max`). A `:<thinking>` suffix on the model travels inside the model. The extension hands the session's current model, provider and thinking level to the record when it arms it. The provider is used only together with a live model the wrapper accepted. A launch `--model openai/gpt-6-luna` and a recorded `openai` plus `gpt-6-luna` are the same model, so that hop keeps the launch thinking level when the record has none. A recorded provider that differs from the launch provider counts as a model switch. That covers `--provider X` and the `X/model` form. Such a hop drops the launch thinking level when the record has none. A launch that names no provider has nothing to compare, so a provider change on the same model keeps the launch thinking level. When the plan-build extension is loaded, the sender's Plan or Build mode is replayed too. The hop starts with `--plan` or `--build` for the mode the sender was last in, in place of the launch flag.
- **OpenCode 2:** the model through `OPENCODE_CONFIG_CONTENT`, which the wrapper merges into the operator's config text, when that text is plain JSON, and sets on `model`, `agent.build.model` and `agent.plan.model`; no effort, because its root command has no effort flag.

The Claude Stop adapter stamps a non-empty `payload.permission_mode` on the armed record as `permissionMode`, and `consume` prints it. A Claude hop and the manual claim command carry a usable live mode as `--permission-mode`. A launch `--permission-mode` is captured into `SKILLED_LOOP_PERMISSION_MODE`, so a hop with no usable live mode keeps the launch value.

On a hop, a live `plan` mode keeps the launch mode and prints `note: the sender was in plan mode, the receiver starts in the launch mode` on stderr. A live `bypassPermissions` is replayed only when the launch line already carried `--dangerously-skip-permissions` or `--allow-dangerously-skip-permissions`. The wrapper never adds either flag of its own.

On a hop, any other live mode the wrapper cannot replay keeps the launch mode with a `warning:` line on stderr. Codex, Pi and OpenCode record no permission mode, so a live permission mode never reaches their sessions.

A receiver starts with ultracode on only when the sender had it on. The Stop payload does not name ultracode, so the state comes from the session log, where Claude writes an `ultra_effort_enter` or `ultra_effort_exit` attachment with the prompt that follows a switch. The last one wins, so a later off beats an earlier on. A `/effort ultracode` switch confirmed after the last prompt counts from its command output, and so does the `/effort` slider, whose output names ultracode after the level. The `ultracode` keyword covers one prompt, has an entry of its own and is never read as the session state.

Only entries on the active branch count: the reader starts at the last main-session entry and follows `parentUuid`, so a branch a rewind dropped says nothing. A compaction starts a new chain and often does not repeat the state. There the reader goes on with the last message the compaction kept, so a session that had ultracode on keeps it.

A `/effort ultracode` command typed while a turn runs applies at once, but the log names it only with the next prompt, which a hop never sees. Claude writes the typed command to `history.jsonl` in its config folder right away. The reader takes this session's last `/effort ultracode [on|off]` from the final 1 MiB of that file, and it wins when it is newer than the last prompt in the log. The notice of a finished background task and a state repeated by a compaction do not count as that prompt, because neither shows a switch made meanwhile. Nothing else from that file is kept, and a missing or unreadable file changes nothing.

Two switches during a running turn stay out of reach, both checked on Claude Code 2.1.355:

- A choice in the `/effort` slider leaves no trace. The history holds the bare `/effort`, so the hop carries the state from before. Type `/effort ultracode off` instead.
- `/effort ultracode` on a model that has no ultracode is refused on screen only, so the hop carries it as on. The receiver on that same model does not turn it on.

`prepare` records the state as the boolean `ultracode`, and the Stop adapter reads the log again when it arms. `consume` prints it. The hop and the manual claim command carry it as `--settings '{"ultracode":true}'`, or `false` when the sender had turned it off, so a user settings file cannot turn it back on. Model and effort stay as they are, because `--effort ultracode` would force `xhigh` and is not used.

| Record | Receiver |
|---|---|
| `ultracode: true` | On. |
| `ultracode: false` | Off, also when the launch line or a settings file says on. |
| No boolean, and this loop carried no state yet | Launch line replayed as it was. |
| No boolean, and an earlier hop of this loop carried a state | Off, since nothing proves it is still on. |

An operator's own `--settings` keeps its place and its other keys. JSON text is merged and stays JSON text. A settings file is left alone. Its merged copy goes to an owner-only `.<file name>.ultracode-on.json`, or `-off.json`, in the real folder of that file, so its content never reaches the command line. The folder matters: Claude resolves a rule such as `Read(/secret/**)` against the folder of the settings file, so a copy elsewhere would drop a deny rule silently. When Git ignores the original but not the copy, the wrapper prints a `warning:` line with the ignore rule to add. An empty value or file counts as `{}`, and a leading byte order mark is skipped, as Claude does. A value that already holds the state is replayed as it was. On a hop, a value that cannot be read as settings, or whose folder takes no copy, is replayed unchanged with a `warning:` line on stderr, and ultracode is then not carried.

A command printed inside the session, at the hop cap for one, holds the state the loop carried into that session, as it does for model and effort. Codex, Pi, OpenCode and Vibe take no ultracode state.

Claude and Pi carry the session name across a hop. On Claude, `prepare` records the last `custom-title` entry's `customTitle` from the session log as `name` ahead of `SKILLED_LOOP_NAME`, so a `/rename` reaches the receiver. A session with no rename and no launch name records the last `ai-title` entry's `aiTitle`, the title Claude generated. The receiver keeps that title with a number and is not given a new one.

Pi carries the name from its launch line. On both runtimes the wrapper strips every trailing ` (<digits>)` from the sender's name, exports the stem and relaunches with `--name` set to the stem plus the next number. So the first receiver is `<stem> (2)` and every later receiver counts up with one number. A launch name such as `ENGINE LIMITS (2)` gives `ENGINE LIMITS (2)`, then `(3)`, never `(2) (2)`. Text in brackets that is not all digits, such as `Fix (auth)`, stays part of the stem.

On a hop, a record name that starts with `-` or holds a control character is ignored with a `warning:` line on stderr and the launch name stands. A manual claim prints the stem with no number.

A level outside the runtime's list is dropped with a `warning:` line on stderr. A logged model that does not look like a model id is ignored the same way. So a bad value never stops a relaunch.

---

## 4. AUTOMATIC TRIGGERS ON CODEX

Codex binds four repo hooks rendered from `hook-registry.json` into [.codex/hooks.json](../../../.codex/hooks.json). `handover-prompt-seed.mjs` binds `UserPromptSubmit`. A `[session-handover]` prompt receives the claim-seed instructions. A non-seed prompt first withdraws a record this session armed or a failed Stop deferred, then runs the same threshold check as `handover-context-nudge.mjs`, which binds `PostToolUse`.

The Codex prompt payload carries only the prompt text, so any prompt other than a seed counts as the operator's. The Codex hook installer allows each script under one event only, so seed detection and the mid-session nudge are separate entry points over `shared.mjs`.

The fill comes from the transcript rollout's latest `token_count` event. `last_token_usage.input_tokens` is the numerator and `cached_input_tokens` stays out because it is already inside that count. The window is `SESSION_HANDOVER_WINDOW_TOKENS`, then the event's `model_context_window`. The nudge reaches the model as `hookSpecificOutput.additionalContext`, the envelope the repo's other Codex adapters emit.

`handover-stop-arm.mjs` accepts only payloads whose `hook_event_name` is `Stop`. It resolves the target, arms a matching pending record, then spawns the killer with `--transcript <transcript_path>`. A spawn failure leaves the record armed until the next Stop restarts its killer.

A Stop that cannot arm stamps `deferredAt` on the pending record. It cannot arm when it carried no transcript path, found no session process below the loop or the arm threw. It then prints one `systemMessage` that names the cause and ends with `Your next prompt withdraws the hand-over, and a later nudge asks for a new one.` `handover-compact-pointer.mjs` binds `SessionStart` and acts only on `source: compact`.

Codex exports no pid variable, so the killer target resolves through the same ancestor rule the CLI's running-work check uses. `skilled-loop codex` always starts Codex with `--no-daemon` because its shared app-server daemon keeps the environment of the session that started it. In a git worktree, Codex reads its `hooks.json` from the main checkout, not the worktree. The automatic hop needs the session-handover rows in the main checkout's file.

Each of those four rows, like the session-handover rows in the Claude settings file, carries the repo's hook-drift fallback. A missing adapter prints a `mk-hook-drift host=<host> event=<event> adapter=<script>` line on stderr and still returns an envelope the host accepts. Claude's fallback adds `mkHookDrift: true`. Codex omits that key, because it rejects unknown keys. It answers its Stop event with `systemMessage` instead of `hookSpecificOutput`, because it rejects that envelope on Stop.

---

## 5. RUNTIME BEHAVIOR AND LIMITS

`SESSION_HANDOVER_THRESHOLD` controls when each session is nudged, with a default of `0.70`. Keep the threshold well above a fresh session's startup fill plus its remaining work. Codex live runs at `0.12` chained hop after hop because each new session reached about 10% on startup alone. `SESSION_HANDOVER_MAX_TOKENS` caps the resolved window before the ratio is taken, so a large-window model nudges at the same token budget as a smaller one; its default is `500000`, which with the default `0.70` threshold puts the first nudge at 350000 tokens. `SESSION_HANDOVER_MAX_HOPS` caps completed relaunches and stops the chain once that limit is reached.

This repository's Pi setup needs `-ne -e` and the [.pi/extensions/session-handover.ts](../../../.pi/extensions/session-handover.ts) extension. Two installed Pi extensions both register `--fast`, so the default startup conflicts. The wrapper carries the selected extension flags across hops.

In the recorded live runs, OpenCode reported about 1M context tokens for `openai/gpt-6-luna`. Pi reported 272K for the same model. The live handoff results and operator inputs are in the [Pi and OpenCode playbook](../../skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/session-handover-pi-opencode.md).

---

## 6. LAUNCHING A RUNTIME UNDER THE LOOP

The shim defines `claude`, `pi`, `opencode`, `codex`, `vibe` and `skilled-loop` as shell functions. The `skilled-loop` function runs the trusted wrapper for the current directory, found the same way a runtime launch finds it. Where no trusted wrapper sits at or above the current directory, it runs the wrapper from the checkout that owns the sourced shim. So a pasted manual claim works from any directory and without the terminal check, and with two checkouts it runs the one you stand in. Typing `claude` in a terminal then runs `bash <repo>/.skilled/bin/skilled-loop claude`. A function hands the launch to the wrapper only when all of these hold:

- `SKILLED_LOOP_ID` is unset, so no loop is running yet.
- Standard input and standard output are both a terminal.
- The arguments open an interactive session the wrapper can relaunch. Subcommands such as `claude doctor`, `codex exec` or `opencode run`, print modes such as `-p`, version, help and OpenCode's `--completions` run the binary directly. Claude `attach` and OpenCode `mini` open a session but also run the binary directly: a hop rebuilds the runtime's root command, which cannot reattach a background session or return to the minimal interface. Each runtime's list is a case statement in `.skilled/bin/skilled-loop-shell.sh`, copied by hand from that runtime's `--help`. The OpenCode list matches `opencode --help` for 2.6.7. OpenCode reads any other first word, such as the v1 names `providers`, `agent`, `attach` and `web`, as a directory to open a session in, so those words stay wrapped. Codex `resume` and `fork` stay wrapped because they open a session.
- A `.skilled/bin/skilled-loop` exists in the current directory or one of its parents. A `.skilled` that is a symlink counts, so the wrapper also starts in a repository that links this checkout's `.skilled`.

The shim resolves only wrappers inside the sourced checkout or a linked worktree registered to it. It also accepts an absolute checkout listed in `SKILLED_LOOP_TRUSTED_CHECKOUTS` as a colon-separated value. An unset or empty variable trusts no extra checkout. When a second checkout's shim is sourced later, the shim appends the earlier checkout to `SKILLED_LOOP_TRUSTED_CHECKOUTS` once, so the earlier checkout keeps its trust.

### One root for the whole loop

A looped session can run another checkout's hand-over CLI, for example when it works in a project that vendors its own copy of Skilled. So the wrapper exports `SESSION_HANDOVER_REPO_ROOT`, set to its own real checkout root, before the first launch. Every CLI copy the session runs reads and writes notes under that root, so the note a session prepares is the one the wrapper consumes. A value the caller exported is kept. A wrapper started from a looped session's shell replaces the inherited value, because that value belongs to the outer loop's checkout.

The printed commands name the CLI by its absolute path, so a session whose shell stands in a subdirectory or another checkout still runs the right CLI. When a note still ends up outside the root the wrapper reads, `consume` reports the note state `outside-root` and names both roots, and the wrapper prints `warning: the handoff note <path> belongs to <note root>, outside the handoffs directory this loop reads under <root>; not relaunching`. The claim command it prints next starts with `SESSION_HANDOVER_REPO_ROOT=<note root>`, so the claim runs under the root that holds the note.

### The shell startup block

Source the shim from your shell startup file inside a marked block, one block per checkout. The markers carry the checkout's absolute path, so an installer can find its own block, replace it on update and leave another checkout's block alone:

```sh
# >>> skilled-loop shim: /abs/path/to/checkout >>>
if [ -f "/abs/path/to/checkout/.skilled/bin/skilled-loop-shell.sh" ]; then
  source "/abs/path/to/checkout/.skilled/bin/skilled-loop-shell.sh"
fi
# <<< skilled-loop shim: /abs/path/to/checkout <<<
```

The `if` keeps a new terminal working after the checkout moves or is deleted. To remove the block, delete every line from the opening marker through the closing marker and open a new terminal. On macOS:

```sh
sed -i '' '\|# >>> skilled-loop shim: /abs/path/to/checkout >>>|,\|# <<< skilled-loop shim: /abs/path/to/checkout <<<|d' ~/.zshrc
```

Two checkouts on one machine each get their own block. A wrapper inside either checkout is trusted in both orders, so a runtime launch and a pasted `skilled-loop` run the wrapper of the checkout you stand in. The order matters in two cases. Outside both checkouts, `skilled-loop` falls back to the checkout whose block comes last. Linked git worktrees that sit outside their checkout are trusted only for the checkout whose block comes last, so add an earlier checkout's external worktree to `SKILLED_LOOP_TRUSTED_CHECKOUTS` yourself.

The automatic hop in a linking repository also needs that repository's runtime folders, because each runtime reads its hooks or plugins from the project it starts in. Link `.claude`, `.codex`, `.opencode`, `.pi` and `.vibe` from this checkout as well, or give each its own session-handover registration. A repository that links only `.skilled` starts under the wrapper but never receives the nudge, so its sessions hop only through `/speckit:handoff`.

A wrapper runs the code it read when it started, so a change to `.skilled/bin/skilled-loop` reaches no hop of a loop that is already running. The wrapper takes a checksum of its own file before the first launch and compares it before each hop. When the file changed, it prints one line on stderr: `note: skilled-loop changed on disk after this loop started, restart the wrapper to run the new code`.

It also appends a `wrapper-changed` line with the loop id to `relaunch.log`, so an unattended hop that scrolls the note away still leaves a record. A checksum that comes back empty, because a checkout replaced the file for a moment, is not a change and prints and logs nothing. The hop still goes ahead on the code the loop started with. Exit the session and start the runtime again to pick the change up.

In every other case the function runs `command <binary> "$@"`. `skilled_loop_resolve <runtime> [args...]` prints the wrapper path the shim would use, or nothing. It skips the terminal check, so you can call it from a script to see the decision. Claude, OpenCode and Pi hop on their own near the context threshold, and Codex and Vibe do too once their `SYSTEM_SESSION_HANDOVER_<RUNTIME>_ENABLED` or `SYSTEM_SESSION_HANDOVER_ENABLED` flag is on.

An alias with the same name still takes precedence over the function, so remove a `claude` alias before you rely on the shim. Agent tool shells, such as Claude Code's, are rebuilt from a function snapshot that drops names starting with a single underscore. So every helper the shim's functions call keeps a plain `skilled_loop_` name.

---

## 7. RELATED

- [`README.md`](./README.md) - the overview and the switches.
- [`handoff-protocol.md`](./handoff-protocol.md) - the handoff protocol and the note format.
- [`skilled-loop`](../../bin/skilled-loop) - the wrapper that relaunches a runtime.
- [`skilled-loop-shell.sh`](../../bin/skilled-loop-shell.sh) - the shell shim.
- [`relaunch-core.cjs`](./lib/relaunch-core.cjs) - the relaunch record, arm and `should-relaunch` core.
- [`session-handover.cjs`](./bin/session-handover.cjs) - the `prepare`, `claim` and `complete` CLI.
- [`shared.mjs`](./codex/shared.mjs) - the shared runner the four Codex entry points call.
- [`session-handover.ts`](./pi/session-handover.ts) - the Pi extension.
