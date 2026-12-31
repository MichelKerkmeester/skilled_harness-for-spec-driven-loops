---
title: "mcp-bladebro: LIMITS AND SAFETY"
description: "Feature catalog for the LIMITS AND SAFETY category of the mcp-bladebro skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "capability gaps and handoffs"
  - "bladebro har"
  - "bladebro lighthouse"
  - "bladebro limits"
  - "consent gates and blocked verdicts"
  - "bladebro blocked verdict"
  - "bladebro stealth consent"
  - "bladebro safety rules"
---

# mcp-bladebro: LIMITS AND SAFETY

## Capability gaps and handoffs

Bladebro has no HAR export, heap snapshot, performance trace, Lighthouse audit, raw CDP passthrough or cross-origin iframe content, so those requests go to the sibling modes.

The packet never claims these from Bladebro. When a task meets one, the agent routes it to the covering mode of the `mcp-browser-use` hub instead of improvising a substitute.

### How It Works

#### Handoff Table

| Gap in Bladebro | Covering mode |
|---|---|
| HAR export | `mcp-chrome-devtools`, through `bdg network har` |
| Heap snapshot or performance trace | `mcp-chrome-devtools` |
| Lighthouse audit | `mcp-chrome-devtools`, MCP `lighthouse_audit` only |
| Raw CDP passthrough | `mcp-chrome-devtools` |
| Cross-origin iframe content | `mcp-chrome-devtools` CDP frame methods, or `mcp-aside-devtools` Playwright frames |
| Deterministic signed-in proof, REPL replay or evidence capture | `mcp-aside-devtools` |

#### Edge Cases

Extensions and session video recording are outside the upstream tool surface. Interactive challenges can end a task with a `blocked:` verdict, which is a stop rather than a gap to route around. Switching transport never closes a gap, because the CLI and MCP share the same handlers.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | The limits table and the never-claim rule |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/README.md` | Shared | The hand-off summary for the mode |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Reference | Rule set that forbids claiming these capabilities |
| `../../mcp-chrome-devtools/references/feature-catalog.md` | Reference | The covering mode's capability inventory |

### Related

- [Consent gates and blocked verdicts](#consent-gates-and-blocked-verdicts) - The stop rules that sit beside these gaps

## Consent gates and blocked verdicts

**Consent gates and blocked verdicts (R-SEC-1, R-SEC-2, R-SEC-3)**

Real-browser lanes and stealth runs need an explicit operator request, a chosen profile and a confirmed site, and a `blocked:` verdict ends the task without a retry.

Real-browser lanes and stealth runs need an explicit operator request, a chosen profile and a confirmed site, and a `blocked:` verdict ends the task without a retry.

The packet's three safety rules bind every lane and both transports. They decide which actions an agent refuses, regardless of what the binary would accept.

### How It Works

#### Consent Checklist

Before control passes to an `rb` lane, five things hold. The operator asked for a real-browser lane in this request. The operator chose the profile and the account. For a stealth run, the operator confirmed the target site's terms of service and access rules. Only one writer acts on that account or profile. Detection output is captured fresh, with cookie and credential values redacted.

#### Blocked Verdicts

A `blocked:` verdict is terminal. The agent reports it and stops. It never re-issues the action, swaps fingerprints or otherwise routes around the challenge. A pause on MFA, a CAPTCHA or an approval goes back to the operator.

#### Install Gate

Installing, updating or rolling back Bladebro needs an operator yes. The first install is pinned to 4.8.2 with a digest check against the release sidecars. The update job needs that yes once, when it is installed, and moves only to releases that pass its checks.

#### Recorded Results

The playbook's global preconditions put these gates in front of every real-browser scenario. The two 2026-11-21 records document the operator's approval of the browser, the profile and the target before the real-browser steps ran, and the 14-step record states that `profile` mode was never used. The 2026-11-22 record keeps verdicts only, so it neither confirms nor contradicts the gates. No recorded run met a `blocked:` verdict, so the stop rule is binding packet guidance rather than observed behavior.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | Shared | The verbatim safety rules and the escalation list |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/browser-lanes.md` | Shared | The consent checklist before an `rb` lane |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/manual-testing-playbook.md` | Manual playbook | Global preconditions that gate the real-browser scenarios |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/2026-11-21--manual-testing-playbook--macos-live/README.md` | Benchmark | Records the operator approvals behind the run |

### Related

- [Capability gaps and handoffs](#capability-gaps-and-handoffs) - Requests Bladebro routes away
