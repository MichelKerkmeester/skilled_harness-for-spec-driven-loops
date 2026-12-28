---
title: "Contributing to Skilled Bots"
description: "How a change to the public bots repository gets in. The export takes this block off."
trigger_phrases:
  - "contribute to the public bots repository"
  - "public bots contributing guide"
  - "bots pull request rules"
importance_tier: "normal"
contextType: "reference"
version: 1.0.1.0
---

# Contributing to Skilled Bots

Thank you for wanting to improve the bots. This repository is built from [Skilled](https://github.com/{{SOURCE_REPO}}), so a change takes one extra step on its way in.

---

## 1. OVERVIEW

### Purpose

Skilled is the source. A script builds this repository from one Skilled commit at each release, and `SOURCE-COMMIT` names that commit. Nobody edits the files here by hand, because the next release would overwrite them.

### Usage

You can still open an issue or a pull request here. A maintainer carries an accepted pull request into Skilled as a patch with your name as its author. It comes back with the next release, and the pull request here is then closed with a link to that commit.

---

## 2. DEVELOPMENT SETUP

You need git, npm, Node.js `^22.23.4 || ^24.22.1 || >=26.12.1` and, for the terminal app, Rust 1.92. Run every command from the root of the repository:

```bash
npm --prefix .skilled/skills/system-deep-loop/runtime ci
npm --prefix .skilled/skills/system-skilled-bots/backend ci
```

---

## 3. TESTING CHANGES

Run the type check and the suite of the backend once your change is finished:

```bash
npm --prefix .skilled/skills/system-skilled-bots/backend run typecheck
npm --prefix .skilled/skills/system-skilled-bots/backend test
```

For the terminal app:

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
```

No test needs an AI tool or an account. A stand-in plays the AI tool.

---

## 4. WHAT A PULL REQUEST NEEDS

- One subject, and a description of what goes wrong today and what changes
- A test that fails without the change
- Updated documents when a command, a setting or a screen changes
- Plain English in comments and documents, and a comment that says why

The front page, this guide, the security policy and the files in `.github` have their source in the [public files folder](https://github.com/{{SOURCE_REPO}}/tree/main/.skilled/skills/system-skilled-bots/assets/public-repo) of Skilled. The script that builds this repository writes `SOURCE-COMMIT`, so nobody changes it by hand.

---

## 5. SECURITY

Report a security problem privately, as the [security policy](SECURITY.md) describes, never in an issue or a pull request.
