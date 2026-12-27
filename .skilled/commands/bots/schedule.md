---
description: Preview, install or remove a bot's schedule or job, or enable, disable, pause or resume it. :auto/:confirm.
argument-hint: "<preview|install|uninstall|enable|disable|pause|resume> <bot-id|job-id> [flags] [:auto|:confirm]"
allowed-tools: Read, Bash, Grep, Glob
---

# /bots:schedule Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 0. REQUIRED INPUT

`/bots:schedule` needs an action and a bot id. When `$ARGUMENTS` does not carry them, stop and ask for them. Never infer a bot id from context or conversation history. The action is preview, install, uninstall, enable, disable, pause or resume.

The reserved id `drain` names this repository's queue-drain job. The id `intake:<provider>` names the webhook listener job for clickup, github or linear, and takes install, uninstall, enable and disable.

The id `listen:<channel>` names one bot channel's kept-alive listener job, on install, uninstall, enable and disable. The channel is any network channel the runtime names: every `CHANNEL_NAMES` entry except `terminal`, with `listen:imessage` installing only under launchd on a Mac. Any other name is refused `listen-channel-invalid`, and the refusal names the accepted ones. The id `daemon:signal` names the Signal daemon job and `tunnel:whatsapp` names the WhatsApp tunnel job, and both take the same four verbs. A plain install of either pins the host tool found on PATH, so an install with no tool, or a tunnel with no recorded kind, is refused `tool-path-invalid` or `tunnel-kind-invalid` and names `bots setup channel <channel>`. The id `tunnel:intake` names the event intake's tunnel job on the same four verbs. It runs the named `skilled-bots-intake` tunnel and sends every request to `127.0.0.1` on the intake's port, so GitHub events reach a host with no inbound port. It needs `cloudflared` on PATH, and a quick tunnel is refused `tunnel-kind-invalid`. The id `gateway` names this repository's kept-alive credential gateway job, which holds the provider keys a bot with `gateway: true` reaches its model through, on the same four verbs. The ids `bridge` and `factory` name the job of the shared state service and the job of the software factory, on the same four verbs.

Seven optional flags pass through to the workflow. `--repo <path>` names the consumer checkout. `--skilled-tree <path>` names the primary Skilled checkout for `schedule install` and is passed only when the operator supplies it. `--full-access` applies to `schedule install` only: it keeps a definition's danger-full-access sandbox instead of capping it to workspace-write, and it needs a tty. `--metered` applies to `schedule install` only: it lets the job start with `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AZURE_OPENAI_API_KEY`, `CODEX_API_KEY`, `MISTRAL_API_KEY` or `OPENAI_API_KEY` in its environment, which bills an API budget. Without it such an install is refused `metered-key-in-unit`, and an install whose scheduler environment cannot be read is refused `scheduler-env-unreadable`. `--port <n>` applies to `schedule install intake:<provider>` and `schedule install tunnel:intake` only, from 1024 to 65535. `--tunnel named|own` applies to `schedule install tunnel:intake` only: `named` is the default, and `own` installs nothing and prints the loopback address an own TLS reverse proxy forwards to. `--team <id>` applies to `schedule install intake:clickup` only and names the ClickUp team its poll reads.

---

## 1. ROUTER CONTRACT

Route /bots:schedule to its presentation contract and workflow YAML. Run one schedule or posture verb of the bots CLI, then read the bot's status row or, for a listener job, its channel's listener line. The other jobs draw no status line, so their own output is the result.

Do not run any bots CLI verb from this document. The `skilled-bot-scheduling` packet of `system-skilled-bots` owns the schedule workflow, and the workflow YAML owns setup, execution mode and every command it runs.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation source of truth | `.skilled/commands/bots/assets/bots-schedule-presentation.txt` |
| Auto workflow | `.skilled/commands/bots/assets/bots-schedule-auto.yaml` |
| Confirm workflow | `.skilled/commands/bots/assets/bots-schedule-confirm.yaml` |
| Mode contract | `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/SKILL.md` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior. The presentation contract owns user-visible wording and layout.

1. Parse `$ARGUMENTS` for attached suffixes: `:auto` sets `execution_mode = AUTONOMOUS`, `:confirm` sets `INTERACTIVE`, and no suffix uses the confirm workflow.
2. Treat the remaining tokens and flags as workflow inputs rather than execution modes.
3. Read `.skilled/commands/bots/assets/bots-schedule-presentation.txt` and run its setup resolution.
4. Load the workflow YAML bound to the resolved mode from the EXECUTION TARGETS table below.
5. Execute the selected YAML step by step.
6. Use the presentation contract, not this router, for user prompts, the setup display and result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/bots/assets/bots-schedule-auto.yaml` |
| `:confirm` or omitted mode | `.skilled/commands/bots/assets/bots-schedule-confirm.yaml` |

### Every Job And Flag

| Job id | Actions it takes |
|--------|------------------|
| `<bot-id>` | All seven |
| `drain`, `gateway`, `bridge`, `factory`, `listen:<channel>`, `daemon:signal`, `tunnel:whatsapp`, `tunnel:intake` and `intake:<provider>` | `install`, `uninstall`, `enable` and `disable` |

| Flag | Where it applies |
|------|------------------|
| `--repo <path>` | Every action |
| `--skilled-tree <path>`, `--full-access` and `--metered` | `install` |
| `--port <n>` | `install intake:<provider>` and `install tunnel:intake` |
| `--team <id>` | `install intake:clickup` |
| `--tunnel named\|own` | `install tunnel:intake` |

Section 0 says what each flag does. `node .skilled/bin/bots.cjs help schedule` prints every form, `preview --json` among them.

---

## 5. PRESENTATION BOUNDARY

Startup questions, the setup display, checkpoint display, success and failure output, and next-step text live only in `.skilled/commands/bots/assets/bots-schedule-presentation.txt`.

The router must not invent visible wording for those surfaces. It selects the workflow YAML and the execution mode.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML (`bots-schedule-auto.yaml` for `:auto`, `bots-schedule-confirm.yaml` for `:confirm` or an omitted mode) loads the `skilled-bot-scheduling` mode contract and runs exactly one schedule or posture verb step by step.
`:auto` executes autonomously.
`:confirm` runs the same steps and stops once, before the verb runs, because an install writes and loads a launchd agent, or systemd user units on Linux.
All prompts, displays and result wording come from the presentation contract, not this router.
