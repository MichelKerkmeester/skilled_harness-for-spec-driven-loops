---
title: "Progress Board Router"
description: "Sibling router for sk-design-loop-artifact: intent signals and the no-match fallback."
trigger_phrases:
  - "sk-design-loop-artifact router"
  - "sk-design-loop-artifact routing"
importance_tier: normal
contextType: general
version: 1.0.5.0
router_state: active
skill_pointer: SKILL.md
---

# Progress Board Router

The machine router for [`SKILL.md`](./SKILL.md). This file holds what a reader parses to decide what loads.

---

## 1. OVERVIEW

Requests reach this mode when the work itself is the subject: a progress board for a loop, a goal or a packet. The resources are the references, the generator `scripts/board.cjs`, `DESIGN.md` with `assets/` and the catalog with the playbook. Nothing loads before an intent selects it.

---

## 2. INTENT MODEL

- **`BOARD_SHOW`**: a request for a board itself. Runs `scripts/board.cjs show --packet <dir>` and loads `references/progress-board.md`.
- **`BOARD_WRITE`**: note the work or rebuild the page. Runs `note`, `todo`, `build` or `status` and loads `references/writing-notes.md`.
- **`BOARD_PUBLISH`**: put the live page up. Hands the page to the artifact tool and runs `published` to the one address.
- **`BOARD_REPAIR`**: a state looks wrong or a command refuses. Loads `references/states-and-records.md` or `references/command-reference.md`.
- **`BOARD_DESIGN`**: change how a view looks. Loads `DESIGN.md` and the folders of the parts it names.

---

## 3. MACHINE ROUTER

The hub resolves this mode through `mode-registry.json`. Below that point only mode-local resources load.

```python
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent
UNKNOWN_FALLBACK = {"load_level": "UNKNOWN_FALLBACK", "needs_disambiguation": True, "resources": []}

def discover_markdown_resources() -> set[str]:
    return {p.relative_to(SKILL_ROOT).as_posix() for p in SKILL_ROOT.rglob("*.md") if p.is_file()}

def _guard_in_skill(relative_path: str) -> str:
    resolved = (SKILL_ROOT / relative_path).resolve()
    resolved.relative_to(SKILL_ROOT)
    if resolved.suffix.lower() != ".md":
        raise ValueError("Only mode-local markdown resources are routable")
    return resolved.relative_to(SKILL_ROOT).as_posix()
```

A request that names no board, note or page matches no intent: return `UNKNOWN_FALLBACK` and confirm the target mode.
