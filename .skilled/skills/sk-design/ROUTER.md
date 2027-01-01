---
title: sk-design Surface Router
description: Stage-two router at the sk-design hub root. hub-router.json selects the mode. This maps the intent to the leaves that mode loads.
trigger_phrases:
  - "sk-design surface router"
  - "design resource map"
  - "design intent routing"
importance_tier: important
contextType: implementation
version: 3.1.0.0
router_state: active
skill_pointer: SKILL.md
---

# sk-design Surface Router, per-intent leaf sets

---

## 1. OVERVIEW

`hub-router.json` selects the mode. This router maps the intent to the mode-local resources worth loading.

---

## 2. INTENT MODEL

| Intent | Mode | Loads |
|--------|------|-------|
| `CHART` | `sk-design-chart` | Data canvas |
| `FLOWCHART` | `sk-design-diagram` | Process canvas |
| `EXTRACT` | `sk-design-md-generator` | Measured values |
| `BOARD` | `sk-design-loop-artifact` | Notes, one page, one live address |
| `IMPROVE` | `sk-design-improver` | Workflow, sign list, report format |

---

## 3. MACHINE-READABLE ROUTER

This block is the source the router-replay parses.

```python
# Empty, so a request loads only the leaves of its mode and a no-match asks.
DEFAULT_RESOURCE = []

INTENT_SIGNALS = {
    "CHART": {"weight": 4, "keywords": ["create a chart", "make a chart", "chart this data", "chart the data", "plot the data", "plot this data", "standalone html chart", "chart catalog", "which chart type", "which chart should i use", "which chart fits", "what chart fits", "pick a chart", "choose a chart", "best chart for", "chart template", "chart color system", "chart colour system", "data visualization", "data visualisation", "data viz", "bar chart of", "line chart of", "scatter plot of", "treemap", "waterfall chart", "heat matrix", "heatmap", "heat map", "calendar heatmap", "box plot", "candlestick chart", "stacked area chart", "stacked bar chart", "grouped bar chart", "donut chart", "waffle chart", "histogram", "parallel coordinates", "measured site's look", "theme a chart", "theme this chart", "theme the chart", "bar chart", "line chart", "pie chart", "area chart", "scatter plot", "chart palette", "chart's palette", "restyle this chart", "restyle the chart"]},
    "FLOWCHART": {"weight": 4, "keywords": ["flowchart", "ascii", "text diagram", "text characters", "decision tree", "process diagram", "flow diagram", "diagram the", "as a diagram", "create diagram", "diagram", "architecture diagram", "sequence diagram", "er diagram", "entity relationship diagram", "data model diagram", "state machine diagram", "swimlane diagram", "swimlane", "venn diagram", "org chart", "quadrant diagram", "gantt chart", "radar chart", "high-level diagram", "medallion diagram", "data flow diagram", "draw.io", "drawio", "mermaid diagram", "redraw diagram", "self-contained html diagram", "editorial diagram", "create flowchart", "ascii flowchart", "workflow diagram", "decision branch", "parallel execution diagram", "approval loop diagram", "export diagram", "create:diagram", "/design:diagram", "theme diagram", "repaint diagram", "brand the diagram", "venn", "mermaid"]},
    "EXTRACT": {"weight": 4, "keywords": ["extract", "design.md", "style reference", "design tokens", "measure this surface", "from a url", "from a site", "css extraction", "validate design.md", "style guide from", "measure", "extract design tokens", "measure a surface", "extract css", "design tokens from a site", "style guide from a url"]},
    "BOARD": {"weight": 4, "keywords": ["progress board", "progress board for this loop", "make a progress board", "update the progress board", "progress board of this packet", "board for this loop", "goal phases"]},
    "IMPROVE": {"weight": 4, "keywords": ["improve this screen", "improve the screen", "improve the design of this screen", "improve this page", "make it look less generic", "look less generic", "looks less generic", "looks too generic", "generic ai look", "looks ai generated", "look less ai generated", "ai generated look", "unslop", "polish the ui", "polish this screen", "improve the design of this page", "redesign the screen", "redesign the page", "make this ui look designed", "make this look better", "looks amateur", "audit the design", "design audit", "looks like a template", "website inside a phone", "make it feel native"]},
}

RESOURCE_MAP = {
    "CHART": [
        "sk-design-chart/references/catalog.md",
        "sk-design-chart/references/color-system.md",
        "sk-design-chart/references/template-contract.md"
    ],
    "FLOWCHART": [
        "sk-design-diagram/assets/ascii-patterns/simple-workflow.md",
        "sk-design-diagram/assets/ascii-patterns/decision-tree-flow.md"
    ],
    "EXTRACT": [
        "sk-design-md-generator/references/extraction-workflow.md",
        "sk-design-md-generator/references/design-md-format.md",
        "sk-design-md-generator/references/quality-checklist.md",
    ],
    "BOARD": [
        "sk-design-loop-artifact/references/progress-board.md"
    ],
    "IMPROVE": [
        "sk-design-improver/references/improve-workflow.md",
        "sk-design-improver/references/generic-design-signs.md",
        "sk-design-improver/references/report-format.md"
    ],
}
```

---

## 4. MACHINE ROUTER

> **Compiled routing (default-on).** Resolve the mode with `node .skilled/bin/compiled-route.cjs --hub sk-design`, as [`SKILL.md`](./SKILL.md) says. On an error or `{"servingAuthority":"legacy"}` use the fallback below. `SPECKIT_COMPILED_ROUTING=0` forces legacy routing.

### Fallback routing

```
UNKNOWN_FALLBACK_CHECKLIST = [
    "Confirm whether this measures an existing surface or builds a chart or diagram",
    "Deciding a value or a findings-only code review belongs to sk-code",
    "To measure, provide the live URL or path",
    "For a canvas, state the question it must answer",
    "For a board, name its loop, goal or packet",
]
```

Stage one reads `mode-registry.json` and `hub-router.json` and classifies by dominant intent, with the outcomes `routerPolicy.outcomes` defines. A tie takes `routerPolicy.tieBreak`, then the union of the leaf sets. No match is the UNKNOWN fallback: report the gap and confirm the mode. `routerPolicy.defaultMode` is `null`, so a request with no owner defers and asks.

A mode whose registry row names a `command` has two whole entries: that command's document or the mode's packet. Pick one and keep to it.
