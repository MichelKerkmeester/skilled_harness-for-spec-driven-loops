---
title: "sk-code: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the sk-code skill."
version: 1.5.36.0
---

# sk-code: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed against the live sk-code skill — no mocks, no stubs, no "unautomatable" verdicts. Scenarios verify the AI's actual routing behavior: which surface it detects, which references/assets it loads, which agent it dispatches. Acceptable verdicts are PASS, FAIL, or SKIP (with a documented sandbox or runtime blocker).

This playbook provides deterministic operator scenarios validating the `sk-code` skill surface. The root playbook acts as the operator directory, review protocol, and orchestration guide. Per-feature files provide the deeper execution contract for each scenario. The package adopts the Feature Catalog split-document pattern. One `compiled-routing/` category is excluded as routing-gold (see the corpus manifest).

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| surface-detection | SD-002 | [SKILLED Surface Detection](surface-detection/skilled-detection.md) | sk-code routes system-code prompts to the SKILLED surface and loads the opencode reference and asset trees with correct sub-language detection. | single |
| surface-detection | SD-003 | [UNKNOWN Surface Fallback](surface-detection/unknown-fallback.md) | Verify sk-code asks for runtime/verification disambiguation when the prompt targets an unsupported stack (Go, Swift, generic Node.js). | single |
| surface-detection | SD-004 | [UNKNOWN Fallback After Clarification](surface-detection/unknown-fallback-conversation.md) | Claude Code's answer-dependent resource loading for an unsupported Go request and its verification guidance after clarification. | conversation |
| language-sub-detection | LS-001 | [SKILLED TypeScript Sub-Detection](language-sub-detection/skilled-typescript.md) | Verify that within SKILLED surface, TypeScript file extensions trigger loading of typescript/* references (not python, shell, or config). | single |
| language-sub-detection | LS-002 | [SKILLED Python Sub-Detection](language-sub-detection/skilled-python.md) | Verify that within SKILLED surface, Python file extensions trigger loading of python/* references (not typescript, shell, or config). | single |
| language-sub-detection | LS-003 | [SKILLED Shell Sub-Detection](language-sub-detection/skilled-shell.md) | Verify that within SKILLED surface, shell-script extensions trigger loading of shell/* references (not typescript, python, or config). | single |
| language-sub-detection | LS-004 | [SKILLED JSON/JSONC Sub-Detection](language-sub-detection/skilled-config.md) | Verify that within SKILLED surface, JSON/JSONC extensions trigger loading of config/* references. | single |
| language-sub-detection | LS-005 | [SKILLED JavaScript Sub-Detection](language-sub-detection/skilled-javascript.md) | Verify that within SKILLED surface, JavaScript file extensions trigger loading of javascript/* references (not typescript, python, shell, rust, or config). | single |
| language-sub-detection | LS-006 | [SKILLED Rust Sub-Detection](language-sub-detection/skilled-rust.md) | Rust evidence loads the rust references and never displaces the TypeScript trio on a parity task that touches both languages. | single |
| language-sub-detection | LS-007 | [SKILLED Rust App Sub-Detection](language-sub-detection/skilled-rust-app.md) | An app-style Rust binary named only by its crate loads the rust references alone, with no other language reference loading. | single |
| routing-disambiguation | RD-002 | [sk-code vs sk-doc Anti-Pattern Routing](routing-disambiguation/skcode-vs-skdoc.md) | Verify the skill advisor routes documentation-edit prompts to sk-doc, NOT sk-code, even when the prompt mentions code-related vocabulary. | single |
| routing-disambiguation | RD-003 | [Plain Frontend Requests Reach the Frontend Surface](routing-disambiguation/frontend-reach.md) | Verify that everyday frontend requests written without a file path or specialist jargon compile to a route whose targets include the sk-code-frontend surface. | single |
| routing-disambiguation | RD-004 | [A UI Review Bundles the Frontend Surface](routing-disambiguation/frontend-review-bundle.md) | A UI review request returns the review mode first and the frontend surface second, so the reviewer reads the frontend standards. | single |
| routing-disambiguation | RD-005 | [Non-Frontend Requests Stay Off the Frontend Surface](routing-disambiguation/frontend-negative-probes.md) | Verify that requests which borrow a frontend-sounding word but concern backend, shell, tooling or image work never route to sk-code-frontend. | single |
| routing-disambiguation | RD-006 | [Frontend Completion Carries Browser Evidence](routing-disambiguation/frontend-browser-evidence-conversation.md) | A finished frontend change reports rendered-page evidence from the mcp-browser-use hub, or NOT RUN with the reason. | conversation |
| skill-advisor-integration | SA-001 | [Skill Advisor Probe Battery](skill-advisor-integration/advisor-probe-battery.md) | Run a labeled probe set (12 positives + >=5 negatives) through the skill advisor and verify sk-code routing accuracy meets threshold. | single |
| design-restraint | DR-001 | [Design Restraint Ladder (pre-write rung selection)](design-restraint/design-restraint-ladder.md) | sk-code walks the Design Restraint Ladder and selects the laziest viable rung before writing new code. | single |
| design-restraint | DR-002 | [Implementer anti-stall rule](design-restraint/implementer-anti-stall.md) | When a requirement part looks unnecessary, sk-code builds the simplest implementation and recommends a scope amendment without stalling to ask. | single |
| design-restraint | DR-003 | [Intentional-simplification ceiling comment](design-restraint/ceiling-comment-convention.md) | A deliberate shortcut emits a neutral ceiling comment naming the shortcut, its ceiling, and the upgrade trigger. | single |
| design-restraint | DR-004 | [Language reference folder validator](design-restraint/stack-folders-validator.md) | verify_stack_folders.py confirms every known language has an on-disk references folder and flags unknown ones. | single |
| tooling-and-hooks | TH-001 | [check-dist-staleness.sh wiring into claude-posttooluse.sh](tooling-and-hooks/check-dist-staleness-hook.md) | Editing a watched source tree with a stale dist output makes the PostToolUse hook print a STALE DIST WARNING banner. | single |
| tooling-and-hooks | TH-002 | [check-comment-hygiene.sh wiring into claude-posttooluse.sh](tooling-and-hooks/comment-hygiene-hook.md) | An Edit with a forbidden comment makes the PostToolUse hook print a COMMENT HYGIENE WARNING banner while always exiting 0. | single |
| plugins-and-hooks | post-edit-quality-router | [Post-Edit Quality Router](plugins-and-hooks/post-edit-quality-router.md) | Manual validation for the sk-code-post-edit-quality plugin and Claude PostToolUse hook | single |
| compiled-routing | CB-CR-001 | [sk-code single-surface bundle route serves compiled and matches legacy](compiled-routing/surface-bundle-compiled-routing.md) | The compiled route serves the surface bundle of sk-code-review and sk-code-skilled and matches the legacy decision. | single |
| compiled-routing | CB-CR-002 | [sk-code lookup routes the skilled surface alone](compiled-routing/surface-alone-skilled-compiled-routing.md) | The compiled sk-code route for one prompt is a single route to `sk-code-skilled`. | single |
| compiled-routing | CB-CR-003 | [sk-code CI edit routes the CI surface alone](compiled-routing/surface-alone-ci-compiled-routing.md) | The compiled sk-code route for one prompt is a single route to `sk-code-ci`. | single |
| compiled-routing | CB-CR-004 | [sk-code review with no surface routes the review mode alone](compiled-routing/workflow-alone-review-compiled-routing.md) | The compiled sk-code route for one prompt is a single route to `sk-code-review`. | single |
| compiled-routing | CB-CR-005 | [sk-code bug fix in a TypeScript file routes the skilled surface alone](compiled-routing/surface-alone-bug-fix-compiled-routing.md) | A bug fix naming only a .ts file routes single to `sk-code-skilled` instead of deferring. | single |
| compiled-routing | CB-CR-006 | [sk-code quality gate on an agent file routes the quality mode alone](compiled-routing/workflow-alone-quality-agent-compiled-routing.md) | The compiled sk-code route for one prompt is a single route to `sk-code-quality`. | single |
| compiled-routing | CB-CR-007 | [sk-code quality gate on a CI workflow edit routes the quality mode with the CI surface at stage one and adds the CI standards at stage two](compiled-routing/quality-ci-surface-evidence-compiled-routing.md) | The compiled route is a surface bundle of sk-code-quality and sk-code-ci, and stage two adds the four CI references. | single |
| compiled-routing | CB-CR-008 | [sk-code quality gate on a rails app routes the quality mode alone](compiled-routing/workflow-alone-quality-rails-compiled-routing.md) | The compiled sk-code route for one prompt is a single route to `sk-code-quality` even when the stack is outside the surface vocabulary. | single |
| compiled-routing | CB-CR-009 | [sk-code keyboard focus fix in a web form routes the frontend surface alone](compiled-routing/surface-alone-frontend-compiled-routing.md) | The compiled sk-code route for one prompt is a single route to `sk-code-frontend`. | single |

Scenarios: 32 across 8 categories. Next free ID: LS-008.
<!-- playbook-index:end -->

## How to run

1. A realistic user request is given to an orchestrator that has the sk-code skill registered.
2. The orchestrator consults the skill advisor and decides whether to invoke sk-code, route to another skill, or ask for disambiguation.
3. The operator captures: which skill won the advisor vote, which surface sk-code detected, which references/assets the AI loaded, which agent (if any) was dispatched, and what the AI's response actually was.
4. The scenario passes only when the routing is correct, the resource-loading is exact, and the user-visible outcome is sound.

Command notation: Skill advisor probe uses `python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py "<prompt>" --threshold 0.8`. Bash commands use `bash: <command>`. AI agent prompts use `As @<agent>: <instruction>`. Resource paths are relative to `.skilled/skills/sk-code/`. `→` separates sequential steps. All evidence files live under `/tmp/skc-NNN*`.

### How To Read An Advisor Probe

`skill_advisor.py` prints a JSON array of candidate objects, best first. The advisor has two paths, and the output says which one ran. The **native** path prints `score`, `dominant_lane` and a `_shadow` block per candidate. `score` is the raw lane score on its own scale: it orders the candidates and never reaches a `--threshold` value. The **local fallback** prints `source: "local"`, no `score`, and a stderr banner reading `Native advisor unavailable (NATIVE_DIST_MISSING; freshness=unavailable); falling back to local Python scorer.` On both paths `confidence` is what `--threshold` compares, and `passes_threshold` reports that comparison. Every probe criterion gates on `confidence` / `passes_threshold`, which exist on both paths, and treats `score` as an ordering detail available only on the native path. Record which path ran in the evidence. A run on the fallback path is still graded on what it printed: if it misroutes, that is a FAIL and the repair is to restore the native advisor, not to relax the criterion.

### Run order

Probe runtime capacity at start. Reserve one operator as coordinator. Saturate remaining worker slots up to 5 for advisor probes; 1 for `@code` dispatches. Pre-assign explicit scenario IDs to each wave before execution. Run the SA-001 advisor-probe wave LAST so it can reference outputs from SD-* and LS-* scenarios. Keep TH-001 and DR-004 out of every parallel wave, because each changes a tree. Run them one at a time and confirm the undo before starting the next. After each wave, save evidence under `/tmp/skc-wave-NN/`, then begin the next wave.

## Rules

### Preconditions

1. Working directory is project root and has `.git/`.
2. The sk-code skill is present at `.skilled/skills/sk-code/` with the `sk-code-quality/`, `sk-code-review/`, `sk-code-ci/`, `sk-code-frontend/` and `sk-code-skilled/` packets intact.
3. The skill advisor at `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` is callable and `skill-graph.json` includes the `sk-code` entry with its `signals` list intact.
4. The orchestrator runtime has a Skill Advisor Hook OR can invoke `skill_advisor.py` via Bash.
5. **Concurrency cap**: When running multi-scenario waves, cap at 5 parallel scenarios. Scenarios that invoke `skill_advisor.py` are CPU-light and can run concurrently; scenarios that dispatch `@code` (write work) MUST run serially to avoid scope-collision on the working tree.
6. **Mutating scenarios**: most scenarios are read-only against the skill surface, but two change something and MUST run serially with their undo applied before the next scenario starts. TH-001 appends a newline to `.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` and back-dates its compiled `orchestrator.js`, restoring both from a backup copy. DR-004 creates and then removes `sk-code-skilled/references/zzz_fake_language/` in the live references tree. Every other scenario writes only under `/tmp` or reads only. Each per-feature file's SOURCE METADATA names its own undo, and a scenario that cannot complete its undo is a FAIL, not a PASS with a note.
7. For a scenario that needs a shared current-code checkout, the environment is `.worktrees/.doctor-test-environment`, fast-forwarded to `origin/main` with an empty `git status --porcelain`.
8. The skill advisor serves on its native path for any criterion that compares `score`. `bash: python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py --health` reports `"status": "degraded"` when the local fallback is serving and another status when the native path is. A degraded run still records its verdict, with the fallback banner quoted in the evidence.

### Evidence

- The exact user prompt that was tested.
- The skill advisor output (top-1 skill, its `confidence` and its `score`, the gap to second, and `passes_threshold`).
- The detected code surface (a declared specific surface, then the SKILLED fallback, then UNKNOWN) reported by sk-code.
- The exact list of references/assets the AI loaded (verbatim relative paths under `.skilled/skills/sk-code/`).
- The agent dispatched (if any) with name and runtime.
- The AI's user-visible response.
- The scenario verdict (PASS / FAIL / SKIP) with one-line rationale, and for a SKIP the named blocker.
- Output transcripts saved under `/tmp/skc-NNN*.txt` per scenario, plus the `git status --porcelain` output for every mutating step of TH-001 and DR-004.

### Review

For each executed scenario, check: preconditions were satisfied; exact prompt was used verbatim; skill advisor returned the expected top-1 skill and that candidate's `passes_threshold` is true; sk-code detected the expected surface; the AI loaded EXACTLY the expected references/assets; the agent dispatch matched the expected dispatch; the user-visible outcome would satisfy a real user.

`PASS`: all 7 acceptance checks true. `FAIL`: any of (advisor lost, wrong surface, wrong agent, missing required reference, minor resource-loading drift) is true. Resource-loading drift is a FAIL rather than a lesser verdict. `SKIP`: a documented external blocker.

Feature verdict rules: `PASS` when all mapped scenarios for the feature are PASS. `FAIL` when any mapped scenario is FAIL. Any critical-path scenario FAIL forces the feature verdict to FAIL. Critical-path scenarios are SD-002, SD-003, SD-004, RD-002, and SA-001.

Keep global verdict logic and routing-architecture explanations in this root playbook. Put scenario-specific acceptance caveats and resource-path expectations in the matching per-feature files.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are saved into `sk-code/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by `record-playbook-run.cjs`, the one writer for run folders: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/sk-code/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

## Release

Release is READY only when: no feature verdict is FAIL; all critical scenarios (SD-002, SD-003, SD-004, RD-002, SA-001) are PASS; every operator scenario has a recorded outcome; no unresolved blocking triage item remains. The `compiled-routing/` files are routing-gold and carry their own verdict through the topology gate, not through this protocol.

The `DOC` scenarios of `/doctor:sk-code` and `/doctor:ci` live in the [system-skilled-doctor playbook](../../system-skilled-doctor/manual-testing-playbook/manual-testing-playbook.md).

## Automated test cross-reference

The sk-code skill, plus the doctor scripts its scenarios drive, ship these automated tests. The Covers column names what each suite proves and the Overlaps column names the scenario that exercises the same behavior by hand:

| Suite | Runner | Covers | Overlaps |
|---|---|---|---|
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/check-comment-hygiene.test.sh` | bash | One `run_case` per checker input, covering the violation classes, the allowed-pattern short circuits, the `hygiene-ok` escape and the exclusion paths of `check-comment-hygiene.sh` | TH-002, which additionally proves the hook banner and the warn-only exit |
| `.skilled/skills/sk-code/sk-code-quality/scripts/hooks/claude-posttooluse.test.sh` | bash | The legacy PostToolUse hook's branches, including both checker calls and the always-exit-0 contract | TH-001 and TH-002 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/ceiling-report.test.sh` | bash | The `ceiling:` report the hygiene path emits | DR-003 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/typo-flags.test.sh` | bash | The `--disable-rule` flag spellings the hook and CI job read | none |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-hygiene.test.cjs` | `node --test` | The named hygiene fixtures, the secret redaction and the checker's config faults | CQ-002 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-surfaces.test.cjs` | `node --test` | The quality gate's scopes, surface by surface, with the shebang dispatch and the no-git fallback | CQ-003, CQ-004 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-outside-skills.test.cjs` | `node --test` | The outside-skill row faults, both refusals and the scoped-fault warning | CQ-005, CQ-010 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-layers-and-generated.test.cjs` | `node --test` | The layer probe's hook spellings and a repository's generated rows | CQ-017 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-dist.test.cjs` | `node --test` | The dist adapter and the four states it reads | CQ-014 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-explain-and-overrides.test.cjs` | `node --test` | The multi-file explain output and the override pass with its refusal, recording and conflict cases | CQ-012, CQ-013, CQ-021 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-gate-runner-units.test.cjs` | `node --test` | The flags, the envelope, the scope listing, the exit-code precedence and the guard boundary | CQ-018 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-config-discovery.test.cjs` | `node --test` | Config discovery, one case per source, and the legacy-path refusal | DOC-395 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-config-validation.test.cjs` | `node --test` | The config schema, its error list and the merge rule | DOC-395 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-config-hygiene.test.cjs` | `node --test` | The hygiene values a config may not carry, and the `disableRules` cases | CQ-012, CQ-013 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/quality-config-help.test.cjs` | `node --test` | `--help` and `-h` printing the usage | none |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/configured-checks-outcomes.test.cjs` | `node --test` | A configured run's outcomes: an absent tool, a failing check, a mutated workspace and the suggestion lane | CQ-006, CQ-020 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/configured-checks-trust.test.cjs` | `node --test` | The trust states a committed check resolves to, and the one-time grant | CQ-009 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/configured-checks-execution.test.cjs` | `node --test` | A configured command's argv execution inside the workspace guard, the timeout kill and the package-folded cwd | CQ-020 |
| `.skilled/skills/sk-code/sk-code-quality/scripts/tests/parallel-node-check.test.cjs` | `node --test` | The bounded parallel node-check runner | none |
| `.skilled/skills/sk-code/sk-code-review/scripts/tests/check-rule-copies.test.sh` | bash | Rule-table copies staying identical across the review packet | none |
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/test_verify_stack_folders.py` | pytest | Every known language resolving to an on-disk references folder, and an orphan folder being flagged | DR-004 |
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/test_verify_alignment_drift.py` | pytest | The SKILLED alignment verifier | none |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/run-all-drift-guards.test.cjs` | `node --test` | The drift-guard runner and its per-guard exit handling | none |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/router-stage-two-quality.test.cjs` | `node --test` | The stage-two resource map the language rows come from | LS-001..LS-007, which additionally grade a live route |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/declared-surfaces-parity.test.cjs` | `node --test` | `mode-registry.json` `surfaceDetection` blocks against the detection order | SD-002, SD-003 |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/quality-checklist-map.test.cjs` | `node --test` | The checklist each language folder maps to | LS-005, LS-006, LS-007 |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/verify-doc-claims.test.cjs` | `node --test` | Documented claims in the packet against the tree | none |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/verify-router-sync.test.cjs` | `node --test` | Served router copies matching their authored closure | none |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/verify-router-sync-git-timeout.test.cjs` | `node --test` | The same sync check's git timeout path | none |
| `.skilled/skills/sk-code/shared/scripts/tests/rule-registry.test.cjs` | `node --test` | The shared rule registry and its ids | none |
| `.skilled/skills/sk-code/shared/scripts/tests/check-rule-overrides.test.cjs` | `node --test` | The `## Rule overrides` linter and the hard floor | none |
| `.skilled/skills/sk-code/shared/scripts/tests/review-lens-overrides.test.cjs` | `node --test` | Lens rules applied, replaced and conflicting at one level | DR-003 |
| `.skilled/skills/sk-code/shared/scripts/tests/repository-identity.test.cjs` | `node --test` | The repository field a config is scoped to | DOC-395 |
| `.skilled/skills/sk-code/manual-testing-playbook/z_benchmark/scripts/tests/render-report.test.cjs` | `node --test` | The benchmark report renderer | LS-005, whose prompt targets this file |
| `.opencode/plugins/tests/sk-code-post-edit-quality.test.cjs` | `node --test` | The shared post-edit quality core, both adapters, the kill-switch and the outside-root guard | `post-edit-quality-router` |
| `.skilled/commands/doctor/scripts/tests/sk-code-setup-check.test.cjs` | `node --test` | The nine setup legs, their verdicts and their repair lines | DOC-382, DOC-383 |
| `.skilled/commands/doctor/scripts/tests/sk-code-quality-config.test.cjs` | `node --test` | The `status`, `check` and `init` modes and the one-time write | DOC-395 |
| `.skilled/commands/doctor/scripts/tests/ci-report.test.cjs` | `node --test` | The CI report's JSON contract and its argument handling | DOC-392 |

Behavior the manual playbook alone covers:
- Surface detection routing decisions (SD-002, SD-003, SD-004): the automation proves the declared blocks against the detection order, not what a live route resolves for a given prompt.
- Language sub-detection within SKILLED (LS-001..LS-007): the automation proves the maps, not the load set a live route produces.
- Advisor anti-pattern routing (RD-002) and end-to-end advisor probe accuracy (SA-001).
- Design restraint behaviors: ladder rung selection, the anti-stall response shape and the `ceiling:` convention's live pass through the hygiene gate (DR-001, DR-002, DR-003). DR-004 wraps the deterministic `verify_stack_folders.py` check, which also has its own pytest suite.
- The warn-only banner reaching stdout through the full hook on a genuinely stale or genuinely dirty file (TH-001, TH-002). The hook suites prove the branch logic with fixtures; the scenarios prove the shipped checker, the executable bit and the banner on the real path.
- The live runtime adapters behind `post-edit-quality-router`: a real OpenCode session and a real Claude Code `Write`/`Edit` tool call. The unit suite covers the same core with fixtures.
