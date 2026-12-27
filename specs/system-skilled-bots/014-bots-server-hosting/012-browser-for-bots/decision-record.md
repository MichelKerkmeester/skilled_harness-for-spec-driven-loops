---
title: "Decision Record: Browser for bots"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "012-browser-for-bots operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/012-browser-for-bots"
    last_updated_at: "2026-12-27T05:54:44.772Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Browser for bots

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The access token of the Claude login may go into the closed test container for one run. It was not used, because the login item in the keychain was empty. | Not stated. | None | scratch/live-runs.txt, acceptance-criteria.md |
| Q002 | The browser phase stays open until one Claude Code bot with a real model opened an allowed page. | Not stated. | None | scratch/live-runs.txt, acceptance-criteria.md |
| Q003 | The behavior benchmark tests may be repaired so that they stop sharing the key folder at the same moment. Done in commit e06f94b6678. | Not stated. | None | .github/workflows/deep-loop-runtime.yml |
| Q004 | agent-browser is registered for Code Mode in .utcp_config.json. Done in commit 381039060dc. | Not stated. | None | .utcp_config.json |
| Q005 | Vibe is not tried with a token file on Linux, because the operator has no usage there. | Not stated. | None | goal.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:8c8a2dca-11b6-4052-b6f5-2b2a58c1afa4:toolu_017kRGURa6CHaRDqAd7dKUE1:0 -->

Question:
```text
May I copy your Claude Code access token from the Mac keychain into our closed test container, for the one real Claude Code browser run you already approved? The token gets your normal Claude usage. macOS may show one keychain window. I never print the token, I leave the refresh token out, and I delete the container and its storage right after the run.
```

Options:
```text
Yes, for this one run (Recommended)
No, leave it untested
```

Answer:
```text
Yes, for this one run (Recommended)
```

### Q002
<!-- source: claude:8c8a2dca-11b6-4052-b6f5-2b2a58c1afa4:toolu_01Swaj648MhfV1Zy2gSJPUeP:0 -->

Question:
```text
The real Claude Code browser run did not happen: the login item in your keychain is empty, and I left two other Claude Code entries alone because they may be another account. Everything else about the bot browser passed, including one real Codex run and a Claude Code run against a stand-in model that opened the allowed page and was refused another. How should the browser phase (014/012) end?
```

Options:
```text
Close with a waiver (Recommended)
I make a token myself
Keep the phase open
```

Answer:
```text
Keep the phase open
```

### Q003
<!-- source: claude:8c8a2dca-11b6-4052-b6f5-2b2a58c1afa4:toolu_01Ev792o8SuMyeQpibjuSu8N:1 -->

Question:
```text
The GitHub workflow 'Deep-Loop Runtime Tests' is red on main: one test of the behavior benchmark moves the folder 'outcome-keys' away while another test file reads it at the same time. This is outside the bots packets. May I repair it?
```

Options:
```text
Yes, small fix (Recommended)
No, leave it
```

Answer:
```text
Yes, small fix (Recommended)
```

### Q004
<!-- source: claude:8c8a2dca-11b6-4052-b6f5-2b2a58c1afa4:toolu_01Ev792o8SuMyeQpibjuSu8N:2 -->

Question:
```text
Should the browser tool agent-browser also be registered in .utcp_config.json, so AI sessions can call it through Code Mode?
```

Options:
```text
No, leave it off (Recommended)
Yes, register it
```

Answer:
```text
Yes, register it
```

### Q005
<!-- source: claude:8c8a2dca-11b6-4052-b6f5-2b2a58c1afa4:toolu_01Ev792o8SuMyeQpibjuSu8N:3 -->

Question:
```text
May the AI tool Vibe be tried on Linux with its login in a token file, instead of a metered key? Today a Vibe bot on Linux works with a metered key only.
```

Options:
```text
Not now (Recommended)
Yes, one trial
```

Answer:
```text
I have no usage there
```

<!-- /ANCHOR:operator-answers-verbatim -->
