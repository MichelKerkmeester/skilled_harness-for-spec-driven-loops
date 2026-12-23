---
title: "Implementation Summary"
description: "The factory settings file, its approval, the setup command and the host job are built. The final gate is green and the live proof is open."
trigger_phrases:
  - "recipes and repository fit implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/007-recipes-and-repository-fit"
    last_updated_at: "2026-12-23T02:20:00Z"
    last_updated_by: "records-closer"
    recent_action: "Recorded what was built and what is open"
    next_safe_action: "Ask the operator for the live proof"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-recipes-and-repository-fit"
      parent_session_id: null
    completion_pct: 47
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 007-recipes-and-repository-fit |
| **Completed** | Not complete. Code built on 2026-12-22 and 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A person can now run `bots setup factory` in a repository to get a proposed settings file, the factory bots, the stored secrets, the clone, the approvals and the host job. The factory reads its settings from the merged `bots/factory.json` and runs no profile setup command until a person has approved them. All of this is proven against stubs only.

### Phase 7: recipes-and-repository-fit

Setup runs eight steps and each one checks the real state first, so a stopped run goes on and a finished one asks nothing. A fifth bot comes from a shipped recipe or from a recipe folder of your own.

### Files Changed

`R` is `.skilled/skills/system-skilled-bots/runtime`.

| File | Action | Purpose |
|------|--------|---------|
| `R/factory/profile.ts` | Modified | Settings from the HEAD commit, the two sources and `profileApproved` |
| `R/factory/person-verbs.ts` | Modified | `approveProfile` and `approve --profile` |
| `R/factory/propose.ts` | Created | The proposed profile with `allowedPaths` |
| `R/factory/setup.ts` | Created | The eight setup steps and the locked start check |
| `R/factory/clone-prep.ts` | Modified | No profile setup command without the approval |
| `R/factory/diff-guard.ts` | Modified | The exported `isTestPath` |
| `R/lib/installer.ts`, `R/lib/plist-render.ts`, `R/lib/label.ts` | Modified | The job kind `factory` and the reserved id |
| `.skilled/bin/bots.cjs`, `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modified | `setup factory` and loading with the runtime's own `tsconfig.json` without a tsx cache |
| `.skilled/skills/system-skilled-bots/scripts/factory.cjs` | Modified | The verb `approve --profile` |
| `.skilled/commands/bots/create.md` and its three assets, `command-metadata.json`, `skilled-bot-creation/SKILL.md` | Modified | `--recipes-dir` |
| `R/tests/` `factory-profile-source`, `factory-propose`, `factory-setup`, `cli-setup`, `installer`, `bot-check` | Created or modified | The cases and the two golden job files |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Several builders wrote the parts and a second reader reviewed each. Nothing was released, installed on a host or run live.

| Review | Found and fixed | Left open |
|--------|-----------------|-----------|
| Profile reader | No P0 or P1 | A `design` block in one source is named as `limits.parityRounds` in the conflict |
| Approval | The check judged the clone's HEAD and not the loaded profile, so an unapproved setup command could have run | None at P0 or P1 |
| Proposal | The folder list followed the first manifest and not the chosen one | A failed `git ls-files` gives an empty list without a word |
| Setup steps | A link was written into another repository through a redirected git folder. A plain folder in the place of the clone crashed setup | A kill between writing and checking a `BOT.md` |
| Job kind | A link in a safe `PATH` folder could lead into the clone | The given Skilled tree's `check` runs before the tree is judged |
| Later repair of installer and setup | Programs after `&`, `!` or `then` were not looked up. A subshell was wrongly refused. A job the scheduler did not hold read as done | A program that an earlier part of a command puts on `PATH` is refused |
| Clone preparation | An old publish job could remove the tree of a new run | No P0 or P1 |
| `bots setup factory` | No P0 or P1 | Only stdin is checked for a terminal |
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The reader uses `git ls-tree` and `git cat-file` and not `git show` | `git show` can run a conversion program that the clone's config names |
| `approveProfile` stands in `person-verbs.ts` while `profileApproved` stands in `profile.ts` | The comparison has to be importable by the clone preparation without a circle |
| The setup step calls the approval functions directly and starts no second program | A second program would read the same terminal input |
| The job step enables a recorded job before it installs it again when its file is gone | An install over a stopped job is refused |
| With no folder to propose, `allowedPaths` is left out | The parser refuses an empty list |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `factory-profile-source`, `factory-propose` and `cli-setup`, run by the closer on 2026-12-23 | 3 files, 125 of 125 passed |
| `npm run typecheck`, run by the closer | Exit 0 |
| `factory-setup` with `installer`, setup repair review at 02:55 | 204 of 204 passed, exit 0 |
| `recipe-instantiate.cjs --check`, recipe builder | 14 `PASS` lines, exit 0 |
| Command mirror check and drift guard, recorded in T020 | Exit 0 and 8 passed |
| Whole suite | Final gate of 2026-12-23 on the merged tree: 5471 passed, 9 skipped, 0 failed, type check exit 0 |
| Starting numbers | 3,559 passed at the start of the worktree |
| Launchd or systemd job, real keychain, real GitHub, real coding CLI | Not run |
| Live run in a second repository | Not run |
| Playbook scenarios | Not run |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The keychain under launchd is untested.** T031 has to pass before a job is installed on a host.
2. **The documents are open.** T021 to T027 are written by others and were not judged here.
3. **A new program in a command or a moved checkout needs a new install.** Run `bots schedule install factory` from the right checkout.
4. **Proof of the approval.** AC-004 is met by a cycle case. No live factory has shown it.
5. **A design preview needs the approval from its caller.** The package install returns before the approval check when a profile has no `commands.setup` and the capture does not ask. The `parity` verb asks first. The wiring of the parity rule in the feeder has to do the same.
6. **Built elsewhere.** The arrival check of the parity bot, the filing of rule issues and `parity <task id>` belong to other phases and were not judged here.
<!-- /ANCHOR:limitations -->

---
