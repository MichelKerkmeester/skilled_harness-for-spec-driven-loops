---
title: "Links to folders"
description: "Derives the https base of the live page from the local git records and links the packet's folders that stand on the pushed branch."
trigger_phrases:
  - "board links to folders"
  - "live page folder links"
  - "pushed branch board links"
  - "link base of the live page"
version: 1.0.0.0
---

# Links to folders

## 1. OVERVIEW

The live page links the packet's folders on the branch the work stands on. The guard derives the https base from the local git records and marks the folders that are not pushed as unlinked.

## 2. HOW IT WORKS

The link base reads only local git records, never the network: one rev-parse answers the branch and its upstream, and one cat-file batch-check answers many folders at once. A remote address becomes an https base, SSH addresses become https and credentials are dropped; a local path has no https address and no base. The data builder marks a group or an item whose folder is not in the pushed set with `nolink`, so the page shows the work without a link that would miss. A local answer builds no link base at all.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Guard | The https base and the pushed folder set |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Generator | Marks the unpushed folders with nolink in the page data |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` | Node test | The links cases of the generator |

## 4. SOURCE METADATA

- Group: Pages
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `pages/folder-links.md`
