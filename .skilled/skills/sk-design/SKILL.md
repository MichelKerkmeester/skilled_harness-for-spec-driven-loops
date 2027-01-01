---
name: sk-design
description: "Design parent hub. Routes one design identity to the mode that owns the artifact: a Style Reference, a chart, a diagram, a progress board or fixing a generic-looking screen."
allowed-tools: [Read, Write, Edit, Bash, Grep, Glob, Task]
version: 3.1.0.0
metadata:
  family: design
---

<!-- Keywords: style reference, design.md, extract design tokens, chart, diagram, flowchart, progress board, improve this screen, generic ai look, unslop -->

# Design (parent hub)

`sk-design` is a parent hub. It picks the mode that owns the request.

---

## 1. WHEN TO USE

Use this hub when the answer is a design artifact: a Style Reference, a chart, a diagram, a progress board for a loop or goal packet, or a fix for weak design in an existing screen.

| Mode | Command | Reach it by asking about |
|------|---------|--------------------------|
| `sk-design-md-generator` | `/design:extract` | extract, design.md, design tokens, from a url |
| `sk-design-chart` | `/design:chart` | chart, plot, heatmap, bar chart, chart catalog |
| `sk-design-diagram` | `/design:diagram` | diagram, flowchart, ascii diagram, mermaid, drawio |
| `sk-design-loop-artifact` | `/design:board` | progress board, goal phases, board for this loop |
| `sk-design-improver` | `/design:improve` | improve this screen, generic ai look, unslop, polish the ui |

Not here: deciding a value, a findings-only code review and building a component is `sk-code`. Prose, READMEs and changelogs are `sk-doc`.

---

## 2. SMART ROUTING

Routing runs in two stages. Stage one picks a mode from `hub-router.json`, whose `routerSignals` maps each mode to the classes it scores. Stage two maps the mode to its leaves in [`ROUTER.md`](./ROUTER.md). Resolve it with `node .skilled/bin/compiled-route.cjs --hub sk-design --prompt-file <task-file>`, writing the task with your file tool, never a heredoc. `route` loads its targets, `clarify` and `defer` ask, `reject` refuses. When it lists `resources`, read those files and the `SKILL.md` of each target and skip `ROUTER.md`. Without that key read `ROUTER.md` first. With no signal, `routerPolicy.defaultMode` is `null`, so the request defers and asks.

---

## 3. HOW IT WORKS

### Terms

- **`mode-registry.json`**: what modes exist and what each may touch. **`hub-router.json`**: stage one's signals and tie-break.

The advisor scores only `intent_signals` in `graph-metadata.json` and the keywords comment above, so never put the bare word `design` there. Prove a new phrase with `ci-router-vocabulary-reach.cjs`.

---

## 4. RULES

### ✅ ALWAYS

- Read the registry before assuming a mode exists.
- Load what the mode's own router resolves, not the whole tree.

### ❌ NEVER

- Never re-read a mode already in context.
- Never author content in this hub. Edits belong in a mode.

### ⚠️ ESCALATE IF

- A request cannot be mapped to one registered mode.
- Registry modes, router signal keys or leaf manifest entries disagree.

---

## 5. REFERENCES

- `command-metadata.json` - the commands this hub owns.
