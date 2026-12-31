---
title: "Privacy scan"
description: "Scans every string of the data and the finished pages for private data before anything is written and refuses with a repair hint."
trigger_phrases:
  - "board privacy scan"
  - "private data in board notes"
  - "scan before the pages are written"
  - "guard scan board"
version: 1.0.0.0
---

# Privacy scan

## 1. OVERVIEW

No private data reaches a page. Before anything is written, the guard scans every string of the data and of the finished pages, and the build refuses with a repair hint when a string fails.

## 2. HOW IT WORKS

The scan walks every string of the board data and every finished page. It refuses private keys, credentials, home paths and IP addresses in the ranges a public page must not carry, including the local ranges and an IPv4 address written inside an IPv6 form. A fault names its place by the id of the item or the name of the page, never by repeating the text that failed, so the refusal itself leaks nothing. The build prints each fault with the command that repairs it and writes no page while a fault stands. Notes carry the same rule in prose: plain sentences with no private data.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The scan over the data and the finished pages |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | Runs the scan before anything is written and prints the faults |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The scan cases of the generator |

## 4. SOURCE METADATA

- Group: Pages
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `pages/privacy-scan.md`
