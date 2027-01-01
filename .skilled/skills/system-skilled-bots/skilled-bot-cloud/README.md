---
title: "skilled-bot-cloud"
description: "Cloud mode of system-skilled-bots: run a normal task on the operator's server, follow the job and fetch its commits."
version: 1.0.6.0
---

# skilled-bot-cloud

> The cloud mode of `system-skilled-bots`. It runs a normal task on the operator's server without a `BOT.md`, follows the job through `bots cloud` and fetches its commits under `refs/cloud/<job>`. Fetched commits are untrusted until read. Landing and pushing go through `sk-git` on the Mac.

---

## 1. OVERVIEW

The cloud mode answers a task that is not a bot. Work that repeats belongs to a bot. This mode is not Claude's own cloud sessions on claude.ai. Every call goes through `bots cloud`, and no other Bash runs from this mode.

| Aspect | What it gives you |
|---|---|
| **Use it for** | A normal task without a bot file that shall run on the operator's server. Starting it, listing jobs, showing one job, telling a job something, opening it, stopping it, fetching its commits, reviewing them, landing them on the Mac and removing the job. The Claude app switch. |
| **Command** | `/bots:cloud` |
| **Tools** | Read, Bash (only `node .skilled/bin/bots.cjs cloud`), Grep, Glob. No write or edit tool |
| **Hands off** | Repeating work, which belongs to a bot. Logins, which are the operator's to make. Landing and pushing, which go through `sk-git` on the Mac. Answers to session questions, which the operator gives with `open` in their own terminal |

---

## 2. VERBS

```text
node .skilled/bin/bots.cjs cloud setup [--check] [--server <user@host>] [--key <file>]
node .skilled/bin/bots.cjs cloud start [--name <job>] [--file <path>]
node .skilled/bin/bots.cjs cloud list [--json]
node .skilled/bin/bots.cjs cloud show <job>
node .skilled/bin/bots.cjs cloud tell <job> [--file <path>]
node .skilled/bin/bots.cjs cloud open <job>
node .skilled/bin/bots.cjs cloud stop <job>
node .skilled/bin/bots.cjs cloud fetch <job>
node .skilled/bin/bots.cjs cloud remove <job> [--yes]
node .skilled/bin/bots.cjs cloud app on|off|status
```

`start` takes the task on standard input through a quoted heredoc or with `--file <path>` for a file the operator names, never as a shell argument. `tell` takes the follow-up text on standard input or with `--file <path>` for a file the operator names under the same rule. Before `start`, name the job, say that only the committed state goes to the server and that uncommitted changes stay behind. The operator's request for exactly this start is its yes. Every form is refused inside a bot run.

Setup stores the ssh target in one owner-only settings file only with `--server`, without `--check` and with a key file that exists. `--check` changes nothing and reports the first missing piece in order. When the server answers but the container does not run, setup reports `missing container` and the next step is to start the agents container on the server. A missing OpenCode Go login is a warning, and only the missing Claude login blocks. The server logins are the operator's to make and the agent never handles them.

When the project tracks `.bots-cloud-setup.sh`, `start` runs it in the new copy before the session, so the job has the packages, hooks, plugins and MCP servers of the project. A failed setup is named by `start`, `list` and `show` and does not stop the job. A tracked `.bots-cloud-throwaway` lists the ignored files `remove` need not name.

`list` names each job with one state and marks work the Mac does not have yet. `show` reads one job. `tell` continues a finished or stopped job and refuses while a job works or asks a question. `open` puts the session on the screen of the Mac, which is also where the operator answers a question. It needs a terminal, so the operator runs it in their own terminal. `stop` stops a job and keeps its copy and conversation.

`fetch` writes the commits under `refs/cloud/<job>` and changes no branch and no file of the Mac checkout. The server has no GitHub login. `fetch` names the changed instruction files, hooks and settings it knows. Always run the line `fetch` prints to list every changed path and read those that can act, named or not. `remove` deletes the copy. Run it without `--yes` first. In an agent shell it names any work the Mac does not have and refuses. Add `--yes` only after the operator said yes to the named loss. In an operator terminal it may accept a typed yes.

`app on|off|status` reads or changes the Claude app switch. The switch is off after setup. It works on the reserved job `app`, so `fetch app` and `remove app` work unchanged. Turn it on only when the operator asks. Before asking for that yes, tell the operator that with the switch on the conversation runs through the servers of Anthropic and whoever holds the Claude account can start work on this server.

---

## 3. STATES

| State | What it means | What to do |
|---|---|---|
| **starting** | Still making the copy or starting the session | Wait a moment, then run `list` again. |
| **working** | The session is at work | Let it run. Close the connection if needed. Check later with `list` or `show`. |
| **asks** | The session asks a question or a permission | Print the `open` command for the operator to run in their own terminal. Never answer for the operator. |
| **finished** | The session ended its work | `show`, `fetch`, run the line `fetch` prints to list every changed path and read those that can act, then land through `sk-git` on the Mac after the operator's own yes. |
| **stopped** | The session stopped, including after a restart of the server | `tell <job>` continues it with its conversation, or `remove <job>` when done. |
| **failed** | The session failed | `show <job>` to read why, then `tell <job>` to continue or `remove <job>` when done. |

---

## 4. HOW TO USE

1. Run `bots cloud setup --check` when setup has not been checked. Point any missing Claude login at the operator. A missing OpenCode Go login is a warning.
2. Before `start`, name the job, say that only the committed state goes to the server and that uncommitted changes stay behind. Start a job with `bots cloud start [--name <job>] [--file <path>]` and the task on standard input or in a file named by `--file`.
3. Follow the job with `bots cloud list` or `bots cloud show <job>`. Report the state and the next action.
4. Give the operator the `open <job>` command to run in their own terminal when the job asks a question.
5. Fetch a finished job with `bots cloud fetch <job>`. Run the line `fetch` prints to list every changed path and read those that can act, including the instruction files, hooks and settings that `fetch` names, before landing.
6. Hand the fetched ref to `sk-git` on the Mac to land and push. Landing always needs the operator's own yes.
7. Run `bots cloud remove <job>` without `--yes` first. Report `STATUS=BLOCKED` and ask the operator if it names a loss in an agent shell. Use `--yes` only after the operator said yes to the named loss.
8. Turn the Claude app switch on with `bots cloud app on` only when the operator asks. Before that yes, state that the conversation then runs through the servers of Anthropic and whoever holds the Claude account can start work on this server.

---

## 5. FILES

- `SKILL.md`: the cloud workflow, its rules and its success criteria.
- `ROUTER.md`: the packet machine router.
- `references/cloud-jobs.md`: the verbs, flags, states and the Claude app switch.
- `references/fetched-commits.md`: `refs/cloud/<job>`, the untrusted review and landing through `sk-git`.
- `references/feature-catalog/feature-catalog.md`: what this mode does today, one page per feature.
- `manual-testing-playbook/`: the scenarios a person runs to check it.
- `changelog/`: release notes for this packet.

---

## 6. VERIFICATION

The hub's structural gate verifies the packet's shape:

```bash
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots
```

The run passes when it ends with `OK: parent-skill-check`. A routing replay with a real cloud request confirms the hub selects this mode, because the structural gate asserts presence and never reachability.

---

## 7. RELATED

- [`SKILL.md`](./SKILL.md): the cloud workflow, its rules and its success criteria.
- [`ROUTER.md`](./ROUTER.md): this packet's machine router.
- [`references/cloud-jobs.md`](./references/cloud-jobs.md): the verbs, flags, states and the Claude app switch.
- [`references/fetched-commits.md`](./references/fetched-commits.md): `refs/cloud/<job>`, the untrusted review and landing through `sk-git`.
- [`references/feature-catalog/feature-catalog.md`](references/feature-catalog/feature-catalog.md): the feature inventory of this mode.
- [`manual-testing-playbook/manual-testing-playbook.md`](./manual-testing-playbook/manual-testing-playbook.md): the manual scenarios of this mode.
- `../mode-registry.json`: the packet registration this mode resolves through.
