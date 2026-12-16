# Command-Only Spec Gate: Research Synthesis

## 1. Executive Summary

The Gate 3 spec-folder question is asked by one runtime-neutral policy core, not by the root document and not by any command. The core classifies prompt text and never observes whether a slash command was invoked, and no adapter sends it a command signal. A command-only mode is therefore achievable as one new switch plus an early return in the core, but it moves the question's ownership to the commands. Those commands mostly already own a setup flow that asks, with two exceptions that matter: `/speckit:complete` binds nothing at all, and `speckit-plan.yaml` explicitly hands its unbound-folder question to Gate 3. The root document needs five passages made flag-conditional and one generated twin regenerated. Default OFF in the Skilled source is free; a durable ON for Barter coder is not, because the switch file is gitignored and Barter's vendored tree is replaced wholesale on every re-pin.

## 2. Research Question

Should the Gate 3 spec-folder question appear only when a spec-integrated command such as `/speckit:plan`, `/speckit:complete`, `/deep:research`, `/deep:review`, `/deep:loop` or `/create:*` is manually triggered, with agents assuming no spec folder on an ordinary turn, and how would that be built as a feature flag across the hook, the root docs, every runtime and Barter coder's overlays?

## 3. Scope and Non-Goals

In scope: the spec-gate hook path, the flag surface and its documentation, the root-doc wording, runtime coverage, a command-by-command audit, the rollout, and a ranked plan with tests and risks.

Not in scope: implementing the flag; redesigning the question protocol; changing Barter's vendoring model; editing the nested `barter/ai-speckit` tree.

## 4. Methodology

Ten iterations, each writing a narrative with cited findings, a delta and one state record through the append gateway, followed by the reducer. Evidence is repository source and documentation only, read-only throughout. Two source families dominated: the spec-gate policy core with its five adapters, and the command tree with its presentation contracts.

## 5. Where the question comes from, and the flag surface

The question is decided by `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` (2757 lines), reached through five adapters, with `spec-gate` as the concern key and `SYSTEM_SPEC_GATE_DISABLED` as its switch. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md:30]

Classification is prompt-text only. `classifyPrompt(prompt, options)` runs the FILE_WRITE, MEMORY_SAVE, RESUME and READ_ONLY vocabularies and then applies Gate-3 satisfaction; nothing observes a command. [SOURCE: .skilled/skills/system-spec-kit/shared/gate-3-classifier.ts:892]

The seam that looks like command awareness is dead code. `classifyIntent` accepts `classificationOptions` of `executionMode`, `boundSpecFolder` and `commandContract`, and no deployed adapter constructs it; the Claude prompt adapter sends only `{ prompt, reportWrappers, sessionID, projectDir, env, runtimeLabel }`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2275] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:35]

The mutation adapter carries no prompt, so any command signal must persist from the prompt event or be re-derived at mutation time. Gate state already persists across both events (`status`, `askedAtMs`, `detectionAttemptedForAskedAtMs`, `questionDelivered*`). [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs:34] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2426]

The flag surface is two-layered: `hook-flags.env` (gitignored) plus `.skilled/hooks/shared/hook-flags.{cjs,mjs,ts,sh}`, with the environment overriding the file. Flag names are derived from concern slugs by `concernFlag()` and `CONCERN_CANONICAL`, so a non-concern switch must be a named switch resolved through `isFlagOn` or it reads as dead code. [SOURCE: .skilled/hooks/hook-flags.env:46] [SOURCE: .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:72]

`/doctor:env` keeps no inventory: it parses `ENV-REFERENCE.md` at invocation and adds `.env.example` settings the reference omits, so one reference row is the whole doctor integration. Precedent exists for process-environment-only gate flags (`SYSTEM_SPEC_GATE_ENFORCE`, `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES`) and the reference states the security reason for the pattern: "never from `hook-flags.env`, which an agent can write". [SOURCE: .skilled/commands/doctor/env.md:54] [SOURCE: .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:88]

## 6. Root-document wording

`AGENTS.md` section 6 opens with a universal the flag falsifies: every conversation that modifies files must have a spec folder, exempting only a trivial fix and a ten-line one-file edit. [SOURCE: AGENTS.md:235]

The Gate 3 block itself already delegates: "The spec-gate hook decides when to ask, not you". Three other passages would still force a question with the flag on: the no-live-hook fallback asking once before the first write, VIOLATION RECOVERY asking A/B/C/D after a skipped notice, and the Memory Save Rule's hard block when no folder exists and Gate 3 was never answered. The Consolidated Question Protocol also assumes a hook-raised question exists. [SOURCE: AGENTS.md:75] [SOURCE: AGENTS.md:77] [SOURCE: AGENTS.md:102] [SOURCE: AGENTS.md:140] [SOURCE: AGENTS.md:99]

The wording has a generated twin that already disagrees: `agents-md-manifest.cjs` generates `.skilled/commands/doctor/assets/agents-md-manifest.json`, whose section bodies carry both the current "THE HOOK ASKS" Gate 3 and an older "ASKED FIRST" variant with a different trigger list and re-ask rule. The compose engine, not a hand edit, is what propagates a clause downstream, and it proves survival line by line. [SOURCE: .skilled/commands/doctor/assets/agents-md-manifest.json:1012] [SOURCE: .skilled/commands/doctor/scripts/agents-md-embed.cjs:9]

No `CLAUDE.md` and no per-runtime `AGENTS.md` exists in this checkout; the pair in the brief is one authored template plus composed copies.

## 7. Runtime coverage

Five runtimes are wired, not six: Claude, Codex, OpenCode, Pi and Vibe each have an adapter entry, and `.skilled/hooks/spec-gate/` holds exactly those five folders. No Hermes adapter or directory exists. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md:54]

All five follow one contract: a prompt in at classification, no prompt at mutation, no `classificationOptions`, and `env: process.env` handed to the core. OpenCode is the only adapter that can read session history at prompt time, because its transform input carries no prompt and it fetches the last messages through `ctx.client.session.messages`. Vibe registers three hooks, one of which supplies its own deny opt-in. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js:82] [SOURCE: .vibe/hooks.toml:34]

One command signal does exist, for Claude transcripts only: slash commands are stored as `<command-name>/speckit:plan</command-name>` with `<command-message>` and `<command-args>` siblings, and the session-handover reader, the ask-surface guard and the content filter already parse those tags. The gate already parses tags in operator text through `reportWrappers`, so a future command-detection step has a home in the core. [SOURCE: .skilled/hooks/ask-surface-guard/claude/ask-surface-stop.test.mjs:107] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs:18]

## 8. Command audit

`/speckit:plan` owns both paths: in `:auto` it auto-creates the next folder (`specs/{NNN}` from highest +001), in `:confirm` it asks in one consolidated prompt, and it treats a Skip as a command-level stop. One line hands the unbound-folder question back to the gate: "The spec folder question is Gate 3 and is still put to the operator when no folder is bound". [SOURCE: .skilled/commands/speckit/assets/speckit-plan.yaml:124] [SOURCE: .skilled/commands/speckit/assets/speckit-plan.yaml:362] [SOURCE: .skilled/commands/speckit/assets/speckit-plan.yaml:125]

The deep trio owns its setup: `:auto`/`:confirm`/no-suffix map to AUTONOMOUS/INTERACTIVE/ASK, the presentation asks `Q1. Spec Folder (required)`, and under AUTONOMOUS with a validated prebound folder the command forbids emitting the setup question and forbids halting for the repo-wide Gate-3 gate. [SOURCE: .skilled/commands/deep/research.md:66] [SOURCE: .skilled/commands/deep/assets/deep-research-presentation.txt:233]

`/speckit:complete` is the one clear break: zero spec-folder mentions while operating on "the packet" and `--phase-folder`. [SOURCE: .skilled/commands/speckit/complete.md:48]

`/create:*` is mixed: four presentation assets ask a spec-folder question with the A/B/C/D menu, the rest take an output path, and `/create:changelog` exists to say spec folders no longer get changelogs. `design/*`, `bots/*` and the three `local-*` commands have no spec-kit integration at all. `/prompt:improve` is optional, and the doctor family is spec-aware without binding. [SOURCE: .skilled/commands/create/assets/create-skill-parent-presentation.txt:86] [SOURCE: .skilled/commands/create/changelog.md:15] [SOURCE: .skilled/commands/prompt/improve.md:87]

## 9. Rollout

Barter vendors Skilled by `git archive` at a pinned commit with no merge base, so a vendored edit dies on the next copy; every deliberate divergence lives in `overlays/` and is re-applied by `overlay-engine.cjs` under `strictWrites: true`. Barter's live switch file carries four settings and no `SYSTEM_SPEC_GATE` line. [SOURCE: barter/ai-speckit/overlays/README.md:17] [SOURCE: barter/ai-speckit/.skilled/hooks/hook-flags.env:1]

The switch file is gitignored at `.gitignore:391`, so it cannot carry a team-wide default, and the resolver reads exactly one file (`HOOK_FLAGS_CONFIG` or `.skilled/hooks/hook-flags.env`). Applying overlays is operator-only: `/doctor:overlay` pins INTERACTIVE and never writes without a yes. [SOURCE: .gitignore:391] [SOURCE: .skilled/hooks/shared/hook-flags.cjs:156] [SOURCE: .skilled/commands/doctor/overlay.md:33]

The sandbox channel is the runtime environment, documented as a first-class way to set a flag: inline, for a session, or in the shell profile. [SOURCE: .skilled/hooks/README.md:203]

## 10. Recommendations: the ranked plan

| Rank | Change | File | Why this rank |
|---|---|---|---|
| R1 | Add `SYSTEM_SPEC_GATE_COMMAND_ONLY` and an early `{status:'closed',question:null}` return in `classifyIntent`, before any classification, mirroring the child-session return | `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Every other change depends on the hook being able to stay silent |
| R2 | Register the switch as a named switch so `isFlagOn` resolves it; document it in the example, the local file and the hooks README | `.skilled/hooks/shared/hook-flags.{cjs,mjs,ts,sh}`, `.skilled/hooks/hook-flags.env.example`, `.skilled/hooks/README.md` | Must land with R1 or the flag is a silent no-op |
| R3 | Add the reference row so `/doctor:env` lists and explains the flag | `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Must land with R2 or the doctor cannot explain it |
| R4 | Make five passages flag-conditional, then regenerate the manifest | `AGENTS.md`, `.skilled/commands/doctor/assets/agents-md-manifest.json` | Behavioural promise must follow the hook change |
| R5 | Repoint the unbound-folder question from Gate 3 to the command's own setup | `.skilled/commands/speckit/assets/speckit-plan.yaml:362` | One line, large behavioural effect |
| R6 | Add a folder-binding step | `.skilled/commands/speckit/complete.md` | Independent gap fix; ship before enabling the flag anywhere |
| R7 | Add flag cases to the core, Claude, Codex and Pi tests, and create OpenCode and Vibe gate tests | `runtime/tests/hooks/*`, `runtime/tests/spec-gate-pi-extension.vitest.ts`, two new plugin test files | Proves the delivery change per runtime |
| R8 | Ship OFF in source; document the sandbox export and Barter's enablement, accepting the per-developer switch file | `.skilled/commands/doctor/env.md` output, Barter `overlays/README.md`, Barter setup script | Last, because it depends on the rest and carries the residual risk |

## 11. Implementation sequence and tests

Sequence: R6 first (independent), then R1+R2+R3 as one unit, then R4 and R5, then R7, then R8.

Tests per runtime follow the existing harness idioms. Core fixtures inject an `env` object and reference exported constants (`core.ENFORCE_ENV`, `core.CHILD_SESSION_ENV`), so the flag test needs `core.COMMAND_ONLY_ENV` exported and three fixtures: flag on, flag off, flag on with a child session. Adapter tests spawn the real hook with `spawnSync` and a scrubbed env, so each adapter test gains the new variable in its delete list and one exported case. OpenCode and Vibe need new test files because neither has a gate test today. The manual smoke step is one turn per runtime with the flag exported, then one write, asserting no notice appears and no gate state file is created. [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs:124] [SOURCE: .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs:42]

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| Put the flag check in `gate-3-classifier.ts` | Pure function over prompt text, no environment access, no session state | `gate-3-classifier.ts:892` | 1 |
| Reuse `CommandContract` as the no-command signal | Positive declaration from a command that already bound a folder; no adapter constructs it | `spec-gate-core.mjs:2275`, `spec-gate-claude.mjs:35` | 1, 2 |
| Export an env var from a command document as the signal | Hooks are separate processes; a command's export never reaches them | `spec-gate-classify.mjs:39`, `spec-gate-enforce.mjs:34` | 2 |
| One uniform command-signal source for all runtimes | Transports differ too far: OpenCode has a history API, Codex only prompt text, Vibe three hook surfaces | `system-spec-gate.js:82`, `spec-gate-classify.mjs:17`, `.vibe/hooks.toml:8` | 3 |
| Flag check per adapter instead of the core | Five copies of one policy; the core already owns the environment read | `spec-gate-core.mjs:2292` | 1, 3 |
| Add the flag only to `.env.example` | The reference is the documented contract the doctor parses | `doctor/env.md:54` | 4 |
| Make it a concern switch (`..._DISABLED`) | Concern switches disable a whole hook; this changes what the hook says | `ENV-REFERENCE.md:72` | 4 |
| Edit `CLAUDE.md` in this repository | No such file exists; copies are composed downstream | `agents-md-embed.cjs:12` | 5 |
| Change only the Gate 3 block | Four other passages would re-introduce the question | `AGENTS.md:102`, `:140` | 5 |
| Assume `/speckit:plan` needs new setup logic | It already asks and auto-creates | `speckit-plan.yaml:124` | 6 |
| Treat `:auto` as evidence the gate is silent | The plan workflow hands the question to Gate 3 explicitly | `speckit-plan.yaml:362` | 6 |
| Treat the whole `create/*` family as integrated | Nine of thirteen take an output path | `create/readme.md:3` | 7 |
| Patch Barter's vendored tree | Replaced wholesale on the next re-pin | `overlays/README.md:17` | 8 |
| Rely on `hook-flags.env` for a team default | Gitignored, per-developer, not carried by a re-pin | `.gitignore:391` | 8 |
| Automate rollout through `/doctor:overlay` | INTERACTIVE-only, every write gated on a yes | `overlay.md:33` | 8 |
| Exact-`1` process-environment-only switch like `ENFORCE` | Enforcement must stay locked; asking is a preference a team needs to set durably | `README.md:213` | 9 |
| Split the flag per runtime | Five adapters read one core; more surfaces, no more capability | `spec-gate-core.mjs:2292` | 9 |
| Separate per-runtime flag test harness | The spawn harness already scrubs and overrides gate env | `spec-gate-claude.test.mjs:42` | 10 |
| Treat Hermes as a sixth test target | No adapter exists, so there is nothing to test | `spec-gate/README.md:54` | 1, 10 |

## Divergence Map

- Saturated directions: none recorded; no direction was retried to exhaustion.
- Pivots taken: one, from "flag inside the classifier" to "flag at the core plus command-owned questions", after iteration 2 showed the contract seam is unreachable.
- Pivot failures: none.
- Audited overrides: the brief's premise that `/create:*` and `/speckit:complete` are spec-integrated was contradicted by the command documents; recorded as findings rather than silently adopted.
- Remaining frontier: whether a real command signal should be added for OpenCode and Claude now, or left as the documented next step.

## Supported Claims

| Claim | Sources | Iterations |
|---|---|---|
| The gate asks from prompt classification, not command awareness | `spec-gate-core.mjs:2275`, `gate-3-classifier.ts:892`, `spec-gate-classify.mjs:35` | 1, 2 |
| A flag-read early return is sufficient to silence the gate on all five runtimes | `spec-gate-core.mjs:2292`, five adapters passing `env` | 1, 3, 9 |
| `/doctor:env` surfaces a flag only if `ENV-REFERENCE.md` documents it | `doctor/env.md:54` | 4 |
| Five root-doc passages and one generated manifest carry the wording | `AGENTS.md:75`-`:140`, `agents-md-manifest.json:1012` | 5, 7 |
| Command setup already asks in the deep trio and in plan/implement/ai-council | `deep-research-presentation.txt:233`, `speckit-plan.yaml:124` | 6 |
| `/speckit:complete` has no binding path | `complete.md:48` | 6, 7 |
| Barter cannot inherit a team default from a gitignored switch file | `.gitignore:391`, `overlays/README.md:17` | 8 |
| The existing test harness can prove the flag per runtime | `spec-gate-core.test.mjs:124`, `spec-gate-claude.test.mjs:42` | 10 |

## Non-Claims

The evidence does not show that the flag has been implemented, tested or enabled anywhere; nothing in this synthesis was executed against a runtime. It does not prove that each runtime forwards its launching shell's environment to hook processes — that rests on the documented configuration contract, not on a per-runtime trace. It does not show what a slash-command turn's `prompt` field contains on Codex, Pi or Vibe, so the command-detection option stays a design note rather than a finding. It does not establish Hermes behaviour, because no adapter exists. It does not verify Barter's overlay manifest entries (the query returned nothing) and relies on its README for the vendoring model. The stop reason does not imply the plan is complete: R1 through R8 are proposed, not applied. No iteration declared benchmark-gold or private data, so no contamination applies.

## 12. Open Questions

- Does each runtime forward the launching shell's environment into hook processes verbatim, including on Windows launchers? The documented contract says the environment wins, but no per-runtime trace was read.
- Should a command-detection step ship with the flag, using Claude's `<command-name>` tags and OpenCode's history API, or should the flag ship as pure suppression with command-owned questions?
- Should the resolver gain a committed defaults file so a downstream team can set the flag once, or is a per-developer export acceptable for Barter?
- What does `/speckit:complete` do today when no packet is bound: create one, fail, or proceed unbound? Its document does not say.

## 13. Risks

- **A, highest:** the switch file is gitignored, so a team-wide default cannot ride it. Mitigate with a documented export, or add a committed defaults layer to the resolver.
- **B:** the generated manifest carries a second, disagreeing Gate 3 body. Mitigate by regenerating and using `agents-md-check.cjs` as proof.
- **C:** `/speckit:complete` binds nothing; ship R6 before enabling the flag anywhere.
- **D:** a file-settable flag is agent-writable, so an agent could silence its own gate. Accept for asking, never for enforcement, and keep `SYSTEM_SPEC_GATE_ENFORCE` process-only.
- **E:** OpenCode and Vibe have no gate test, so the delivery change is unverified there until R7 lands.
- **F:** Hermes has no adapter; scope the change to five runtimes and record it as out of scope.

## 14. Confidence Assessment

High confidence in the hook architecture, the flag surface, the root-doc passages, the command audit and the rollout model: each rests on source read directly and cited by line. Medium confidence in the per-runtime environment forwarding, which rests on a documented contract rather than a trace. Low confidence in the value of shipping command detection with the flag, which depends on runtime payloads this repository does not show. [INFERENCE: confidence levels derived from the evidence type behind each claim, not from an external authority]

## 15. References

- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md`
- `.skilled/skills/system-spec-kit/shared/gate-3-classifier.ts`
- `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`
- `.skilled/hooks/hook-flags.env`, `.skilled/hooks/README.md`, `.skilled/hooks/shared/hook-flags.cjs`
- `.skilled/skills/system-spec-kit/runtime/hooks/{claude,codex,opencode,pi,vibe}`
- `.vibe/hooks.toml`, `.vibe/plugins/repo-guards/spec-gate*.mjs`
- `AGENTS.md`, `.skilled/commands/doctor/scripts/agents-md-{embed,manifest,check}.cjs`
- `.skilled/commands/doctor/assets/agents-md-manifest.json`, `.skilled/commands/doctor/env.md`
- `.skilled/commands/speckit/{plan,complete}.md`, `.skilled/commands/speckit/assets/speckit-plan.yaml`
- `.skilled/commands/deep/research.md`, `.skilled/commands/deep/assets/deep-research-presentation.txt`
- `.skilled/commands/{create,design,bots,prompt,doctor}`, `.skilled/commands/local-*.md`
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs`
- `barter/ai-speckit/overlays/README.md`, `barter/ai-speckit/.skilled/hooks/hook-flags.env`
- `.gitignore`, `.skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md`

## 16. Iteration Index

| Iteration | Focus | Ratio | Status |
|---|---|---|---|
| 1 | Gate 3 origin and flag surface | 0.86 | complete |
| 2 | The command-signal seam | 0.89 | complete |
| 3 | Runtime adapter shapes and signals | 0.82 | complete |
| 4 | Flag registration, docs, `/doctor:env` | 0.85 | complete |
| 5 | Root-doc wording | 0.90 | complete |
| 6 | Command audit, speckit and deep | 0.88 | complete |
| 7 | Command audit, remaining families | 0.86 | complete |
| 8 | Rollout, vendoring and overlays | 0.87 | complete |
| 9 | Ranked plan, file by file | 0.45 | insight |
| 10 | Tests, risks, environment contract | 0.50 | complete |

## 17. Appendix: Evidence Gaps and Next Verification

- Trace one turn per runtime with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported, then confirm no gate state file is written under the session state directory.
- Read `/speckit:complete`'s workflow asset to decide whether a missing packet is an error or an implicit create, before writing R6.
- Regenerate and diff `agents-md-manifest.json` after the wording change; a stale body is the failure mode the manifest twin already demonstrates.
- Query Barter's overlay manifest with its real schema before proposing any overlay entry.

## Convergence Report

- Stop reason: converged
- Total iterations: 10
- Questions answered: 6 / 6
- Remaining questions: 0
- Last 3 iteration summaries: iteration 8 closed the rollout model (0.87); iteration 9 ranked the plan by dependency (0.45, insight); iteration 10 added the per-runtime test approach and the risk register (0.50).
- Convergence threshold: 0.05
- Divergence summary: one pivot, from a flag inside the classifier to a core-level switch plus command-owned questions; no saturated directions; no audited overrides beyond the two premise corrections recorded as findings.
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
