---
title: "Decision Record: live run view and small windows"
description: "The operator's answers for this packet, word for word."
trigger_phrases:
  - "live run view operator decisions"
importance_tier: "important"
contextType: "implementation"
---
# Decision Record: live run view and small windows

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Build the live view as planned: live agent text after known secrets are removed, thinking summaries requested, steps kept with each run up to 8 MB, 200 runs per bot. | Not stated. | The builder rule that progress never carries output text (`run-control.ts`) | 003 to 007 |
| Q002 | Build all five small-window changes. Below 60 columns the app shows the list or the page, and Tab switches. | Not stated. | D001, the list above the page | 002-small-window-fixes |
| Q003 | One short paid test run each for Codex, Claude Code, OpenCode, Pi and Vibe. | Not stated. | None | 003 and 004 |
| Q004 | The work happens in a git worktree. | Not stated. | None | The whole packet |
| Q005 | The work gets the new packet `008-live-run-view`. | Not stated. | None | The whole packet |
| Q006 | The check that refuses prompts, messages and remembered facts gets the same handling of secrets of several lines as the output cleaner. | Not stated. | None | REQ-015, AC-015 and T060 of 003-step-recorder-and-follow/spec.md |
| Q007 | Homebrew's broken node on the operator's Mac was upgraded from 26.15.0 to 26.15.1_2. No file of this packet depends on it. | Not stated. | None | decision-record.md |
| Q008 | The finished and green packet is committed, merged to `main` and pushed through sk-git. | Not stated. | None | The whole packet |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Operator Answers Verbatim

### Q001
<!-- source: claude:32e74bc6-1de8-4ac8-ae97-5e6bc748c039:0 -->

Question:
```text
Live view of what each bot does (https://claude.ai/artifact/VuLFGyvBiRdy1Ac6ykURL8): may I build it? It shows a bot's steps, tool calls and thinking summaries while it works, after known secrets are removed. This lifts the earlier rule that progress never shows bot text.
```

Options:
```text
Yes, as planned (Recommended)
Yes, no thinking summaries
Yes, don't keep the steps
Not now
```

Answer:
```text
Yes, as planned (Recommended)
```

### Q002
<!-- source: claude:32e74bc6-1de8-4ac8-ae97-5e6bc748c039:1 -->

Question:
```text
Small windows (https://claude.ai/artifact/8H3uc6QkUstvg4xKFMRtvk): which fixes may I build? The five are: every question can be answered, key hints and errors stay visible, list or page below 60 columns, clearer bot names, long values readable in full.
```

Options:
```text
All five (Recommended)
All, keep list above page
Only the first two
Not now
```

Answer:
```text
All five (Recommended)
```

### Q003
<!-- source: claude:32e74bc6-1de8-4ac8-ae97-5e6bc748c039:2 -->

Question:
```text
Which runtimes may I test with one short paid run each for the live view? They show whether real thinking text arrives and whether a bot's final answer still comes through. Choose Pi or Vibe too if your bots use them, because those are planned last.
```

Options:
```text
Codex (Recommended)
Claude Code (Recommended)
OpenCode (Recommended)
Pi and Vibe
```

Answer:
```text
Codex (Recommended), Claude Code (Recommended), OpenCode (Recommended), Pi and Vibe
```

### Q004
<!-- source: claude:32e74bc6-1de8-4ac8-ae97-5e6bc748c039:3 -->

Question:
```text
Where should I build the app work? Both designs change the bots runtime and the terminal app, which your running bots use.
```

Options:
```text
A) Create a git worktree (Recommended)
B) Work on current branch
```

Answer:
```text
A) Create a git worktree (Recommended)
```

### Q005
<!-- source: claude:32e74bc6-1de8-4ac8-ae97-5e6bc748c039:4 -->

Question:
```text
Which spec folder should hold the app work you just approved (live view, small-window fixes and a fix for a secret clean-up bug)? The bug: when a run ends, a stored secret of several lines is not removed if the bot printed it as plain text. Your factory's App key has several lines.
```

Options:
```text
B) New: specs/system-skilled-bots/008-live-run-view
C) Related: 003-openbot-parity-build/020-terminal-ux-build
A) Existing: 007-software-factory
D) Skip
```

Answer:
```text
B) New: specs/system-skilled-bots/008-live-run-view
```

### Q006
<!-- source: claude:36ac6c8e-98f9-4e93-8c21-23f87da63943:toolu_01Jh82WaHJBmYxC4SfxusJvM:0 -->

Question:
```text
Bots refuse a prompt, message or remembered fact that contains a stored secret. That check misses part of a secret that spans several lines, for example one line of a private key, or the same key with other line endings. The output cleaner built in packet 008 phase 001 already handles this. Shall I add the same handling to the refusal check, as a small follow-up in phase 003?
```

Options:
```text
Yes, add it (Recommended)
No, leave it out
```

Answer:
```text
Yes, add it (Recommended)
```

### Q007
<!-- source: claude:36ac6c8e-98f9-4e93-8c21-23f87da63943:toolu_01Jh82WaHJBmYxC4SfxusJvM:1 -->

Question:
```text
Homebrew's node is broken since this morning, because the 07:00 auto-update upgraded simdjson and then stopped on 'Your Command Line Tools (CLT) does not support macOS 27', before it reached node. It will probably stop there every morning. Your normal shell uses another node and works. Shall I run 'brew upgrade node' (26.15.0 to 26.15.1_2)? The old version is already broken, so there is nothing working to roll back to.
```

Options:
```text
Upgrade node now (Recommended)
I will fix it myself
Leave it
```

Answer:
```text
Upgrade node now (Recommended)
```

### Q008

Question:
```text
When the whole app packet (worktree 795: question fix, step recorder, live run view) is built, reviewed and all tests are green, what may I do with it?
```

Options:
```text
Commit, merge and push (Recommended)
Commit only
Leave uncommitted
```

Answer:
```text
Commit, merge and push (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
