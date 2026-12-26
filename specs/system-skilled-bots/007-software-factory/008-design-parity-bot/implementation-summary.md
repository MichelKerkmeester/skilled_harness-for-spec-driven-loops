---
title: "Implementation Summary"
description: "The design parity bot is built and tested against stubs and a local Chrome. Calibration and the live scenario are open."
trigger_phrases:
  - "design parity bot implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/008-design-parity-bot"
    last_updated_at: "2026-12-23T02:50:00Z"
    last_updated_by: "records-closer"
    recent_action: "Recorded what was built and what is open"
    next_safe_action: "Ask the operator for the first repository and Figma file"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-design-parity-bot"
      parent_session_id: null
    completion_pct: 70
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 3 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 008-design-parity-bot |
| **Completed** | Not complete. Code built on 2026-12-22 and 2026-12-23 |
| **Level** | 3 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The factory can now compare a branch with its Figma design. It measures the running pages, lets a bot repair what differs in up to three rounds and hands a person the design, before and after with the findings. All of this is proven with stubs, fakes and a local Chrome. No real Figma, ClickUp, GitHub or model was used.

### Phase 8: design-parity-bot

A ClickUp task with the profile's tag and status starts a check. A person can also run `factory.cjs parity <entry or Figma link> --branch <name>` or `parity components --branch <name>` to get a local page with no bot. `factory.cjs parity <task id>` asks for a full check of one task, which the next cycle takes up.

### Files Changed

`R` is `.skilled/skills/system-skilled-bots/runtime`.

| File | Action | Purpose |
|------|--------|---------|
| `R/factory/design-map.ts`, `R/factory/design-figma.ts` | Created | The map of pages and components, the frozen design of one file version |
| `R/factory/capture.ts` | Created | Build, preview and Chrome under confinement, with focus and overflow |
| `R/factory/parity-compare.ts`, `R/factory/component-use.ts`, `R/factory/parity-report.ts` | Created | The comparison, the component findings and the page |
| `R/factory/rules/parity.ts` | Created | Rounds, endings, evidence and what the task is told |
| `R/factory/feeder.ts` | Modified | Arrivals, asked checks, preparation, rounds and publishing |
| `R/factory/person-verbs.ts`, `.skilled/skills/system-skilled-bots/scripts/factory.cjs` | Modified | The verb `parity` in its three forms |
| `R/factory/profile.ts`, `R/factory/records.ts` | Modified | The `design` block, the parity limits and the parity item |
| `R/factory/clone-prep.ts`, `R/factory/commit-build.ts`, `R/factory/diff-guard.ts`, `R/factory/publisher.ts` | Modified | Branch reads and packages, round commits, two new refusals and the publish of a round |
| `R/factory/github-client.ts`, `R/factory/tracker-clickup.ts` | Modified | The pull request of a task, the tagged list and file upload |
| `.skilled/skills/system-skilled-bots/assets/recipes/factory-parity/` | Created | The bot recipe |
| `R/tests/` | Created or modified | The cases for the files above |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Builders wrote the parts and a second reader reviewed them. Nothing was committed, released or run live.

| Review | Found and fixed | Left open |
|--------|-----------------|-----------|
| Component check and report lines | A second wrong value was folded into a component fault, a counted fault read as `aligned` and two slow text searches | A component repaired only on another entry |
| Diff guard | An attribute could change its element while its own line stayed, `query.fixture` was not seen | A few ways of writing an attribute are judged by the capture only |
| Publisher | A fix run without a change ended with the wrong word | The rule's guard run lacked the rule files, repaired later |
| GitHub client | Another task's parity pull request was taken as a person's branch | No P0 or P1 |
| Verbs | A look could run beside a live run that the lock does not show | None at P0 or P1 |
| Parity rule | A commit under a round name ran without the guard, a stopped run was counted twice | An older copy is left alone only by the bot's instruction |
| Start of a round | Runs started without the pictures, with nothing to repair or on a measurement of another commit | A lowered round limit lets one queued round run |
| Capture | Ctrl-C was lost, four ways a focus check read as passed and a finding left the report | A signal in a short moment can miss a preview child |
| Focus and overflow connection | Low contrast behind a see-through part read as no finding | A preview that ends during the walk refuses the shot |
| Page and rule | A repaired component read as "0 fixed", an unmeasurable page read as "0 left" | A check only shown before and gone after counts nowhere |
| Feeder | A check that waited for Figma broke every later cycle after the map or link changed | A task can leave and return unseen while the feeder measures |
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The preparation stands in `feeder.ts` and the parity rule is built in each cycle | It needs the cycle's clients and its measuring |
| A new check is claimed before its start commit is known | The commit is found only after the claim, so the rule is asked a second time |
| A found round commit goes through the guard again | A bot can write under that ref |
| A fault of the machine in a capture is tried three times | It says nothing about the round |
| With a `one-off` at the start, measuring attributes may change in every file the branch changed | A finding does not name the file that holds the copy |
| `parity <task id>` stores a request that the next listing takes up | It works beside a running feeder |
| `parity <task id>` takes no `--branch` | With `--branch` the target is read as an entry or a link. A task finds its own branch |
| A component is measured at the width of a page that shows it | Its own frame is as wide as itself |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Parity rule, feeder and standards files, feeder review at 03:26 | 327 of 327 passed, exit 0 |
| Report and rule files, page review | 152 of 152 passed, exit 0 |
| Capture, compare and report files with the real Chrome, capture review | 107 of 107 passed, exit 0 |
| Component, design map and report files, component review | 91 of 91 passed |
| Verbs file, look review | 40 of 40 passed, exit 0 |
| Diff guard, publisher and work folder files, closer at 03:40 | 158 of 158 passed, exit 0 |
| Publisher pull request file, closer at 03:44 | 35 of 35 passed, exit 0 |
| `npm run typecheck`, feeder review at 03:34 | Exit 0, before the last code change |
| Cases of `parity <task id>` and of the refusal inside a bot run, closer at 03:49 | 7 of 7 passed by name filter, exit 0 |
| The code change at 03:44 (`parity <task id>` and fewer focus walks in the feeder), review at 05:20 | No P0. One P1 repaired: a check killed between its first measurement and its start commit could never be told as ended |
| Whole suite | Final gate of 2026-12-23 on the merged tree: 5471 passed, 9 skipped, 0 failed, type check exit 0 |
| Starting numbers | 3,559 passed at the start of the worktree |
| Real Figma, ClickUp, GitHub, keychain or model | Not run |
| Calibration, live scenario L1 to L3, playbook scenarios | Not run |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The tolerances are not calibrated.** T021 needs screens a designer has judged. Expect false alarms or missed faults until then.
2. **The measurements that can stop the design were not taken.** T003 to T005 cover the build under the profile, the keychain seen from inside it and the Figma set keys and limits. If a set key differs between files, instances end as `not-judged`.
3. **A real capture has never gone through the feeder.** Its cases use a stand-in for the browser.
4. **Older copies inside a changed file are protected by instruction only.** The guard refuses an edit in a file the branch did not change (AC-033). No program check keeps the bot out of the rest of a changed file.
5. **The task list is not read while the feeder measures or publishes.** A task that leaves and returns in that time is missed.
6. **Two lines of the report can be read wrong.** A round that is refused as broken can show "0 broken" when another entry already counts that component fault. An entry with rows of its own does not say that a further fault is counted under another entry. A check that was only shown before the fix and is gone after it counts nowhere. The score and the closing comment are right in all three cases.
7. **A task id is lower case letters and digits only.** A custom ClickUp id such as `WEB-12` gives the usage text. A 401 answer for an id that does not exist would read as `tracker-unknown`, which was not tried against the real service.
8. **An issue GitHub refuses for good stops every later cycle.** The item stays `working` and the cycle names the reason until a person looks at it. A host refusal that is not about the base also ends the cycle before new tasks are read.
9. **Settings nobody approved can reach a bot's sandbox.** Setup, build and preview commands always ask for the approval first. Without a setup command, a run of another bot can still start on merged settings that nobody approved, and its job file names their `test`, `lint` and `build` commands. The bot runs those in its sandbox and never on the host.
10. **A task id is looked up in the whole ClickUp space of the token.** `parity <task id>` therefore accepts a task of another list or a closed task. Only a person can ask for one, by name.
11. **Lost or damaged evidence keeps a check stuck.** A queued check whose evidence is gone is skipped as `evidence-missing`, and a new request for the task waits. Only damage to the state folder leads there.
<!-- /ANCHOR:limitations -->
