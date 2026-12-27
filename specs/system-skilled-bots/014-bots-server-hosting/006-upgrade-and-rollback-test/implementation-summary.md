---
title: "Implementation Summary: Upgrade and rollback test"
description: "The state of the phase upgrade and rollback test: built with evidence for most boxes and open boxes named."
trigger_phrases:
  - "upgrade and rollback test implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/006-upgrade-and-rollback-test"
    last_updated_at: "2026-12-27T00:10:06Z"
    last_updated_by: "template-author"
    recent_action: "Closed the phase with a strict validation"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-upgrade-and-rollback-test"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-upgrade-and-rollback-test |
| **Completed** | 2026-12-27 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The drill fills a temp state root with seven kinds of data.
It fills the state through operator commands of the old version.
It saves the facts from the fill step for later checks.
It saves a digest of the stored secret value.
It saves a digest of the schedule routine record.
The drill checks each kind with the new version.
It answers the open question on the new version.
It walks back with old code on the new data.
It restores the copy from before the update.
It walks back again with old code on the restored copy.
Each phase prints one row per kind.
Exit 0 means each row passed.
Exit 1 means a row failed.
Exit 2 means the drill could not run.
A REFUSED row needs a named kind or item.
A REFUSED row can also carry a full refusal code from a reader.
A kind missing from clean output reads FAIL.
The planted fault option changes one kind in the scratch state.
The image mode runs the same arc over shared volumes.
The image mode runs its steps as user 10001.
The checkout volume holds the bot definitions for both images.
The drill stages a stand-in CLI fixture into the checkout volume.

### Files Changed

| File | Change |
|------|--------|
| `.skilled/skills/system-skilled-bots/scripts/upgrade-drill.cjs` | New drill script with fill steps and check steps and both ways back and image mode and planted fault mode |
| `.skilled/skills/system-skilled-bots/scripts/README.md` | Overview text and key file row for the drill |
| `.skilled/skills/system-skilled-bots/runtime/tests/upgrade-drill.vitest.ts` | Suite for same version runs and planted faults and refusal naming and image runs |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/upgrade-drill/bots-standin.cjs` | Stand-in CLI for the image runs |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/upgrade-drill/Dockerfile.standin` | Build file for the two stand-in images |
| `.github/workflows/bots-runtime.yml` | Linux drill job and drill suite step |
| `.github/workflows/README.md` | Workflow row text for the drill job |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Way back text in section 6 |
| `scratch/kinds.md` | Seven kinds with fill commands and check commands |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker built the drill and the test suite in a swarm worktree.
Repair runs followed the first reviews.
The last review in REPORTS ended with no P0 finding and no P1 finding.
Current code gates the schedule reason branch by refusal naming at `upgrade-drill.cjs:779-782`.
The image suite now builds both stand-in images in its setup at `upgrade-drill.vitest.ts:198-201`.
The lead added the CI job and the guide text.
The phase landed in commit `f29a2ef4978`.
Commit `d2c9d8b896b` later changed the extract step to needed paths only.
GitHub ran the drill job on commit `dd2a3cf713b` with the same bots code.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Drill judges and never repairs | A fault stays in the report for its own fix |
| Only operator commands fill and check data | The drill tests the path an operator uses |
| First drill copies the state folder itself | The old release had no host backup verb |
| New side comes from HEAD objects in a temp tree | A local run tests committed code only |
| REFUSED needs a named kind or item or a full refusal code | A generic crash reads FAIL |
| Secret and schedule checks use fill time digests | A list row alone does not prove stored bytes survived |
| Image mode uses real image paths and user 10001 | The real image holds tools while the checkout volume holds code |
| CI job picks the newest v4 tag at run time | The job follows the next release without a code edit |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Seven kinds list | `scratch/kinds.md:15-21` lists seven kinds with fill and check commands. `manual-tag.log:3-31` in REPORTS shows fills and checks passing from v4.2.2.2 |
| Same version run | `Bots-upgrade-and-rollback-drill-on-Linux.log:560` shows the same version case passing on Linux |
| Newest release drill | `Bots-upgrade-and-rollback-drill-on-Linux.log:513-544` shows drilling from v4.2.2.3 to HEAD with RESULT PASS and both ways back |
| Exact v4.2.2.2 on Linux | Passed. The loop step `trial-drill` runs the drill from that tag in a Debian container and `loop-state.jsonl` holds it as verified |
| Planted faults | `Bots-upgrade-and-rollback-drill-on-Linux.log:561-567` shows seven fault cases passing. `upgrade-drill.vitest.ts:135-145` asserts exit 1 with the kind named |
| Two way-back rows | `Bots-upgrade-and-rollback-drill-on-Linux.log:530-543` shows one row without backup and one row with backup for each kind |
| Image mode | `Bots-upgrade-and-rollback-drill-on-Linux.log:569` shows the image case passing. `upgrade-drill.vitest.ts:214-228` asserts exit 0 with both image names and two rows per kind |
| Whole suite | Six shard logs in EVIDENCE show passed counts on ubuntu-latest and macos-latest with no failed count in the summaries |
| Drill CI job | `Bots-upgrade-and-rollback-drill-on-Linux.log:544` shows RESULT PASS for the drill step. Lines 571-574 show 13 passed tests for the drill suite. The job took 6 minutes 57 seconds in GitHub run 52014112671 |
| Guide check | rg prints docker tag at `INSTALL-GUIDE.md:1083` and way back at `INSTALL-GUIDE.md:1095` |
| Folder validation | `RESULT: PASSED` on 2026-12-27 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Image proof uses stand-in images.** Both stand-ins build from node:22-bookworm at `Dockerfile.standin:2`. The drill stages the stand-in CLI into the checkout volume at `upgrade-drill.cjs:480`. The run does not prove real CLI code inside the real image. The run does not prove a Node version change for REQ-006 at `spec.md:116`.
2. **Planted faults in two kinds skip in silence in product readers.** Message and conversation faults read FAIL on the upgrade row. The drill exits 1 for those runs. A product fix needs its own change.
3. **Secret fault touches the answer step.** The question row fails beside the secret row in `manual-fault-secret.log:11`. Code adds a note at `upgrade-drill.cjs:1020`.
4. **Scripts README overview lags the extract step.** The overview says git archive at `scripts/README.md:20`. Code reads needed paths only at `upgrade-drill.cjs:347-350`.
5. **Local runs need setup in the host checkout.** Extract links host node_modules folders at `upgrade-drill.cjs:354-363`. The script throws a setup error when a link target is missing at `upgrade-drill.cjs:359-361`. The new side comes from HEAD objects. Uncommitted local changes stay out of the run.
<!-- /ANCHOR:limitations -->

---
