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

The definition approval is the pin. Each approval write (install, enable, manual run) records, per reference, the resolved file relative to the Skilled tree and the `sha256:` digest of its bytes. An unattended run whose referenced file changed is refused as `definition-drifted`, and the refusal names the file. A one-segment reference keeps a name's precedence: the Skilled skill first, the bots-owned proposal only when no Skilled skill holds the name. A two-segment reference resolves only under `.skilled/skills`. The approval pins the location as well as the bytes, so a proposal written into `.skilled/bot-skills` can never stand in for a Skilled skill that was approved and then went away, even with identical bytes. A check given no Skilled tree reads every pinned reference as changed, and a damaged reference map makes the approval unreadable, so both cases fail closed.

Install refuses a reference that names no file (`skill-unknown`), as it already did for names. The checker gives a resolving reference a `PASS: skill-references` line and fails one that resolves nowhere as `skills-unknown`. Both review recipes now pin sk-code-review by reference, and the template documents the form.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/skills.ts` | Modified | `parseSkillEntries`, `skillReferenceFiles`, `loadSkillReferences`, `SKILL_REFERENCE_MAX_SEGMENTS`; the name loader now shares one candidate-file reader with references |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `BotDefinition.skillReferences`, parsed by `parseSkillEntries` |
| `.skilled/skills/system-skilled-bots/runtime/lib/approval.ts` | Modified | `skillReferenceDigests` in the approval, `referencePin`, an optional `skilledTree` on the input, reference drift in `changedSince` |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | `skillReferenceLine` and the `skill-references` prompt block |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Passes the Skilled tree to the approval check, approves references on a manual run, resolves references and hands them to the prompt |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modified | Install and enable approvals pin references; preflight refuses a reference that names no file |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modified | Resolves references with the runner's own loader |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Modified | Documents the reference form |
| `.skilled/skills/system-skilled-bots/assets/recipes/commit-reviewer/bot.txt`, `.../review-then-fix/bot.txt` | Modified | `skills: [{ref: sk-code/sk-code-review}]` |
| `runtime/tests/skills.vitest.ts`, `approval.vitest.ts`, `dispatch.vitest.ts`, `definition.vitest.ts`, `bot-check.vitest.ts`, `recipe-gate.vitest.ts` | Modified | Fifteen new cases: parse, resolve, precedence, outside paths, malformed entries, the inline form, drift by edit and by stand-in, fail-closed checks, the prompt line, the checker and the recipe pins |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The tests came first: before the code, the skills, dispatch and definition files ran 10 failed, 85 passed. The code was then built in the worktree `721-r020-008`, branched from `4507185e285`. No terminal screen output changed, so no screenshots were retaken.

### Seams for the merge

- `runner.ts`, `installer.ts` and `scripts/bot-check.cjs` are outside the spec's file list. They hold the approval writes and the checker, so they were changed, and they are the files most likely to conflict with siblings: 003 and 009 touch `bot-check.cjs` and `definition.ts`, and 012 and 014 touch grants in `runner.ts`.
- The approval file gains an optional `skillReferenceDigests` field. An approval without the field reads as pinning no reference, so existing approvals keep working.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The approval, not the install record's `skillDigests`, pins references | The spec asks for refuse-as-drifted, and the approval already covers every unattended kind (scheduled, queued, resume) |
| Pin the resolved path as well as the digest | A same-bytes proposal in `.skilled/bot-skills` must never stand in for an approved Skilled skill |
| One-segment references follow a name's precedence; two-segment ones resolve only under `.skilled/skills` | The coordinator asked to build on the loader's precedence. Hub modes exist only in the Skilled tree |
| The prompt names the absolute file under the Skilled tree | That is the file whose digest the approval pinned, and a child that starts in a worktree would otherwise resolve a relative path against the wrong tree |
| Reference digests stay out of the run record | The run record schema was not in scope, and the approval already holds the pin |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Targeted baseline | Pass | On `4507185e285`: the ten affected files 488 passed (488), `npm run typecheck` exit 0 |
| Targeted final | Pass | `npx vitest run --no-coverage` on skills, approval, dispatch, recipe-gate, definition, bot-check, installer, runner, skill-proposal and cli-run: 503 passed (503), 0 failed, delta +15 |
| Acceptance filters | Pass | skills `-t reference` 7 passed; skills `-t outside` 2 passed; skills `-t inline` 2 passed; approval `-t reference` 3 passed; dispatch `-t reference` 2 passed; 0 failed in each |
| Typecheck | Pass | `npm run typecheck` exit 0 |
| Whole suite | Not run here | The builder brief leaves the whole suite to the coordinator at merge time |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Operator docs not updated.** `skilled-bot-creation/references/bot-definition.md`, `feature-catalog/skills/bot-skills.md`, `feature-catalog/definition/bot-definition-contract.md` and `USER-GUIDE.md` still describe names only. They were outside this phase's file list.
2. **A manual run re-approves.** A run a person types approves the referenced files as they are, the way it approves the definition. The refusal covers unattended runs only, as the spec asks.
3. **Symlinks are followed.** A reference resolves lexically under `.skilled/skills`, and a symlinked skill folder is read through, the same way the name loader reads one.

<!-- /ANCHOR:limitations -->
