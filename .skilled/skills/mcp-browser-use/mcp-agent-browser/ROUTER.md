---
title: "Agent Browser Driver - Headless CLI and MCP Router"
description: "Sibling router for mcp-agent-browser: the intent signals, the resource map and the no-match checklist a reader parses first."
trigger_phrases:
  - "mcp-agent-browser router"
  - "mcp-agent-browser routing"
importance_tier: normal
contextType: general
version: 1.0.1.0
router_state: active
skill_pointer: SKILL.md
---

# Agent Browser Driver - Headless CLI and MCP Router

The machine router for [`SKILL.md`](./SKILL.md). `SKILL.md` keeps the short routing prose and the link that points here. This file holds the declaration a reader parses to decide what loads.

---

## 1. OVERVIEW

A request reaches this packet when the `mcp-browser-use` hub selects its agent-browser mode. That happens for a prompt that names agent-browser with its hyphen or says use agent browser or needs ordinary headless page work after Aside. It routes to four flat reference leaves under `references/` and one leaf under `assets/`. The file `references/cli-reference.md` holds the commands. The file `references/eye-and-hand.md` holds work by eye and hand on canvas pages. The file `references/mcp-wiring.md` holds the MCP server path. The file `assets/utcp-agent-browser-manual.md` holds the Code Mode entry. The file `references/install-and-verify.md` holds install and health-check intent. `references/cli-reference.md` is the fallback suggestion and never loads on its own.

Every path below stays inside this packet folder. No resource loads before an intent selects it.

---

## 2. INTENT MODEL

- **`CLI`** fires on agent-browser and use agent browser and snapshot and click by ref and fill form and open page and get text at weight 4. It loads `references/cli-reference.md`.
- **`EYEHAND`** fires on canvas and click by position and screenshot position and mouse move and mouse down and drag by hand and no label and eye and hand at weight 4. It loads `references/eye-and-hand.md` then `references/cli-reference.md`.
- **`MCP`** fires on mcp server and agent-browser mcp and code mode and call_tool_chain and extraArgs and model context protocol at weight 4. It loads `references/mcp-wiring.md` then `references/cli-reference.md` then `assets/utcp-agent-browser-manual.md`.
- **`INSTALL`** fires on install and doctor and not installed and not found and version and rollback and remove-job and update job and upgrade refused at weight 4. It loads `references/install-and-verify.md`.

---

## 3. MACHINE ROUTER

The one machine-readable projection of the intent model above. This section is the last in the file and it holds the only pseudocode. The shared helper bodies are documented once in [`shared-smart-router.md`](../../system-spec-kit/references/cli/shared-smart-router.md).

```python
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent
RESOURCE_BASES = (SKILL_ROOT / "references", SKILL_ROOT / "assets")
DEFAULT_RESOURCE = "references/cli-reference.md"
# Fallback-only: a zero-score route loads nothing and offers this file
# beside the disambiguation checklist. Scored routes load exactly their map.
DEFAULT_RESOURCE_SEMANTICS = "fallback-only"

UNKNOWN_FALLBACK_CHECKLIST = [
    "Name the agent-browser outcome: open a page or fill a form or click by position",
    "Say whether the page has labels in a snapshot or needs work by eye and hand",
    "Give one target URL or task goal or error message",
]

INTENT_SIGNALS = {
    "CLI": {"weight": 4, "keywords": ["agent-browser", "use agent browser", "snapshot", "click by ref", "fill form", "open page", "get text"]},
    "EYEHAND": {"weight": 4, "keywords": ["canvas", "click by position", "screenshot position", "mouse move", "mouse down", "drag by hand", "no label", "eye and hand"]},
    "MCP": {"weight": 4, "keywords": ["mcp server", "agent-browser mcp", "code mode", "call_tool_chain", "extraargs", "model context protocol"]},
    "INSTALL": {"weight": 4, "keywords": ["install", "doctor", "not installed", "not found", "version", "rollback", "remove-job", "update job", "upgrade refused"]},
}

RESOURCE_MAP = {
    "CLI": ["references/cli-reference.md"],
    "EYEHAND": ["references/eye-and-hand.md", "references/cli-reference.md"],
    "MCP": ["references/mcp-wiring.md", "references/cli-reference.md", "assets/utcp-agent-browser-manual.md"],
    "INSTALL": ["references/install-and-verify.md"],
}

def _task_text(task) -> str:
    parts = [
        str(getattr(task, "text", "")),
        str(getattr(task, "query", "")),
        " ".join(getattr(task, "keywords", []) or []),
    ]
    return " ".join(parts).lower()

def _guard_in_skill(relative_path: str) -> str:
    resolved = (SKILL_ROOT / relative_path).resolve()
    resolved.relative_to(SKILL_ROOT)
    if resolved.suffix.lower() != ".md":
        raise ValueError(f"Only markdown resources are routable: {relative_path}")
    return resolved.relative_to(SKILL_ROOT).as_posix()

def discover_markdown_resources() -> set[str]:
    docs = []
    for base in RESOURCE_BASES:
        if base.exists():
            docs.extend(p for p in base.rglob("*.md") if p.is_file())
    return {doc.relative_to(SKILL_ROOT).as_posix() for doc in docs}

def score_intents(task) -> dict[str, float]:
    text = _task_text(task)
    scores = {intent: 0.0 for intent in INTENT_SIGNALS}
    for intent, cfg in INTENT_SIGNALS.items():
        for keyword in cfg["keywords"]:
            if keyword in text:
                scores[intent] += cfg["weight"]
    if getattr(task, "cli_available", False):
        scores["CLI"] += 4
    if getattr(task, "code_mode_configured", False):
        scores["MCP"] += 4
    if getattr(task, "has_error", False):
        scores["INSTALL"] += 4
    return scores

def select_intents(scores: dict[str, float], ambiguity_delta: float = 1.0, max_intents: int = 2) -> list[str]:
    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    if not ranked or ranked[0][1] <= 0:
        return ["UNKNOWN"]
    selected = [ranked[0][0]]
    if len(ranked) > 1 and ranked[1][1] > 0 and (ranked[0][1] - ranked[1][1]) <= ambiguity_delta:
        selected.append(ranked[1][0])
    return selected[:max_intents]

def route_agent_browser_resources(task):
    inventory = discover_markdown_resources()
    scores = score_intents(task)
    intents = select_intents(scores, ambiguity_delta=1.0)
    loaded = []
    seen = set()

    def load_if_available(relative_path: str) -> None:
        guarded = _guard_in_skill(relative_path)
        if guarded in inventory and guarded not in seen:
            load(guarded)
            loaded.append(guarded)
            seen.add(guarded)

    if max(scores.values() or [0]) < 0.5:
        return {
            "routing_key": "agent-browser",
            "intents": intents,
            "intent_scores": scores,
            "load_level": "UNKNOWN_FALLBACK",
            "needs_disambiguation": True,
            "disambiguation_checklist": UNKNOWN_FALLBACK_CHECKLIST,
            "suggested_fallback": DEFAULT_RESOURCE,
            "resources": loaded,
        }

    for intent in intents:
        for relative_path in RESOURCE_MAP.get(intent, []):
            load_if_available(relative_path)

    return {"routing_key": "agent-browser", "intents": intents, "intent_scores": scores, "resources": loaded}
```
