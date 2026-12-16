# Iteration 6: Command audit, part 1 — the speckit and deep families

## Focus

Audit the `speckit:*` and `deep:*` commands for two things the flag depends on: whether each has an interactive setup contract with `:auto`/`:confirm` modes, and whether each binds a spec folder itself or leans on the Gate 3 hook. This starts key question 5.

## Actions Taken

1. Listed the command families and counted files per family.
2. Built a per-file matrix of spec-folder mentions and `:auto`/`:confirm` occurrences across `speckit/`, `deep/`, `design/`, `prompt/` and the three `local-*` alignments.
3. Read the mode-routing sections of `speckit/plan.md` and `deep/research.md`.
4. Read `speckit-plan.yaml`'s folder intake block, defaults and mode table.
5. Grepped the deep presentation assets for their spec-folder question.

## Findings

1. `/speckit:plan` has a complete setup-mode contract: it parses `:auto`, `:confirm`, `:autopilot` and `:unattended` as execution modes, treats the rest as workflow inputs, and routes `:auto` through an auto-resolution table before loading YAML. [SOURCE: .skilled/commands/speckit/plan.md:32]

2. `/speckit:plan` already resolves an unbound folder without a question in `:auto`: `spec_folder` is documented as "Leave empty to auto-create next available" and the default is `Auto-create specs/{NNN} from highest +001`. So this command binds a folder correctly with the gate silent, by creating one rather than by asking. [SOURCE: .skilled/commands/speckit/assets/speckit-plan.yaml:110] [SOURCE: .skilled/commands/speckit/assets/speckit-plan.yaml:124]

3. One line in the plan workflow explicitly hands the question back to the gate, and it is the single line a command-only mode must change: under `auto`, "The spec folder question is Gate 3 and is still put to the operator when no folder is bound". [SOURCE: .skilled/commands/speckit/assets/speckit-plan.yaml:362]

4. The plan workflow treats a Skip answer as a command-level stop rather than a gate state: `spec_folder_skip` records that option D stops the run before step 1 and writes nothing, because the command exists to write a packet. That is the command-side equivalent of Gate 3's skip, and the two must not disagree when the flag is on. [SOURCE: .skilled/commands/speckit/assets/speckit-plan.yaml:125]

5. `/deep:research` owns its own mode-to-execution-mode mapping: `:auto` binds AUTONOMOUS, `:confirm` binds INTERACTIVE and no suffix binds ASK, and the setup contract requires the consolidated prompt to be the first visible response for `:confirm` or no suffix. [SOURCE: .skilled/commands/deep/research.md:87] [SOURCE: .skilled/commands/deep/assets/deep-research-presentation.txt:9]

6. The deep presentation contract asks the folder question itself, as `Q1. Spec Folder (required)` inside one consolidated prompt, and its auto-mode table marks that field as a targeted ask only when the topic names no resolvable folder and the choice is ambiguous. [SOURCE: .skilled/commands/deep/assets/deep-research-presentation.txt:233] [SOURCE: .skilled/commands/deep/assets/deep-research-presentation.txt:122]

7. `/deep:research` already contains the command-side precedent for flag-on behaviour: it instructs the model not to emit the consolidated setup question and not to halt for the repo-wide Gate-3 documentation gate when AUTONOMOUS execution has a validated prebound spec folder, because that folder is the write authority. [SOURCE: .skilled/commands/deep/research.md:66]

8. `/speckit:complete` has no spec-folder wording at all: zero mentions of spec folder, spec_folder or specFolder, while it does refer to "the packet" and to `--phase-folder` for targeting an existing child. With the gate silent and no packet active, this command has no path that binds one. [SOURCE: .skilled/commands/speckit/complete.md:48] [SOURCE: .skilled/commands/speckit/complete.md:51]

9. Mode support is near-universal inside these two families, so the setup machinery exists to carry the question: `speckit/ai-council` has 7 `:auto` and 4 `:confirm` occurrences, `complete` 10/4, `implement` 10/4, `plan` 10/4, `resume` 5/3, and the deep trio 7/9, 14/8 and 11/6. The exceptions are `speckit/handoff`, `speckit/save` and `speckit/search`, which carry no mode suffix at all. [SOURCE: .skilled/commands/speckit/save.md] [SOURCE: .skilled/commands/speckit/search.md]

## Ruled Out

- Assuming `/speckit:plan` needs new setup logic for the flag. It already has both an asking path and an auto-create path; only the Gate-3 attribution line needs to change.
- Treating `:auto` as "the gate stays silent" evidence. `speckit-plan.yaml` says the gate question is still put when no folder is bound, which is the opposite.

## Dead Ends

- Counting spec-folder mentions as a proxy for integration quality. `/speckit:complete` scores zero while clearly operating on a packet, so the count is a triage signal only and each command's binding path has to be read.

## Edge Cases

- Ambiguous input: "spec-kit integration" could mean the command writes inside a packet, or that it asks the Gate 3 question. Resolved as "binds a spec folder", because that is what the flag's silence puts at risk.
- Contradictory evidence: the topic lists `/speckit:complete` as spec-integrated, while its own document never names a spec folder. Both recorded; the contradiction is resolved in favour of the document as the binding evidence and flagged as a gap.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted

- .skilled/commands/speckit/{plan,complete,implement,ai-council,resume,save,search,handoff}.md
- .skilled/commands/speckit/assets/speckit-plan.yaml
- .skilled/commands/deep/{research,review,loop}.md
- .skilled/commands/deep/assets/deep-research-presentation.txt

## Assessment

- New information ratio: 0.88
- Questions addressed: Which commands carry spec-kit integration, and does each one still bind a spec folder correctly when the flag is on? (first half)
- Questions answered: none fully

## Reflection

- What worked and why: the per-file matrix produced four findings at once, because a zero spec-folder count next to a high `:auto` count is exactly the shape of a command that resolves other inputs but never a packet. Reading `speckit-plan.yaml`'s mode table then found the one line that attributes the question to the gate.
- What did not work and why: the matrix cannot distinguish a command that asks about an output path from one that asks about a packet, and `create/*` shows both shapes. That distinction is deferred rather than guessed.
- What I would do differently: read the YAML asset's intake block first for any command that has one, because it states the binding defaults that the markdown router only gestures at.

## Recommended Next Focus

Finish the audit on the remaining families: `create/*`, `doctor/*`, `design/*`, `bots/*`, `prompt/*` and the three `local-*` alignment commands, deciding for each whether it binds a packet, an output path or nothing.
