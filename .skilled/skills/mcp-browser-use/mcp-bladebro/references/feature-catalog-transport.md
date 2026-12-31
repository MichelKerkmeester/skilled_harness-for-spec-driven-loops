---
title: "mcp-bladebro: TRANSPORT"
description: "Feature catalog for the TRANSPORT category of the mcp-bladebro skill."
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "cli lane and output envelope"
  - "bladebro cli"
  - "bladebro json output"
  - "bladebro exit codes"
  - "mcp lane through code mode"
  - "bladebro mcp"
  - "bladebro code mode"
  - "bladebro call_tool_chain"
---

# mcp-bladebro: TRANSPORT

## CLI lane and output envelope

**CLI lane and output envelope (bladebro)**

The `bladebro` CLI is the default transport, with a persistent daemon, a `--json` envelope carrying `ok`, `is_error` and `text`, and exit codes 0, 1 and 2.

The `bladebro` CLI is the default transport, with a persistent daemon, a `--json` envelope carrying `ok`, `is_error` and `text`, and exit codes 0, 1 and 2.

The CLI and the MCP server call the same five handlers, so picking the CLI never adds or removes a browser capability. The choice is about transport only: the CLI fits standalone work, and Code Mode fits composition with other tools.

### How It Works

#### Lane Rule

The agent runs `command -v bladebro`, then `bladebro doctor`, then `bladebro --version` before the first action in a session. When the binary is present and the doctor passes, the CLI is the transport. When the binary is missing, or the task needs composition, parallel isolated sessions or an MCP-only capability, the MCP lane takes over. When neither works, the agent reports the install command and stops.

#### Daemon Lifetime

The first command starts a background daemon that keeps one browser for every later command. `--no-daemon` runs one command with its own browser. `bladebro stop` shuts down the owned daemon and browser. A running daemon keeps its launch settings, so it is stopped after a configuration change.

#### Output Envelope

With `--json`, stdout holds one object with `ok`, `is_error` and `text`, plus `image_path` for a saved screenshot. Logs go to stderr. Exit code 0 is success, 1 is a command that ran and failed, and 2 is a usage error such as an unknown flag. A failed command's text carries the page state for recovery.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | Lane rule, detection order and the exit-code rule |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/cli-reference.md` | Shared | CLI results, daemon lifetime and configuration |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/agent-browser/see-content.md` | Manual playbook | Checks the JSON envelope and exit code on a live read |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded envelopes and exit codes from the macOS run |

### Related

- [MCP lane through Code Mode](#mcp-lane-through-code-mode) - The fallback transport through Code Mode

## MCP lane through Code Mode

**MCP lane through Code Mode (bladebro mcp)**

`bladebro mcp` is a local stdio server with the same five tools, reached from Code Mode through the registered `bladebro` manual with synchronous calls.

`bladebro mcp` is a local stdio server with the same five tools, reached from Code Mode through the registered `bladebro` manual with synchronous calls.

The MCP lane changes the transport, not the capability. It is the route when the binary is unavailable to the caller, or when browser work has to chain with other Code Mode tools or run in parallel isolated sessions.

### How It Works

#### The Manual

`.utcp_config.json` carries one manual named `bladebro`: a stdio server that runs `bladebro mcp` with an empty `env`, because the server needs no credential. The packet states the exact JSON once, in `assets/utcp-bladebro-manual.md`, and checks it with `jq` instead of adding it again. Launching through `npx -y bladebro@4.8.2 mcp` pulls the package at launch, which counts as an install and needs an operator yes.

#### Discovery Before Invocation

A Code Mode session that loaded the manual runs `list_tools()` or `search_tools("bladebro")`, then `tool_info()` on the match, and calls the `Access as:` form it prints. The live macOS run found `bladebro.bladebro_{act,see,state,run,vision}`. Names can change with the installed version, so they are confirmed in every session rather than hardcoded.

#### Synchronous Calls

A tool call returns its result directly, so a call is written as `return bladebro.bladebro_see({...})`. On an earlier Code Mode server build a call written with `await` failed with `await is only valid in async functions`. `@utcp/code-mode` 1.2.12 wraps the code in an async function and accepts it. Browser work sits in `try/finally` so the stdio process closes.

#### Parallel Isolated Sessions

Each MCP server process owns one Bladebro data root. Parallel isolated sessions need one process per `BLADE_HOME` or `BLADE_FRESH=1`. A second manual for that purpose is an operator-approved configuration change, and none is registered.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/mcp-wiring.md` | Shared | The manual, discovery steps and parallel sessions |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/assets/utcp-bladebro-manual.md` | Shared | The registered manual JSON, stated once |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` | Script | Read-only stdio handshake and manual check |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/mcp-lane/mcp-tools-and-code-mode.md` | Manual playbook | Stdio tool list, Code Mode discovery and one live call |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Recorded discovery output and the synchronous-call finding |

### Related

- [CLI lane and output envelope](#cli-lane-and-output-envelope) - The default CLI transport
