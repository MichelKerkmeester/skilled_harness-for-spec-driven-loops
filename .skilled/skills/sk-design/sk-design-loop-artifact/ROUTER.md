---
title: "Progress Board Router"
description: "Sibling router for sk-design-loop-artifact: the intent signals, the resource map and the no-match checklist a reader parses first."
trigger_phrases:
  - "sk-design-loop-artifact router"
  - "sk-design-loop-artifact routing"
importance_tier: normal
contextType: general
version: 1.0.4.0
router_state: active
skill_pointer: SKILL.md
---

# Progress Board Router

The machine router for [`SKILL.md`](./SKILL.md). `SKILL.md` keeps the short routing prose and the
link that points here; this file holds the declaration a reader parses to decide what loads.

---

## 1. OVERVIEW

Requests reach this mode when the work itself is the subject: a progress board for a loop, a goal or a packet, the notes that feed it, its built pages, or its live page. The router selects from these resource families:

- the references under `references/`: `progress-board.md` holds the question in its one wording, and four more files each answer one deeper question
- the generator `scripts/board.cjs` with its libraries under `scripts/lib/`, which reads the work's records and writes the pages
- the design system `DESIGN.md` with `assets/system/` and the browser previews under `assets/previews/`, opened only when a view's look changes or somebody wants to see it
- the feature catalog `references/feature-catalog.md` and the manual testing playbook `manual-testing-playbook/`, read when a reader asks what the mode does today or how its behavior is tested

The router answers one question: given a request, which mode-local resources load, in what order, and
what happens when nothing matches. Every path below stays inside this mode folder, and no resource
loads before an intent selects it.

---

## 2. INTENT MODEL

- **`BOARD_ASK`** fires on a request that starts or answers the board question: "progress board for this loop", "make a progress board", "update the progress board", "goal phases". It loads `references/progress-board.md` first, because that file holds the question in its one agreed wording, then runs `scripts/board.cjs ask` to learn whether a stored answer already exists.
- **`BOARD_WRITE`** fires on a request to note the work or rebuild the pages: "note", "todo", "build", "status" against a board. It runs `scripts/board.cjs note`, `todo`, `build` or `status`, and loads `references/writing-notes.md` before the first notes of a board.
- **`BOARD_PUBLISH`** fires on a request to put the live page up: "publish", "live page", "published". It hands the file `build` named to the runtime's artifact tool by path and runs `scripts/board.cjs published`, always to the one address the board keeps. It loads `references/publishing-and-privacy.md`.
- **`BOARD_REPAIR`** fires when a state looks wrong or a command refuses: "unknown", "stays in review", "build refused". It loads `references/states-and-records.md` for a state and `references/command-reference.md` for a refusal.
- **`BOARD_DESIGN`** fires on a request to change or show how a view looks. To show it, open `assets/previews/design-system.html` in a browser. To change it, load `DESIGN.md`, whose parts table names the folder of each part under `assets/system/`, and open only those.

---

## 3. MACHINE ROUTER

The routing detail behind the intent model above, written as `## MACHINE ROUTER` so every reader
finds it. This section is the last in the file, and it holds the only pseudocode: a discovery sketch,
not a scored intent map.

The hub resolves this mode through `mode-registry.json`. Routing below that point selects mode-local
resources only.

### Resource Domains

| Domain | Where it lives | Use |
| --- | --- | --- |
| Board rule | `references/progress-board.md` | The question, the answers, the update moments and the handover line, in one wording |
| Notes | `references/writing-notes.md` | What a good note says, with weak and better examples |
| States | `references/states-and-records.md` | Which record decides a state, and how to repair an unknown one |
| Publishing | `references/publishing-and-privacy.md` | The live page, its one address and what the scan refuses |
| Commands | `references/command-reference.md` | Options, exit codes and common refusals |
| Generator | `scripts/board.cjs`, `scripts/lib/` | Reads the work's records, writes notes and builds the pages |
| Page checks | `scripts/lib/check-page.cjs` | The checks a built page passes in a headless browser |
| Design system | `DESIGN.md`, `assets/system/` | Tokens, the parts by layer and the shell, opened only to change how a view looks |
| Previews | `assets/previews/`, `scripts/build-previews.cjs` | The design system and a sample board, to open in a browser |
| Notes schema | `assets/notes.schema.json` | The shape of the notes file the generator writes |
| Catalog and playbook | `references/feature-catalog.md`, `manual-testing-playbook/` | What the mode does today, and the conversation scenarios that test it |

```python
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent
UNKNOWN_FALLBACK = {
    "load_level": "UNKNOWN_FALLBACK",
    "needs_disambiguation": True,
    "resources": [],
}

def discover_markdown_resources() -> set[str]:
    return {
        path.relative_to(SKILL_ROOT).as_posix()
        for path in SKILL_ROOT.rglob("*.md")
        if path.is_file()
    }

def _guard_in_skill(relative_path: str) -> str:
    resolved = (SKILL_ROOT / relative_path).resolve()
    resolved.relative_to(SKILL_ROOT)
    if resolved.suffix.lower() != ".md":
        raise ValueError("Only mode-local markdown resources are routable")
    return resolved.relative_to(SKILL_ROOT).as_posix()

def route_resources(request):
    inventory = discover_markdown_resources()
    selected = select_resources_for_request(request, inventory)
    if not selected:
        return UNKNOWN_FALLBACK
    return {
        "resources": [
            _guard_in_skill(path)
            for path in selected
            if _guard_in_skill(path) in inventory
        ]
    }
```

A request that names no board, no note and no page matches no intent: return `UNKNOWN_FALLBACK` and
confirm the target mode before loading anything, rather than loading the whole folder.
