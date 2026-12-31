---
title: "mcp-chrome-devtools: CONSOLE AND NETWORK"
description: "Feature catalog for the CONSOLE AND NETWORK category of the mcp-chrome-devtools skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "bdg console"
  - "get console logs cli"
  - "browser console errors"
  - "bdg network cookies"
  - "get browser cookies cli"
  - "set cookie cdp"
  - "bdg har export"
  - "export network trace"
  - "har file analysis"
---

# mcp-chrome-devtools: CONSOLE AND NETWORK

3 features covering console log retrieval, cookie operations, and network trace export.

## Console logs

bdg console --list --json: console messages from the active page under .messages.

`bdg console --list --json 2>&1` returns a JSON object from the active page. It holds `success`, `summary`, `errors`, `warnings` and, with `--list`, `messages`. Each message carries `type` and `text`, not `level`. Without `--json` the command prints human-readable text. Filter errors with `jq '.messages[] | select(.type == "error")'`, or read the deduplicated `.errors`. The retrieval target is under 1 second.

### How It Works

Enable the Runtime domain first (`bdg cdp Runtime.enable`) for full coverage, then list and filter. The console-log-analysis workflow counts errors and extracts `type: text` pairs for reports. On the MCP path the equivalent tool is `list_console_messages`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Helper command list (`bdg console --list`) |
| `references/cdp-patterns.md` §5 | Reference | Console log analysis workflow |
| `INSTALL-GUIDE.md` §6 | Guide | Console pattern and MCP equivalent |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/console-and-network/console-list.md` | Manual playbook | BDG-011 scenario contract |

### Related

- [Eval JavaScript](feature-catalog-dom-and-screenshot.md#eval-javascript)
- [HAR export](#har-export)

## Cookie management

bdg network getCookies and bdg cdp Network.setCookie — read and inject browser cookies.

`bdg network getCookies --json 2>&1` returns the cookie array (empty is valid); `bdg cdp Network.setCookie --params '{"name":"auth_token","value":"...","domain":"example.com","secure":true,"httpOnly":true}' 2>&1` injects one. Delete via `Network.deleteCookies`, clear all via `Network.clearBrowserCookies`.

Cookie values are live session secrets (SKILL.md ALWAYS rule 7). Print names and domains, not values, with `jq 'map({name, domain})'`. Inject a throwaway value, never a real session token. Redact cookie values before quoting any output in a reply, report or file.

### How It Works

Enable the Network domain first (`bdg cdp Network.enable`). The cookie-session workflow exports current cookies to JSON in a scratch folder outside the repository, injects a throwaway auth token, reloads, and screenshots the authenticated state. This is the standard way to test authenticated flows from the terminal. Delete the dump when the test is done and never commit it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/cdp-patterns.md` §4-5 | Reference | Network domain patterns and cookie workflow |
| `INSTALL-GUIDE.md` §6, §8 | Guide | Cookie manipulation and session management examples |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/console-and-network/cookies-retrieval.md` | Manual playbook | BDG-012 scenario contract |

### Related

- [HAR export](#har-export)
- [Context isolation](feature-catalog-mcp-parallel-instances.md#context-isolation)

## HAR export

bdg network har <path> — export network activity as a HAR file.

`bdg network har /tmp/trace.har 2>&1` writes the session's network activity as a HAR file (validate with `jq '.log.version'`). Export target is under 3 seconds.

A HAR file carries `Cookie` and `Authorization` headers verbatim, so it can hold live session cookies and bearer tokens. Write it to a scratch folder outside the repository or to a path the repository ignores. Never commit it. Redact those values before quoting any entry (SKILL.md ALWAYS rule 7).

### How It Works

Enable network tracking first (`bdg cdp Network.enable`), let the page load (`sleep 5`), then export. Analyze with `jq`: slow requests via `select(.time > 1000)`, failures via `select(.response.status >= 400)`. Delete the file when the analysis is done. The performance-baseline script captures a HAR alongside metrics and screenshots and writes them under the temp folder by default.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Helper command list (`bdg network har`) |
| `references/cdp-patterns.md` §5 | Reference | Network monitoring workflow with jq analysis |
| `examples/performance-baseline.sh` | Script | HAR capture in the baseline bundle |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/console-and-network/har-export.md` | Manual playbook | BDG-013 scenario contract |

### Related

- [Cookie management](#cookie-management)
- [Performance baseline](feature-catalog-automation-and-performance.md#performance-baseline)
