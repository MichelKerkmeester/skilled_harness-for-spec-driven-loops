---
title: "Implementation Summary"
description: "The sk-code alignment bot is built in code and recipe. It is not proven live, and the operator steps are open."
trigger_phrases:
  - "sk code alignment bot implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/009-sk-code-alignment-bot"
    last_updated_at: "2026-12-23T02:50:00Z"
    last_updated_by: "close-009"
    recent_action: "Closed the records after the build"
    next_safe_action: "Ask the operator for the live runs"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-sk-code-alignment-bot"
      parent_session_id: null
    completion_pct: 70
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
| **Spec Folder** | 009-sk-code-alignment-bot |
| **Completed** | Not complete. The code was built by 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A factory bot can now compare one file of coding rules a day with the code it governs. It may fix code. A rule it judges stale or unclear becomes a GitHub issue, and only the App's own change issue with the trigger label of an allowed person can start a ticket. None of this has run against a real model or GitHub.

### Files Changed

Paths are below `.skilled/skills/system-skilled-bots/`.

| File | Action | Purpose |
|------|--------|---------|
| `runtime/factory/rules/standards.ts` | Created | Choice of the rule file, parser, state of the rule files and caps of the issues |
| `runtime/factory/profile.ts` | Modified | Rule `standards` with `ruleChanges` |
| `runtime/factory/records.ts`, `factory-state.ts` | Modified | Reports of an ending and the path of `standards.json` |
| `runtime/factory/outgoing-text.ts` | Modified | Issue text, key and markers |
| `runtime/factory/github-client.ts`, `tracker-github.ts` | Modified | List and create the App's own issues and the author exception |
| `runtime/factory/diff-guard.ts`, `publisher.ts` | Modified | Refusal `rule-file-edit` |
| `runtime/factory/feeder.ts` | Modified | Starts the check, stores the reports and files them |
| `runtime/factory/person-verbs.ts` | Modified | `status` lists the rule files |
| `assets/recipes/factory-standards/` | Created | The recipe |
| `runtime/tests/` | Modified | Cases for the above and the GitHub fake |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Separate builders wrote the parts and reviewers read them. Under the operator's order to build first, many new cases were not seen failing before the code. Nothing is committed, rolled out or run live.

### What the reviews found and fixed

| Review | Fixed | Left open (P2) |
|--------|-------|----------------|
| Issue text and caps | P1: a line written below the marker made the factory forget the issue and file it twice | A held-back finding can link to moved lines. Drift in an unprotected sk-code file gets no issue. Two findings on one rule text give one issue. Direction marks of a bot stay in the body. Fixable drift that a later answer leaves out is forgotten until the rotation reaches it |
| Recipes | P1: the body treated the earlier findings in `rule.json` as factory text. P1: the recipe gate did not hold the new recipe | None for this recipe |
| Records | P2: four gaps in the check of stored reports | None |
| Feeder | No finding in the rule issues | A create that GitHub refuses for good keeps the item in `working` and stops later cycles |
| Trackers | No P0 or P1 | An own issue is filed again when a person removes its marker. An own issue for which GitHub names no App takes the check for a person |
| GitHub client | No finding in the issue calls above P2 | An own issue without the App field is left out of the list, so it could be filed twice |
| Publisher | No finding in the rule refusal | For a fixer the rows come from the head of the pull request. A registry above 1 MB ends the job as refused |
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The issue key takes runs of spaces as one, where the plan hashes the raw text | The parser accepts both spellings, so raw text would give one rule two issues |
| "None while 5 are open" files at most `min(3, 5 - open)` | A run with 4 open would otherwise pass the limit |
| `fileIssue` lists before it creates | A failed list then creates nothing |
| `status` was built in `person-verbs.ts` and not in `feeder.ts` | `status` lives there |
| The recipe names the earlier findings as data | A model wrote them from repository text |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `factory-standards`, `factory-outgoing-text`, `factory-tracker`, `factory-diff-guard`, run while closing at 03:39 | Exit 0, 237 of 237 passed. Those files and `runtime/factory` were edited again from 03:42 and not run again |
| `factory-verbs` (`lead-last-look-review.md`) | 40 of 40 passed |
| `factory-profile` (`docs-readmes-review.md`) | 163 of 163 passed |
| `npm run typecheck` (`feeder-008-009-review.md`, 03:34) | Exit 0, before the later edits |
| `factory-publisher-guard` after the move of the publisher cases | Passed in the final gate |
| Whole suite (`npm test`) | Final gate of 2026-12-23 on the merged tree: 5471 passed, 9 skipped, 0 failed, type check exit 0 |
| Baseline | 3,559 passed at the start of the worktree |
| Judgement check, live scenario, real GitHub or model | Not run, waits for the operator |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The bot's judgement is unmeasured.** Do not let it file real issues before the judgement check of T013.
2. **GitHub behaviour is assumed.** Whether the `creator` filter and the App field return every own issue shows only live. Run the same check twice in the live scenario.
3. **Two cases are missing.** A cycle with an invalid answer (AC-007) and a rotation that runs until the rule file is done (AC-017).
4. **Documents.** Written. The searches of T015 and T016 print every file, so AC-015 is met.
<!-- /ANCHOR:limitations -->

---
