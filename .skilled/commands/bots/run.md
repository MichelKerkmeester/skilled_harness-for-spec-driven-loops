---
description: Run, queue or drain runs, answer an item, chat, manage channels, remember or propose a skill. :auto/:confirm.
argument-hint: "<bot-id|drain|enqueue|answer|chat|channel|setup|remember|skill|grants|workflow|stop> [arguments] [flags] [:auto|:confirm]"
allowed-tools: Read, Bash, Grep, Glob
---

# /bots:run Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 0. REQUIRED INPUT

`/bots:run` needs a verb and its arguments. The verb is one of `run`, `enqueue`, `drain`, `answer`, `chat`, `channel`, `setup channel`, `remember`, `skill propose`, `grants list`, `grants revoke`, `workflow approve` or `stop`. When `$ARGUMENTS` does not carry them, stop and ask for them. Never infer a bot id or an item id from context or conversation history.

The `channel` verb takes its own action: `link`, `unlink`, `roster`, `list`, `send`, `drain`, `dead`, `resend` or `dismiss`. `dead`, `resend` and `dismiss` are the dead-letter path: `dead` lists it, `resend` sends a message again and `dismiss` drops it. `setup channel <channel>` takes a channel from nothing to a linked chat, and it asks for a typed yes before each install. `channel setup <channel>` is its old name and keeps working, with one line on stderr naming the new one. This route refuses `channel listen`, because a kept-alive listener is a schedule job: use `/bots:schedule install listen:<channel>`.

---

## 1. ROUTER CONTRACT

Route /bots:run to its presentation contract and workflow YAML. Start one bots CLI verb, then report its exit code with its meaning.

Do not run any bots CLI verb from this document. The `skilled-bot-execution` packet of `system-skilled-bots` owns the run workflow, and the workflow YAML owns setup, execution mode and every command it runs.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation source of truth | `.skilled/commands/bots/assets/bots-run-presentation.txt` |
| Auto workflow | `.skilled/commands/bots/assets/bots-run-auto.yaml` |
| Confirm workflow | `.skilled/commands/bots/assets/bots-run-confirm.yaml` |
| Mode contract | `.skilled/skills/system-skilled-bots/skilled-bot-execution/SKILL.md` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior. The presentation contract owns user-visible wording and layout.

1. Parse `$ARGUMENTS` for attached suffixes: `:auto` sets `execution_mode = AUTONOMOUS`, `:confirm` sets `INTERACTIVE`, and no suffix uses the confirm workflow.
2. Treat the remaining tokens and flags as workflow inputs rather than execution modes.
3. Read `.skilled/commands/bots/assets/bots-run-presentation.txt` and run its setup resolution.
4. Load the workflow YAML bound to the resolved mode from the EXECUTION TARGETS table below.
5. Execute the selected YAML step by step.
6. Use the presentation contract, not this router, for user prompts, the setup display and result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/bots/assets/bots-run-auto.yaml` |
| `:confirm` or omitted mode | `.skilled/commands/bots/assets/bots-run-confirm.yaml` |

### Every Verb

| Verb | Arguments and flags |
|------|---------------------|
| `<bot-id>` or `run <bot-id>` | `[--as <name>]` records who started the run |
| `drain` | None of its own |
| `enqueue <bot-id>` | `--source <name> --key <key>`, both required on this route |
| `answer <item-id> <text>` | `[--scope once\|deny\|always\|bypass] [--expires <hours>] [--target <type>:<value>]` |
| `chat <bot-id>` | `--message <text>`, required |
| `channel <action>` | The action and its operands, as section 0 lists them |
| `setup channel <channel>` | `[--check]` only reports |
| `remember <fact>` | One fact |
| `skill propose <run-id>` | One finished run |
| `grants list` | `[--history]` |
| `grants revoke <grant-id>` | One live grant |
| `workflow approve <workflow-id>` | One workflow |
| `stop <bot-id>` | One bot |

Each verb also takes `--repo <path>`. `run` and `drain` also take `--skilled-tree <path>`.

The table holds the forms this route runs. The program itself takes more, such as `enqueue --event-id`, `answer --take-back` and `steer`. `node .skilled/bin/bots.cjs help <verb>` prints every form of one verb.

---

## 5. PRESENTATION BOUNDARY

Startup questions, the setup display, checkpoint display, success and failure output, and next-step text live only in `.skilled/commands/bots/assets/bots-run-presentation.txt`.

The router must not invent visible wording for those surfaces. It selects the workflow YAML and the execution mode.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML (`bots-run-auto.yaml` for `:auto`, `bots-run-confirm.yaml` for `:confirm` or an omitted mode) loads the `skilled-bot-execution` mode contract and runs exactly one verb step by step.
`:auto` executes autonomously.
`:confirm` runs the same steps and stops once, after the verb and its arguments are resolved and before the verb runs.
All prompts, displays and result wording come from the presentation contract, not this router.
