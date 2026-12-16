# Iteration 5: The AGENTS.md Gate 3 and section 6 wording that must read the flag

## Focus

Identify the exact root-doc passages that hard-code Gate 3 behaviour and would fight a command-only flag, and establish how those passages reach downstream repositories and runtime copies. This is key question 2.

## Actions Taken

1. Read `AGENTS.md` section 2's Gate 3 block (lines 74-84), the consolidated question protocol and violation recovery (lines 99-102).
2. Read the post-execution Memory Save Rule (lines 139-141).
3. Read `AGENTS.md` section 6 (lines 233-251).
4. Listed root-doc files for every runtime; none exist in this checkout.
5. Read the shipped-instruction engines `agents-md-embed.cjs` and `agents-md-check.cjs`.

## Findings

1. Section 6 opens with an unconditional rule that the flag falsifies: "Every conversation that modifies files MUST have a spec folder, at `specs/[track]/[###-short-name]/`. The only exemptions are a trivial fix of a few characters in one file and a one-file edit of 10 lines or fewer". With the flag on and no command invoked, there is no spec folder and no exemption applies, so this sentence is the primary passage that must read the flag. [SOURCE: AGENTS.md:235]

2. Gate 3 already delegates the decision to the hook: "The spec-gate hook decides when to ask, not you: never run this gate yourself, and never ask on a turn it left quiet". That delegation means the flag-off behaviour needs no wording change at all, and the flag-on behaviour needs exactly one added clause, because the hook will never ask and a spec-integrated command's own setup will. [SOURCE: AGENTS.md:75]

3. Three separate passages would still force a question with the flag on, and each needs a flag-conditional: the no-live-hook fallback "With no live hook (`/doctor:setup` reports it), ask once before the session's first write", VIOLATION RECOVERY's "You wrote past a spec-gate notice ... → ASK Gate 3 (A/B/C/D) → WAIT", and the Memory Save Rule's "If NO folder and Gate 3 never answered → HARD BLOCK → Ask user". [SOURCE: AGENTS.md:77] [SOURCE: AGENTS.md:102] [SOURCE: AGENTS.md:140]

4. The Consolidated Question Protocol assumes a hook-raised question exists: "A Gate 3 question the hook raised is asked first". With the flag on, the only Gate 3 question is the one a command's setup flow raises, so the protocol must name the command path or it has no subject on an ordinary turn. [SOURCE: AGENTS.md:99]

5. The wording change is template-first, not a hand edit per repository. `agents-md-embed.cjs` composes one new document per target from the shipped template, prints the plan, diff, byte budget and survival ledger, hashes the composed bytes, writes only inside a code-checked allowlist, and proves afterwards that every line the repository had survived. `agents-md-check.cjs` classifies a downstream repo read-only against the manifest across twelve rows and refuses to invent two of them. A Gate 3 clause added to the template therefore propagates by plan-and-apply to each downstream copy. [SOURCE: .skilled/commands/doctor/scripts/agents-md-embed.cjs:9] [SOURCE: .skilled/commands/doctor/scripts/agents-md-check.cjs:9]

6. No `CLAUDE.md` and no per-runtime `AGENTS.md` exists in this checkout, at the root or under `.claude`, `.opencode`, `.codex`, `.pi`, `.vibe` or `.hermes`. The "AGENTS.md / CLAUDE.md" pair in the topic is therefore one authored template plus composed downstream copies, including the folded "Claude copy" the embed engine names, rather than two files to edit here. [SOURCE: .skilled/commands/doctor/scripts/agents-md-embed.cjs:12]

## Ruled Out

- Editing a `CLAUDE.md` in this repository. It does not exist, and the embed engine is what produces the Claude copy in a target repository.
- Adding a flag check inside the Gate 3 block alone. Findings 1 and 3 show four other passages would re-introduce the question.

## Dead Ends

- Searching `.skilled/bin` and `.skilled/scripts` for an AGENTS.md generator returned nothing; the generator lives in the doctor command's scripts, which is why the first search missed it.

## Edge Cases

- Ambiguous input: "section 6" could be AGENTS.md's section 6 (spec folder documentation) or a section of a rule file. Resolved as `AGENTS.md` section 6, because it is the section that states the universal spec-folder requirement.
- Contradictory evidence: none, but the repository contradicts the topic's premise that a CLAUDE.md exists here; recorded as finding 6 rather than smoothed over.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted

- AGENTS.md
- .skilled/commands/doctor/scripts/agents-md-embed.cjs
- .skilled/commands/doctor/scripts/agents-md-check.cjs

## Assessment

- New information ratio: 0.9
- Questions addressed: Which AGENTS.md and CLAUDE.md Gate 3 and section 6 passages must change to read the flag instead of hard-coding either behavior?
- Questions answered: that question, with the CLAUDE.md caveat in finding 6

## Reflection

- What worked and why: reading the whole Gate 3 block plus the two post-execution rules found the three passages that would silently re-introduce the question. A narrower read of the Gate 3 block alone would have missed both hard blocks.
- What did not work and why: the root-doc mirror check assumed a CLAUDE.md existed; the `ls` returned nothing and the finding had to be recorded as an absence. Better to check existence before designing around a file.
- What I would do differently: when a topic names two files, verify both exist before reading either.

## Recommended Next Focus

Audit the command surface for spec-kit integration: start with `.skilled/commands/speckit/` and `.skilled/commands/deep/research.md`, reading how each command handles `:auto`/`:confirm` and where it binds a spec folder, so key question 5 can be answered command by command.
