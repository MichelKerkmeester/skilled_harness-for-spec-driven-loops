---
title: "Headless signed-in runs"
description: "A headless copy of the Aside profile that carries every login the user has in Aside, started by the hub script headless-profile.sh and driven through the chrome_devtools_headless Code Mode manual. No window reaches a screen. The capability class is MUTATING on the browser side and READ-ONLY against the real Aside profile."
trigger_phrases:
  - "aside headless"
  - "headless aside profile"
  - "signed-in headless browser"
  - "aside without a window"
  - "chrome_devtools_headless aside"
version: 1.0.0.0
---

# Headless signed-in runs

## 1. OVERVIEW

`aside exec`, `aside repl` and the Aside MCP always work in the visible Aside app. A task that must leave the user's screens alone runs a headless copy of the Aside profile instead. The hub script `headless-profile.sh` makes the copy, starts it with no window and prints the address a DevTools client connects to.

The copy carries every login the user has in Aside, so a signed-in page opens signed in. It is driven through the `chrome_devtools_headless` Code Mode manual with the Chrome DevTools tool set. Aside's own agent, REPL and MCP do not drive it.

The capability class is MUTATING on the browser side, because pages in the copy can change site state under the user's account. The real Aside profile is only read.

Evidence is one run on 2026-12-16. A ClickUp task page opened signed in, in about 2 seconds over CDP and about 5 seconds through `chrome-devtools-mcp`, and no window reached a screen. The script itself is covered by `headless-profile.test.sh` against a fake browser.

---

## 2. HOW IT WORKS

Start the copy and read the address from the JSON:

```bash
bash .skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh start --browser aside --json
```

The script copies the real Aside profile with an instant APFS copy and runs it as `--headless=new` on `http://127.0.0.1:9333`. The `chrome_devtools_headless` manual runs `chrome-devtools-mcp --browserUrl http://127.0.0.1:9333`, so a Code Mode chain reaches the copy through it. `bdg --chrome-ws-url <page websocket>` works too.

The copy is a snapshot. After the user signs in to a new site in Aside, run `refresh` so the copy picks up that login. Run `stop` when the task ends and `wipe` to delete the copy. The copy lives under `${XDG_STATE_HOME:-~/.local/state}/skilled/headless-browser`, or under `SKILLED_HEADLESS_STATE`, in a `0700` folder outside any repository, because it holds live session cookies.

The copy has no Aside memory, history, session control or Vault autofill, so a task that needs them runs in the Aside app. Bladebro cannot drive the headless copy, because Aside opens no page target that Bladebro's launcher accepts.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` | Mode | Headless Signed-In Runs section: the start command, the refresh and stop rules and what the copy lacks |
| `../shared/scripts/headless-profile.sh` | Hub | Copies the profile, starts it headless and reports its state |
| `../SKILL.md` | Hub | The no-window route, the clone model and the driving rules |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/mcp-transport/headless-signed-in-run.md` | Manual playbook | ASD-031 starts the copy, reads a signed-in page through `chrome_devtools_headless` and stops it |
| `../shared/scripts/tests/headless-profile.test.sh` | Automated test | Covers the script against a fake browser |

---

## 4. SOURCE METADATA

- Group: Headless
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `headless/headless-signed-in-runs.md`

Related references:
- [sub-profiles.md](../repl/sub-profiles.md) covers a second account of one site inside the visible app
- [mcp-transport-and-code-mode.md](../mcp/mcp-transport-and-code-mode.md) covers the registered `aside` manual, which works in the visible app
