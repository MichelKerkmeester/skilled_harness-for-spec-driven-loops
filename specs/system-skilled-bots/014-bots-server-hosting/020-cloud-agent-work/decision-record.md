---
title: "Decision Record: Normal agent work on the server"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "020-cloud-agent-work operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work"
    last_updated_at: "2026-12-28T19:38:53.834Z"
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
# Decision Record: Normal agent work on the server

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Ordinary agent work on the server is built as planned in phase 020: built and tested on the Mac, landed on Skilled main and set up as a second container on the server. | Not stated. | None | spec.md, plan.md |
| Q002 | Agent sessions on the server run in the permission mode auto of Claude Code. | Not stated. | None | REQ-002, goal.md |
| Q003 | The operator can start and follow sessions from the Claude app through a switch that is off until it is turned on. | Not stated. | None | REQ-012, tasks.md |
| Q004 | The three old unencrypted volumes on the server are deleted. | Not stated. | None | tasks.md, implementation-summary.md |
| Q006 | The switch for the Claude app is turned on for a short test and off again right after. | Not stated. | None | tasks.md T011, scratch/docs-trial.txt |
| Q007 | The finished server job nightly-backup is removed together with its three ignored runtime files. | Not stated. | None | T016, scratch/live-job.txt |
| Q008 | The Homebrew Node on the Mac is reinstalled, because its library libsimdjson.40 was gone. | Not stated. | None | implementation-summary.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:0d1b2772-a2c6-4b04-bb0d-4ace0ea08246:toolu_018MdnQx5eHS2dKmCAKdm9uR:0 -->

Question:
```text
The plan for normal agent work on your server is written (phase 20 of packet 014). You type one command on your Mac, Claude Code works on the server in its own closed container, you can close the laptop, and later your Mac fetches the finished commits. The bots skill gets a fifth mode for this, /bots:cloud. Is this what you meant, and may I build it?
```

Options:
```text
Yes, build it (Recommended)
Build on the Mac only
Not yet, change the plan
```

Answer:
```text
Yes, build it (Recommended)
```

### Q002
<!-- source: claude:0d1b2772-a2c6-4b04-bb0d-4ace0ea08246:toolu_018MdnQx5eHS2dKmCAKdm9uR:1 -->

Question:
```text
How freely may an agent work on the server while you are away? It runs in a container without your bots' secrets and without a GitHub login, but it can reach the internet.
```

Options:
```text
Automatic check (Recommended)
Ask me each time
No checks at all
```

Answer:
```text
Automatic check (Recommended)
```

### Q003
<!-- source: claude:0d1b2772-a2c6-4b04-bb0d-4ace0ea08246:toolu_018MdnQx5eHS2dKmCAKdm9uR:2 -->

Question:
```text
Do you also want to start and follow these sessions from the Claude app on your phone or on claude.ai?
```

Options:
```text
Yes, as a switch (Recommended)
No, only from the Mac
```

Answer:
```text
Yes, as a switch (Recommended)
```

### Q004
<!-- source: claude:22d30504-0842-4e71-9a60-736a491333ed:toolu_01A4PewVwzyUP1NCG7SRdfPm:0 -->

Question:
```text
May I delete the three old, unencrypted Docker volumes on your server (skilled-bots_checkout, skilled-bots_home, skilled-bots_state)? Together they take about 11 GB. No container uses them since the move to the encrypted folder. I looked inside: they hold a Skilled checkout, the run records of the two test bots `tick` and `digest`, and two unanswered test questions "Keep the parked edit?". I found no login files and no stored secrets. Deleting cannot be undone.
```

Options:
```text
Yes, delete all three (Recommended)
Keep them for now
```

Answer:
```text
Yes, delete all three (Recommended)
```

### Q005
<!-- source: claude:d66b2381-8d65-43bf-ba97-a2c1ebe20402:toolu_01CL7Nu2xKzVoaUAPwzaSvDm:0 -->

The one-time login code of the question is left out here. The yes covers these two keys only.

Question:
```text
Codex for Pi-Bolt: open https://auth.openai.com/codex/device and enter the code [left out] (valid for about 15 minutes). For Mistral and OpenCode Go, Pi on this Mac already holds both API keys. May I copy those two keys straight to Pi-Bolt on the server, without showing or reading them?
```

Options:
```text
Yes, copy both keys (Recommended)
No, I paste them myself
```

Answer:
```text
Yes, copy both keys (Recommended)
```

### Q006
<!-- source: claude:ae709d40-dc44-462e-9e86-9b7713668233:toolu_01Dg3rB7ZjSCkhSXkbzFmsvt:1 -->

Question:
```text
The switch `bots cloud app` lets you follow a server job in the Claude app. While it is on, the conversation runs through Anthropic's servers and anyone who holds your Claude account can start work on the server. May I turn it on for about a minute to test it, and off again right after?
```

Options:
```text
Yes, short test (Recommended)
No, leave it off
```

Answer:
```text
Yes, short test (Recommended)
```

### Q007
<!-- source: claude:1a7c297a-a56c-489a-be08-b50d466e6ce3:toolu_01NdvM7QLvx1xkZYpPnZxRxS:0 -->

Question:
```text
May I remove the finished server job "nightly-backup"? All its commits are on main. The removal also deletes three ignored files that exist only there: a handoff note marked done, a small handover log and a cache database. I read the note, and everything in it is finished.
```

Options:
```text
Yes, remove it (Recommended)
Copy the files first
No, keep it
```

Answer:
```text
Yes, remove it (Recommended)
```

### Q008
<!-- source: claude:1a7c297a-a56c-489a-be08-b50d466e6ce3:toolu_01NdvM7QLvx1xkZYpPnZxRxS:1 -->

Question:
```text
May I run "brew reinstall node" on this Mac? The Homebrew version of Node does not start at all, because a library it needs (libsimdjson.40) is gone. Your normal node 26.13.0 comes from nvm and works, so only programs that use the Homebrew one are affected.
```

Options:
```text
Yes, reinstall (Recommended)
No, leave it
```

Answer:
```text
Yes, reinstall (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
