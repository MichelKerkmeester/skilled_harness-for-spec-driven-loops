---
title: "The live page and its address"
description: "Builds the live page for a live answer, stores the one https address with published and reports current or behind with status."
trigger_phrases:
  - "live page of the board"
  - "board published address"
  - "one address per board"
  - "status current or behind"
version: 1.0.0.0
---

# The live page and its address

## 1. OVERVIEW

A live answer keeps the local pages and one live page at one https address. `build` writes the live page and names it, `published` stores the address, and `status` reports the address and whether the live page is current or behind.

## 2. HOW IT WORKS

With a live answer the build also writes the live page, the overview view carrying the link base of the pushed branch, and prints a second line that names it. The session hands that file to the runtime's artifact tool by path, never reads it, and then runs `published --url <https address>`, which stores the address in `board.json` and the version and content hash in the notes. A board keeps one address: a second address that differs is refused unless `--replace` is given. `status` prints the answer, the state counts, the address and whether the live page is current or behind. A runtime without an artifact tool keeps the local pages and says so in one sentence.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | The live page build, the published command and the status line |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The link base the live page carries |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Store | The address in the answer file |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The publish cases of the generator |
| [no-artifact-tool.md](../../manual-testing-playbook/asking/no-artifact-tool.md) | Manual playbook | A runtime without an artifact tool keeps the local pages |

## 4. SOURCE METADATA

- Group: Pages
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `pages/live-page-and-address.md`
