---
title: "Env Secret Guard: Dotenv Protection on Every Runtime"
description: "A runtime-neutral guard that stops an agent from reading or writing a dotenv file, undoes a dotenv write a shell call made anyway and reports a dotenv value in its output, wired on every runtime, with value-free ways to list keys, validate and fingerprint a dotenv file."
trigger_phrases:
  - "env secret guard"
  - "dotenv guard"
  - "block env file reads"
  - "dotenv fingerprint"
  - "ENV_SECRET_GUARD_PEPPER"
version: 1.3.1.0
---

# Env Secret Guard: Dotenv Protection on Every Runtime

---

## 1. OVERVIEW

This guard keeps your API keys away from the model. Every secret in a dotenv file the agent reads would go to the model provider, so the agent may not read or write one. It can still see which keys a file defines.

`env-secret-guard/` keeps dotenv values out of the model's context. A dotenv file is any file named `.env` or `.env.<suffix>`, except the committed template `.env.example`. A symlink whose real target is a dotenv file counts too, and so does a hard link to one under any name, when the link sits in the dotenv file's folder or the dotenv file sits in the project root.

The guard denies two kinds of call. A file tool call (read, write, edit, delete, patch or grep) is denied when any path it names is a dotenv file. A shell call is denied when a reading program is handed a dotenv file. Those programs include `cat`, `grep`, `head` and `cp`. A redirection that reads from or writes into one is denied too.

Running an app that loads its own dotenv file stays allowed. A `node --env-file=.env` start command is the common case. Its values never reach the agent's output.

An agent that needs to know what a dotenv file holds gets three answers that carry no value. They are the keys it defines, the lines that fail to parse and an HMAC-SHA256 fingerprint of one value. Two equal fingerprints mean two equal values. The fingerprint is keyed by `ENV_SECRET_GUARD_PEPPER` from the environment, so a short secret cannot be brute-forced from its digest. With no pepper set, no fingerprint is produced.

The guard also judges the result of a shell call, because a call's text does not show everything it does. Before a shell call it records up to 40 dotenv files in the project, to three folders deep. After the call it puts back any that changed, were deleted or were created. It also looks for a dotenv value in the output.

On OpenCode and Pi a found value is replaced before the model reads it. On Claude Code and Codex the hook runs after the output is delivered. There it can only tell the model and the user that the value reached the session and should be rotated.

An agent may read the guard's own code but not change it. A file tool that writes under `.skilled/hooks/env-secret-guard/` is refused, and so is a shell redirection into it.

Every adapter fails open. A payload it cannot read, or a bug in the guard, allows the call, because a guard bug must never stop an agent from working.

`SYSTEM_ENV_SECRET_GUARD_DISABLED=1` turns the guard and the OpenCode tools off on every runtime. The master switch `SYSTEM_HOOKS_DISABLED=1` does the same. Both are read from the environment of the process that starts the runtime and nowhere else. A line in `hook-flags.env` does not switch this guard off, because that file sits in the checkout where an agent can write it.

---

## 2. HOW IT WORKS

Every adapter imports the core. The core imports nothing from the adapters and writes neither stdout nor stderr. Each adapter owns its own transport and its own output shape.

```text
 Claude Code ─┐
 Codex ───────┤ stdin JSON ──▶ command-hook/env-secret-guard.cjs ─┐
 OpenCode ──── .opencode/plugins/env-secret-guard.js ─────────────┤
 Pi ────────── pi/env-secret-guard.ts ────────────────────────────┼──▶ lib/env-secret-guard.cjs
 Vibe ──────── .vibe/plugins/repo-guards/env-secret-guard.mjs ────┤      listKeys() validate() fingerprint()
 any shell ─── cli/env-secret.cjs keys|validate|fingerprint ──────┘

 every adapter except Vibe, after a registered call ──▶ lib/env-secret-watch.cjs  reviewToolResult()
```

The core judges a call by its text. A route the text does not show gets through, so the after-call watch judges the result instead. `lib/env-secret-watch.cjs` records the project's dotenv files before a shell call and compares them after it. It records up to 40 files of 1 MB or less, to three folders deep. It skips hidden folders and folders named `node_modules`, `vendor`, `dist`, `build` or `target`. It also scans the output for a value the project's dotenv files define.

### Limits

The shell rule covers the common reading programs and redirections. It is not a shell parser, so several routes get past the text check. A program outside its list is one. So is `source .env` followed by printing a variable, a script that hard-codes the path and a path only a real program prints, such as `cat $(ls | grep env)`.

A substitution that only echoes text, such as `$(printf .env)`, is judged by what it prints. An interpreter or a shell handed a dotenv file as an argument is refused, inline code or script file alike.

A command that holds a here-document or a comment is read twice. The second reading leaves out the comments and the here-document bodies, because an apostrophe in either one would hide every command after it. The second reading can only add a refusal.

A body is still judged when a shell or an interpreter in the same pipeline runs it. A group, a loop or a substitution around either one changes nothing. A here-string counts as a body, and so does a script file the same command writes and runs. A body next to a program that is not fed it is text.

A redirection needs no space, so `cat<.env` is judged like `cat < .env`. In a comment, a quote or a here-document body the same characters are text.

What `echo` or `printf` prints is judged when a shell or an interpreter runs it. That covers a pipe, a `<(...)`, a `>(...)` and `eval`. The guard works out the options, the escapes, the `printf` format and a variable the same command sets. Text piped into a script file, a module or inline code is data, so a test that pipes a payload into a hook stays allowed.

Inside `[[ ... ]]` and a `case` pattern a `<` compares or matches text, but the guard reads it as a redirection. So `[[ a<.env ]]` is refused though it reads nothing.

The guard does not follow text that a program computes. In `echo Y2F0IC5lbnY= | base64 -d | bash` it sees the encoded text and not the command.

A program that starts another program is judged by the program it starts. The guard knows `uv run`, `uv tool run`, `uvx`, `poetry run`, `pipenv run`, `npx`, `npm exec`, `bunx`, `pnpm exec`, `pnpm dlx`, `pnpx`, `yarn exec`, `yarn dlx`, `timeout` and `nice`, besides wrappers such as `sudo` and `env`. Any other runner gets past the text check.

Five routes stay open when an apostrophe hides them from the first reading:

- A read after a `$'...'` string that holds an apostrophe.
- A Python, Node or Perl script that the same command writes and runs, when the script does not open the file directly by name.
- A body that a variable carries to a later `bash -c "$s"`.
- A body fed to a function that the same command defines.
- A script file that the same command writes and hands on through `>(...)`, `find -exec` or `eval "$(cat run.sh)"`.

These need no apostrophe:

- Text that a program computes or changes before a shell runs it, or that several commands print in pieces.
- A script that `echo` or `printf` writes to a file, as in `echo 'cat .env' > run.sh; bash run.sh`.
- A command line in a variable that `bash -c "$s"` runs.
- A file name that a pipe hands to a reader, as in `echo .env | xargs cat`.
- A file name in a `$'...'` string.
- Inline code that runs its own input, as in `python3 -c 'exec(input())'`.

The after-call check catches those routes, and it has limits of its own. A write is undone only for a shell call. It covers only dotenv files within three folders of the project root. It runs only when the record taken before the call is under an hour old. A process left running in the background can write after the check has run.

The output scan knows a value only as the dotenv file spells it. A value printed encoded, reversed or split is not found. It skips values shorter than 12 characters, a single plain word and a value that starts with `localhost`, `127.0.0.1` or `0.0.0.0`, with or without a scheme. On Claude Code and Codex it reports a leak after the model has already read it.

The rule that an agent may not change the guard covers file tools and shell redirections. A program such as `sed -i`, `cp` or `rm` aimed at the guard's folder is not judged. Nothing stops an agent from editing a runtime's hook registration.

The runtime deny rules are each runtime's own feature. A live check on a dummy project found the following. Claude Code refused `Read`, `Edit` and `cat` with permissions bypassed, and let `python3 -c` read the file.

A grep over a directory that holds a `.env` is not judged, because ripgrep skips gitignored files by default. A grep family program's first plain argument is its pattern. So `grep -n .env README.md` is allowed and `grep KEY .env` is not.

### Stronger Options

The guard and the deny rules both judge a tool call. Neither can stop a program the agent starts from opening a file by itself. Two things can, and both are yours to switch on.

**Keep the values out of the file.** A dotenv file that holds references has nothing to leak. A secret manager resolves the references into the environment of one command, and the agent's shell never holds them.

| Tool | The file holds | Run the app with |
|---|---|---|
| 1Password CLI | `API_KEY=op://vault/item/field` | `op run --env-file=.env -- npm start` |
| Doppler | no dotenv file | `doppler run -- npm start` |
| Infisical | no dotenv file | `infisical run -- npm start` |
| macOS Keychain | no dotenv file | `API_KEY=$(security find-generic-password -s my-app -w) npm start`, typed by you |

Run those commands yourself or from a script the agent starts and cannot read the output of. An agent that runs `op run -- printenv` sees the values. The after-call scan does not catch that, because it only knows values a dotenv file spells out.

**Let the operating system refuse the read.** A sandbox applies to every process the shell starts, scripts included.

- Claude Code: in your own `~/.claude/settings.json`, switch `sandbox.enabled` on. Then list the dotenv paths under `sandbox.filesystem.denyRead` and `denyWrite`. Set `sandbox.allowUnsandboxedCommands` to `false` too. Without the last one a command can ask to run outside the sandbox.
- Codex: a permission profile can deny a path. It is a beta feature, and it is ignored when a sandbox mode is passed on the command line or the session runs with full access.

These are not shipped in the checkout. A sandbox also blocks ordinary work, so it is a per-person choice.

---

## 3. RUNTIME COVERAGE

| Runtime | Event | Entry in this folder | Real file | What the runtime shows |
|---|---|---|---|---|
| Claude Code | `PreToolUse`, `PostToolUse` | `command-hook/env-secret-guard.cjs`, `command-hook/env-secret-guard-after.cjs` | `.skilled/hooks/env-secret-guard/command-hook/env-secret-guard.cjs` | `permissionDecision: deny`, else `additionalContext` |
| Codex | `PreToolUse`, `PostToolUse` | `command-hook/env-secret-guard.cjs`, `command-hook/env-secret-guard-after.cjs` | `.skilled/hooks/env-secret-guard/command-hook/env-secret-guard.cjs` | `permissionDecision: deny`, else `additionalContext` |
| OpenCode | `tool.execute.after, tool.execute.before` | `opencode/env-secret-guard.js` | `.opencode/plugins/env-secret-guard.js` | a thrown error, else the value replaced and a notice appended |
| Pi | `tool_call`, `tool_result` | `pi/env-secret-guard.ts` | `.skilled/hooks/env-secret-guard/pi/env-secret-guard.ts` | `{ block: true, reason }`, else the value replaced and a notice appended |
| Vibe | `pre_tool` | `vibe/env-secret-guard.mjs` | `.vibe/plugins/repo-guards/env-secret-guard.mjs` | `{ decision: 'deny', reason }` on stdout, exit 0 |

Claude Code and Codex are registered in `hook-registry.json`. The renderer writes `.claude/settings.json` and `.codex/hooks.json`. OpenCode loads the plugin from its own plugin folder. Pi loads an entry file in `.pi/extensions/` that imports the adapter. Vibe registers the hook in `.vibe/hooks.toml` as a strict `pre_tool` hook matching `re:bash|process_start|process_write|read_file|write_file|edit`.

Claude Code denies with `permissionDecision: deny` and judges `Read`, `Write`, `Edit`, `MultiEdit`, `NotebookEdit`, `Grep` and `Bash`. Codex denies with `permissionDecision: deny` and judges `exec`, `Bash`, `apply_patch`, `edit` and `read_file`.

OpenCode denies by throwing an error and judges `read`, `write`, `edit`, `multiedit`, `patch`, `apply_patch`, `grep` and `bash`. Pi denies with `{ block: true, reason }` and judges `read`, `write`, `edit`, `grep`, `bash` and `powershell`. Vibe denies with `{ decision: 'deny', reason }` and judges `bash`, `process_start`, `process_write`, `read_file`, `write_file` and `edit`.

OpenCode also registers the tools `env_secret_list_keys`, `env_secret_validate` and `env_secret_fingerprint`. On the other runtimes the deny message names the CLI instead.

The write undo runs on shell calls only, and the output scan runs on every result the runtime hands the hook. Claude Code and Codex register the after-call hook for shell tools only. The Codex hook installer identifies a hook by its script path. That is why the after-call registration has its own entry file.

Vibe runs the before-call check only, with no dotenv record, write undo or output scan.

### Runtime Deny Rules

One runtime can refuse a dotenv file itself, before any hook runs. The checkout ships that rule as a second layer, so a dotenv file stays closed when the guard is switched off or fails open.

| Runtime | File | What it denies |
|---|---|---|
| Claude Code | `.claude/settings.json`, `permissions.deny` | `Read` and `Edit` of `.env` and `.env.*` at any depth, with `.env.example` carved out. Also covers the shell commands Claude Code recognises as file reads and writes, such as `cat`, `head`, `sed` and a redirect |

Codex, OpenCode, Pi and Vibe have no stable rule of this kind, so the guard is their only layer.

On Claude Code the runtime's rule answers a `Read` or `Edit` first, so the agent sees Claude Code's message there. A shell command is answered by the guard, whose refusal names the value-free CLI.

---

## 4. DIRECTORY TREE

```text
env-secret-guard/
├── README.md
├── lib/
│   ├── env-secret-guard.cjs        # the policy and the value-free inspection functions
│   ├── env-secret-guard.test.cjs   # core, command-hook, Pi and CLI tests
│   ├── env-secret-watch.cjs        # the after-call write check and output scan
│   └── env-secret-watch.test.cjs   # write check, output scan and after-call hook tests
├── cli/
│   └── env-secret.cjs              # keys, validate and fingerprint for any shell
├── command-hook/
│   ├── env-secret-guard.cjs        # Claude Code and Codex, before a call
│   └── env-secret-guard-after.cjs  # the same adapter under its own path, for the after-call registration
├── pi/
│   └── env-secret-guard.ts         # imported by an entry in .pi/extensions/
├── opencode/
│   └── env-secret-guard.js         # link to .opencode/plugins/env-secret-guard.js
└── vibe/
    └── env-secret-guard.ts
```

---

## 5. KEY FILES

| File | Responsibility |
|---|---|
| `lib/env-secret-guard.cjs` | The policy. It classifies a path, reads a shell command, decides a call and answers the three value-free questions. |
| `lib/env-secret-watch.cjs` | The after-call watch. It records dotenv files, undoes a write and scans the output. |
| `cli/env-secret.cjs` | The value-free CLI for any shell. |
| `command-hook/env-secret-guard.cjs` | The adapter for Claude Code and Codex. |
| `command-hook/env-secret-guard-after.cjs` | The after-call entry. It runs the same adapter under its own path. |
| `pi/env-secret-guard.ts` | The Pi extension. |
| `opencode/env-secret-guard.js` | A link to `.opencode/plugins/env-secret-guard.js`. |
| `lib/env-secret-guard.test.cjs` | The core, command-hook, Pi and CLI tests. |
| `lib/env-secret-watch.test.cjs` | The write check, output scan and after-call hook tests. |

The CLI answers the three questions from any shell:

```bash
node .skilled/hooks/env-secret-guard/cli/env-secret.cjs keys .env
node .skilled/hooks/env-secret-guard/cli/env-secret.cjs validate .env.local
ENV_SECRET_GUARD_PEPPER=... node .skilled/hooks/env-secret-guard/cli/env-secret.cjs fingerprint .env API_KEY
```

Each prints one JSON object. Exit 0 is an answer and 2 is bad usage. Exit 1 is any failed inspection: a refusal, a missing key, an unset pepper or an unreadable file. Only a dotenv file or `.env.example` inside the current directory can be inspected.

Make a pepper once with `openssl rand -base64 32` and export it from your shell profile. Never write it into a file in a repository.

---

## 6. CONFIGURATION

| Variable | Default | Meaning |
|---|---|---|
| `SYSTEM_ENV_SECRET_GUARD_DISABLED` | unset | `1` switches the guard off. Environment only |
| `ENV_SECRET_GUARD_PEPPER` | unset | the key for fingerprints |
| `ENV_SECRET_GUARD_WRITE_CHECK` | `restore` | `report` names a changed dotenv file and leaves it as the call left it |
| `ENV_SECRET_GUARD_STATE_DIR` | `$XDG_STATE_HOME/env-secret-guard`, else `~/.local/state/env-secret-guard` | where the record and the backups live |

The record holds a backup copy of each dotenv file it records, so it sits outside the checkout in a folder only its owner can read. A version the guard undid is kept in a `rejected` folder inside the project's record folder, so an edit you made yourself is not lost.

When a tool you run through the agent is meant to write a dotenv file, set `ENV_SECRET_GUARD_WRITE_CHECK=report` or run that command yourself. A command that pulls env values from a host is the common case.

A refusal and an after-call finding are also appended to `.skilled/skills/.state/env-secret-guard.log` when the project has that folder. A refusal line holds the tool name and the refused path or command. An after-call line holds the file path and the key name. No line holds a value.

---

## 7. VALIDATION

Run every command from the repository root, and read its exit status.

```bash
node --test .skilled/hooks/env-secret-guard/lib/env-secret-guard.test.cjs
node --test .skilled/hooks/env-secret-guard/lib/env-secret-watch.test.cjs
node --test .opencode/plugins/tests/env-secret-guard.test.cjs
node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-hook-registrations.cjs --check
node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check
```

Expected result: each test suite reports `fail 0`, each sync check prints a `PASS` line and every command exits 0.

---

## 8. RELATED

- [`../README.md`](../README.md): the hooks tree and its kill-switch index.
- [`../overlay-guard/README.md`](../overlay-guard/README.md): the other deny guard in this tree.
- [`../shared/README.md`](../shared/README.md): the switch resolver and the shared adapter helpers.
- [`../../../.opencode/plugins/README.md`](../../../.opencode/plugins/README.md): the OpenCode plugin inventory.
- [`../../../.vibe/hooks.toml`](../../../.vibe/hooks.toml): the Vibe hook registration.
