---
title: "Review: 006-skill-proposal-hygiene"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "006-skill-proposal-hygiene review"
importance_tier: "normal"
contextType: "general"
---
# Review: 006-skill-proposal-hygiene

Reviewed `git diff bf660fbff54..900bfecc378` in worktree `707-r020-006` (one commit, 21 files) against `spec.md`, `acceptance-criteria.md`, `decision-record.md` and the research's rank 9 row (`016-skilled-integration-research/research/research.md` line 136). The review floor and severity rules came from `sk-code/sk-code-review/references/review-core.md` sections 2 and 8. The verdict: no P0, no P1. Every acceptance criterion holds, and ADR-001 is the right call. There are six P2 findings: edge cases and follow-ups that need not block the merge.

## Findings

| Id | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| R-01 | P2 | `runtime/lib/skill-proposal.ts:706-708` (also `:715`) | A proposal confirmed and installed at `.skilled/skills/<name>/SKILL.md` before this change now gets `skill-exists` when its confirm is sent again. Before the change it got `unchanged`. A repeat confirm on an answered item skips the precheck and goes straight to `installProposalDraft` (`answer.ts:517`). `readDraft` then finds the legacy install under the skills tree through `skilledSkillHolds` and refuses. Confirmed with a scratch probe: legacy `targetPath`, draft bytes at the skills-tree path, answered item, result `{"ok":false,"reason":"skill-exists","detail":"report"}`. An unrewritten legacy draft would get `proposal-placeholder` instead. | USER-GUIDE documents that the same confirm again prints `unchanged at <path>`, and re-sending is the documented repair path. For proposals confirmed before the upgrade, that re-send now exits 4. Nothing is written wrongly, and the installed body still loads. | When the proposal's `targetPath` is the legacy skills-tree form and the file there already equals the draft bytes, return `unchanged` before the Skilled-name check. Otherwise, add one line to the ADR's Consequences saying that a repeat confirm of a pre-move install refuses. |
| R-02 | P2 | `runtime/lib/skill-proposal.ts:663-665` | `holdsPlaceholder` returns false whenever line 1 is not `---`. A draft edited to start with a blank line, or with the frontmatter opener deleted, passes the refusal with the placeholder sentence intact. Confirmed with a scratch probe: one leading `\n`, result `{"ok":true,"value":"fits"}`. | The refusal claims to cover "the description". An operator's stray edit installs a description that still says nothing. The loader does not parse frontmatter, so nothing downstream catches it. | Scan every line before the first `## ` heading (or before the first blank line after the opener) rather than requiring line 1 to be `---`. Or refuse a draft whose first line is not `---` as malformed. |
| R-03 | P2 | `runtime/lib/skill-proposal.ts:142` | The draft tells its reader to run `bots runs show <runId>`. That verb refuses inside a bot run (`bots.cjs:4313`, `child-read-refused`). It is also a deprecated alias that prints a notice naming `show <bot>` (`bots.cjs:274`). ADR-001 says the reader of an installed proposal is a bot. | A bot that loads an unedited body is told to run a command it is refused. The spec mandated this exact text, and the implementation summary's Known Limitations item 1 already records it, so this is a follow-up rather than a defect. | Follow-up only: word the line for the operator ("The operator can see what the run did with ..."), or name the steps inline (already done) and drop the command from `## HOW IT WORKS`, keeping it under `## REFERENCES`. |
| R-04 | P2 | `runtime/lib/skill-proposal.ts:701-718` | A proposal raised before this change keeps its old draft, which contains the absolute run folder twice. After the operator rewrites the description, confirm installs that home path into `.skilled/bot-skills/`. No confirm-time check looks for the run folder. | The spec's purpose is "A confirmed proposal holds no home path". REQ-002 scopes only new drafts, so the criterion is met, but legacy pending items can still land the path this phase removes. | At confirm, refuse (or name in the refusal) a draft that contains the proposing run's `evidence.runFolder`, or document the manual edit in USER-GUIDE beside the placeholder refusal. |
| R-05 | P2 | `.gitignore` (unchanged), `decision-record.md` ADR-001 | `.skilled/bot-skills/` is neither ignored (`git check-ignore -v .skilled/bot-skills/x/SKILL.md` exit 1, no match) nor stated as tracked. The ADR is silent on whether an installed proposal belongs in git. The repo gates the ADR relies on cover only `.skilled/skills/**`: the routing CI path filters (`routing-registry-drift.yml:43-44`) and the pre-commit doc-version filter (`pre-commit:367-369`). A committed bot skill would therefore skip every skill-doc gate. | This is no regression: an install under `.skilled/skills/` was equally untracked. But a `git add -A` in the Skilled checkout would ship one operator's bot skill to every consumer, with no gate in the way. | Add one sentence to ADR-001 deciding it. Either ignore `/.skilled/bot-skills/` like `/.skilled/skills/local-*`, or state that it is tracked by choice and committed by hand. |
| R-06 | P2 | `runtime/lib/skill-proposal.ts:792` | `mkdirSync(root)` is not recursive, and `rootExists` was read earlier in `skillFolderCheck`. If two confirms of different names race on a tree with no `bots-owned` folder yet, the second gets `EEXIST`. That surfaces as `skill-unwritten` after its answer is written. | This needs two concurrent first installs. A re-sent confirm repairs it (the documented path), so there is no data loss. | On `EEXIST` for the root, re-run `realFolderOrAbsent(root)` and continue when it is a real folder. |

## What I verified and how

- **The acceptance criteria.** I ran the child's targeted files in the build worktree: `npx vitest run --no-coverage tests/skill-proposal.vitest.ts tests/skills.vitest.ts tests/answer.vitest.ts` gave 3 files, 97 passed, 0 failed, exit 0. Per AC row, with `-t` on `tests/skill-proposal.vitest.ts`:
  - `placeholder`: 2 passed, 20 skipped, 0 failed.
  - `run reference`: 1 passed, 21 skipped, 0 failed.
  - `install`: 6 passed, 16 skipped, 0 failed.
  - `rg -n '^### ADR-001' decision-record.md` printed one line (34).
  - `npm run typecheck` exited 0 with no output.
  - I did not run the whole suite, per the brief.
- **The tests can fail.** I made a scratch copy of the runtime (under the session scratchpad, linked to the real sibling skills) with two mutations: the `skill-exists` return for a Skilled-held name removed, and the loader order reversed. 2 tests failed, `refuses a name a Skilled skill holds...` and `reads an installed proposal from the bots-owned folder, and a Skilled skill of the same name wins`, with 32 passing. The placeholder tests assert the refusal directly. The run-reference test asserts the absence of the run folder and of any absolute path. The legacy-target test would fail without the widened `TARGET_PATH_PATTERN`, because `readProposal` would reject the record and the install would return null.
- **Whether ADR-001 is the right call.**
  - The advisor reads only `.skilled/skills`: `projection.ts:1550` and the daemon watcher `watcher.ts:153`.
  - The routing CI (`routing-registry-drift.yml`, `command-tree-parity.yml`), the pre-commit doc-version gate and the post-edit router all key on `.skilled/skills/**`.
  - The worktree launcher's shared paths (`worktree-session.sh:109-118`) name only spec-kit build outputs.
  - No script rsyncs or deletes `.skilled/*` subfolders.
  - So nothing in Skilled picks up `.skilled/bot-skills/` wrongly, and nothing that needs it misses it: only the bots loader reads skill bodies by name.
  - The move also removes an exposure the ADR does not mention. `.claude/skills` is a symlink to `.skilled/skills`, so an install there used to become a native Claude Code skill in every session of that checkout. The bots-owned folder is behind no runtime mirror.
  - Choosing a bots-owned folder over generated `graph-metadata.json` matches the research's two options and the spec's risk row.
- **Collisions, case, traversal and symlinks.**
  - The name comes from `targetPath`, which must match `^\.skilled\/(?:bot-)?skills\/[a-z0-9][a-z0-9-]*\/SKILL\.md$`, so it holds no dot, slash or upper case. The install folder is always `BOT_SKILLS_FOLDER`, so a legacy target can never steer the write into `.skilled/skills/`.
  - `.skilled` is realpathed. The bots-owned root, the skill folder and `SKILL.md` are each `lstat`-checked for symlinks and non-folders, and a symlinked root has its own test.
  - `skilledSkillHolds` and `readSkillBody` both treat only `ENOENT` and `ENOTDIR` as free, so the confirm check and the loader agree on what shadows.
  - Lower-case-only names make case collisions moot on case-insensitive volumes.
- **Whether a bot can abuse the loader precedence.** A Skilled skill always wins. A body can be added only by an operator's confirm, or by a process that can already write the Skilled tree, which could plant under `.skilled/skills/` before this change just as well. A body that appears or changes after the pin refuses `skill-changed` (`resolveSkillPins` and `installDigests`), and `bots install` cannot pin a name that resolves nowhere. No bots-side write deny list protected `.skilled/skills/` (searched `runtime/lib`), so the new folder widens nothing.
- **Old pending proposals and installed skills.** A pending proposal with a legacy target still reads. Its claim pins against the old path and its install lands in the bots-owned folder (tested). A skill already installed under `.skilled/skills/` keeps loading, because the loader reads that tree first. The one gap is the repeat confirm in R-01.
- **The prompt folder line.** `runner.ts:1642-1805` passes `loadSkills` output, which carries `folder`, to `renderSkillsPrompt`. A relative link in a bots-owned body resolves against its real folder.
- **The docs.** USER-GUIDE, ARCHITECTURE, the feature catalog, `run-queue-and-answer.md`, the playbook scenario and the `bots.cjs` usage line all name the new path and the new refusal. A search for leftover `.skilled/skills/<name>` install wording found none.
- **Comment hygiene.** The added code and test lines hold no spec path, phase number or task, finding or ADR id.
- **Clean up.** The scratch copy was removed after the probes, and I edited no code in the worktree.

COUNTS p0=0 p1=0
