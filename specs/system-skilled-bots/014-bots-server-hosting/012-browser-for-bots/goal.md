---
title: "Goal: Browser for bots"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "browser for bots goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/012-browser-for-bots"
    last_updated_at: "2026-12-27T10:55:08Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase after the real Claude Code run"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-012"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Browser for bots

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A bot on Linux uses a browser by command and by eye and hand, and reaches only the sites its owner allowed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The browser is `agent-browser` with the Chromium of the image. |
| D2 | Chromium keeps its own sandbox. When it cannot, the run stops. |
| D3 | The proxy of the bots runtime is the only way out, and its list per bot is the only list of sites. |
| D4 | `chroot` is the only call the shipped filter gains. No `privileged`, no added capability and no open `/proc`. |
| D5 | The skill is the mode `mcp-browser-use/mcp-agent-browser`. This phase writes no second one. |
| D6 | The build starts only after a yes of the operator. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `docker/check-image.sh` of the bots skill exits 0 with its browser part, on arm64 and on real amd64. The amd64 half is open until a push is approved. Evidence: `Image-on-amd64.log` and `Image-on-arm64.log` each print ok: browser and ok: stop from `docker/check-image.sh`.
- [x] Each line of `scratch/attacks.txt` ends with `refused`, and the test service on the own machine saw no request. Evidence: 18 of 18 lines end with `refused` and each line about the test service says it saw 0.
- [x] A bot clicked a drawn button by its place in a picture, and its login survived a new container. Evidence: `scratch/browser-controls.txt:6` to `:9` show the drawn buttons pressed and `scratch/login.txt:7` to `:10` show the login in a new container.
- [x] `scratch/way-in.txt` names the way in for each of the five AI tools or the reason for a refusal. Evidence: `scratch/way-in.txt:103` to `:107` name the way in for each of the five tools.
- [x] `scratch/review.md` ends with `COUNTS p0=0 p1=0`. Evidence: `scratch/review.md` ends with `COUNTS p0=0 p1=0`.
- [x] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/012-browser-for-bots --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Choice of the browser | Done | The operator said on 2026-12-26 "go for agent-browser" to "Shall I plan it with `agent-browser`?", with the note that a yes covers planning only |
| Call filter | Approved for the build | The operator said "yes" on 2026-12-26 to allowing `chroot` only once a browser for bots is built |
| Plan | Written | This folder |
| Yes to the build | Done | Asked on 2026-12-26 "May I build the browser for bots inside the bots container (packet 014, phase 012)? This allows `chroot` in the shipped container so Chromium keeps its sandbox, and adds the `agent-browser` package to the image.", the operator chose "Yes, build it (Recommended)" |
| First real Codex run | Failed, cause proven | On 2026-12-27 Codex refused the open calls of the browser server, because approval_policy is never and the server had no approval of its own. The rehearsal with stand-ins refused OpenCode, Pi and Vibe by name in every mode |
| Attacks through the browser server | One way out open | scratch/live/attack.mjs. A second session name reached a site off the list, closed by a session cap and the start script. After close all, the read tool of the outside helper still reaches it. Nothing is committed |
| Last way out | Closed, not committed | On 2026-12-27 the client of each AI tool starts in a space without a network and with a cleared environment. Both forms of the attack reach no site off the list and leave no process behind. All 76 cases of the two test files passed on Linux with the live ones included, one of them after its new part was moved. That was before the change for Claude Code, which has its cases passed on the Mac only |
| Claude Code with the browser | Built, not committed | The operator chose "Read tools plus browser (Recommended)" on 2026-12-27. The locked read-only start opens the allowed page against a stand-in model, the unlocked start is refused by name |
| Second real Codex run | Approved, not used | "Yes, one more run (Recommended)" on 2026-12-27 to one more real model run with the bot browser |
| Real runs of 2026-12-27 | Codex passed, Claude Code not made | `scratch/live-runs.txt`. Codex read the title of the listed page, and its try at a second session was refused. The login item in the keychain held an empty token, no other login was tried |
| Repair of the browser client | Committed | Commit 122a3a5cd23, reviewed in `scratch/review-client-space.txt` |
| Phase stays open | Decision | To the question how this phase should end the operator chose "Keep the phase open" on 2026-12-27. It waited for one real Claude Code run |
| Claude Code run | Passed | `scratch/live-runs.txt`, run 20261227T105400Z-3282a583 on 2026-12-27 |

### Deviations and findings

| Item | Note |
|------|------|
| Wish of the operator | "we want a browser like aside where the agent can use browser use skill like we have for aside so it can not only use cli and stuff but also clicking manually" |
| One user for all bots | A program of one bot can use the browser socket of another. It is written down as a limit, not solved |
<!-- /ANCHOR:log -->
