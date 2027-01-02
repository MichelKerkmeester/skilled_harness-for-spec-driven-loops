# Alignment report: HEAD

Report-only run: every check ran in its read-only form, and this command writes only into its run folder.

## Scope

- Kind: branch, file set first-parent
- Target: `HEAD`, base `origin/main`
- Commits: `6ffb454a4a9d930054411f0d8b33406123fe0ce0` to `e490f18ad8c3c7630b8ac6b8b3d57916fb5fede0`, 4 first-parent commits
- Files: 163, of which 25 uncommitted or untracked
- Owners: 29
- Findings: 13 (P0 0, P1 2, P2 11), 7 literal, 0 inferred, 4 outside the scope; 1 more overturned by the critic and not counted
- Open findings: 13 (0 handed off, 0 rebutted)
- Lanes: A, B, C, D
- Fix plan: [fix-plan.md](fix-plan.md)

## Surfaces

| Surface | Title | Fired | Files | Checks |
|---|---|---|---|---|
| S1 | Code aligns with sk-code | yes | 8 | 3 |
| S2 | Skill docs match sk-create-skill | yes | 39 | 7 |
| S3 | Feature catalog entries | yes | 47 | 1 |
| S4 | Playbooks match sk-create-manual-testing-playbook | yes | 47 | 2 |
| S5 | READMEs match sk-create-readme, root included | yes | 69 | 3 |
| S6 | Changelogs updated or created | yes | 64 | 1 |
| S7 | Skill routing is right | yes | 23 | 6 |
| S8 | Skill integrated in system-skilled-advisor | yes | 23 | 1 |
| S9 | Commands aligned | yes | 13 | 3 |
| S10 | Agents aligned | yes | 18 | 1 |
| S11 | Runtime mirrors | yes | 47 | 9 |
| S12 | AGENTS.md and repo rules | no | 0 | 1 |
| S13 | Env docs list every operator-settable variable | yes | 8 | 1 |
| S14 | Spec packets validate (changed-packet-validation replay) | yes | 17 | 1 |
| S15 | CI parity | yes | 0 | 25 |
| S16 | Overlay folder matches its manifest and README contract | no | 0 | 2 |
| S17 | Rust crates pass their cargo gates | no | 0 | 3 |
| S18 | Spec-tree files no validator reads | yes | 48 | lens only |

## Battery

pass 118, fail 1, cannot run 0, not applicable 1

Grading: P0 when a CI step in a workflow that fires for the scope runs the same command; P1 for a skill package gate; P2 otherwise.

Failures are not compared against the scope's start point in this version, so a failing row may be debt that predates the scope. Re-running a check at the start point needs a second checkout, which a report-only run does not create.

| Status | Severity | CI-gated | Check | Exit | ms |
|---|---|---|---|---|---|
| pass | P2 | no | `S1-quality-gate` | 0 | 1634 |
| pass | P0 | yes | `S1-comment-hygiene` | 0 | 597 |
| pass | P0 | yes | `S1-package-check:.skilled/skills/system-spec-kit/runtime/cli` | 0 | 5123 |
| pass | P1 | no | `S2-skill-package:.skilled/skills/sk-code` | 0 | 1254 |
| pass | P1 | no | `S2-skill-package:.skilled/skills/sk-code/sk-code-review` | 0 | 285 |
| pass | P1 | no | `S2-skill-package:.skilled/skills/sk-doc/sk-create-command` | 0 | 232 |
| pass | P1 | no | `S2-skill-package:.skilled/skills/system-cli-orchestration/cli-claude-code` | 0 | 219 |
| pass | P1 | no | `S2-skill-package:.skilled/skills/system-deep-loop` | 0 | 1052 |
| pass | P1 | no | `S2-skill-package:.skilled/skills/system-deep-loop/deep-loop` | 0 | 274 |
| pass | P1 | no | `S2-skill-package:.skilled/skills/system-skilled-advisor` | 0 | 470 |
| pass | P2 | no | `S2-quick-validate:.skilled/skills/sk-code` | 0 | 55 |
| pass | P2 | no | `S2-quick-validate:.skilled/skills/sk-code/sk-code-review` | 0 | 54 |
| pass | P2 | no | `S2-quick-validate:.skilled/skills/sk-doc/sk-create-command` | 0 | 55 |
| pass | P2 | no | `S2-quick-validate:.skilled/skills/system-cli-orchestration/cli-claude-code` | 0 | 53 |
| pass | P2 | no | `S2-quick-validate:.skilled/skills/system-deep-loop` | 0 | 54 |
| pass | P2 | no | `S2-quick-validate:.skilled/skills/system-deep-loop/deep-loop` | 0 | 51 |
| pass | P2 | no | `S2-quick-validate:.skilled/skills/system-skilled-advisor` | 0 | 51 |
| pass | P0 | yes | `S2-skill-root-metadata` | 0 | 6479 |
| pass | P0 | yes | `S2-skill-derived-freshness` | 0 | 37 |
| pass | P0 | yes | `S2-leaf-manifest-freshness` | 0 | 6472 |
| pass | P2 | no | `S2-frontmatter-version:.skilled/skills/sk-code` | 0 | 99 |
| pass | P2 | no | `S2-frontmatter-version:.skilled/skills/sk-doc` | 0 | 138 |
| pass | P2 | no | `S2-frontmatter-version:.skilled/skills/system-cli-orchestration` | 0 | 142 |
| pass | P2 | no | `S2-frontmatter-version:.skilled/skills/system-deep-loop` | 0 | 116 |
| pass | P2 | no | `S2-frontmatter-version:.skilled/skills/system-skilled-advisor` | 0 | 82 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/SKILL.md` | 0 | 118 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/changelog/v3.12.24.0.md` | 0 | 79 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/references/feature-catalog/feature-catalog.md` | 0 | 74 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/references/feature-catalog/features--review-calibration.md` | 0 | 76 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/sk-code-review/README.md` | 0 | 74 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/sk-code-review/ROUTER.md` | 0 | 79 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/sk-code-review/SKILL.md` | 0 | 94 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/sk-code-review/changelog/v1.10.0.0.md` | 0 | 95 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/sk-code-review/references/quick-reference.md` | 0 | 90 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-code/sk-code-review/references/review-contract.md` | 0 | 87 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/sk-doc/sk-create-command/README.md` | 0 | 88 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-cli-orchestration/cli-claude-code/references/agent-delegation.md` | 0 | 84 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-cli-orchestration/cli-claude-code/references/claude-tools.md` | 0 | 80 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/SKILL.md` | 0 | 86 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/changelog/v2.3.31.0.md` | 0 | 97 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/README.md` | 0 | 92 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | 0 | 89 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/changelog/v1.0.10.0.md` | 0 | 81 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md` | 0 | 82 |
| fail | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md` | 1 | 81 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/verify-swap-needs-rebind.md` | 0 | 92 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/references/feature-catalog/feature-catalog.md` | 0 | 76 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/references/feature-catalog/features--commands-contract-and-routing.md` | 0 | 84 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/references/feature-catalog/features--runner-contract-and-recovery.md` | 0 | 81 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/references/feature-catalog/features--safety-guards.md` | 0 | 84 |
| pass | P2 | no | `S2-validate-document:.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | 0 | 88 |
| pass | P0 | yes | `S3-catalog-package` | 0 | 1781 |
| pass | P0 | yes | `S4-playbook-package:.skilled/skills/sk-code` | 0 | 105 |
| pass | P0 | yes | `S4-playbook-package:.skilled/skills/sk-doc` | 0 | 60 |
| pass | P0 | yes | `S4-playbook-package:.skilled/skills/system-cli-orchestration` | 0 | 76 |
| pass | P0 | yes | `S4-playbook-package:.skilled/skills/system-deep-loop` | 0 | 78 |
| pass | P0 | yes | `S4-playbook-package:.skilled/skills/system-skilled-advisor` | 0 | 106 |
| pass | P0 | yes | `S4-playbook-package:.skilled/skills/system-spec-kit` | 0 | 424 |
| pass | P2 | no | `S4-playbook-topology:.skilled/skills/sk-code` | 0 | 42 |
| pass | P2 | no | `S4-playbook-topology:.skilled/skills/sk-doc` | 0 | 41 |
| pass | P2 | no | `S4-playbook-topology:.skilled/skills/system-cli-orchestration` | 0 | 41 |
| pass | P2 | no | `S4-playbook-topology:.skilled/skills/system-deep-loop` | 0 | 41 |
| pass | P2 | no | `S5-audit-readmes` | 0 | 89484 |
| pass | P2 | no | `S5-derived-counts` | 0 | 243 |
| pass | P2 | no | `S5-readme-references` | 0 | 2522 |
| pass | P2 | no | `S6-release-coverage` | 0 | 50 |
| pass | P0 | yes | `S7-skill-graph-freshness` | 0 | 34 |
| pass | P0 | yes | `S7-parent-skill-check:.skilled/skills/sk-code` | 0 | 666 |
| pass | P0 | yes | `S7-parent-skill-check:.skilled/skills/system-deep-loop` | 0 | 456 |
| pass | P0 | yes | `S7-router-intent-signals:.skilled/skills/sk-code` | 0 | 31 |
| pass | P0 | yes | `S7-router-intent-signals:.skilled/skills/system-deep-loop` | 0 | 28 |
| pass | P2 | no | `S7-router-vocabulary-reach:.skilled/skills/sk-code` | 0 | 51462 |
| pass | P2 | no | `S7-router-vocabulary-reach:.skilled/skills/system-deep-loop` | 0 | 15289 |
| pass | P0 | yes | `S7-compiled-route-guard` | 0 | 92 |
| pass | P0 | yes | `S7-compiled-route-admission` | 0 | 198 |
| pass | P2 | no | `S8-advisor-status` | 0 | 345 |
| pass | P0 | yes | `S9-command-catalog` | 0 | 42 |
| pass | P2 | no | `S9-command-references` | 0 | 54 |
| pass | P2 | no | `S9-doctor-routes` | 0 | 400 |
| pass | P0 | yes | `S10-agent-roster` | 0 | 29 |
| pass | P0 | yes | `S11-runtime-mirrors` | 0 | 335 |
| pass | P0 | yes | `S11-codex-agents` | 0 | 41 |
| pass | P0 | yes | `S11-codex-prompts` | 0 | 38 |
| pass | P0 | yes | `S11-pi-agents` | 0 | 39 |
| pass | P0 | yes | `S11-pi-prompts` | 0 | 38 |
| pass | P0 | yes | `S11-vibe-agents` | 0 | 35 |
| pass | P0 | yes | `S11-vibe-prompts` | 0 | 40 |
| pass | P0 | yes | `S11-hook-registrations` | 0 | 34 |
| pass | P2 | no | `S11-codex-hooks-install` | 0 | 57 |
| pass | P2 | no | `S13-env-tokens` | 0 | 140 |
| pass | P0 | yes | `S14-packet-validate:specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands` | 0 | 1689 |
| pass | P0 | yes | `S14-packet-validate:specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands` | 0 | 2131 |
| pass | P0 | yes | `S14-packet-validate:specs/sk-design/improver/001-sk-design-improver/006-project-code-hubs` | 0 | 1898 |
| pass | P0 | yes | `S14-packet-validate:specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build` | 0 | 1847 |
| pass | P0 | yes | `S14-packet-validate:specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/018-verify-review-cap` | 0 | 1731 |
| not_applicable | P2 | no | `S15-workflow-shape` | - | 0 |
| pass | P2 | no | `S15-workflow-select` | 0 | 0 |
| pass | P2 | no | `S15-ci-report` | 0 | 114 |
| pass | P0 | yes | `S15-ci-contract-drift` | 0 | 50 |
| pass | P0 | yes | `S15-ci-divergence-ratchet` | 0 | 8053 |
| pass | P0 | yes | `S15-ci-routing-drift-guard` | 0 | 1358 |
| pass | P0 | yes | `S15-ci-deep-loop-admission` | 0 | 57 |
| pass | P0 | yes | `S15-ci-skill-graph-compiler` | 0 | 108 |
| pass | P0 | yes | `S15-ci-router-intent-signals` | 0 | 54 |
| pass | P0 | yes | `S15-ci-no-spec-imports` | 0 | 101 |
| pass | P0 | yes | `S15-ci-message-contract` | 0 | 2322 |
| pass | P0 | yes | `S15-ci-gate-inputs` | 0 | 747 |
| pass | P0 | yes | `S15-ci-rule-canary` | 0 | 34 |
| pass | P0 | yes | `S15-ci-prompt-card-sync` | 0 | 139 |
| pass | P0 | yes | `S15-ci-skill-doc-frontmatter` | 0 | 58 |
| pass | P0 | yes | `S15-ci-markdown-links` | 0 | 2221 |
| pass | P0 | yes | `S15-ci-dispatch-rules` | 0 | 3842 |
| pass | P0 | yes | `S15-ci-command-tree-parity` | 0 | 356 |
| pass | P0 | yes | `S15-ci-playbook-operator-contract` | 0 | 3133 |
| pass | P0 | yes | `S15-ci-catalog-fixtures` | 0 | 595 |
| pass | P0 | yes | `S15-ci-agent-mirror-sync` | 0 | 110 |
| pass | P0 | yes | `S15-ci-sk-code-drift-tests` | 0 | 2144 |
| pass | P0 | yes | `S15-ci-hooks-vitest` | 0 | 945 |
| pass | P0 | yes | `S15-ci-hook-node-tests` | 0 | 145036 |
| pass | P0 | yes | `S15-ci-plugin-suites` | 0 | 39237 |

## Checks that could not run

None.

## CI workflows this scope triggers

- `advisory-checks.yml`: push: no path filter
- `agent-mirror-sync.yml`: pull_request: paths match .claude/agents/README.txt
- `board-tests.yml`: push: paths match .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
- `bots-image.yml`: push: paths match .skilled/skills/sk-code/SKILL.md
- `changed-packet-validation.yml`: push: no path filter
- `codeql.yml`: pull_request: no path filter
- `command-tree-parity.yml`: pull_request: paths match .claude/agents/README.txt
- `comment-hygiene.yml`: pull_request: no path filter
- `deep-loop-runtime.yml`: pull_request: paths match .skilled/commands/deep/assets/compiled/deep-research.contract.markdown
- `dependabot-auto-merge.yml`: pull_request: no path filter
- `dispatch-enforcement-guard.yml`: pull_request: no path filter
- `gate-inputs.yml`: push: paths match .claude/SYNC.md
- `hook-vitest-suites.yml`: pull_request: no path filter
- `markdown-link-integrity.yml`: pull_request: paths match .claude/agents/README.txt
- `message-contract.yml`: push: no path filter
- `naming-standard-guard.yml`: pull_request: no path filter
- `opencode-plugin-tests.yml`: pull_request: paths match .claude/SYNC.md
- `opencode-v2-battery.yml`: pull_request: paths match .skilled/agents/README.txt
- `pi-entry-checks.yml`: push: paths match .pi/README.md
- `playbook-operator-contract.yml`: pull_request: no path filter
- `prompt-card-sync.yml`: pull_request: no path filter
- `routing-registry-drift.yml`: push: paths match .skilled/skills/sk-code/SKILL.md
- `rule-canary-sync.yml`: pull_request: no path filter
- `runtime-no-spec-import.yml`: push: paths match .skilled/bin/agent-mirror-crosswalk.md
- `sk-code-script-tests.yml`: pull_request: paths match .skilled/skills/sk-code/SKILL.md
- `sk-doc-script-tests-filtered.yml`: pull_request: paths match .skilled/skills/sk-doc/sk-create-command/README.md
- `sk-doc-script-tests.yml`: pull_request: no path filter
- `skill-advisor-stress.yml`: pull_request: paths match .skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts
- `skill-doc-frontmatter.yml`: pull_request: paths match .skilled/skills/sk-code/SKILL.md
- `spec-kit-check.yml`: push: paths match .claude/SYNC.md
- `trigger-index-rebuild.yml`: push: no path filter

## Findings by surface

### S2 Skill docs match sk-create-skill

- **BAT-01** P2 judgment `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md`: S2-validate-document failed for .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md (exit 1).
  - Evidence: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md` exit 1: ...): - [render_section_order] The first H2 should be "overview"; found "How to run". - [document_type_fallback] No document type rule matched .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md, so README rules were applied. Pass --type to choose the rule set.

### S5 READMEs match sk-create-readme, root included

- **C-1** P2 literal `.codex/README.md:87`: Line 87 tells the reader the mirror check ends with `[runtime-mirror-sync] PASS: 260 mirrors across 10 trees are in sync.`, but running that exact check today prints `PASS: 128 mirrors across 4 trees are in sync.` (exit 0). The script's tree list is hardcoded to four trees, so '10 trees' cannot be its output; the count dates from an older layout. The alignment commit e490f18ad8c repaired the adjac...
  - Evidence: `grep -n '260 mirrors' .codex/README.md && node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` exit 0: 87:- The mirror check ends with `[runtime-mirror-sync] PASS: 260 mirrors across 10 trees are in sync.` [runtime-mirror-sync] visibility claude 53/53 [runtime-mirror-sync] PASS: 128 mirrors across 4 trees are in sync.
- **C-2** P2 judgment `README.md:33`: Lines 33 and 316 both state 44 modes ('eight parent hubs with 44 modes' at line 33, '44 modes in all' at line 316), but the eight hub mode-registry.json files declare 45 modes today (mcp-browser-use 4, mcp-tooling 5, sk-code 5, sk-design 4, sk-doc 14, system-cli-orchestration 5, system-deep-loop 3, system-skilled-bots 5). The same derivation gives exactly 44 at commit 438f4c8d9b0, matching the REA...
  - Evidence: `grep -n '44 modes' README.md; python3 summing len(modes) over .skilled/skills/*/mode-registry.json at the worktree and at revs 78c375d5c1a and 438f4c8d9b0 via git show` exit 0: ...and prompts 316:Fourteen skills ship with Skilled, and each one loads only when a task needs it. Eight are parent hubs that hold several modes each, 44 modes in all. The other six work on their own. per-file counts: 4,5,5,4,14,5,3,5 WORKTREE files=8 TOTAL=45 78c375d5c1a TOTAL 45 438f4c8d9b0 TOTAL 44

### S6 Changelogs updated or created

- **C-3** P2 judgment `.skilled/changelog/skilled/v4.2.4.0.md:173`: The entry closes with `> Spec folder: specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation`, which deviates from the sk-create-changelog format contract (SKILL.md format item 4) in two ways. First, that path is the phase folder, while the contract says the spec-folder line 'carries the path only, and the level stays in the packet'. Second, exactly two commits wrote this ent...
  - Evidence: `grep -n 'Spec folder' .skilled/changelog/skilled/v4.2.4.0.md; for c in e490f18ad8c a30e34c0901; do git -c core.fsmonitor=false show -s --format=%B $c | grep -i '^Spec'; done; git -c core.fsmonitor=fal...` exit 0: ...aybook git log on the file: e490f18ad8c, a30e34c0901 (only these two commits touch it) SKILL.md:113: ...It carries the path only, and the level stays in the packet. Several folders fold into a `<details>` block headed `Spec folders ({N})`. v4.2.2.0.md:1339:<summary><b>Spec folders (30)</b></summary>

### S8 Skill integrated in system-skilled-advisor

- **PRB-01** P1 judgment: Probe P01 "Review the uncommitted changes in this repository for correctness and security issues before I commit them." expected sk-code/sk-code-review; top-1 was sk-git.
  - Evidence: `node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"Review the uncommitted changes in this repository for correctness and security issues before I commit them."}' --format json` exit 0: top-1 was sk-git
- **PRB-03** P1 judgment: Probe P06 "Review the files I name against the shared review contract and save the report to my spec folder." expected sk-code/sk-code-review; top-1 was system-spec-kit.
  - Evidence: `node .skilled/bin/skill-advisor.cjs advisor_recommend --json '{"prompt":"Review the files I name against the shared review contract and save the report to my spec folder."}' --format json` exit 0: top-1 was system-spec-kit

### S11 Runtime mirrors

- **D-01** P2 literal `.skilled/bin/agent-mirror-crosswalk.md:124`: Section 2.3 says `.skilled` declares `mode: subagent` for ten agents (line 124) and the .vibe row says `agent_type = "subagent"` on the ten `mode: subagent` agents (line 132). Both counts are stale: 11 of the 12 roster agents declare mode: subagent, and 11 .vibe profiles carry agent_type = "subagent" (orchestrate.toml carries none, as the doc also states). Commit 41a45eb5291 updated the other thre...
  - Evidence: `grep -l '^mode: subagent' .skilled/agents/*.md | wc -l; grep -l 'agent_type = "subagent"' .vibe/agents/*.toml | wc -l; grep -c '^agent_type' .vibe/agents/orchestrate.toml` exit 0: 11 11 0
- **D-02** P2 literal `.claude/SYNC.md:77`: Section 5 documents the agent mirror check as ending with `agent-mirror-sync: 11 agent(s) checked — all comparable mirrors in sync — OK`, but the roster now holds 12 agents (review-design joined) and the check prints 12. The same sentence adds "The agent count follows the roster", so the documented example contradicts both the command's actual output and the doc's own rule.
  - Evidence: `node .skilled/bin/check-agent-mirror-sync.cjs --all` exit 0: agent-mirror-sync: 12 agent(s) checked — all comparable mirrors in sync — OK
- **D-05** P2 literal `.pi/SYNC.md:86`: Section 5 says the agent generator prints `Wrote 0 of 11 generated agents.` and the prompt generator `Wrote 0 of 46 generated prompts.`, and section 7 (line 127) says the roster check prints `OK pi 11/11 present`. The live counts are 12 agents, 54 prompts and 12/12, and section 8 of the same file (updated by alignment commit e490f18ad8c) already says 12 and 54, so the manifest contradicts itself a...
  - Evidence: `node .skilled/skills/system-spec-kit/runtime/cli/pi/sync-agents-pi.cjs --check; node .skilled/skills/system-spec-kit/runtime/cli/pi/sync-prompts-pi.cjs --check; node .skilled/commands/doctor/scripts/a...` exit 0: [pi-agent-sync] PASS: 12 agents are in sync. [pi-prompt-sync] PASS: 54 prompts are in sync. OK pi 12/12 present STATUS=OK agent-roster-mirror: every runtime covers the canonical roster

## Findings outside the scope

A lane or the critic reported these on files that are not in scope.json, so they are not attributed to this range. "merged-in" means the file changed between the merge base and the head only through a merge the first-parent scope leaves out; "unchanged in range" means the range never touched it, which is usually a cause a lane traced from an in-scope change. "pre-existing (critic)" means the critic showed the finding predates the scope, whatever file it names. A finding here can still block CI; its severity stands.

### pre-existing (critic)

- **D-03** P2 literal `.claude/SYNC.md:89`: Section 5 documents the mirror sync write run as printing `Linked 0, removed 0, of 260 expected mirrors.`, but the script prints expectedLinks.length (sync-runtime-mirrors.cjs line 334) and the current derivation yields 128 expected mirrors; the --check run over the same buildExpectedLinks derivation reports 128. The 260 figure is stale. [S11, D]
  - Evidence: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` exit 0: [runtime-mirror-sync] PASS: 128 mirrors across 4 trees are in sync.
  - Critic override: pre-existing, lane severity P2. The stale figure predates the scope. At merge base 6ffb454a4a9 line 89 of .claude/SYNC.md already reads 'of 260 expected mirrors.' while the base-tree check prints 'PASS: 124 mirrors across 4 trees are in sync.' (head prints 128 across 4), so the line was already wrong before the range. The range's only edit to the file is the hook-registration line 83 (0 of 4 to 0 of 2 registration files, 36-hook...
- **D-06** P2 literal `.claude/agents/README.txt:13`: The roster states "no agent file here pins a model except context, markdown and Explore. All three declare `model: haiku`.", but .claude/agents/prompt-improver.md declares `model: sonnet`. The crosswalk (section 2.5) and .skilled/agents/README.txt both document four pins (context, markdown and Explore at haiku, plus prompt-improver at sonnet), so this README misstates the model-pin surface of its ... [S11, D]
  - Evidence: `grep -H "^model:" .claude/agents/*.md` exit 0: .claude/agents/context.md:model: haiku .claude/agents/Explore.md:model: haiku .claude/agents/markdown.md:model: haiku .claude/agents/prompt-improver.md:model: sonnet
  - Critic override: pre-existing, lane severity P2. Predates the scope. At merge base .claude/agents/README.txt lines 13-14 carry the identical misstatement and .claude/agents/prompt-improver.md line 5 already declares model: sonnet. The range diff for the README is the single hunk @@ -30,3 +30,4 @@ adding only the review-design roster line at line 33, and review-design.md pins no model, so the wrong model-pin count was not created by this change.
- **laneB-001** P2 judgment `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md:72`: Confirmed cause of the failing battery row S2-validate-document, two layers. (1) The battery ran validate_document.py WITHOUT --type. The validator's path detection (_detect_document_type_with_source in .skilled/skills/sk-doc/shared/scripts/validate_document.py) deliberately excludes a playbook ROOT index from the playbook_feature rule and has no path rule that returns 'playbook', so the file fall... [S2, B]
  - Evidence: `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md` exit 1: ...E rules were applied. Also ran: same command with --type playbook -> exit 1, 4 blocking missing_required_section errors (overview, global_preconditions, global_evidence_requirements, deterministic_command_notation); and the 59-file root-index sweep -> 54 fail / 5 pass under the no---type invocation.
  - Critic override: pre-existing, lane severity P2. Predates the scope. The range diff for manual-testing-playbook.md touches only the version frontmatter (1.0.19.0 to 1.0.20.0) and the DLM-029 scenario row; line 72 ('## How to run') is unchanged context. Running the merge-base tree's own validate_document.py on the base file fails identically (INVALID, Document type: readme, Missing required section: overview), so the validator failure exists at t...

### unchanged in range

- **laneB-002** P2 literal `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/README.md:85`: The change added "sk-code" to metadataBridgedHubs in scoring-compatibility.json (commit 41a45eb5291; the file now lists ["sk-code","system-skilled-bots"]) so the deriver builds the /review:code and /review:design rows from sk-code's command-metadata.json, but the README section that defines this field (lines 80-88) still says the list holds "today `system-skilled-bots`" only. The README was touche... [S2, B]
  - Evidence: `node -e 'const s=JSON.parse(require("fs").readFileSync(".skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/scoring-compatibility.json","utf8")); console.log("metadata:",JSON.string...` exit 0: metadata: ["sk-code","system-skilled-bots"]

## Overturned by the critic

The critic refuted these or showed they repeat another finding, so they are left out of every count above. Each keeps the severity its lane gave it.

### duplicate

- **D-04** P2 literal `.codex/README.md:87`: Section 5 states the mirror check ends with `[runtime-mirror-sync] PASS: 260 mirrors across 10 trees are in sync.`, but the command prints 128 mirrors across 4 trees, and the script can never report 10 trees: buildExpectedLinks only emits the tree names claude-commands, opencode-commands, claude-hooks and codex-hooks (HOOK_CONFIGS lists only claude and codex). The documented expected output cannot... [S11, D]
  - Evidence: `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` exit 0: [runtime-mirror-sync] PASS: 128 mirrors across 4 trees are in sync.
  - Critic override: duplicate, lane severity P2. Duplicate of lane C finding C-1: both cite .codex/README.md line 87 ('PASS: 260 mirrors across 10 trees are in sync.') for the same defect with the same fix. Live check: node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check prints '[runtime-mirror-sync] PASS: 128 mirrors across 4 trees are in sync.' (exit 0); the merge-base tree prints 124 across 4 trees...

## Env tokens

0 variables read in changed code, 0 not in .env.example.

## Probes

| Probe | Expected | Top-1 | Status |
|---|---|---|---|
| P01 | sk-code/sk-code-review | sk-git | fail |
| P02 | sk-code/sk-code-review | sk-code/sk-code-review | pass |
| P03 | sk-code/sk-code-review | sk-code/sk-code-review | pass |
| P04 | sk-code/sk-code-frontend | sk-code/sk-code-review | fail |
| P05 | sk-code/sk-code-review | sk-code/sk-code-review | pass |
| P06 | sk-code/sk-code-review | system-spec-kit | fail |
| P07 | system-deep-loop/deep-loop | system-deep-loop/loop | fail |
| P08 | system-deep-loop/deep-loop | system-deep-loop/loop | fail |
| P09 | mcp-tooling/mcp-figma | mcp-tooling/mcp-figma | pass |

## Probes awaiting the critic

- P04: Check this page against the frontend accessibility and visual hierarchy references and report the design findings.; expected sk-code; actual skill sk-code
- P07: Run a bounded, verified loop on this task and stop it when two verify reviews have failed.; expected system-deep-loop; actual skill system-deep-loop
- P08: Build and run a bounded, verified loop in its spec packet for this situation.; expected system-deep-loop; actual skill system-deep-loop

## Files no lane reviewed

- `specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/description.json`
- `specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/graph-metadata.json`
- `specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/loop-state.jsonl`
- `specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/loop.md`
- `specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/board.json`
- `specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/graph-metadata.json`
- `specs/sk-design/improver/001-sk-design-improver/006-project-code-hubs/graph-metadata.json`
- `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/018-verify-review-cap/description.json`
- `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/018-verify-review-cap/graph-metadata.json`
- `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/graph-metadata.json`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/mcp-browser-use_mcp-agent-browser.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/mcp-browser-use_mcp-aside-devtools.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/mcp-tooling.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/mcp-tooling_mcp-click-up.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/mcp-tooling_mcp-figma.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/mcp-tooling_mcp-mobbin.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/mcp-tooling_mcp-notion.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/mcp-tooling_mcp-refero.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-code.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-code_sk-code-quality.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-code_sk-code-skilled.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-design_sk-design-diagram.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-doc.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-doc_sk-create-goal.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-doc_sk-create-manual-testing-playbook.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-doc_sk-create-skill.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/sk-prompt.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/system-cli-orchestration_cli-claude-code.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/system-cli-orchestration_cli-opencode.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/system-cli-orchestration_cli-pi.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/system-deep-loop.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/system-deep-loop_deep-review.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/system-skilled-bots_skilled-bot-cloud.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/system-skilled-bots_skilled-bot-creation.txt`
- `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/scratch/accepted/system-skilled-bots_skilled-bot-scheduling.txt`

