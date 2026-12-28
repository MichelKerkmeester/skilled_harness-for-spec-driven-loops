---
description: Run a normal task on the server with bots cloud, follow the job and fetch its commits. :auto/:confirm.
argument-hint: "<setup|start|list|show|tell|open|stop|fetch|remove|app> [arguments] [flags] [:auto|:confirm]"
allowed-tools: Read, Write, Bash, Grep, Glob
---

# /bots:cloud Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 0. REQUIRED INPUT

Verbs `show`, `tell`, `open`, `stop`, `fetch` and `remove` need a job id. `start` needs a task on standard input or with `--file <path>`. `tell` needs follow-up text on standard input or with `--file <path>`. `app` needs `on`, `off` or `status`. When the needed input is missing, stop and ask for it. Never infer it from context or conversation history. The task text is never a shell argument. An agent that got the task in chat writes it to a private temp file outside the repository for `--file`, or sends it on standard input with a quoted heredoc.

---

## 1. ROUTER CONTRACT

Route `/bots:cloud` to its presentation contract and workflow YAML. The cloud mode runs a normal task on the operator's server without a `BOT.md`, follows the job with `bots cloud` and fetches its commits to the Mac under `refs/cloud/<job>`.

This command is mutating. Its declared Bash allowlist, the `toolSurface.bashAllowlist` of the cloud mode in `mode-registry.json`, is `node .skilled/bin/bots.cjs cloud`. The frontmatter grants plain `Bash`, so the workflow steps are what hold it to that one command. Every form of `bots cloud` is refused inside a bot run. `fetch` writes a git ref under `refs/cloud/<job>` and changes no branch and no file of the Mac checkout. `remove` deletes the job's copy on the server. Run it without `--yes` first. In an agent shell it names any work the Mac does not have and refuses, so report `STATUS=BLOCKED` and ask the operator. `--yes` follows only the operator's yes to the named loss. `app on` runs only when the operator asks for it, and the agent states first that the conversation then runs through the servers of Anthropic and whoever holds the Claude account can start work on this server. `open` needs a terminal, so the operator runs it in their own terminal and the agent prints its command and ends with `STATUS=BLOCKED`. Landing always needs the operator's own yes. The agent never handles the logins. The `skilled-bot-cloud` packet of `system-skilled-bots` owns the cloud workflow, and the workflow YAML owns setup, execution mode and every command it runs.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation source of truth | `.skilled/commands/bots/assets/bots-cloud-presentation.txt` |
| Auto workflow | `.skilled/commands/bots/assets/bots-cloud-auto.yaml` |
| Confirm workflow | `.skilled/commands/bots/assets/bots-cloud-confirm.yaml` |
| Mode contract | `.skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior. The presentation contract owns user-visible wording and layout.

1. Parse `$ARGUMENTS` for attached suffixes: `:auto` sets `execution_mode = AUTONOMOUS`, `:confirm` sets `INTERACTIVE`, and no suffix uses the confirm workflow.
2. Treat the remaining tokens and flags as workflow inputs rather than execution modes.
3. Read `.skilled/commands/bots/assets/bots-cloud-presentation.txt` and run its setup resolution.
4. Load the workflow YAML bound to the resolved mode from the EXECUTION TARGETS table below.
5. Execute the selected YAML step by step.
6. Use the presentation contract, not this router, for user prompts, the setup display and result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/bots/assets/bots-cloud-auto.yaml` |
| `:confirm` or omitted mode | `.skilled/commands/bots/assets/bots-cloud-confirm.yaml` |

### Every Verb

| Verb | Form |
|------|------|
| `setup` | `[--check] [--server <user@host>] [--key <file>]` |
| `start` | `[--name <job>] [--file <path>]`, with the task on standard input or in the named file |
| `list` | `[--json]` |
| `show <job>` | None |
| `tell <job>` | `[--file <path>]`, with the follow-up text on standard input or in the named file |
| `open <job>` | None |
| `stop <job>` | None |
| `fetch <job>` | None |
| `remove <job>` | `[--yes]` |
| `app` with `on`, `off` or `status` | None |

Every form is refused inside a bot run. The task and follow-up text never come as a shell argument. The mode carries Write only for a private temp file outside the repository, and never edits repository files. `node .skilled/bin/bots.cjs help cloud` prints the CLI usage when the CLI is present.

---

## 5. PRESENTATION BOUNDARY

Startup questions, the setup display, checkpoint display, success and failure output, and next-step text live only in `.skilled/commands/bots/assets/bots-cloud-presentation.txt`.

The router must not invent visible wording for those surfaces. It selects the workflow YAML and the execution mode.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML (`bots-cloud-auto.yaml` for `:auto`, `bots-cloud-confirm.yaml` for `:confirm` or an omitted mode) loads the `skilled-bot-cloud` mode contract and runs the one `bots cloud` verb the request names, step by step.
`:auto` executes autonomously, and still stops for `remove` with a loss, for `app on` and for any landing through `sk-git`.
`:confirm` runs the same steps and stops once, after the verb and its inputs are resolved and before it runs.
All prompts, displays and result wording come from the presentation contract, not this router.
