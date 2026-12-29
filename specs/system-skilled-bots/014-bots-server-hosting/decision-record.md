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
| Q007 | The operator asked for the price and the benefits of each server before choosing. | Not stated. | None | 008-ovh-server-test/scratch/server-report.md |
| Q008 | Leaner bot copies, a daily clean-up of kept copies and a refusal to start on a nearly full disk are built as a small new phase, landed on local main only. | Not stated. | None | goal.md |
| Q009 | The operator asked what 300 Mbit/s costs against 2.5 Gbit/s before choosing a server. | Not stated. | None | 008-ovh-server-test/scratch/server-report.md |
| Q010 | The operator asked whether the auto backup of the provider is needed before choosing a server. | Not stated. | None | 008-ovh-server-test/scratch/server-report.md |
| Q011 | The operator showed the Contabo Cloud VPS 8 as a further choice. | Not stated. | None | 008-ovh-server-test/scratch/server-report.md |
| Q012 | A nightly encrypted backup that the Mac fetches is planned, and its build waits for its own yes after the server test. | Not stated. | None | goal.md |
| Q013 | The operator asked whether 300 GB holds many worktrees before choosing the disk. | Not stated. | None | 008-ovh-server-test/scratch/server-report.md |
| Q014 | The server test runs on a Contabo Cloud VPS 8 with 300 GB in the European Union, for 1 month at a time and without auto backup, instead of OVH. | OVH is sold out in Europe, and the operator asked for a better alternative based in Europe. | None | goal.md, spec.md, 008-ovh-server-test/goal.md |
| Q015 | The old tick timer of the host user on the server is switched off, and plain Pi goes from the Mac as well as from the containers. | Not stated. Evidence: numbered_list, option not_applicable, overlap 0, imperative false, shift false. | None | spec.md |
| Q016 | The age key pair for the nightly backup is made on this Mac, with age installed through Homebrew, and the operator copies the private key into the password manager. | Not stated. | None | 015-nightly-backup/tasks.md T007, INSTALL-GUIDE.md section 3.19 |
| Q017 | GitHub runs the five test cases with a real browser on every change, as one more step in the bots runtime workflow. | Not stated. | None | .github/workflows/bots-runtime.yml |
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

### Q007
<!-- source: claude:e385e180-175c-41ec-95f8-319895bb715d:toolu_014ehRx3kPuJPpjZjmGq7i6D:0 -->

Question:
```text
Which European server should the hosting test use, now that OVH is sold out? A yes changes the plan in packet 014 from OVH to this provider. You still place the order yourself, after the push.
```

Options:
```text
Contabo VPS 6 (Recommended)
netcup VPS 1000 G12.5
netcup VPS 2000 G12.5
```

Answer:
```text
give pricing of each, benefits of each
```

### Q008
<!-- source: claude:e385e180-175c-41ec-95f8-319895bb715d:toolu_014ehRx3kPuJPpjZjmGq7i6D:1 -->

Question:
```text
One checkout of the repo takes 3.5 GB on the server, and copies kept after a failed run are never cleaned up by themselves. May I build a small new phase in packet 014 that fixes this?
```

Options:
```text
Yes, build it (Recommended)
Only plan it
No, skip it
```

Answer:
```text
Yes, build it (Recommended)
```

### Q009
<!-- source: claude:e385e180-175c-41ec-95f8-319895bb715d:toolu_017jYZocdmJtZgqWjbjgGVBd:0 -->

Question:
```text
Which server should the hosting test in packet 014 use instead of OVH? You place the order yourself, after the push.
```

Options:
```text
Contabo VPS 6 (Recommended)
netcup VPS 1000 G12.5
netcup VPS 2000 G12.5
```

Answer:
```text
downsides of 300mb/s vs 2.5
```

### Q010
<!-- source: claude:e385e180-175c-41ec-95f8-319895bb715d:toolu_01BBtCx5d7kzxisPY1ZdD5uB:0 -->

Question:
```text
With the speed difference explained, which server should the hosting test in packet 014 use instead of OVH? You place the order yourself, after the push.
```

Options:
```text
Contabo VPS 6 (Recommended)
netcup VPS 1000 G12.5
netcup VPS 2000 G12.5
```

Answer:
```text
do we need vps auto backup
```

### Q011
<!-- source: claude:e385e180-175c-41ec-95f8-319895bb715d:toolu_01BQpKzRuoDJFqpkZEHkvDDs:0 -->

Question:
```text
Which server should the hosting test in packet 014 use instead of OVH, ordered without the provider's auto backup? You place the order yourself, after the push.
```

Options:
```text
Contabo VPS 6 (Recommended)
netcup VPS 1000 G12.5
netcup VPS 2000 G12.5
```

Answer:
```text
 |commit|FAIL" $X/mac.log | tail; head -5 $X/linux.log; git status --  what about this one (Image attached)
```

### Q012
<!-- source: claude:e385e180-175c-41ec-95f8-319895bb715d:toolu_01BQpKzRuoDJFqpkZEHkvDDs:1 -->

Question:
```text
Shall I plan a nightly encrypted backup that your Mac fetches from the server by itself? This covers the plan only. Building it would wait for its own yes, after the server test.
```

Options:
```text
Yes, plan it (Recommended)
Not now
```

Answer:
```text
Yes, plan it (Recommended)
```

### Q013
<!-- source: claude:e385e180-175c-41ec-95f8-319895bb715d:toolu_01Jc3MdQL7Yq2PfYyNHPN1Hy:0 -->

Question:
```text
Shall I change the plan in packet 014 from OVH to the Contabo Cloud VPS 8 (European Union, 300 GB SSD, Ubuntu, 1-month term, no auto backup)? You place the order yourself.
```

Options:
```text
Yes, VPS 8 with 300 GB (Recommended)
Yes, VPS 8 with 600 GB
Cloud VPS 6 with 200 GB
```

Answer:
```text
but what if we have a lot of worktrees
```

### Q014
<!-- source: claude:e385e180-175c-41ec-95f8-319895bb715d:toolu_01NsxTHtp1y9akfmUma29SnM:0 -->

Question:
```text
Shall I change the plan in packet 014 from OVH to the Contabo Cloud VPS 8 (European Union, Ubuntu, 1-month term, no auto backup)? You place the order yourself.
```

Options:
```text
Yes, with 300 GB (Recommended)
Yes, with 600 GB
```

Answer:
```text
Yes, with 300 GB (Recommended)
```

### Q015
<!-- source: claude:58d5a6ac-108f-4cd5-909b-32755aa5bc16:chat:6c87fea6-0697-4d4e-83a4-edff5b4828d2:8a0883ed-1c60-83c3-8c86-bb86e9651584 -->

Question:
```text
May I switch off the old tick timer of the host user bots? Should plain pi also go from this Mac, or only from the server containers?
```

Options:
```text
This Mac too
Only the server containers
```

Answer:
```text
Yes to bith, followed by: Both
```

### Q016
<!-- source: claude:ae709d40-dc44-462e-9e86-9b7713668233:toolu_01Dg3rB7ZjSCkhSXkbzFmsvt:0 -->

Question:
```text
The nightly backup needs a key pair on this Mac. The private key opens the backups and stays in ~/.config/bots-backup/key.txt, and you copy it once into your password manager. May I install the small tool `age` with Homebrew if it is missing and make the key pair? Undo: `brew uninstall age` and delete that folder.
```

Options:
```text
Yes, make it (Recommended)
I do it myself
```

Answer:
```text
Yes, make it (Recommended)
```

### Q017
<!-- source: claude:ae709d40-dc44-462e-9e86-9b7713668233:toolu_01Dg3rB7ZjSCkhSXkbzFmsvt:2 -->

Question:
```text
GitHub skips five test cases that start a real browser for the bots. They passed on the server for the last release. Should GitHub run them on every change?
```

Options:
```text
Yes, add them (Recommended)
No, keep it as it is
```

Answer:
```text
Yes, add them (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
