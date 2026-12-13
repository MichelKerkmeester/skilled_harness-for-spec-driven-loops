---
title: "Implementation Summary: Phase 8: skill-pin-references"
description: "A bot can pin a Skilled skill or hub mode by a reference entry, {ref: sk-code/sk-code-review}, that the child reads by path. The definition approval digests the resolved file and its location, so an edit or a bot-written stand-in refuses the next unattended run as drifted."
trigger_phrases:
  - "skill pin references summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/008-skill-pin-references"
    last_updated_at: "2026-12-13T06:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built and verified the reference form"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-008"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 008-skill-pin-references |
| **Completed** | 2026-12-13 |
| **Level** | 1 |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

A bot's `skills` list now takes a reference entry beside a name: `{ref: sk-git}` for a skill, or `{ref: sk-code/sk-code-review}` for a hub mode. A reference has one or two segments, and each one must match the name grammar. So `..`, an absolute path, a backslash and a third segment are all refused at parse as `skills-ref-outside`. An object that holds anything but one string `ref` is refused as `skills-ref-invalid`, and a name and a reference to the same skill count as a repeat. A reference's body is never inlined, so the 16,384 and 20,480 byte caps do not apply, and the inline form keeps its grammar and caps.

The prompt gets one line per reference, after the skill blocks and before the decision marker. The line names the absolute SKILL.md to read, labels the file untrusted the way a skill block is, and names the folder its relative links resolve against.

The definition approval is the pin. Each approval write (install, enable, manual run) records, per reference, the real path of its SKILL.md and the `sha256:` digest of its bytes. An unattended run whose referenced file changed or went away is refused as `definition-drifted`, and the refusal names the file. As decision D1 says, every reference, one segment or two, resolves only to its SKILL.md under `.skilled/skills`. A reference never reaches `.skilled/bot-skills`, so a file a run wrote there can never answer one, even with identical bytes. Proposals still load by name through the existing loader. A check given no Skilled tree reads every pinned reference as changed, and a damaged reference map makes the approval unreadable, so both cases fail closed.

After review, references stopped following links. `readSkillReference` resolves the `.skilled/skills` root once with realpath, because a vendored or linked checkout reaches its tree through a link above it. Below the root, it lstat-s each folder of the reference and the SKILL.md and refuses any link as `skill-ref-escapes`. The file must be a regular file whose real path sits under the real root. Its bytes are read through a descriptor opened with O_NOFOLLOW and O_NONBLOCK, so a FIFO swapped in can never block the open. The descriptor's fstat must show a regular file with the device and inode the walk recorded for the SKILL.md, and every folder of the walk must still have its recorded device and inode and resolve to itself. A folder or file swapped between the check and the open is refused as `skill-ref-escapes`, even with the same bytes. The approval pin uses the same reader and records the real path, so swapping SKILL.md for a link, or repointing a linked root at another tree, refuses as drifted. The approval check also takes the reference list parsed from the same BOT.md bytes, and refuses an unattended run when a listed reference has no pin, as in an approval an older runtime wrote, or when a pin's reference is no longer listed. The no-schedule `enable` refuses `definition-malformed` rather than approve a BOT.md that does not parse, and it pins against the real tree the drain job reads. At dispatch an unattended run compares the bytes it read with the pin once more. The run record keeps each reference and its digest under `posture.skillReferences`.

Install refuses a reference that names no file (`skill-unknown`), as it already did for names. The checker gives a resolving reference a `PASS: skill-references` line and fails one that resolves nowhere as `skills-unknown`. Both review recipes now pin sk-code-review by reference. The template and the four operator docs that describe skills entries document the form.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/skills.ts` | Modified | `parseSkillEntries`, `skillReferenceFile`, `loadSkillReferences`, `SKILL_REFERENCE_MAX_SEGMENTS`; the name loader now shares one candidate-file reader with references |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `BotDefinition.skillReferences`, parsed by `parseSkillEntries` |
| `.skilled/skills/system-skilled-bots/runtime/lib/approval.ts` | Modified | `skillReferenceDigests` in the approval, `referencePin`, an optional `skilledTree` on the input, reference drift in `changedSince` |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | `skillReferenceLine` and the `skill-references` prompt block |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Passes the Skilled tree to the approval check, approves references on a manual run, resolves references and hands them to the prompt |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modified | Install and enable approvals pin references; preflight refuses a reference that names no file |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modified | Resolves references with the runner's own loader |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Modified | Documents the reference form |
| `.skilled/skills/system-skilled-bots/assets/recipes/commit-reviewer/bot.txt`, `.../review-then-fix/bot.txt` | Modified | `skills: [{ref: sk-code/sk-code-review}]` |
| `skilled-bot-creation/references/bot-definition.md`, `feature-catalog/skills/bot-skills.md`, `feature-catalog/definition/bot-definition-contract.md`, `USER-GUIDE.md` (under `.skilled/skills/system-skilled-bots/`) | Modified | One short paragraph each on the reference form |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts`, `run-context.ts` | Modified | `posture.skillReferences` and its check; the `skill-ref-escapes` refusal cause |
| `runtime/tests/skills.vitest.ts`, `approval.vitest.ts`, `dispatch.vitest.ts`, `definition.vitest.ts`, `bot-check.vitest.ts`, `recipe-gate.vitest.ts`, `installer.vitest.ts` | Modified | Cases for links (a linked SKILL.md, two linked folders, a linked root, a post-approval swap to a link), an approval with no reference pins, the pin gaps, the dispatch-time read, the no-schedule enable, the run record field and, from the first build, fifteen cases: parse, resolve, a proposal-only name refused as a reference, outside paths, malformed entries, the inline form, drift by edit and by a deleted skill with a same-bytes proposal beside it, fail-closed checks, the prompt line, the checker and the recipe pins |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The tests came first: before the code, the skills, dispatch and definition files ran 10 failed, 85 passed. The code was then built in the worktree `721-r020-008`, branched from `4507185e285`. No terminal screen output changed, so no screenshots were retaken.

### Seams for the merge

- `runner.ts`, `installer.ts`, `scripts/bot-check.cjs` and the four operator docs are outside the spec's file list (the docs were added to scope by the coordinator). They hold the approval writes and the checker, so they were changed, and they are the files most likely to conflict with siblings: 003 and 009 touch `bot-check.cjs` and `definition.ts`, and 012 and 014 touch grants in `runner.ts`.
- The approval file gains an optional `skillReferenceDigests` field. An approval without the field reads as pinning no reference, so existing approvals keep working.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The approval, not the install record's `skillDigests`, pins references | The spec asks for refuse-as-drifted, and the approval already covers every unattended kind (scheduled, queued, resume) |
| Every reference resolves only under `.skilled/skills` | Decision D1, confirmed by the coordinator. A bot-written proposal can never answer a reference |
| The prompt names the absolute file under the Skilled tree | That is the file whose digest the approval pinned, and a child that starts in a worktree would otherwise resolve a relative path against the wrong tree |
| The no-schedule enable pins in the drain job's tree, read through `DRAIN_ID` | Queued runs of a bot with no schedule run under the drain job, so its tree is the one their reads use |
| A linked `.skilled/skills` root resolves once, and its real path is pinned | A vendored or linked checkout reaches its tree through a link. Pinning the real path makes a repointed root read as drift |
| The run record keeps `{ref, digest}` per reference | The approval is overwritten on the next re-approval, so the record is what shows which bytes a run was told to read |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Targeted baseline | Pass | On `4507185e285`: the ten affected files 488 passed (488), `npm run typecheck` exit 0 |
| Targeted final | Pass | `npx vitest run --no-coverage` on skills, approval, dispatch, recipe-gate, definition, bot-check, installer, runner, skill-proposal, cli-run and run-record, on the state merged with the integration branch: 536 passed (536), 0 failed. Before the last review round the same eleven files ran 534 passed; the two new cases are the FIFO swap and the folder and file swap |
| Acceptance filters | Pass | skills `-t reference` 9 passed; skills `-t outside` 2 passed; skills `-t inline` 2 passed; approval `-t reference` 7 passed; dispatch `-t reference` 2 passed; 0 failed in each |
| Typecheck | Pass | `npm run typecheck` exit 0 |
| Whole suite | Not run here | The builder brief leaves the whole suite to the coordinator at merge time |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A manual run re-approves.** A run a person types approves the referenced files as they are, the way it approves the definition. The refusal covers unattended runs only, as the spec asks.
2. **Hard links are accepted.** `lstat` cannot tell a hard link to an outside file from the file itself. Making one needs write access to `.skilled/skills`, where the file could simply be edited, and the content pin still holds, so hard links stay outside the threat model.
3. **The child's own read is unchecked.** The run compares the bytes it reads at dispatch with the pin, but a reference is never inlined, and the child reads the file later by path. A change in that last window is not caught.

<!-- /ANCHOR:limitations -->
