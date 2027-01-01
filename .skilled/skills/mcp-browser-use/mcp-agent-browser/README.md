---
title: "mcp-agent-browser"
description: "Agent-browser mode of mcp-browser-use: headless CLI work by snapshot and ref with eye-and-hand clicks for canvas pages and checked automatic updates."
version: 1.0.5.0
---

# mcp-agent-browser

The agent-browser mode of the `mcp-browser-use` hub. It tells an agent how to drive a page without a window and how to click a canvas button that has no label.

---

## 1. OVERVIEW

Use this mode for ordinary browser work when Aside is not available. The agent opens a page and reads a snapshot and acts on refs from that snapshot. When the page draws controls on a canvas the agent takes a screenshot and clicks by position instead. The order in the hub is Aside, agent-browser, Bladebro, Chrome DevTools. This mode takes over when Aside is not available. When agent-browser is missing this mode hands the request to Bladebro and says so.

One name needs care. The words agent browser in the Bladebro texts mean the Bladebro-owned default lane of that mode. In this packet agent-browser with a hyphen always means the agent-browser program and this mode.

| Aspect | What it gives you |
|---|---|
| **Use it for** | Ordinary headless page work and form filling and canvas pages with no labels |
| **Transport** | The agent-browser CLI through `scripts/agent-browser.sh` by default. The MCP server through Code Mode when the task needs composition with other tools |
| **Start** | Headless Chrome with the sandbox on through `scripts/headless-chrome.sh`. No window opens and no focus is taken |
| **Work by eye and hand** | Screenshot then divide picture pixels by the scale then mouse move and down and up then look again |
| **Hands off** | Stealth goes to `mcp-bladebro`. Raw CDP, Lighthouse, traces, HAR and the own Chrome of the user go to `mcp-chrome-devtools`. Cloud browsers, dashboard, chat and plugins stay out of scope |
| **Pin** | agent-browser 0.45.1. A trial on macOS arm64 with Chrome 159 on 2026-12-26 ran with no window |
| **Updates** | `scripts/auto-update.sh` moves an existing install to each new release that passes its checks at login and every six hours once an operator installs its job |

### Status

The packet is authored from agent-browser 0.45.1 and its own core guide. The trial ran live on macOS arm64 on 2026-12-26 in a throwaway folder with its own HOME and profile and socket folder. The trial hit canvas buttons by position at 387 and 428 and at 874 and 275. It measured that no `--no-sandbox` process ran on macOS and that headless flags stayed on even with a project file that asks for a window. The start script still strips the sandbox flag at the last step and the health check looks for it. Installing agent-browser stays an operator decision and so does switching the update job on.

---

## 2. FILES

- `SKILL.md`: the start rule and the snapshot loop and the eye-and-hand steps and the rules.
- `ROUTER.md`: the packet machine router.
- `references/cli-reference.md`: the commands and flags this mode allows.
- `references/eye-and-hand.md`: screenshot positions and mouse work on canvas pages.
- `references/mcp-wiring.md`: the MCP server path and the extraArgs limit.
- `references/install-and-verify.md`: the operator-gated install and the health check.
- `assets/utcp-agent-browser-manual.md`: the Code Mode entry, the one place its JSON is stated.
- `scripts/agent-browser.sh` and `scripts/headless-chrome.sh`: the headless start with the sandbox on.
- `scripts/install.sh` and `scripts/doctor.sh`: the checked first install and the read-only health check, described in `scripts/README.md`.
- `scripts/auto-update.sh`: the checked update with rollback and remove-job.
- `../shared/scripts/browser-auto-update.sh`: the shared updater that serves Bladebro too.
- `examples/`: three runnable scripts for a page read, a form and a click by position.
- `mcp-servers/`: install pointers for the program and its MCP server.
- `manual-testing-playbook/z_benchmark/reports/`: recorded runs of the playbook.
- `INSTALL-GUIDE.md`: the operator install walk-through.
- `references/feature-catalog/feature-catalog.md`: the capability inventory of this mode.
- `manual-testing-playbook/`: the hand test cases of this mode.
- `changelog/`: release notes for this packet.
