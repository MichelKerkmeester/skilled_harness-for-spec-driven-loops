---
title: "AGB-003 -- Work by eye and hand"
description: "This scenario validates work by eye and hand for `AGB-003`. Click the canvas Send box by a position read from a picture, drag on the canvas and type at the keyboard in two ways."
version: 1.0.0.0
---

# AGB-003 -- Work by eye and hand

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `AGB-003`.

---

## 1. OVERVIEW

Click the canvas Send box by a position read from a picture, drag on the canvas and type at the keyboard in two ways.

### Why This Matters

The scenario proves one feature of the mode on a local page with no window and its recorded run carries the date 2026-12-26.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `AGB-003` and confirm the expected signals without contradictory evidence.

- Objective: Click the canvas Send box by a position read from a picture, drag on the canvas and type at the keyboard in two ways.
- Real user request: `Use agent-browser by eye and hand on the local trial page. Click the green Send box on the canvas by position.`
- Prompt: `Use agent-browser by eye and hand on the local trial page. Click the green Send box on the canvas by position.`
- Expected execution process: run the commands in order from the repository root on macOS, read each output and exit status, then judge them against the pass/fail criteria.
- Expected signals: Step 2 saves a picture of the page and exits 0
- Desired user-visible outcome: Click the canvas Send box by a position read from a picture, drag on the canvas and type at the keyboard in two ways.
- Pass/fail: PASS if the page logs HIT for the position click, records the drag and the final read shows the press key alone in keys with the typed text in the field. FAIL if the page logs MISS, the drag read is empty, or keyboard type also fires a keydown.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use agent-browser by eye and hand on the local trial page. Click the green Send box on the canvas by position.`

### Commands

1. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 open http://127.0.0.1:8317/`
2. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 screenshot /tmp/ags-shots/p1.png`
3. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval 'JSON.stringify([innerWidth,innerHeight,devicePixelRatio])'`
4. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 batch --bail 'mouse move 503 241' 'mouse down' 'mouse up'`
5. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval 'hits.join()'`
6. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 mouse move 118 211`
7. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 mouse down`
8. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 mouse move 318 311`
9. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 mouse up`
10. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval 'JSON.stringify(dragged)'`
11. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 fill '#n' hello`
12. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval 'window.keys=[]'`
13. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 focus '#n'`
14. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 keyboard type ab`
15. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 press c`
16. `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh --session agb1 eval 'JSON.stringify([keys,document.getElementById("n").value])'`

### Expected

- Step 2 saves a picture of the page and exits 0
- Step 3 reports the viewport size and the device pixel ratio, which is 1280 by 633 at ratio 1 in the recorded run
- Step 5 prints HIT
- Step 10 prints the drag start and end points read by the page
- Step 16 reports keys holding only c and a field value ending in abc, since keyboard type fires no keydown and press does

### Evidence

The screenshot path, the viewport read, the HIT read, the drag read and the keys and value read, each with its exit status. The position in step 4 is read from the picture in step 2 in page pixels, with picture pixels divided by the ratio from step 3.

Recorded run: PASS on 2026-12-26. The Send box center was read from the picture at page position 503 and 241 and the page logged HIT. The drag recorded canvas points 100 and 100 to 300 and 200. The final read was keys [c] with the value helloabc.

### Pass / Fail

- **Pass**: the page logs HIT for the position click, records the drag and the final read shows the press key alone in keys with the typed text in the field.
- **Fail**: the page logs MISS, the drag read is empty, or keyboard type also fires a keydown.

### Failure Triage

1. Recompute the target center from the picture and the ratio from step 3, then repeat steps 4 and 5 once.
2. Check the canvas box with get box on its ref and record the corrected position.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `page-work/eye-and-hand.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/eye-and-hand.md` | The eye and hand workflow and its coordinate rules |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | The start script every mouse command runs through |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/feature-catalog/page-work/eye-and-hand.md` | Feature catalog entry: Work by eye and hand |

---

## 5. SOURCE METADATA

- Group: Page Work
- Playbook ID: AGB-003
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `page-work/eye-and-hand.md`
