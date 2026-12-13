---
title: "Implementation Summary: Phase 6: skill-proposal-hygiene"
description: "A skill proposal draft names its run as bots runs show instead of a home-folder path, a confirm refuses while the placeholder description remains, and a confirmed proposal installs in the bots-owned .skilled/bot-skills folder that the loader reads and the advisor never scans."
trigger_phrases:
  - "skill proposal hygiene summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/006-skill-proposal-hygiene"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the placeholder refusal, the run reference and the bots-owned install folder"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-006"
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
| **Spec Folder** | 006-skill-proposal-hygiene |
| **Completed** | 2026-12-13 |
| **Level** | 1 |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

A skill proposal no longer carries a home path or a description that says nothing into the Skilled tree. The draft names its run as `` `bots runs show <runId>` `` in the two places it used to print the absolute run folder. A confirm refuses `proposal-placeholder` while the draft's frontmatter still holds the sentence `Rewrite this line before the skill goes live.`, and the item stays open, so a reject still closes it. ADR-001 moves the install from `.skilled/skills/<name>/` to the bots-owned `.skilled/bot-skills/<name>/`. The bots loader reads that folder when no Skilled skill holds the name, and the advisor, which scans only `.skilled/skills/`, never routes to it. A confirm refuses `skill-exists` when a Skilled skill holds the name, because the loader would read that skill instead.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts` | Modified | `PROPOSAL_PLACEHOLDER`, the run reference in `buildDraft` (its `runFolder` input is gone), the bots-owned target path, the folder check over `.skilled/bot-skills`, the Skilled-name check and the placeholder refusal in the shared draft read |
| `.skilled/skills/system-skilled-bots/runtime/lib/skills.ts` | Modified | `BOT_SKILLS_FOLDER`, `botSkillFile`, the loader fallback and `LoadedSkill.folder`, so the prompt's folder line names the folder a body came from |
| `.skilled/skills/system-skilled-bots/runtime/lib/answer.ts` | Modified | Comments only: the confirm precheck already returns the draft check's refusal, now including `proposal-placeholder` |
| `.skilled/bin/bots.cjs` | Modified | The `skill propose` help line names `.skilled/bot-skills/<name>/SKILL.md` |
| `runtime/tests/skill-proposal.vitest.ts` | Modified | Placeholder, run reference and install location cases; existing cases rewrite the description before a confirm and expect the bots-owned target |
| `runtime/tests/skills.vitest.ts` | Modified | Loader fallback, the Skilled skill winning a shared name, and the folder line |
| `runtime/tests/answer.vitest.ts` | Modified | The placeholder refusal through the answer and the CLI, a symlinked bots-owned folder, and the bots-owned paths in the existing install cases |
| `skilled-bot-execution/references/run-queue-and-answer.md`, `feature-catalog/skills/bot-skills.md`, `feature-catalog/feature-catalog.md`, `USER-GUIDE.md`, `ARCHITECTURE.md`, `manual-testing-playbook/conversations/skill-proposal-review.md` (under `.skilled/skills/system-skilled-bots/`) | Modified | Each names the install path, so each follows the new location, the refusal and the run reference |
| `decision-record.md`, `scratch/draft-lines.md` (this folder) | Created | ADR-001 and the lines the draft used to write |

No screen file changed, so no screenshot was retaken.

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Test-first in worktree `707-r020-006`, fast-forwarded to `bf660fbff54`. The placeholder, run reference and install location tests were written first and failed on the old code (10 failures in `skill-proposal.vitest.ts`, the new cases among them), then the code changed until they passed.
<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Install in `.skilled/bot-skills/` (ADR-001) | A runtime-written `graph-metadata.json` under `.skilled/skills/` is a routing CI input and would leave the compiled skill graph stale, and a draft from one run has no real routing vocabulary |
| The loader reads `.skilled/skills/` first and falls back only on a missing file | A name in a `BOT.md` keeps meaning the Skilled skill it meant, and a Skilled skill that does not read refuses rather than being skipped |
| Confirm refuses a name a Skilled skill holds | The loader would read that skill, so the installed body would never be used |
| The placeholder check reads only the frontmatter | The description lives there, so the sentence quoted in the body does not block a rewritten draft |
| A pending proposal recorded against `.skilled/skills/` still reads | A proposal raised before this change installs in the new folder rather than settling nothing |
| The refusal detail is the skill name | It matches the other proposal refusals, and the reason name says what to fix |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `bf660fbff54`, nine affected files (skill-proposal, answer, skills, dispatch, runner, cli-run, bot-check, needs-you, installer) | 9 files, 489 passed (489), 0 failed |
| Same nine files plus capability-report (it reads the feature catalog) after the change | 10 files, 502 passed (502), 0 failed. capability-report alone is 4 passed, so the nine files went from 489 to 498, +9 tests |
| `-t 'placeholder'` / `-t 'run reference'` / `-t 'install'` in `tests/skill-proposal.vitest.ts` | 2, 1 and 6 passed, 0 failed |
| `tests/answer.vitest.ts` | 63 passed (63), 0 failed, up from 61 |
| `npm run typecheck` | exit 0, before and after |
| `node --check .skilled/bin/bots.cjs` | exit 0 |
| `verify_alignment_drift.py --root runtime/lib` | PASS, 74 files, 0 findings |
| Whole runtime suite | Not run here: the coordinator's brief bars it in a build worktree and runs it once on the integration branch at merge |
| `validate.sh <this folder> --strict` | RESULT: PASSED, Errors 0, Warnings 1: `decision-record.md` at Level 1, which this phase's spec asks for |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **`bots runs show` inside a bot run** - the verb refuses inside a bot run (`child-read-refused`), so a bot that loads an unedited draft cannot follow the run line. The line is there for the operator who rewrites the draft, and the operator can name the step the bot needs.
2. **Skills installed before this change** stay in `.skilled/skills/<name>/`. The loader still reads them there. Moving one into `.skilled/bot-skills/` is the operator's choice.
3. **Out-of-scope file** - `runtime/lib/skills.ts` is not in the scope table, but the bots loader has to read the folder an install writes, so the fallback lives there. The docs beyond `skilled-bot-execution/` also named the install path and were brought in step.
4. **Seams for the merge** - `loadSkills` reads through `readSkillBody`, which tries `skillFile` then `botSkillFile`. `LoadedSkill` gains `folder`, and `renderSkillsPrompt` uses it when present. `buildDraft` no longer takes `runFolder`. `BOT_SKILLS_FOLDER` names the folder once.
5. **Likely conflicts** - `runtime/lib/skills.ts` with the skill-reference phase (008), which changes the same loader. `USER-GUIDE.md` near the `skills:` key paragraphs. `ARCHITECTURE.md` line citations for `skill-proposal.ts`. `answer.vitest.ts` near the proposal cases.

<!-- /ANCHOR:limitations -->
