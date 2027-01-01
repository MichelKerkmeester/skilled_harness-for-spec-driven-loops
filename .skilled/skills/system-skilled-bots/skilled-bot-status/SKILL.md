---
name: skilled-bot-status
description: "Status mode of system-skilled-bots: read every bot with bots list or one bot's timeline with bots show. Read-only."
allowed-tools: [Read, Bash, Grep, Glob]
version: 0.2.4.0
---

# Bots Status

The status mode of the `system-skilled-bots` hub. It reads what the bots did and what they need through two read verbs, `bots list`, every bot once in its most urgent group, and `bots show <bot>`, one bot's timeline of its schedule, messages, runs and questions. `bots show <bot> --follow` prints the steps of one run as they happen, the run in flight else the newest one. It stays open until the run ends and is refused inside a bot run. The four older reads, `bots status`, `bots activity`, `bots inbox` and `bots routines`, keep working under their old names, each printing one line on stderr that names its new verb. The line does not print for a `--json` call. It does not print for a `--with` read. It does not print in a scheduled fire or inside a bot run. It does not print for help or a bad command line. The pure reads `bots runs`, `bots grants list`, `bots channel list`, `bots remember --list`, `bots workflow check` and `bots help` answer what a bot did and what it holds, and the mode runs no other Bash command. It writes nothing in the consumer checkout. `bots status` also prints one `listener` line per configured channel and one `quarantined` line per identity and quarantine reason, and `--json` carries them in a top-level `listeners` array and a top-level `quarantined` array, followed by the `checkout` object that names this checkout's identity and bots. `bots inbox` lives here because reading the inbox is a status read. `bots activity` groups every bot as needs you, working, scheduled, done, stopped, failed or recurring. `bots routines` lists each routine bot with its start, what it does, its outcome, the switch it reads as and its failure streak. The switch reads as fatigued, disabled, completed, paused or enabled, the first that applies, and fatigued means the failure stop switched the bot off after `fatigueThreshold` failed runs in a row. `bots ui`, which bare `bots` on a terminal also opens, belongs to this mode too: it opens the interactive terminal screen, which this mode names and points the operator at but never runs, because the screen needs a terminal.

---

## 1. WHEN TO USE

Use this packet when the `system-skilled-bots` hub selects the `skilled-bot-status` mode, or when `/bots:status` names it.

- A request to list installed bots, their last run or its delivery.
- A request to read the needs-you inbox.
- A request to see what every bot is doing right now, grouped by state.
- A request to list the routine bots with their start, outcome, switch and failure streak.
- A request to check whether a schedule needs a reinstall, a run folder vanished or a channel's listener is up.
- A request to open the terminal screen. This mode names `bots ui` and the operator runs it, because the screen needs a terminal.

### When NOT to Use

- Answering an inbox item. The run mode owns `bots answer`.
- Changing a schedule. The schedule mode owns that.

Do not invoke this packet as a separate advisor identity. Routing belongs to the parent hub.

---

## 2. SMART ROUTING

The parent hub resolves this packet through `mode-registry.json`: `hub-router.json` scores the
request, the winning `workflowMode` names this packet, and the hub loads this `SKILL.md` first.

The hub's root `ROUTER.md` stops at the packet: it names this packet and its first leaves, and the
packet's own `ROUTER.md` maps the intents that pick among the material this folder holds. That file,
not the hub router, is where a packet-local resource selection is decided.

A request that matches no registered intent returns `UNKNOWN_FALLBACK`, never a silent default.
That fallback asks for disambiguation instead of guessing a verb.
The machine router, its intent signals and its resource map live in
[`ROUTER.md`](./ROUTER.md). Read that file before loading a packet-local resource.

---

## 3. HOW IT WORKS

1. Confirm the repository with `--repo <path>`, or add `--all` to `status` or `inbox` to include retired identities and answered items.
2. Run `node .skilled/bin/bots.cjs list` for every bot, or `node .skilled/bin/bots.cjs show <bot>` for one bot's timeline, with `--repo <path>`, adding `--json` when the reader wants rows as data. A request to see what a run does or did step by step runs `node .skilled/bin/bots.cjs show <bot> --follow`, with `--run <run-id>` for an earlier run. A request that names an older read runs it under its old name: `node .skilled/bin/bots.cjs status`, `node .skilled/bin/bots.cjs activity`, `node .skilled/bin/bots.cjs inbox` or `node .skilled/bin/bots.cjs routines`. A request for a pure read runs `node .skilled/bin/bots.cjs runs`, `runs show <run-id>`, `grants list`, `channel list`, `remember --list`, `workflow check` or `help [<verb>]`, none of which writes a file. These are the only Bash commands this mode runs, the list `mode-registry.json` declares.
3. Report the rows as printed, and name the mode that acts on any row that needs action.
4. Name `bots ui` when the reader wants the live screen, and leave it to the operator to run in a terminal. This mode never runs it.

---

## 4. RULES

### ALWAYS

- Quote the rows as the CLI printed them.
- Point an open needs-you item at the run mode for its answer.

### NEVER

- Never write in the consumer checkout from this mode.
- Never run `--rebuild` or `--unregister`. Both write, so name them as the operator's next step.
- Never run any Bash command other than the read verbs the opening paragraph names. `bots ui` is named for the operator and never run from this mode, because the screen needs a terminal.
- Never answer, enqueue or install from this mode.

### ESCALATE IF

- The status index looks stale. Name `bots status --rebuild` as the operator's step, because it rewrites the index under the state root and applies retention, which can delete old run folders and closed needs-you items.
- A row reports a missing checkout.

---

## 5. REFERENCES

- [`ROUTER.md`](./ROUTER.md): this packet's machine router.
- [`references/status-and-inbox.md`](./references/status-and-inbox.md): the status verbs and their contract.
- [`references/terminal-screen.md`](./references/terminal-screen.md): the bots ui terminal screen, its keys, glyphs, panes, payloads and size floor.
- [`README.md`](./README.md): packet overview.
- `../mode-registry.json`: authoritative packet registration.
- `../hub-router.json`: parent routing policy.

---

## 6. SUCCESS CRITERIA

- The rows of the verb that ran are reported as printed, with the next mode named for each row that needs action.

---

## 7. INTEGRATION POINTS

- Input: requests routed from the `system-skilled-bots` hub, or `/bots:status`.
- Output: the status result, with the command run and its exit status.
