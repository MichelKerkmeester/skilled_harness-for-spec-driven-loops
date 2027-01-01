---
name: system-skilled-bots
description: "Parent hub for file-defined headless bots and normal agent work on the server: create, run, schedule, status and cloud modes, routed by workflowMode in mode-registry.json."
allowed-tools: [Read, Write, Edit, Bash, Grep, Glob]
version: 0.24.7.0
metadata:
  family: system
---

<!-- Keywords: system-skilled-bots, mode-registry, hub-router, workflowMode, packetKind, skilled-bot-creation, skilled-bot-execution, skilled-bot-scheduling, skilled-bot-status, skilled-bot-cloud, headless-bot, bot-md, bots-cli, launchd, bots chat, bots channel, bots remember, bots skill propose, bots activity, bots routines, bots ui, bots cloud, run this on the server, run this task on my server, run this task on the server, hand this to an agent on the server, fetch the job from the server, what is running on the server, vault, memory, routines, software factory, setup factory, factory bot, factory recipe -->

# Skilled Bots Hub (system-skilled-bots)

> **Work in progress.** Skilled Bots is still under development. Commands, file formats and the terminal screen can change between releases, and some features are unfinished, so expect rough edges and do not rely on it for anything critical yet.

One skill, five modes, one advisor identity. A bot is a `BOT.md` file under a repository's `bots/` folder, run headless by hand, on a launchd schedule or from a queued request. The cloud mode runs a normal task without a bot file on the operator's server, follows the job and fetches its commits. The hub reads `hub-router.json` to resolve a `workflowMode` and delegates through `mode-registry.json`. It holds no per-mode logic: each mode keeps its contract in its own packet, and the backend under `backend/` holds every rule the modes call.

**Version authority.** This file's `version` matches the newest entry under `changelog/`. The hub metadata files carry the same value.

---

## 1. WHEN TO USE

Use this hub for a request about a file-defined bot: writing one, running one, putting one on a schedule or reading what the bots did. Use it too for a normal task without a bot file that shall run on the operator's server. This table lists all 5 mode packets.

| Mode | Use it for | Packet | Command |
|------|------------|--------|---------|
| **skilled-bot-creation** | Write or edit a `BOT.md` from the shipped template or a recipe. The check runs under `/doctor:bots` | `skilled-bot-creation/` | `/bots:create` |
| **skilled-bot-execution** | Run a bot, queue a run, drain the queue or answer a needs-you item, plus `bots chat`, `bots channel`, `bots remember` and `bots skill propose` | `skilled-bot-execution/` | `/bots:run` |
| **skilled-bot-scheduling** | Preview, install or remove a bot's launchd schedule or one bot channel's listener job, and pause, resume, enable or disable a bot | `skilled-bot-scheduling/` | `/bots:schedule` |
| **skilled-bot-status** | Read installed bots, last runs, deliveries and the needs-you inbox, plus `bots activity`, `bots routines` and the `bots ui` screen | `skilled-bot-status/` | `/bots:status` |
| **skilled-bot-cloud** | Run a normal task without a bot file on the operator's server with `bots cloud`, follow the job, fetch its commits under `refs/cloud/<job>` and review them before landing through `sk-git` on the Mac | `skilled-bot-cloud/` | `/bots:cloud` |

`bots inbox` belongs to status and `bots answer` belongs to run. Neither has a mode of its own.

`bots chat` belongs to run as well. Each message it sends is one bot run, and the thread is kept in a conversation file under the state root.

`bots channel` belongs to run as well. It links a chat on any configured network channel to a roster member, so a needs-you item is answered from the chat where it was asked; [messaging-channels.md](./skilled-bot-execution/references/messaging-channels.md) names every channel the runtime ships. `bots setup channel <channel>` takes one channel from nothing to that linked chat. `bots setup` is the command to run first: it takes a whole repository from nothing to a first bot and the drain job, then offers the terminal screen and each channel, every change after a typed yes.

`bots ui` belongs to status too. It opens the terminal screen, a live status surface over the same reads that can also answer a needs-you item.

`bots cloud` belongs to cloud. It runs a normal task without a `BOT.md` on the operator's server, follows the job through `setup`, `start`, `list`, `show`, `tell`, `open`, `stop`, `fetch` and `remove`, and switches the Claude app with `app on|off|status`. Repeating work belongs to a bot. Claude's own cloud sessions on claude.ai are not this mode. Fetched commits are untrusted until read under `refs/cloud/<job>`, and landing and pushing go through `sk-git` on the Mac.

`bots schedule install listen:<channel>` belongs to schedule. It installs a kept-alive job that runs `bots channel listen <channel>` for one bot channel, and `bots status` prints one `listener` line per configured channel. `bots schedule install daemon:signal` and `bots schedule install tunnel:whatsapp` install the Signal daemon and the WhatsApp tunnel, and `bots enable`, `bots disable` and `bots schedule uninstall` take those ids too.

The software factory takes the tickets of one repository to pull requests. `software factory` and `setup factory` route to run. `factory bot` and `factory recipe` route to create.

A bot in `bots/factory.json` is approved, answered and read with `factory.cjs`, never with `bots enable`, `bots answer` or `/bots:schedule`. It is made with `bots setup factory <id>`. `/bots:create` alone does not add it. Print these commands for the person and run none of them.

### When NOT to Use

- A request that names neither a bot nor the software factory nor a cloud job on the operator's server, such as running tests, scheduling a meeting or reading a build status. Those belong to other skills.
- Server operations such as deploy to the server, restart the server, cloud storage or a server error. None of those is this hub.
- Repeating work without a bot file, which belongs to a bot. Claude's own cloud sessions on claude.ai, which are not on the operator's server.
- Checking a repository's bot definitions as a doctor task. Use `/doctor:bots`, which runs the definition checker read-only. `bots workflow check` runs the same checker and prints only the workflow file lines.
- Changing the bots backend itself. That is code work under `backend/`, not a mode of this hub.

---

## 2. SMART ROUTING

`hub-router.json` scores the request against its vocabulary classes. It then selects one `workflowMode`, an ordered bundle or a defer outcome. `mode-registry.json` maps that mode to its packet folder. The root [`ROUTER.md`](./ROUTER.md) holds the hub's routing directive and its fallback checklist.

Take the mode from the compiled front door first: `node .skilled/bin/compiled-route.cjs --hub system-skilled-bots --prompt-file <task-file>` (write the task there with your file tool, never a heredoc). Act on the decision: `route` loads its targets, `clarify` and `defer` ask, `reject` refuses. When the decision lists `resources`, read those files and each target packet's `SKILL.md`, and skip [`ROUTER.md`](./ROUTER.md). Without that key, read `ROUTER.md` first.

Every bot signal is anchored on the word bot or the bot-only term needs-you, because bare verbs like run, schedule and status also name unrelated work. The exceptions are the narrow bot family terms `~link chat`, `software factory` and `setup factory`, and narrow cloud phrases such as `run this on the server`. A request that names no mode defers: ask which mode the reader means, using the table above.

---

## 3. HOW IT WORKS

### Terms

- **`workflowMode`**: the public mode key the hub resolves to one bot packet.
- **`packetKind`**: the axis a mode sits on. Every mode here is `workflow`.
- **`backendKind`**: which backend runs the mode. `template-scaffold` for create, `bots-cli` for the four modes that run a verb of `.skilled/bin/bots.cjs`.
- **advisor routing class**: how the advisor finds a mode. Every mode here is `metadata`, so the advisor routes this hub and the hub picks the mode.
- **needs-you item**: a question a run parked for the operator. Status lists it, and run answers it.
- **`defer`**: the outcome that asks for disambiguation when a bot request names no mode.

### Layout

```text
system-skilled-bots/
  SKILL.md
  README.md
  mode-registry.json
  hub-router.json
  ROUTER.md
  description.json
  graph-metadata.json
  leaf-manifest.json
  changelog/
  manual-testing-playbook/  scenarios of the hub, with an index of the five modes
    z_benchmark/   the reports of past runs, never scenarios
  references/      the feature catalog of the hub, feature-catalog.md leads to the five modes
  assets/          the BOT.md template
  app/             the terminal screen: the bots-tui crate, binary bots-ui
  backend/         the bots backend and its tests
  scripts/         the definition checker and its fixtures
  skilled-bot-creation/     each mode holds its own references/ with a feature catalog and manual-testing-playbook/
  skilled-bot-execution/
  skilled-bot-scheduling/
  skilled-bot-status/
  skilled-bot-cloud/
```

### Companion metadata

- `mode-registry.json` owns the workflow mode, packet kind, backend kind, tool surface, packet identity, aliases and advisor routing class.
- `hub-router.json` owns stage-one policy, signals, vocabulary classes and tie-break order.
- `ROUTER.md` owns the hub routing directive and the stage-two maps that pick the selected mode's leaves.
- `description.json` and the single hub `graph-metadata.json` provide advisor discovery without a second identity for any mode.
- `leaf-manifest.json` is generated from packet resources. Never hand-edit it.

---

## 4. RULES

### ALWAYS

- Resolve packets through `mode-registry.json`. Packet roots are never hardcoded in routing logic.
- Keep this hub thin. Command and backend behavior belongs in the packet and in `backend/`.
- Keep registry modes and router signal keys bidirectionally aligned.
- Replay a real prompt through both routing stages, and each alias against an out-of-domain phrase, whenever aliases or signal classes change.

### NEVER

- Never add a second packet array or a second advisor identity for a hub member.
- Never anchor an alias on a bare verb such as run, schedule or status.
- Never restate a backend rule here. The backend owns every field rule, path and default.

### ESCALATE IF

- A new bot verb fits none of the five modes.
- Registry modes, stage-one signals or generated manifest entries disagree.
- A mode needs a tool its `toolSurface` does not grant.

---

## 5. REFERENCES

- [`mode-registry.json`](mode-registry.json): canonical mode identity and tool surface.
- [`hub-router.json`](hub-router.json): stage-one policy and signal classes.
- [`ROUTER.md`](ROUTER.md): the hub routing directive and its fallback checklist.
- [`README.md`](README.md): operator-facing hub overview.
- [`INSTALL-GUIDE.md`](INSTALL-GUIDE.md): the install steps and their checks. Section 3.18 keeps the disk of a server free with `backend/scripts/server-space.sh`.
- [`USER-GUIDE.md`](USER-GUIDE.md): how to use the CLI, the terminal app, the messaging clients and bot workflows.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`assets/architecture-map.html`](assets/architecture-map.html): how every part connects, as built and as planned, with the HTML system map.
- [`references/feature-catalog/feature-catalog.md`](references/feature-catalog/feature-catalog.md): current-state inventory of the hub, with the catalog of each mode.
- [`manual-testing-playbook/manual-testing-playbook.md`](manual-testing-playbook/manual-testing-playbook.md): manual scenarios of the hub, with the playbook of each mode.
- [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md): the adapted third-party sources and their licences.

The `.skilled/skills/system-skilled-bots/app` Rust crate is written and reviewed against `sk-code` through its [`sk-code-skilled`](../sk-code/sk-code-skilled/SKILL.md) surface, whose Rust set lives in [`references/rust/`](../sk-code/sk-code-skilled/references/rust/) and [`assets/checklists/rust-checklist/`](../sk-code/sk-code-skilled/assets/checklists/rust-checklist/). That set holds no rendering or terminal-state rules for ratatui or crossterm yet, so read [`skilled-bot-status/references/terminal-screen.md`](skilled-bot-status/references/terminal-screen.md) for how the screen draws and holds its state.
