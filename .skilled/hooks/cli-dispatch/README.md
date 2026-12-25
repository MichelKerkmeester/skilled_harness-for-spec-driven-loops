---
title: "Dispatch Hooks: CLI Dispatch Preflight + Audit"
description: "Checks CLI dispatches against skill hard rules, refuses shell commands that print a process environment or kill processes by pattern and records completed calls that match a dispatch shape for Claude, Codex, OpenCode, Pi and Vibe. Vibe runs the preflight only."
trigger_phrases:
  - "dispatch preflight lint"
  - "dispatch audit trail"
  - "hard rules engine"
  - "opencode dispatch audit"
  - "opencode dispatch preflight"
  - "cli dispatch audit plugin"
  - "block pgrep -fl"
  - "block env and printenv"
  - "process environment dump"
  - "block pkill -f"
  - "kill processes by pattern"
---

# Dispatch Hooks: CLI Dispatch Preflight + Audit

---

## 1. OVERVIEW

Checks every hand-off to another AI CLI before it runs and stops one that breaks the bridge's safety rules. The audit records every call afterwards, so you can see what was sent where. Use it when you ask another CLI to review a diff or answer a question, so a command that breaks a rule is refused before it starts.

`cli-dispatch/` checks composed CLI commands against each target skill's `hard-rules.json` before execution. Audit adapters record completed calls that match a dispatch shape in `.skilled/logs/cli-dispatch-audit.log`.

Claude, Codex, OpenCode and Pi run both adapters. Vibe runs preflight only. Every preflight uses [the hard-rule core](./lib/dispatch-rule-checks.mjs). Audit adapters use [the audit core](./lib/dispatch-audit.mjs).

The preflight also holds every shell command to two rules that belong to no skill. A command that would print a process environment is refused, because a key passed to a process sits in that listing. [The environment dump rule](./lib/process-env-dump.mjs) holds it. A command that would kill processes by pattern or by a shared name is refused too, because it can stop other sessions. [The process kill rule](./lib/process-kill-pattern.mjs) holds that one.

A third rule is off by default. It refuses a test suite or build that starts outside the machine-wide lock, `.skilled/bin/heavy-run`. [The heavy run rule](./lib/heavy-run-required.mjs) holds it.

The preflight key is `dispatch-guard` and its switch is `SYSTEM_DISPATCH_GUARD_DISABLED`. The audit key is `dispatch` and its switch is `CLI_DISPATCH_AUDIT_DISABLED`. `SYSTEM_DISPATCH_DISABLED` disables both concerns. `SYSTEM_HOOKS_DISABLED` disables both with every other repo hook.

---

## 2. HOW IT WORKS

`evaluateDispatch(command, skillsRoot)` resolves each dispatch in a command and reads that skill's `hard-rules.json`. It calls `evaluate` for each rule set and returns its violations in command order. A `block` or `error` severity denies the call. Other severities become advisories.

After the skill verdicts, `evaluateDispatch` appends the verdicts of the shell rules for every command, dispatch or not. The first is the environment dump rule. `processEnvDumpTarget` in `lib/process-env-dump.mjs` reads the command text and names the form that would print a process environment. The verdict comes back as the pseudo-skill `env-dump-guard` with one `block` violation, `process-env-dump`, so each adapter that denies on `block` denies it with no change of its own. The Pi adapter returns before `evaluateDispatch` on a command with no dispatch, so it calls `evaluateProcessEnvDump` on that path.

The refused forms are `ps` with an environment flag (`ps e`, `ps eww`, `ps auxe`, `ps -E`), `pgrep` or `pkill` with both `-l` and `-f` in any order, `env` or `printenv` with no program after them (piped or not, and `printenv NAME` too), `export` with no name or `-p`, `declare` and `typeset` with `-p` or no name, a bare `set` and any word that names `/proc/<pid>/environ`. `printenv NAME` is refused because no rule on the name can tell a safe variable from a secret one.

The forms that run a program or only touch the shell stay allowed: `env VAR=x cmd`, `env -u X cmd`, `env -i ... cmd`, `pgrep -f pattern`, `pgrep -l pattern`, `ps -p PID -o pid=`, `ps -Ao pid=,etime=,command=`, `kill -0 PID`, `set -e` and `export NAME=value`. The refusal names the safe replacements: `pgrep -f <pattern>` for process ids, `ps -Ao pid=,etime=,command= | grep <pattern>` for matches with their run time and command, `kill -0 <pid>` for liveness, `[ -n "${NAME-}" ] && echo set` to test that a variable is set without printing it and `awk 'BEGIN{for(k in ENVIRON) print k}' | grep <pattern>` to search variable names without their values. The awk form runs the same in bash and zsh, which `compgen -e` does not, because zsh has no `compgen`.

The rule reads command text with a shell tokenizer cut down from the one in [the env secret guard](../env-secret-guard/README.md). It sees through chains, groups, substitutions, quote tricks, wrappers, `eval` and `bash -c`, and it skips a here-document body unless a shell reads it. It does not see inline code that reads the environment, such as `python3 -c 'import os; print(os.environ)'`, a script file that dumps it, `echo "$NAME"` for one variable or an operand run by a wrapper outside its list, such as `timeout 5 env`. A bash array assignment such as `cmd=(env)` reads as a bare `env` and is refused. The dispatch-guard switch can be set in `hook-flags.env`, a file in the checkout, unlike the switch of the env secret guard. The Codex adapter reads only a string command, and the OpenCode plugin does nothing when the checkout has no skills folder.

### Kills by Pattern

`processKillPatternTarget` in `lib/process-kill-pattern.mjs` refuses a kill that can reach a process you did not start. On macOS an option after the pattern counts as one more pattern. `pkill -f "build" -n` therefore signals every process with `-n` in its command line, terminals included.

| Refused | Still allowed |
|---|---|
| `pkill` with `-f` or `-v`, or without `-x` | `pkill -x <name>` and `pkill -P <pid>` |
| `pkill` or `killall` with an option after the first pattern or name | `killall -9 Dock` |
| `killall` with `-m` or `-r`, or with a user or terminal but no name | `killall Dock` and `killall -l` |
| `killall` or `pkill -x` on a name many sessions share, such as `node`, `zsh` or `claude` | `kill <pid>`, `kill -0 <pid>` and `kill "$PID"` |
| `kill $(pgrep ...)` and `pgrep ... \| xargs kill` | `kill $(pgrep -P <pid>)` and `pgrep` alone |
| `ps ... \| grep ... \| xargs kill` and `kill $(pidof ...)` | `lsof -ti :3000 \| xargs kill` and `kill $(cat server.pid)` |
| `kill` of a variable or loop value that the same command fills from such a search | `kill` of a variable filled from `$!`, a pid file or `lsof`, or one the command does not explain |
| `kill -1` and `kill -9 -1`, which reach every process you own | `kill -1 <pid>`, which sends signal 1 to one process |

The verdict is the pseudo-skill `process-kill-guard` with one `block` violation, `process-kill-pattern`. It travels the same path as the environment verdict, and Pi calls `evaluateProcessKillPattern` for a command with no dispatch. The refusal names the safe way: store the pid when you start the process and run `kill <pid>`.

The rule sees through `sudo`, `env`, `env -S`, `timeout`, `nice`, `caffeinate`, `xargs`, `bash -c` and command chains. It reads command text only. A kill inside a script file stays out of its reach, because the rule never opens the file. It also misses pids that pass through a file, a shell function, `find -exec` or a script that `xargs` starts, such as `xargs sh -c 'kill "$@"'`.

### Heavy Runs Outside the Lock

Set `SYSTEM_HEAVY_RUN_GUARD_ENABLED=1` to turn this rule on. `heavyRunTarget` in `lib/heavy-run-required.mjs` then refuses a command that starts a full suite or build without `heavy-run`. Two suites at once slow every session and make time-limited tests fail on good code.

| Refused | Still allowed |
|---|---|
| `npm test`, `npm run build` and the same scripts through `pnpm`, `yarn` or `bun`, workspace forms included | Any of them after `.skilled/bin/heavy-run run --` |
| `vitest` with no test file, a glob or more than five files | `vitest run` on one to five named test files |
| `node --test` with no file, a folder, a glob or more than five files | `node --test` on one to five named files |
| `cargo` with `build`, `test`, `clippy`, `bench` or `nextest` | `cargo fmt` |
| `swift build`, `swift test` and `xcodebuild` | `xcodebuild -list` and other information options |

The verdict is the pseudo-skill `heavy-run-guard` with one `block` violation, `heavy-run-required`. Pi calls `evaluateHeavyRun` for a command with no dispatch. A script file that starts a suite stays out of its reach.

### Pi Authorization and Audit

Pi's `shouldDenyPiDispatch` checks whether the user request authorizes the named executor before the shared rules run. The request can use the skill name (`cli-claude-code`), a multi-word natural name anywhere (`Claude Code`, `Mistral Vibe`) or a one-word name right after an intent verb (`use codex`, `delegate it to pi`). A name inside a path, or followed by a word such as `hooks` or `extension`, does not count.
The preflight also captures interactive or RPC text on `input` for that check.

`recordDispatch` identifies the dispatch shape, collects metadata and builds one JSONL record. The audit core scrubs and truncates the command, model and target fields before it appends the record to `.skilled/logs/cli-dispatch-audit.log`. A failed audit returns `false` and leaves the completed call alone.

---

## 3. RUNTIME COVERAGE

| Runtime | Event | Entry in this folder | Real file | What the runtime shows |
|---|---|---|---|---|
| Claude | `PreToolUse` and `PostToolUse` on `Bash` | `claude/dispatch-preflight-lint.mjs`<br>`claude/dispatch-audit-posttooluse.mjs` | `.skilled/hooks/cli-dispatch/claude/dispatch-preflight-lint.mjs`<br>`.skilled/hooks/cli-dispatch/claude/dispatch-audit-posttooluse.mjs` | A block reason or advisory. The audit writes no tool output. |
| Codex | `PreToolUse` and `PostToolUse` on `exec|Bash` | `codex/dispatch-preflight-lint.mjs`<br>`codex/dispatch-audit-posttooluse.mjs` | `.skilled/hooks/cli-dispatch/codex/dispatch-preflight-lint.mjs`<br>`.skilled/hooks/cli-dispatch/codex/dispatch-audit-posttooluse.mjs` | A block reason or advisory. The audit writes no tool output. |
| OpenCode | `tool.execute.before` and `tool.execute.after` on `bash` | `opencode/cli-dispatch-audit.js` | `.opencode/plugins/cli-dispatch-audit.js` | Throws the block reason or records the completed call. |
| Pi | `tool_call` preflight and `tool_result` audit | `pi/dispatch-preflight-lint.ts`<br>`pi/dispatch-audit.ts` | `.skilled/hooks/cli-dispatch/pi/dispatch-preflight-lint.ts`<br>`.skilled/hooks/cli-dispatch/pi/dispatch-audit.ts` | A block reason or advisory. The audit writes no tool output. |
| Vibe | `pre_tool` matching `re:bash|process_start|process_write` | `vibe/dispatch-preflight.mjs` | `.vibe/plugins/repo-guards/dispatch-preflight.mjs` | A refusal for blocking rules. Advisories go to stderr. There is no audit adapter. |

Claude registers both adapters in `.claude/settings.json` on `PreToolUse` and `PostToolUse` with a `Bash` matcher and 5-second timeouts. Codex registers both in `.codex/hooks.json` on the same events with matcher `exec|Bash` and 5-second timeouts.

OpenCode loads the plugin from the flat `.opencode/plugins/*.js` glob. Pi discovers `.pi/extensions/dispatch-preflight-lint.ts` and `.pi/extensions/dispatch-audit.ts`. Each entry imports its matching file under `pi/`.

Vibe registers `dispatch-preflight` in `.vibe/hooks.toml` as strict `pre_tool` with matcher `re:bash|process_start|process_write`.

Claude and Codex allow the call when preflight parsing or checks fail. OpenCode catches guard errors and does not block. Pi leaves the call alone if linting throws. Audit adapters run after the tool result and leave that result unchanged.

---

## 4. DIRECTORY TREE

```text
cli-dispatch/
+-- lib/
+-- claude/
+-- codex/
+-- opencode/
+-- pi/
+-- vibe/
```

The runtime folders hold adapter code or an index entry to its real file. The shared cores live in `lib/`.

---

## 5. KEY FILES

| File | Responsibility |
|---|---|
| [Hard-rule core](./lib/dispatch-rule-checks.mjs) | Resolves dispatches and evaluates each skill's hard rules. It also appends the process-environment, process-kill and heavy-run verdicts. |
| [Environment dump rule](./lib/process-env-dump.mjs) | Reads a shell command and names the form that would print a process environment. |
| [Process kill rule](./lib/process-kill-pattern.mjs) | Reads a shell command and says why it would kill processes by pattern or shared name. |
| [Heavy run rule](./lib/heavy-run-required.mjs) | Reads a shell command and names the suite or build it would start outside the lock. |
| [Audit core](./lib/dispatch-audit.mjs) | Builds scrubbed JSONL records and appends them to the audit log. |
| [Hook flag resolver](../shared/hook-flags.cjs) | Resolves the concern switches and master switch. |
| [Hooks index](../README.md) | Lists the runtime coverage matrix and switch index. |
| [Claude settings](../../../.claude/settings.json) | Registers Claude hook commands. |
| [Codex hooks](../../../.codex/hooks.json) | Registers Codex hook commands. |
| [OpenCode plugin](../../../.opencode/plugins/cli-dispatch-audit.js) | Holds the OpenCode preflight and audit handlers. |
| [Pi extension entries](../../../.pi/extensions/dispatch-preflight-lint.ts) and [audit entry](../../../.pi/extensions/dispatch-audit.ts) | Re-export the Pi adapters in this folder. |
| [Vibe hook settings](../../../.vibe/hooks.toml) | Registers the Vibe preflight. |

---

## 6. CONFIGURATION

Both concerns are enabled by default. The heavy run rule inside the preflight is off by default. The resolver treats `1`, `true`, `yes` or `on` as true in any case. Environment values take precedence over `.skilled/hooks/hook-flags.env`.

| Switch | Effect |
|---|---|
| `SYSTEM_DISPATCH_GUARD_DISABLED=1` | Disables preflight checks. |
| `SYSTEM_HEAVY_RUN_GUARD_ENABLED=1` | Turns the heavy run rule on. |
| `SYSTEM_HEAVY_RUN_GUARD_DISABLED=1` | Keeps the heavy run rule off, also when it is enabled. |
| `CLI_DISPATCH_AUDIT_DISABLED=1` | Disables audit records. |
| `SYSTEM_DISPATCH_DISABLED=1` | Disables both dispatch concerns. |
| `SYSTEM_HOOKS_DISABLED=1` | Disables every repository hook. |

---

## 7. VALIDATION

The hard-rule suite is [hard-rule tests](./lib/dispatch-rule-checks.test.mjs). The environment dump suite is [environment dump tests](./lib/process-env-dump.test.mjs). The process kill suite is [process kill tests](./lib/process-kill-pattern.test.mjs). The heavy run suite is [heavy run tests](./lib/heavy-run-required.test.mjs). The audit suite is [audit tests](./lib/dispatch-audit.test.mjs).

Run the smoke test from the repository root.

```bash
SYSTEM_DISPATCH_GUARD_DISABLED=1 node .skilled/hooks/cli-dispatch/claude/dispatch-preflight-lint.mjs < /dev/null
```

Expected result: no output on stdout or stderr and exit status 0.

---

## 8. RELATED

- [Hooks index](../README.md): the runtime coverage matrix and switch index.
- [Shared hook helpers](../shared/README.md): the switch resolver used by adapters.
- [OpenCode plugin index](../../../.opencode/plugins/README.md): the plugin discovery folder.
- [Pi extension index](../../../.pi/extensions/README.md): the extension entries that re-export adapters.
