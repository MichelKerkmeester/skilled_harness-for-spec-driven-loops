---
title: "mcp-click-up: CUPT GLOBAL FLAGS"
description: "Feature catalog for the CUPT GLOBAL FLAGS category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "json output flag"
  - "--json"
  - "structured output mode"
  - "parseable json format"
  - "agent-safe output flag"
  - "offline mode flag"
  - "--offline"
  - "cache-backed offline operation"
  - "no api call mode"
  - "offline flag for cupt"
  - "debug logging flag"
  - "--debug"
  - "enable debug logging"
  - "verbose internal logging"
  - "troubleshoot api errors"
  - "version flag"
  - "--version"
  - "cupt version"
  - "check installed version"
  - "installation verification"
---

# mcp-click-up: CUPT GLOBAL FLAGS

4 flags that apply across multiple cupt commands.

## JSON output flag

--json: per-command flag (not global) on add, list, show, statuses, and teams. Required for agent workflows on those commands.

`--json` is a per-command option, not a global flag — it exists on five commands: `cupt add --json` (prints the created task), `cupt list --json`, `cupt show <id> --json`, `cupt statuses <id> --json`, and `cupt teams --json`. The `notes`, `attach list`, `summary`, `context` and `cupt time status` commands do not accept it. JSON output is stable and parseable where supported.

### How It Works

Use `--json` in agent code on the five commands that support it. Never parse human-readable cupt output — it is not a stable format and may change between versions. Empty list result is `[]` (valid JSON array).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/utils.py` | CLI | JSON serialization across all read commands |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Offline mode flag](#offline-mode-flag)

## Offline mode flag

--offline — use local cache on list and show commands.

Directs `cupt list` and `cupt show` to return data from the local cache without making API calls. Cache is populated by any `cupt list` call or by `cupt prefetch`.

### How It Works

Stale risk: data may be minutes to hours old. Check cache age with `cupt config --show`. The write commands (`done`, `note`, `time`, `tag`) do not accept it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Cache-backed offline operation |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [JSON output flag](#json-output-flag)
- [Debug logging flag](#debug-logging-flag)

## Debug logging flag

--debug — enable verbose internal logging for troubleshooting.

Prints internal debug information: API request URLs, response codes, cache hit/miss events, and config reads. Output goes to stderr.

### How It Works

Use when diagnosing auth failures, slow responses, or unexpected empty results. Do not use in production agent workflows — output is verbose and unstructured.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/main.py` | CLI | Debug logging across all commands |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Offline mode flag](#offline-mode-flag)
- [Version flag](#version-flag)

## Version flag

--version — print the installed cupt version string.

Prints the installed cupt version (e.g. `cupt 0.7.1`) to stdout and exits. Used as an installation verification check.

### How It Works

Always run `cupt --version` as the first step in an install verification sequence. Exit 0 on success. 'command not found' means cupt is not installed or not in PATH.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/main.py` | CLI | Version display |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Debug logging flag](#debug-logging-flag)
