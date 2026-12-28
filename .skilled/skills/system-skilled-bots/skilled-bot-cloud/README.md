---
title: "skilled-bot-cloud"
description: "Cloud mode of system-skilled-bots: run a normal task on the operator's server, follow the job and fetch its commits."
version: 1.0.0.0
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
| **Hands off** | Repeating work, which belongs to a bot. Logins, which are the operator's to make. Landing and pushing, which go through `sk-git` on the Mac. Answers to session questions, which the operator gives with `open` |

---

## 2. VERBS

```text
node .skilled/bin/bots.cjs cloud setup [--check] [--server <user@host>] [--key <file>]
node .skilled/bin/bots.cjs cloud start [--name <job>]
node .skilled/bin/bots.cjs cloud list [--json]
node .skilled/bin/bots.cjs cloud show <job>
node .skilled/bin/bots.cjs cloud tell <job>
node .skilled/bin/bots.cjs cloud open <job>
node .skilled/bin/bots.cjs cloud stop <job>
node .skilled/bin/bots.cjs cloud fetch <job>
node .skilled/bin/bots.cjs cloud remove <job> [--yes]
node .skilled/bin/bots.cjs cloud app on|off|status
```

`start` takes the task on standard input, from a file when it is long, never as part of a shell line. `tell` takes the follow-up text on standard input. Every form is refused inside a bot run.

Setup stores the ssh target in one owner-only settings file. `--check` names each missing piece. The server logins are the operator's to make and the agent never handles them.

`list` names each job with one state and marks work the Mac does not have yet. `show` reads one job. `tell` continues a finished or stopped job and refuses while a job works or asks a question. `open` puts the session on the screen of the Mac, which is also where the operator answers a question. `stop` stops a job and keeps its copy and conversation.

`fetch` writes the commits under `refs/cloud/<job>` and changes no branch and no file of the Mac checkout. The server has no GitHub login. `remove` deletes the copy. Add `--yes` only after the operator said yes to the named loss when the job has work the Mac does not have yet.

`app on|off|status` reads or changes the Claude app switch. The switch is off after setup. It works on the reserved job `app`, so `fetch app` and `remove app` work unchanged. Turn it on only when the operator asks.

---

## 3. STATES

| State | What it means | What to do |
|---|---|---|
| **working** | The session is at work | Let it run. Close the connection if needed. Check later with `list` or `show`. |
| **asks** | The session asks a question or a permission | The operator answers it with `open <job>`. Never answer for the operator. |
| **finished** | The session ended its work | `show`, `fetch`, read `refs/cloud/<job>` and the named instruction files, hooks and settings, then land through `sk-git` on the Mac. |
| **stopped** | The session stopped, including after a restart of the server | `tell <job>` continues it with its conversation, or `remove <job>` when done. |
| **failed** | The session failed | `show <job>` to read why, then `tell <job>` to continue or `remove <job>` when done. |

---

## 4. HOW TO USE

1. Run `bots cloud setup --check` when setup has not been checked. Point any missing login at the operator.
2. Start a job with `bots cloud start [--name <job>]` and the task on standard input.
3. Follow the job with `bots cloud list` or `bots cloud show <job>`. Report the state and the next action.
4. Show `open <job>` to the operator when the job asks a question.
5. Fetch a finished job with `bots cloud fetch <job>`. Read `refs/cloud/<job>` and the instruction files, hooks and settings that `fetch` names before landing.
6. Hand the fetched ref to `sk-git` on the Mac to land and push.
7. Remove the job with `bots cloud remove <job>`. Use `--yes` only after the operator said yes to the named loss.
8. Turn the Claude app switch on with `bots cloud app on` only when the operator asks.

---

## 5. FILES

- `SKILL.md`: the cloud workflow, its rules and its success criteria.
- `ROUTER.md`: the packet machine router.
- `references/cloud-jobs.md`: the verbs, flags, states and the Claude app switch.
- `references/fetched-commits.md`: `refs/cloud/<job>`, the untrusted review and landing through `sk-git`.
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
- [`references/fetched-commits.md`](./references/fetched-commits.md): the untrusted review and landing through `sk-git`.
- `../mode-registry.json`: the packet registration this mode resolves through.
