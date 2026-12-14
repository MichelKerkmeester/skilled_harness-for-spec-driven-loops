---
title: "Skilled Bots: work in progress"
description: "Notice that the Skilled Bots skill is still under development, what that means for anyone using it, and where to read what works today."
trigger_phrases:
  - "skilled bots work in progress"
  - "is skilled bots stable"
version: 1.0.0.0
---

# Skilled Bots: work in progress

> **Work in progress.** Skilled Bots is still under development. Commands, file formats and the terminal screen can change between releases, and some features are unfinished, so expect rough edges and do not rely on it for anything critical yet.

---

## 1. OVERVIEW

- **Things move.** A command, a `BOT.md` field, a state file or a key on the terminal screen can change or go away in a later release. Changes are recorded under `changelog/`, but nothing here promises backward compatibility yet.
- **Some parts are unfinished.** Parts of cloud hosting, the credential gateway and the terminal screen's layout are still being built, so a feature a guide describes may not be on every branch yet.
- **Keep it away from anything critical.** Run bots against work you can redo, keep real credentials out of experiments, and read what a bot did before you trust it.

---

## 2. WHERE TO START

- [README.md](./README.md) says what the skill is and how its four modes fit together.
- [INSTALL-GUIDE.md](./INSTALL-GUIDE.md) sets the runtime up and proves it with a first bot.
- [USER-GUIDE.md](./USER-GUIDE.md) covers day-to-day use.
- [ARCHITECTURE.md](./ARCHITECTURE.md) describes how the pieces fit, as built today.
