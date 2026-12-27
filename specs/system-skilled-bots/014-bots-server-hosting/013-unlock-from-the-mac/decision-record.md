---
title: "Decision Record: Unlock from the Mac"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "013-unlock-from-the-mac operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac"
    last_updated_at: "2026-12-27T08:44:29.436Z"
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
# Decision Record: Unlock from the Mac

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The choice of the disk waited for an explanation in simple terms and was settled later in the same session. | Not stated. | None | REQ-001, goal.md |
| Q002 | The MacBook of the operator unlocks the server and no extra server is used. | Not stated. Evidence: yes_no, option false, overlap 0, imperative false, shift false. | None | REQ-002, goal.md |
| Q003 | The unlock from the MacBook is planned as phase 013 and used in the OVH test, and spending limits stay out because only subscriptions are used. | At worst the usage of a subscription drains. Evidence: yes_no, option false, overlap 0, imperative false, shift true. | None | REQ-002, spec.md |
| Q004 | The unlock from the Mac may be built with workers on the OpenCode Go subscription, without a push, a server or an install on the Mac. | Not stated. | None | T001, goal.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:b4fbd359-b55e-41ec-b994-84ede92ac9c8:toolu_01EpJBDk1ZxE9gXdfGDP7QJS:0 -->

Question:
```text
For the OVH server test (specs/system-skilled-bots/014-bots-server-hosting/008-ovh-server-test): our guide asks for an encrypted disk, but a disk that waits for a passphrase stops bots from coming back by themselves after a reboot. OVH names no disk encryption for its VPS. How should the test server be set up?
```

Options:
```text
Normal disk for the test (Recommended)
Encrypted data folder
Decide when renting
```

Answer:
```text
Need more details on this in simple terms
```

### Q002
<!-- source: claude:b4fbd359-b55e-41ec-b994-84ede92ac9c8:chat:d69c05f3-3912-45e8-bc7a-0b28aa335ce9:cc22d45d-5fd8-8dc0-87ec-cff155d74482 -->

Question:
```text
Shall I plan the automatic unlock as a new phase in packet 014, and use a normal disk with separate, revocable logins for the first OVH test?
```

Options: none

Answer:
```text
Can we also use this macbook to handle that instead of extra servers
```

### Q003
<!-- source: claude:b4fbd359-b55e-41ec-b994-84ede92ac9c8:chat:5ccaccfd-51f9-44bb-9ad8-e34fd7eb5fc1:476a5209-6bec-802b-94cd-c0af13d481e4 -->

Question:
```text
Shall I plan this as a new phase in packet 014, with your MacBook unlocking the server, and use it in the OVH test instead of a normal disk?
```

Options: none

Answer:
```text
Btw we only use keys attached to a subscription so worse case usage drains we dont have api spend beyond sub enabled in any sub
Lets go for this plan yes
```

### Q004
<!-- source: claude:b4fbd359-b55e-41ec-b994-84ede92ac9c8:toolu_016c1dMWAcpSfD5pCkbqug5v:0 -->

Question:
```text
The plan for the MacBook unlock is written and passed its checks (specs/system-skilled-bots/014-bots-server-hosting/013-unlock-from-the-mac). May I build it now? One weakness I had understated: somebody who starts a full copy of the server's disk could pose as your server and receive the key. The first step of the build tries whether your Mac can tell the two apart.
```

Options:
```text
Yes, build it (Recommended)
Only the first trials
Not now
```

Answer:
```text
Yes, build it (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
