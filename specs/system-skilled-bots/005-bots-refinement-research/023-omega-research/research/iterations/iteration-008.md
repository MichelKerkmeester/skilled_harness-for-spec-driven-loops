# Iteration 8: the seatbelt question

## Focus
Can Omega's `core/sandbox-shell-confinement.ts` wrap the bots cli-* executor children, given that seatbelt is not expected to nest inside the kinds that sandbox themselves, and should the wrapper live in `runtime/lib/deep-loop` so deep-loop and bots share it? Iteration 3 left this question open, with the nesting behaviour UNKNOWN. This pass re-opens it at the Omega lines and the bots spawn seam. It also checks three things: what the default Omega profile would do to an agent CLI, whether Omega has a Linux path, and how the work relates to the deep-loop study's R10. Omega paths are absolute, under `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega`, shortened below to `OMEGA/`.

## Actions Taken
1. Read the header (purpose and contract), the home secret-store list, the input options, the platform resolution and the apply and refuse functions of `OMEGA/packages/core/src/sandbox-shell-confinement.ts`, plus the rule layout of `sandbox-seatbelt-profile.ts`.
2. Listed Omega's sandbox modules and grepped `sandbox-linux-mount-confinement.ts` for its platform probe and wrapper steps.
3. Read the bots spawn seam (`dispatch.ts` header and imports), the deep-loop `executor-audit.ts` spawn and the `EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY` table.
4. Grepped the cli-* skill docs for sandbox nesting evidence, and found the codex-in-codex failure note.
5. Grepped the 010 recs build for seatbelt or confinement (no hit), and the 009 study for R10.

## Findings
1. **Bots has one spawn seam, and it is deep-loop's, so the wrapper belongs in `runtime/lib/deep-loop`.** Bots builds its command line and spawns through the deep-loop runtime, "so a bot run is confined and receipted exactly like a loop iteration" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:11-14,23]. That spawn is `spawn(input.command, input.args, ...)` inside `runAuditedExecutorCommandAsync` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1803,1845]. Omega's wrapper only rewrites an argv pair to `/usr/bin/sandbox-exec -p <profile> <command> ...args` (`OMEGA/packages/core/src/sandbox-shell-confinement.ts:751-767`), so it fits that one call site without touching bots. The deep-loop study lists the same need as R10 ("preventive confinement for write iterations", P1). It also leaves open whether macOS should use a container or an allowlist [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:119,223,289]. A grep of the 010 recs build for `seatbelt`, `sandbox-exec` or `shell-confinement` found nothing, so nobody builds it yet. One deep-loop module would serve R10 and bots at once [INFERENCE: based on the shared seam and the absent 010 build].

2. **Nesting is now backed by local evidence: exclude the kinds that confine themselves.** Omega's only guard against double-wrapping compares the command name to `/usr/bin/sandbox-exec` (`OMEGA/packages/core/src/sandbox-shell-confinement.ts:759-761`). It cannot see a child that applies its own sandbox later. The cli-codex skill records a real nesting failure: a codex started inside a codex sandbox "dies at startup with `failed to initialize in-process app-server client: Operation not permitted`" (codex-cli 0.151.0, `--sandbox workspace-write`) [SOURCE: .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md:246-247]. Under that record, an outer seatbelt around cli-codex is expected to fail the same way. That remains inferred, because the outer sandbox in the record was codex's own, not Omega's profile. The kinds that confine themselves are cli-codex, cli-cursor and cli-deepseek-harness [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:298-322]. Iteration 3 missed cli-deepseek-harness.

3. **Correction to iteration 3: cli-devin is not a nesting risk, because its `--sandbox` flag is never passed.** The capability table says Devin's "--sandbox is deliberately never passed (conflicts with non-interactive auto-approval)" and marks the kind `false` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:313-315]. Iteration 3 counted Devin's Seatbelt as a reason not to wrap. In bots, Devin is instead a gate-only kind, alongside cli-claude-code, cli-opencode, cli-pi and cli-mistral-vibe, and so a candidate for the wrapper [INFERENCE: based on the table rows at executor-config.ts:298-322].

4. **Omega's default profile would break an agent CLI. Bots must adapt it per kind, not port it.** Omega built the module for shell commands that an agent runs, not for the agent process itself (`OMEGA/packages/core/src/sandbox-shell-confinement.ts:1-14`). The default profile denies reads and writes of the home credential stores. That list includes `.claude/.credentials.json`, `.codex/auth.json`, `.config/anthropic`, `.config/openai` and `Library/Keychains` (`:111-118`). It also denies every write outside the roots and scratch directories, through `(allow default)` then `(deny file-write*)` (`:18-20`; `OMEGA/packages/core/src/sandbox-seatbelt-profile.ts:129-130`). A wrapped cli-claude-code or cli-pi child needs to read its own login and write its own session state under the home directory. The exact state paths for each kind are UNKNOWN. Omega already has the two options a per-kind profile needs: `extraWritablePaths`, which widens the advertised claim visibly, and `kernelReadableProtectedPaths` (`sandbox-shell-confinement.ts:266-271,291-292`). Bots would need a per-kind table of these paths next to `EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY`. Whether a Keychain login still works under `(allow default)` is UNKNOWN: the file deny may not cover lookups through the macOS Keychain service, which do not read the files directly.

5. **The profile's `.git` write denial conflicts with bots git steps.** Under confinement, `.env`, `secrets`, `.git` and `.omega` "cannot be written" (`OMEGA/packages/core/src/sandbox-shell-confinement.ts:27-28`; `sandbox-seatbelt-profile.ts:24,133`). A bot whose executor child commits, as in the 020/013 git integration and the 022/007 push-and-PR step, would fail inside the wrapper. Either the runner does the git work outside the confined child, or `.git` is admitted per run and the report names it. Which of these bots does today is UNKNOWN; this pass did not read the git step [INFERENCE: based on the profile rule and the plan titles in strategy section 12].

6. **Correction to iteration 3: Omega does have a Linux path. It hides paths through a mount namespace rather than confining writes.** Omega's shell write confinement is macOS seatbelt only, and on another platform it reports `mechanism:"none"` and refuses under `required` (`OMEGA/packages/core/src/sandbox-shell-confinement.ts:40-46,429-470,772-779`). Separately, `sandbox-linux-mount-confinement.ts` makes a mount namespace through `unshare`, with `newuidmap` helpers. It binds protected paths read-only and hides the home credential stores (`OMEGA/packages/core/src/sandbox-linux-mount-confinement.ts:77,728,747-749`; report shape at `sandbox-shell-confinement.ts:796-820`). So for the 022/004 Linux host, Omega offers a reference design to cite, not just bwrap or Landlock (`OMEGA/rsi/components/landlock-exec.py:2`, per 009). It does not give general write confinement on Linux.

7. **Posture could gain a third state, but only when the run is `required` and the receipt says reads are unconfined.** Today posture lets only an OS-boundary kind write, and refuses a gate-only write run with `read-only-unconfined` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:10] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:71]. Omega's `required` mode fails closed with a named error, and its report always says reads are unconfined (`OMEGA/packages/core/src/sandbox-shell-confinement.ts:21-26,772-779`). A seatbelt-confined gate-only kind on macOS could be admitted for `workspace-write` only in `required` mode, with the confinement report written to the run receipt. This extends iteration 3 finding 7 with the fail-closed and receipt conditions [INFERENCE: based on posture.ts and the Omega report contract].

## Questions Answered
- Can macOS seatbelt confinement (Omega sandbox-shell-confinement.ts) wrap the bots cli-* executor children, given seatbelt cannot nest, and should it live in runtime/lib/deep-loop so deep-loop and bots share it?
  Answer: yes, for the gate-only kinds (cli-claude-code, cli-opencode, cli-pi, cli-mistral-vibe, cli-devin as dispatched), if the profile is adapted per kind for credential reads, the session-state write paths and `.git`. No, for cli-codex, cli-cursor and cli-deepseek-harness, which confine themselves; the codex-in-codex failure is the local evidence. The wrapper belongs at the deep-loop `executor-audit.ts` spawn seam, shared with deep-loop R10. The live nesting result stays UNKNOWN until a probe runs.

## Questions Remaining
- Q1 and Q2 remain open in the strategy, although iterations 1 and 2 covered them. The reducer should check whether they can close.
- The per-kind home state paths (UNKNOWN), Keychain behaviour under the profile (UNKNOWN), and where bots does git work relative to the child (UNKNOWN).

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: iteration 3 counted Devin as a nesting risk and inferred that Omega has no Linux path. Both are corrected above with citations.
- Missing dependencies: no live probe was run (forbidden by dispatch). Suggested one-command probe, result UNKNOWN: `/usr/bin/sandbox-exec -p '(version 1)(allow default)(deny file-write*)(allow file-write* (subpath "/private/tmp"))' codex exec --sandbox read-only "echo ok"`, repeated with `claude -p "echo ok"`.
- Partial success: none.

## Ruled Out
- Porting Omega's default profile unchanged: it denies the agent CLIs' own credentials and home writes (finding 4).
- Wrapping cli-codex, cli-cursor or cli-deepseek-harness: expected to fail through nesting (finding 2).

## Dead Ends
- None new.

## Sources Consulted
- `OMEGA/packages/core/src/sandbox-shell-confinement.ts:1-47,100-126,260-292,400-470,745-830`
- `OMEGA/packages/core/src/sandbox-seatbelt-profile.ts:21-29,116-137`
- `OMEGA/packages/core/src/sandbox-linux-mount-confinement.ts:77,728,747-749`
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:11-30,71
- .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:10
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1803,1845
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:280-322
- .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md:246-247
- 009 study research.md:119,223,289; grep of the 010 recs build (no hit)

## Assessment
- New information ratio: 0.79 (4 new: findings 2, 3, 4 and 5; 3 partly new: findings 1, 6 and 7, so 5.5 of 7)
- Questions addressed: the seatbelt inbox question
- Questions answered: the seatbelt inbox question (nesting itself still UNKNOWN until a live probe runs)

## Reflection
- What worked and why: reading the spawn seam first turned "where should it live" from opinion into a fact, because bots has no spawn of its own for executors. Reading the secret-store list showed the real blocker, which is a profile that does not fit an agent CLI, not the nesting.
- What did not work and why: nesting still cannot be proven by reading. The codex note is the nearest local evidence, but its outer sandbox was codex's own.
- What I would do differently: read the bots git step and each kind's home state directories, so the per-kind profile table can be specified rather than inferred.

## Recommended Next Focus
Check whether Q1 and Q2 can close against the iteration 1 and 2 evidence, then draft the ranked per-mode recommendations and the phased adoption order for synthesis. Seatbelt should enter at phase 2 or later, after a live nesting probe. It is a spike of medium effort and medium risk in `runtime/lib/deep-loop/executor-audit.ts`, coordinated with 010/009's `executor-config.ts` edits and with deep-loop R10.
