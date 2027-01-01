---
title: "BB-016 -- No-window clone run"
description: "This scenario validates `rb visible off` on the clone lane for `BB-016`. It focuses on a signed-in read that opens no window and on putting the lane back afterwards."
version: 1.0.3.0
---

# BB-016 -- No-window clone run

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BB-016`.

---

## 1. OVERVIEW

The clone lane with `bladebro rb visible off` launches the clone as `--headless=new`. This scenario reads a signed-in site through it and confirms no window reaches any screen. It runs only on an explicit operator request, because it is an `rb` lane.

### Why This Matters

Agent browsing must not change a screen the user is looking at. The visible clone lane opens a window. With `rb visible off` the same signed-in clone runs with none, which is Bladebro's only no-window route for signed-in work.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BB-016` and confirm the expected signals without contradictory evidence.

- Objective: Read a signed-in site on the clone lane with `rb visible off`, confirm no window opened, then put the lane back.
- Real user request: `Read my signed-in dashboard with Bladebro, but keep it off my screen.`
- Prompt: `Run Bladebro's clone lane with no window, read the site I confirmed, then reset the lane.`
- Expected execution process: run the commands in order from the repository root on macOS with a Chrome profile picked in BB-010, read each output and exit status, watch every Desktop for a new window, then judge them against the pass/fail criteria.
- Expected signals: `rb visible off` exits 0, the read returns `ok: true` and exits 0 with page text from a signed-in page, no window appears on any screen, and the reset commands exit 0
- Desired user-visible outcome: The signed-in page was read and nothing appeared on screen.
- Pass/fail: PASS if the read is signed in, no window appeared and the lane is back to visible and off. FAIL if a window appears, the read errors or the lane is left on.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run Bladebro's clone lane with no window, read the site I confirmed, then reset the lane.`

### Commands

1. `bladebro rb visible off`
2. `bladebro rb on`
3. `bladebro see content <confirmed site> --json`
4. `bladebro rb visible on`
5. `bladebro rb off`
6. `bladebro rb forget`, unless the operator wants the clone kept

### Expected

- Step 1 and step 2 exit 0, and `rb on` reports the lane `ON` with `mechanism clone`
- Step 3 returns `ok: true` with page text that shows a signed-in marker
- No window appears on any Desktop during steps 2 and 3
- Steps 4 to 6 exit 0

### Evidence

Every output with personal data redacted, and a note that no window appeared.

### Pass / Fail

- **Pass**: the read is signed in, no window appeared and the lane is reset.
- **Fail**: a window appears, the read errors or shows a sign-in page, or a reset command fails.

### Failure Triage

1. If the read shows a sign-in page: the source profile holds no live session for the site. Sign in there and run `bladebro rb refresh`.
2. If the browser binary is Aside: Bladebro cannot drive it, so the launch fails with `no page target available`. Use the hub script `shared/scripts/headless-profile.sh` for headless Aside.
3. Roll back with `bladebro rb visible on`, `bladebro rb off` and `bladebro rb forget`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `real-browser/no-window-clone-run.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md` | No-Window Runs section |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/feature-catalog/features--browsers-and-transport.md#clone-mode` | Feature catalog entry: Clone mode |

---

## 5. SOURCE METADATA

- Group: Real Browser
- Playbook ID: BB-016
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `real-browser/no-window-clone-run.md`
