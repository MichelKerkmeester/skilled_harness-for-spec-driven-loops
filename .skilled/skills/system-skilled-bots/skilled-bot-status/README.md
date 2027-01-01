---
title: "skilled-bot-status"
description: "Status mode of system-skilled-bots: read installed bots, last runs, deliveries, activity, routines and needs-you items. Read-only."
version: 1.0.17.0
---

# skilled-bot-status

> The status mode of `system-skilled-bots`. It reads installed bots, their last runs and deliveries, the activity groups, the routine bots and the needs-you inbox through `bots list` and `bots show <bot>`, and what a bot did and holds through the pure reads `bots runs`, `bots grants list`, `bots channel list`, `bots remember --list`, `bots workflow check` and `bots help`. It writes nothing in the consumer checkout.

---

## 1. OVERVIEW

The status mode answers what the bots did and what they need. Every read goes through the `bots.cjs` read verbs its allowlist names, and no other Bash runs from this mode. The table names what it covers and what it hands to the sibling modes.

| Aspect | What it gives you |
|---|---|
| **Use it for** | A request to list installed bots, their last run or its delivery. A request to read the needs-you inbox. A request to see what every bot is doing right now. A request to list the routine bots with their start, outcome, switch and failure streak. A request to check whether a schedule needs a reinstall, a run folder vanished or a channel's listener is up. A request to open the terminal screen, which this mode names and the operator runs |
| **Command** | `/bots:status` |
| **Tools** | Read, Bash (only the read verbs its allowlist names), Grep, Glob. No write or edit tool |
| **Hands off** | Answering an inbox item, which the run mode owns through `bots answer`. Changing a schedule, which the schedule mode owns. Opening the terminal screen, which the operator runs in a terminal |

`bots inbox` lives here because reading the inbox is a status read. Every status request reaches this mode through the hub's `skilled-bot-status` signal, or through `/bots:status`.

---

## 2. VERBS

The mode runs the read verbs below. Each takes `--repo <path>` for the consumer checkout.

```text
node .skilled/bin/bots.cjs list --repo <path> [--state <group>] [--json]
node .skilled/bin/bots.cjs show <bot> --repo <path> [--answered] [--json]
node .skilled/bin/bots.cjs status --repo <path>
node .skilled/bin/bots.cjs status --repo <path> --json
node .skilled/bin/bots.cjs activity --repo <path>
node .skilled/bin/bots.cjs activity --repo <path> --json
node .skilled/bin/bots.cjs inbox --repo <path>
node .skilled/bin/bots.cjs routines --repo <path>
node .skilled/bin/bots.cjs routines --repo <path> --json
node .skilled/bin/bots.cjs runs --repo <path> [--json]
node .skilled/bin/bots.cjs runs show <run-id> --repo <path> [--json]
node .skilled/bin/bots.cjs show <bot> --follow --repo <path> [--run <run-id>] [--after <seq>] [--jsonl]
node .skilled/bin/bots.cjs grants list --repo <path> [--json]
node .skilled/bin/bots.cjs channel list --repo <path> [--json]
node .skilled/bin/bots.cjs remember --list --repo <path> [--json]
node .skilled/bin/bots.cjs workflow check --repo <path> [--json]
node .skilled/bin/bots.cjs help [<verb>]
```

The pure reads write nothing: `bots runs` lists every run and `runs show` prints what one did, `grants list` the live standing grants, `channel list` the channels and their listeners, `remember --list` the stored facts, `workflow check` the workflow files against the checker and `help` one verb's usage.

`bots list` lists every bot once in its most urgent group. `bots show <bot>` prints one bot timeline of its schedule, messages, runs and questions. `bots status` lists every installed bot with its last run and delivery, and the open needs-you items, read from the status index, then one `listener <identity> <channel>` line per configured channel. That line names `up`, `degraded`, `credential-rejected`, `halted` or `down`. One `quarantined <identity> <reason> <count> <id,id,...>` line follows per identity and quarantine reason. `--json` returns the same rows as data, with a top-level `listeners` array, a top-level `quarantined` array and a closing `checkout` object. `bots activity` groups every bot as needs you, working, scheduled, done, stopped, failed or recurring, and `--json` returns the groups as one document. `bots inbox` lists open and expired needs-you items. `bots routines` lists every bot with a routine block: its start, what it does, its outcome, the switch it reads as and its failure streak, and `--json` returns the rows as one document. The switch reads as fatigued, disabled, completed, paused or enabled, the first that applies, and fatigued means the failure stop switched the bot off after `fatigueThreshold` failed runs in a row.

`--rebuild` and `--unregister` write, so this mode never runs them. When the index looks stale, name `bots status --rebuild` as the operator's next step. `--unregister` hides an identity's rows without deleting anything, and it is the operator's call too.

`bots show <bot> --follow` prints the steps of one run as they happen: each thinking summary, tool call, result and file change, with known secrets removed. It takes the run in flight, else the newest one, and ends with the run. `--jsonl` prints the lines of the run's `events.jsonl` instead. A run with no steps says `No steps were kept for this run.`, and the form is refused inside a bot run.

`bots ui` opens the interactive terminal screen, a live status surface over the same reads that can also answer a needs-you item. This mode names it and points the operator at it, and never runs it, because the screen needs a terminal. The screen ships only in a source checkout, so the operator builds it first with `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml`. `--ascii` draws plain ASCII glyphs, and `NO_COLOR` draws it without colour. The verb refuses with exit 4 and `ui-unavailable` when the crate is absent, `ui-not-built` when the binary is missing and `ui-contract-mismatch` when the binary speaks another payload contract. Its keys, glyphs, panes, payloads and size floor are in `references/terminal-screen.md`.

---

## 3. READING THE ROWS

A row can report a missing checkout, a changed runner path that needs a reinstall, or a run folder that vanished. Quote each row as the CLI printed it. Then name the mode that acts on it: a needs-you item belongs to the run mode for its answer, and a reinstall belongs to the schedule mode.

---

## 4. HOW TO USE

1. Confirm the repository with `--repo <path>`, or add `--all` to `status` or `inbox` to include retired identities and answered items.
2. Run one of the read verbs with `--repo <path>`, adding `--json` when the reader wants rows as data.
3. Report the rows as printed.
4. Point each open needs-you item at the run mode, and each reinstall at the schedule mode.
5. Name `bots ui` when the reader wants the live screen, and leave it to the operator to run in a terminal.

---

## 5. FILES

- `SKILL.md`: the status workflow, its rules and its success criteria.
- `ROUTER.md`: the packet machine router.
- `references/status-and-inbox.md`: the status verbs and their contract.
- `references/terminal-screen.md`: the bots ui terminal screen, its keys, glyphs, panes, payloads and size floor.
- `references/feature-catalog/feature-catalog.md`: what this mode does today, one page per feature.
- `manual-testing-playbook/`: the scenarios a person runs to check it.
- `changelog/`: release notes for this packet.

---

## 6. VERIFICATION

The hub's structural gate verifies the packet's shape:

```bash
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots
```

The run passes when it ends with `OK: parent-skill-check`. A routing replay with a real status request confirms the hub selects this mode, because the structural gate asserts presence and never reachability.

---

## 7. RELATED

- [`SKILL.md`](./SKILL.md): the status workflow, its rules and its success criteria.
- [`ROUTER.md`](./ROUTER.md): this packet's machine router.
- [`references/status-and-inbox.md`](./references/status-and-inbox.md): the status verbs and their contract.
- [`references/terminal-screen.md`](./references/terminal-screen.md): the bots ui terminal screen, its keys, glyphs, panes, payloads and size floor.
- [`references/feature-catalog/feature-catalog.md`](references/feature-catalog/feature-catalog.md): the feature inventory of this mode.
- [`manual-testing-playbook/manual-testing-playbook.md`](./manual-testing-playbook/manual-testing-playbook.md): the manual scenarios of this mode.
- [`../README.md`](../README.md): the hub overview with all five modes.
- [`../mode-registry.json`](../mode-registry.json): the packet registration this mode resolves through.
