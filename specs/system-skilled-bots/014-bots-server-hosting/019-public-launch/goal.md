---
title: "Goal: The public launch"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bots public launch goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/019-public-launch"
    last_updated_at: "2026-12-28T07:40:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the plan of the phase"
    next_safe_action: "Wait for a yes to the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-019-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: The public launch

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Anyone can install the bots from their own public repository, and a change from outside finds its way back into Skilled.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | Skilled is the source. The public repository is replaced by each export. |
| D2 | The repository starts private and becomes public after green jobs and a reading by the operator. |
| D3 | Creating, pushing, making public and each release need their own yes. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `scratch/first-jobs.txt` shows each GitHub job of the repository as green.
- [ ] `gh repo view` prints `PUBLIC` and `gh release view` prints the first version.
- [ ] `scratch/stranger.txt` shows a completed stub bot from the release on Linux and on the Mac.
- [ ] `scratch/way-back.txt` shows one outside change in Skilled and in the next export.
- [ ] The log holds a question and an answer for each step outside the Mac.
- [ ] `validate.sh specs/system-skilled-bots/014-bots-server-hosting/019-public-launch --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Plan | Done | The operator said "Make a phase for this so it can be a public repo", "Properly plan it" and "Multi phase if needed" on 2026-12-28 |
| Name and account | Decided | `skilled_cloud-CLI-ai-bots` under the account of Skilled, chosen by the operator on 2026-12-28. The version follows the bots skill, as proposed |
| Yes to creating it | Given | Asked "May I create that repository on GitHub as PRIVATE and push the first export to it, once the test suites have passed?", the operator answered "Public was intention right" on 2026-12-28. It is created private first as D2 says. The switch to public still waits for the green jobs and the file list |
| Private repository | Created | 2026-12-28, first copy from Skilled commit c43b16660a7. The Tests run is green, the image job on amd64 failed with "the stub bot never parked a question" |
| Settings | Set | `scratch/after-public.sh` ended with exit 0 on 2026-12-28 after the switch, with secret scanning, push protection, the code scan and both rulesets active |
| Same settings as Skilled | Asked for | "makensure repo has same settings, security and stuff as skilled repo also add a github repo description that fits and check if root readme is optimal and aligned with reality", 2026-12-28 |
| Repairs to the private repository | Approved | Asked "May I push repairs to the PRIVATE repository skilled_cloud-CLI-ai-bots, now and until its GitHub jobs are green?", the operator answered "Yes, until jobs are green (Recommended)" on 2026-12-28. Commit 4a4edda is pushed, its image check prints the reason when a bot does not act |
| Front page README | Done | The operator said "skilled bots root readme is wrong. Should look really close to" the README of the transcriber app or of Skilled, "also with buy me a coffee, license etc", 2026-12-28. Skilled commit a203f3f015d, pushed to the private repository as dd862df. Its 46 local links all open |
| Hero picture | Done | The operator said on 2026-12-28: "btw not the best screenshot to have as hero", "Yoiu would want a full hd 1920 x 1080 terminal screen or 1680 x 1050 with as many elements in there as possible", "real conversation", "Show ask question tool box in hero screenshot" and "With the tabs and buttons". `conversation-full-screen.png` shows it, drawn by the app from invented data |
| Why it is private | Asked and answered | The operator asked "also why is it private" on 2026-12-28. The switch to public is still a question to put once, after the README is pushed and the jobs are green |
| File list | Approved | Asked "Is the content of the public bots repository right?" with the export of commit 6829b963391, 2102 files, the operator answered "Yes, the list is right (Recommended)" on 2026-12-28. It approves the list only, no upload and no release |

### Deviations and findings

| Item | Note |
|---|---|
| Public before the last jobs were green | The operator made the repository public on 2026-12-28 about 16:05 and said "i made repo public" and "change course based on that fact". D2 asks for green jobs and a reading of the file list first. The jobs still ran at that time |
| No scan of the JavaScript | The code scan that GitHub sets up itself found no JavaScript it could read and dropped the language, while its run read as a success. The code lies in the hidden folder `.skilled`. The export now holds a scan workflow that names that folder, and the scan of GitHub is switched off, because it refuses the results of a workflow |
| First findings of the JavaScript scan | 28 open notes on 2026-12-28, 19 of them in tests. Nine sit in code that ships: two in `goal-slice.cjs` and one each in `goal-core.cjs`, `runner.ts`, `channel-sms.ts`, `channel-discord.ts`, `gateway.ts`, `state-service/server.ts` and `fanout-run.cjs`. Read by the lead on 2026-12-28, none is a hole by the code around it: the shell command is the check the owner writes in the bot file, SHA-1 is what the signature of the SMS service asks for, the gateway hashes a key and no password, the header of the state service cannot hold the line break that makes the pattern slow, the timer length comes from Discord, the random part only names a run and the three notes on comments concern Markdown text and no web page. The notes stay open on GitHub, closing them is for the operator |
| A red export test was pushed | Commit 74f4561aca4 went out although one test of the export failed. The test still asked for a front page that opens on a plain title. The test is corrected and all 34 pass |
| Red image job | The runner had 3.8 GB free after the build and a bot refuses to start below 5 GB, `disk-low`. The job now removes unused kits of the runner first |
| Red contest of two runs over one lease | One contest took about 25 seconds on the small machine of a private repository, over the limit of 30 once. The limit is 120 seconds now, the check is the same |
| Red test of the lease timer | A renewal already sent when the timer stopped could still extend the lease in the test. With a slowed renewal the old test failed 10 of 10 times and the repaired one passed 10 of 10. The product code was right |
<!-- /ANCHOR:log -->
