# Iteration 7: Command audit, part 2 — create, design, bots, prompt, doctor and the alignments

## Focus

Finish the command audit on the remaining families and settle, for each, whether it binds a spec folder, writes to an explicit output path, or has no spec-kit integration. Also resolve how the Gate 3 wording is generated, since the audit found two copies of it.

## Actions Taken

1. Read the per-file matrix built in iteration 6 for create, doctor, design, bots, prompt and the three `local-*` commands.
2. Read the isolated spec-folder mentions in `create/changelog.md`, `prompt/improve.md` and `doctor/update.md`.
3. Read the Q3 block of `create-skill-parent-presentation.txt`.
4. Grepped every non-speckit/deep family for `Gate 3` and `Gate-3`.
5. Read the manifest header and located its generator `agents-md-manifest.cjs`.

## Findings

1. `/create:*` is genuinely mixed, so the topic's blanket listing is inaccurate. Thirteen create commands exist, four presentation assets ask a spec-folder question with the same A/B/C/D menu (`create-skill-parent`, `create-feature-catalog`, `create-manual-testing-playbook`, `create-sk-skill`), and the rest take an output path: `/create:readme`'s hint is `<target> [--type ...] [--output <path>]` with no packet concept. [SOURCE: .skilled/commands/create/assets/create-skill-parent-presentation.txt:86] [SOURCE: .skilled/commands/create/readme.md:3]

2. `/create:changelog` treats a spec folder as a source only: "A spec folder is a source only. Spec folders no longer get changelogs, and `--nested` is recognised only to refuse before anything is written." It is spec-aware but binds nothing. [SOURCE: .skilled/commands/create/changelog.md:15]

3. Three families have no spec-kit integration at all: all three `design/*` commands, all four `bots/*` commands, and all three `local-*` alignment commands have zero mentions of spec folder, spec_folder or specFolder, while they do carry `:auto`/`:confirm` setup modes. They are unaffected by the flag and never had a binding path to lose. [SOURCE: .skilled/commands/design/chart.md] [SOURCE: .skilled/commands/bots/run.md] [SOURCE: .skilled/commands/local-alignment.md]

4. `/prompt:improve` has optional integration only: it "optionally saves the prompt into a spec folder's `prompts/` directory", so it can write inside a packet but never needs one. [SOURCE: .skilled/commands/prompt/improve.md:87]

5. The doctor family is spec-aware without binding: `/doctor:update` instructs the operator to read "Spec Folder Compatibility" as a compatibility note, and no doctor command asks for a folder. [SOURCE: .skilled/commands/doctor/update.md:93]

6. The Gate 3 wording has a generated twin, and the two copies already disagree. `AGENTS.md` is the authored root document, `agents-md-manifest.cjs` generates `.skilled/commands/doctor/assets/agents-md-manifest.json`, and that manifest's section bodies carry both the current Gate 3 opening "THE HOOK ASKS" and an older released variant opening "ASKED FIRST" whose body instead describes a trigger list and says to re-ask when the user names a different spec folder. Editing `AGENTS.md` without regenerating the manifest would ship two contradictory Gate 3 contracts. [SOURCE: .skilled/commands/doctor/assets/agents-md-manifest.json:773] [SOURCE: .skilled/commands/doctor/assets/agents-md-manifest.json:1012]

7. Combining both audit halves, the commands that still bind correctly with the gate silent are the ones whose own setup asks or resolves: `deep:research`, `deep:review`, `deep:loop`, `speckit:plan`, `speckit:implement`, `speckit:ai-council`, `speckit:resume`, `speckit:save`, `speckit:handoff` and the four create commands whose presentation asks. The one clear break is `/speckit:complete`, which operates on "the packet" with no binding path of its own. [SOURCE: .skilled/commands/speckit/complete.md:48]

## Ruled Out

- Treating the whole `create/*` family as spec-integrated. Nine of thirteen commands take an output path, so only the four with a folder question belong in the flag's audit.
- Editing only `AGENTS.md` for the wording change, because the manifest carries a second Gate 3 body.

## Dead Ends

- Looking for a runtime-specific AGENTS.md under `.opencode`, `.codex`, `.pi`, `.vibe` or `.hermes`: none exists, and the manifest plus the compose engine is the whole propagation mechanism.

## Edge Cases

- Ambiguous input: "spec-kit integration" for a command that accepts a spec folder as an optional input. Resolved as "binds or asks", and such commands are recorded as optional rather than integrated.
- Contradictory evidence: the topic lists `/create:*` wholesale while the documents show a mixed family. Recorded as finding 1 and resolved with per-command evidence.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted

- .skilled/commands/create/assets/create-skill-parent-presentation.txt
- .skilled/commands/create/{readme,changelog}.md
- .skilled/commands/design/{chart,diagram,extract}.md
- .skilled/commands/bots/{create,run,schedule,status}.md
- .skilled/commands/prompt/improve.md
- .skilled/commands/doctor/update.md
- .skilled/commands/local-alignment.md, local-doc-alignment.md, local-skilled-alignment.md
- .skilled/commands/doctor/assets/agents-md-manifest.json
- .skilled/commands/doctor/scripts/agents-md-manifest.cjs

## Assessment

- New information ratio: 0.86
- Questions addressed: Which commands carry spec-kit integration, and does each one still bind a spec folder correctly when the flag is on? (second half)
- Questions answered: that question, at family granularity with one named break

## Reflection

- What worked and why: grepping `Gate 3` across the non-deep families returned almost nothing, which is itself the answer: those families do not participate. The manifest hit in that same grep then exposed the duplicated Gate 3 body, which no amount of command reading would have found.
- What did not work and why: the mention-count matrix alone would have called `/create:changelog` integrated on two hits, when one of them exists to say the integration was removed.
- What I would do differently: read the two or three hits behind any non-zero count before classifying a file, not after.

## Recommended Next Focus

Rollout: establish how a vendored downstream repository receives Skilled changes (overlay guard, repin runs, hook-flags.env ownership) and what the sandbox-enable test path looks like per runtime, which is key question 4.
