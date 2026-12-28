---
title: "Security policy of Skilled Bots"
description: "What the bots protect, what can still go wrong and how to report a flaw. The export takes this block off."
trigger_phrases:
  - "public bots security policy"
  - "report a bots security flaw"
  - "bots security limits"
importance_tier: "normal"
contextType: "reference"
version: 1.0.1.0
---

# Security Policy

> Bots start AI tools on your machine without you beside them, so a flaw here can reach that machine. Report one privately through GitHub, as section 2 describes.

---

## 1. OVERVIEW

A bot runs an AI tool under your own user account. It can read your files, start commands and reach the network within the limits of that tool and of its `BOT.md`. Schedules and chat apps can start it while you are away.

If you found a flaw, sections 2 to 5 say how to report it and what counts. If you run bots, sections 6 and 7 say what can go wrong and what to set.

---

## 2. REPORTING A VULNERABILITY

Open the **Security** tab of this repository and choose **Report a vulnerability**. Never open a public issue or pull request for a security problem.

Include what you can of the following:

- The affected file or command, with the commit you tested against
- The AI tool and its version, and your operating system
- Every setting you changed in `bots/config.json` and in the `BOT.md`
- Steps to reproduce, or a proof of concept
- The impact you expect, such as code execution, a leaked secret or a way out of a sandbox

Leave live secrets out of the report. If a credential leaked, name its kind and where it showed up. Rotate it before you write.

---

## 3. WHAT HAPPENS NEXT

Every report is acknowledged. Once the problem is confirmed, the fix is made in Skilled and arrives here with the next release. The advisory credits you, unless you ask to stay anonymous.

---

## 4. SUPPORTED VERSIONS

Only the latest release on `main` receives security fixes.

---

## 5. SCOPE

| Surface | Where it lives |
|---|---|
| The command line | `.skilled/bin/bots.cjs` |
| The program that starts and records runs | `.skilled/skills/system-skilled-bots/backend/` |
| The terminal app | `.skilled/skills/system-skilled-bots/app/` |
| The server image and its profiles | `.skilled/skills/system-skilled-bots/docker/` |
| The engine that starts an AI tool | `.skilled/skills/system-deep-loop/runtime/` |

The AI tools, the chat services and the cloud sandboxes are out of scope. Report a flaw in one of those to its own maintainers.

---

## 6. WHAT CAN GO WRONG

### Text Can Steer A Bot

A bot reads commits, issues, tickets, web pages and chat messages. Any of them can hold text that tries to give it orders. Its limits hold either way, so set them for the worst text it could read.

### A Bot That Writes Can Write Wrong Things

Codex bots may write by default, within the sandbox of Codex. Claude Code, OpenCode and Pi write only after you switch on a write lock on macOS. Mistral Vibe only reads. A wrong change inside those limits is still possible, so review what a bot delivers.

### A Changed Bot File Changes What Runs

A `BOT.md` is an instruction that runs on your machine. An unattended run is refused until a person has approved the file as it stands. Your own `bots run <id>` approves it, so read a changed file before you run it.

### Installs Run Scripts

`bots setup` runs `npm ci` after your yes. npm then runs the install scripts of those packages.

### Secrets Reach The Run That Names Them

A bot gets only the secrets its file names, and values of at least 8 characters are removed from what the run prints. A shorter value stays visible, and so can a short line of a longer secret. The AI tool itself can still see them. The credential gateway in the install guide keeps an API key out of the run.

---

## 7. RUNNING BOTS SAFELY

- Start with a bot that only reads, and give it `isolation: worktree`
- Keep a new schedule off until one run by hand looked right
- Name the people who may answer in each linked chat, and nobody else
- On a server, open no port for bots and use the network rules of the [install guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md)
- On Linux, name the sites a bot may reach and add the network rule of the install guide, because a tool can ignore the list alone
- Store secrets with `bots secret set`, never in a `BOT.md` or in `bots/config.json`

---

## 8. RELATED DOCUMENTS

- [Install guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md) - every limit and how to set it
- [Docker image](.skilled/skills/system-skilled-bots/docker/README.md) - what the container may and may not do
- [Contributing](CONTRIBUTING.md) - how a fix gets in
