---
title: "mcp-chrome-devtools: PROTOCOL DISCOVERY"
description: "Feature catalog for the PROTOCOL DISCOVERY category of the mcp-chrome-devtools skill."
version: 1.0.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "list cdp domains"
  - "bdg cdp --list"
  - "what cdp domains exist"
  - "bdg cdp --describe"
  - "describe cdp domain"
  - "cdp method signature"
  - "bdg cdp --search"
  - "search cdp methods"
  - "find cdp method by keyword"
  - "bdg cdp command"
  - "raw cdp method"
  - "execute cdp with parameters"
---

# mcp-chrome-devtools: PROTOCOL DISCOVERY

4 features covering progressive disclosure of the CDP surface — always discover before executing.

## List CDP domains

bdg cdp --list — enumerate all CDP domains (Page, Network, Runtime, DOM, ...).

`bdg cdp --list` enumerates the 53 CDP domains available in the live browser (Page, Network, Runtime, DOM, and more). This is step one of progressive disclosure: discover before executing, never hardcode method lists.

### How It Works

Because the list comes from the live protocol catalog, it is always current — the anti-pattern is guessing method names and getting `Error: Method not found`. Follow with `--describe` on the discovered domain.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Discovery command list |
| `references/cdp-patterns.md` §7 | Reference | Progressive-disclosure before/after pattern |
| `INSTALL-GUIDE.md` §6 | Guide | Discovery command reference |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/protocol-discovery/list-cdp-domains.md` | Manual playbook | BDG-005 scenario contract |

### Related

- [Describe domain or method](#describe-domain-or-method)
- [Search CDP methods](#search-cdp-methods)

## Describe domain or method

bdg cdp --describe <domain|method> — method signatures for a domain or one method's parameters.

`bdg cdp --describe Page` returns a Page domain summary with command and event counts and names no methods; `bdg cdp Page --list` lists the methods (navigate, reload, captureScreenshot, ...).

### How It Works

Step two and three of progressive disclosure: after `--list` finds the domain, `--describe` confirms the exact method name and signature before execution. This eliminates trial-and-error and keeps documentation current with the live browser.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Discovery command list |
| `references/cdp-patterns.md` §7 | Reference | Discovery pattern with validation checkpoints |
| `INSTALL-GUIDE.md` §6 | Guide | Discovery command reference |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/protocol-discovery/describe-page-domain.md` | Manual playbook | BDG-006 scenario contract |

### Related

- [List CDP domains](#list-cdp-domains)
- [Raw CDP execution](#raw-cdp-execution)

## Search CDP methods

bdg cdp --search <term> — find CDP methods by keyword.

`bdg cdp --search screenshot` returns matching methods (e.g. `Page.captureScreenshot`) from the live CDP catalog. Use-case driven discovery: search `cookie`, `performance`, `DOM`, or `intercept` to find the right method family.

### How It Works

Search is the shortcut when you know the capability but not the domain. Combine with `--describe` on the hit to confirm the signature before executing.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Discovery command list |
| `references/cdp-patterns.md` §7 | Reference | Finding methods by use case |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/protocol-discovery/search-cdp-method.md` | Manual playbook | BDG-007 scenario contract |

### Related

- [Describe domain or method](#describe-domain-or-method)
- [List CDP domains](#list-cdp-domains)

## Raw CDP execution

bdg cdp <Method> ['<json>'] — execute any discovered CDP method with optional JSON parameters.

`bdg cdp Page.reload 2>&1` executes a CDP method directly; `bdg cdp Network.setCookie --params '{"name":"x","value":"y"}' 2>&1` passes JSON parameters. This is the full-surface escape hatch beyond the helper commands — the CLI reaches 300+ methods across 53 domains.

### How It Works

Requires an active session and a discovered method name (never assume names without discovery — SKILL.md NEVER rule 5). Domain patterns for Page, DOM, Network, Runtime, Memory, and Performance live in the CDP patterns reference; prefer helper commands (`bdg dom query`, `bdg console --list`) when one exists.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `SKILL.md` §7 | CLI | Raw CDP command reference |
| `references/cdp-patterns.md` §4 | Reference | Per-domain CDP command patterns |
| `INSTALL-GUIDE.md` §6 | Guide | Raw CDP examples |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/protocol-discovery/describe-page-domain.md` | Manual playbook | Discovery precondition (BDG-006) |

### Related

- [Search CDP methods](#search-cdp-methods)
- [Viewport emulation](feature-catalog-dom-and-screenshot.md#viewport-emulation)
