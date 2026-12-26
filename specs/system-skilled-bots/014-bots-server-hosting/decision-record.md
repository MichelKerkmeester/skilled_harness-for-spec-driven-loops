---
title: "Decision Record: Bots server hosting"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "014-bots-server-hosting operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting"
    last_updated_at: "2026-12-26T08:11:22.348Z"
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
# Decision Record: Bots server hosting

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | People build the bots image themselves and no image is published. | Not stated. | None | spec.md, 005-docker-image/spec.md |
| Q002 | The image always holds all five AI tools. | Not stated. | None | 005-docker-image/spec.md |
| Q003 | The build of phases 001 and 002 did not start on 2026-12-25. | Not stated. | None | spec.md |
| Q004 | The build loop runs at most five rounds. | Not stated. | None | spec.md |
| Q005 | The goals and the loop start by themselves once the second check passes, and nothing is pushed. | Not stated. | None | spec.md |
| Q006 | The bots image ships an AppArmor profile of its own that allows mounts. It is loaded once per Ubuntu server with sudo. | The default profile of Docker refuses the mount of bubblewrap on both processors. | None | 005-docker-image/spec.md, 008-ovh-server-test/tasks.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:9181bdfa-f96c-4f6d-b8df-f453db3676c3:toolu_01GGMNmgoxR3orhhpexQGsuH:1 -->

Question:
```text
How should people get the bots Docker image?
```

Options:
```text
Build it yourself (Recommended)
Publish on GitHub too
```

Answer:
```text
Build it yourself (Recommended)
```

### Q002
<!-- source: claude:9181bdfa-f96c-4f6d-b8df-f453db3676c3:toolu_01GGMNmgoxR3orhhpexQGsuH:2 -->

Question:
```text
Which AI tools should be inside the Docker image?
```

Options:
```text
Choose when building (Recommended)
All five always
```

Answer:
```text
All five always
```

### Q003
<!-- source: claude:9181bdfa-f96c-4f6d-b8df-f453db3676c3:toolu_015A4Auv33kBwokJLgcxwirM:0 -->

Question:
```text
The server hosting plan is ready: eight phases, with the OVH test last. Shall I start building phases 1 and 2? Phase 1 makes the host check refuse a container's temporary disk, phase 2 adds Tailscale and Mosh to the server guide.
```

Options:
```text
Build 1 and 2 (Recommended)
Build 1, 2 and 3
Not yet
```

Answer:
```text
Not yet
```

### Q004
<!-- source: claude:9181bdfa-f96c-4f6d-b8df-f453db3676c3:toolu_012EifoJcQyMqk91h4qmsJjE:0 -->

Question:
```text
How many rounds may the build loop run at most? A round is one pass of build, check and repair. The loop command says you must choose this, not me.
```

Options:
```text
5 rounds (Recommended)
3 rounds
10 rounds
```

Answer:
```text
5 rounds (Recommended)
```

### Q005
<!-- source: claude:9181bdfa-f96c-4f6d-b8df-f453db3676c3:toolu_012EifoJcQyMqk91h4qmsJjE:1 -->

Question:
```text
How should the goals and the loop start? Before round one a second worker must check that each test in the loop can really fail.
```

Options:
```text
Start by itself (Recommended)
Show me first
```

Answer:
```text
Start by itself (Recommended)
```

### Q006
<!-- source: claude:a010caeb-1f67-434c-a927-8dd7ab404130:toolu_018s71ob5LPkx5fUJz61xx9Y:0 -->

Question:
```text
The Bots Image failure is Docker's own AppArmor profile, which forbids mounting. Ubuntu's restriction is not the cause: with it switched off the sandbox still failed, on arm64 and amd64. A profile of our own that allows mounting passed on both with Ubuntu's restriction left on. May I ship such a profile with the bots image? It gives the container the right to mount inside its own sandbox, keeps the other denials of Docker's profile, and has to be loaded once per Ubuntu server with sudo.
```

Options:
```text
Yes, own profile (Recommended)
No AppArmor profile
Not now
```

Answer:
```text
Yes, own profile (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
