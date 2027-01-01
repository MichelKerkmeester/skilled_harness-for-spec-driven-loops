---
title: "Design Improver Router"
description: "Sibling router for sk-design-improver: intent signals and the no-match fallback."
trigger_phrases:
  - "sk-design-improver router"
  - "sk-design-improver routing"
importance_tier: normal
contextType: general
version: 1.0.0.0
router_state: active
skill_pointer: SKILL.md
---

# Design Improver Router

The machine router for [`SKILL.md`](./SKILL.md). This file holds what a reader parses to decide what loads.

---

## 1. OVERVIEW

Requests reach this mode when an existing web or mobile screen is the subject: a design review, a fix pass, a detector scan or a question about a mobile stack. Nothing loads before an intent selects it.

---

## 2. INTENT MODEL

- **`IMPROVE`**: a request to review, fix or improve the design of existing screens. Loads `references/improve-workflow.md`, with `references/report-format.md` and `references/fresh-eyes.md` at their steps.
- **`SCAN`**: a request for the detector only, with no edits. Runs `node scripts/scan.cjs <paths> [--platform web|mobile|universal]` and loads `references/generic-design-signs.md` and `references/report-format.md`.
- **`MOBILE`**: a question about a mobile stack. Loads `references/mobile-react-native-expo.md`, `references/mobile-swift.md` or `references/mobile-android.md`.

A request to decide a single value, to review code for findings only or to build a new component matches no intent here. It belongs to `sk-code`. Charts, diagrams and boards belong to their own `sk-design` modes.

---

## 3. MACHINE ROUTER

The hub resolves this mode before this file is read. Below that point only mode-local resources load.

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

A request that names no screen, scan or mobile stack matches no intent: return `UNKNOWN_FALLBACK` and confirm the target mode.
