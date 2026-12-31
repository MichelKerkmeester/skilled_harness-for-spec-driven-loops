---
title: "Goal: Mode catalogs and playbooks"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "mode catalogs and playbooks goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks"
    last_updated_at: "2026-12-30T19:35:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "c5c1c243-cff1-416b-b3ac-485dde27d3d6"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Mode catalogs and playbooks

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Each of the five modes of the bots skill has its own feature catalog and its own manual testing playbook with testing or conversation scenarios, and the hub root leads to all of them.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A page that belongs to one mode lives in that mode. The hub root keeps an index and the pages that serve several modes, the hub routing or the terminal app. |
| D2 | Every page has exactly one home. A symlink at the root is used only where something needs the old path and phase 001 proved that every check accepts it. |
| D3 | The rules are those of `sk-create-feature-catalog` and `sk-create-manual-testing-playbook`. Other parent skills are examples, not rules. |
| D4 | A scenario keeps its id when it moves. No scenario and no feature is lost. |
| D5 | Each mode covers the happy path, one edge case and one refusal or failure for each feature area. A page says only what the code does today. |
| D6 | Fresh Mistral 5 Flash runs on the server research, write and review. The lead reads each package before it lands. |
| D7 | Free runs with a stand-in come first. A paid run, a run on the live server and a real channel message each need a yes of the operator. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001 | `001-homes-and-rules/goal.md` |
| 002 | `002-cloud-mode/goal.md` |
| 003 | `003-creation-mode/goal.md` |
| 004 | `004-execution-mode/goal.md` |
| 005 | `005-scheduling-mode/goal.md` |
| 006 | `006-status-mode/goal.md` |
| 007 | `007-root-index-and-checks/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `ls .skilled/skills/system-skilled-bots/skilled-bot-*/feature-catalog/feature-catalog.md | wc -l` prints 5.
- [x] `ls .skilled/skills/system-skilled-bots/skilled-bot-*/manual-testing-playbook/manual-testing-playbook.md | wc -l` prints 5.
- [x] Every scenario id of commit c28917f6694 stands in exactly one playbook, and the count script of phase 001 prints 0 lost and 0 double.
- [x] The playbook, catalog, link, route and manifest checks that phase 001 lists exit 0, and the GitHub job `playbook-operator-contract` is green.
- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/018-mode-catalogs-and-playbooks -g acceptance-criteria.md` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/018-mode-catalogs-and-playbooks --strict --recursive` prints `RESULT: PASSED`.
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
| Request of the operator, 2026-12-30 | Taken up | "each skill mode needs a feature catalog and manual testing playbook with testing scenarios or conversation scenarios" |
| Research | Done | k1 to k4 ended with exit 0. k1 to k3 were read in the parts the homes rest on, k4 in its conclusion |
| Homes of the 240 pages | Settled | `001-homes-and-rules/scratch/homes.py`: features root 8, cloud 4, creation 3, execution 21, scheduling 5, status 4. Scenarios root 92, cloud 8, creation 3, execution 71, scheduling 9, status 12 |
| Mover and count script | Run on main, 2026-12-30 | `move.py` moved 142 pages, two of them between root groups. `count.py` printed 0 lost and 0 double, all six bots playbooks passed the package check and all six bots catalogs passed theirs |
| Readers of a moved page | Repaired | The capability report reads the hub catalog and the five mode catalogs and prints 45 features. Both root indexes, the READMEs, `SKILL.md`, `ARCHITECTURE.md`, the benchmark README, the old report and the playbook allowlist name the new homes. Playbook, catalog, admission, link and parent-skill checks exit 0 |
| Specs of the seven phases | Done, 2026-12-30 | Each phase names its pages, its id block, its stand-ins and its checks. 001 is complete, GitHub run 52827290395 is green, 002 to 006 each add the missing pages of one mode, 007 closes the root |
| Scheduling and status modes | Complete, on main as 7ae7347ec84 and... | Each package had a second review and a read by the lead. The playbook, catalog and link checks exit 0 and the count script prints 0 lost and 0 double |
| Cloud mode | Complete, on main as e411a03ffc3 | A second review named one P1 and one P2, both repaired. All package checks exit 0 |
| Execution mode | Complete, on main as 429c9f4d688 | BOT-350 to BOT-359 PASS and the older free scenarios ran again on Linux. Nine older pages are repaired in the copy. BOT-050 and BOT-184 are repaired on main. BOT-184 had found a real fault: the hidden secret prompt refused every Linux terminal, repaired in ed2101d07bf |
| Exit status 7 in the lists of exit codes | Repaired in every mode and at the hub root | Commit 771c8b5271a brought the last two |
| Root index and checks | Complete | GitHub run 52888568263 is green on macOS and Linux, and the playbook contract job passed on 1424c0278ad |

### Deviations and findings

| Item | Note |
|------|------|
| Overlap with the root | The operator: "if things overlap, place them in relevant mode skill and symlink to root if needed", "Or seperate", "what you think is wise", "also check other parent skills for reference" |
| Other parent skills | Checked on 2026-12-30: every mode of the other hubs has a playbook. The modes of `mcp-browser-use`, `mcp-tooling` and `system-deep-loop` have a feature catalog too, those of `sk-code`, `sk-doc` and `system-cli-orchestration` have none |
| Move against add | The k1 report advised to add mode packages and leave the root pages where they are. D1 and D2 ask for one home, so the lead keeps the split. Its list of readers is finite and each reader is repaired in phase 001 |
| The root form | An index with a table that leads to the five modes. No symlink is used, because no reader needs an old path once each is repaired |
| Routing gold | BOT-001 to BOT-008 and BOT-209 stay at the root. `compiled-route-admission.cjs` reads only the hub playbook |
| The terminal app | Its pages stay at the root by D1, with the conversations and names an operator checks on the screen |
| Real gaps, chosen by the lead from the two gap reports | Cloud: free stand-in scenarios with `backend/tests/fixtures/cloud-fake-*.cjs` for the whole job path, the setup script, the throwaway list, an over-size package and the refusals. Creation: private recipe folder, `acceptance.json`, workflow file, `AGENTS.md`, double alias, no checker in this mode. Scheduling: preview, listener and intake jobs, taken port, metered key, tool path, full access. Status: bad `--state`, unknown bot, `--follow`, `inbox --with`, run history, routines. Execution: take back, hold, `--answers`, `--as`, child refusal, cursor, stuck judge, output cap, retry timeout, a grant that always asks, skill proposal. Each mode also gets at least one conversation scenario |
| `bots cloud --repo` | A fault in the code: the option is accepted and ignored, so the verb reads the repository of the current folder. Repaired on 2026-12-30 as its own change, with a test that starts a job from a folder that is no checkout |
| New ids | Unique across the hub and the five modes. Blocks: cloud 230 to 259, creation 260 to 289, scheduling 290 to 329, status 330 to 349, execution 350 to 399 |
| Place in the work order | After the screens packet and before `017-bots-keep-the-thread`, a choice of the lead. 017 adds features, and their pages then go straight to their mode |
| Night of 2026-12-30 to 31 | The operator: "We must be able to continue autonomously persisted post in session handover dont wait for me to answer questions, continue as recommended always and push things back to do need human decisions untill i wake up at 06:00". So until 06:00 each session takes the recommended path when it can be undone, asks nothing and parks what needs their own yes on their board. It ends at 06:00 |
| Lean and efficient, 2026-12-30 | The operator: "Prevent over engineering, and slow test bloat along the way", "We want efficient architectures and setups" and "Make sure this persist post in session handover and loop". So each build, repair and review brief asks for the smallest change, few fast tests and no cost for a bot that does not use the feature. The lead cuts before landing. Tests that guard an approval, a secret, a lost notice or an injection stay. Each hand-over note and each check-in job carries this rule |
<!-- /ANCHOR:log -->
