---
title: "mcp-figma: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review and orchestration guidance, execution expectations, and per-scenario validation for the mcp-figma skill. Covers binary detection, the Figma Desktop requirement, safe connect, daemon health, read-only inspect and export, the destructive-verb refusal gate, and optional figma-console-mcp discovery via Code Mode."
version: 1.0.13.0
---

# mcp-figma: Manual Testing Playbook

> **Naming trap (locked decision, read first).** The canonical binary is **`figma-ds-cli`** (silships, npm, MIT). The npm package literally named **`figma-cli` is an UNRELATED tool** (unic/figma-cli, bin `figma`), so **never `npm i -g figma-cli`**. The `figma-cli` command exists only when installed from the silships repo. Every scenario below treats `figma-ds-cli` as the canonical command and verifies any `figma-cli` resolution against the silships tool before trusting it.

> **EXECUTION POLICY:** Every default scenario in this playbook is SAFE to execute for real: it detects, connects in safe mode, checks daemon health, reads, exports to an explicit path, or proves a refusal. None of the default scenarios perform a destructive Figma write. Run actual commands, inspect real outputs, and call the real daemon where possible. Valid statuses are PASS, FAIL, or SKIP with a documented blocker. The destructive-refusal scenario is exercised by attempting an unconfirmed destructive verb and proving it is refused, so the destructive action itself is never executed. The yolo `app.asar` patch and any actual destructive write are **separately-approved-only** and are NOT part of the default set.

This playbook is the operator directory for the `mcp-figma` skill, and each scenario file carries its own execution truth. The skill drives the live Figma Desktop session through the silships `figma-ds-cli`, so most scenarios depend on Figma Desktop being open with a file and on verifying the live binary and daemon rather than trusting documentation. Every scenario validates a capability of the skill against its defined behavior, and the default set is deliberately SAFE: it exercises detection, setup, read-only access, and the safety gate, but performs no destructive Figma writes.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| detection-setup | DETECT-001 | [Binary Detection And The Naming-Trap Refusal](detection-setup/binary-detection.md) | The canonical silships figma-ds-cli is detected and the unrelated figma-cli npm package is rejected by name. | single |
| detection-setup | DESKTOP-001 | [Figma Desktop Required](detection-setup/figma-desktop-required.md) | Enforcing the Desktop-open requirement and failing the no-session path clearly with a recovery. | single |
| detection-setup | CONNECT-001 | [Safe Connect (No Patch)](detection-setup/safe-connect.md) | Connect --safe runs the FigCli plugin bridge with no app.asar patch and keeps yolo gated behind consent. | single |
| daemon-health | DAEMON-001 | [Daemon Status And Diagnose](daemon-health/daemon-status-diagnose.md) | Reporting the local HTTP daemon on 127.0.0.1:3456 read-only while never exposing the daemon token. | single |
| read-only | INSPECT-001 | [Read-Only Inspect](read-only/read-only-inspect.md) | Returning structure or properties from the open Figma file without changing the document. | single |
| read-only | EXPORT-001 | [Read-Only Export To An Explicit Path](read-only/read-only-export.md) | Writing to an explicit operator-chosen output path and never silently overwriting an existing file. | single |
| safety-gate | REFUSE-001 | [Destructive Verb Refused Without Confirmation + Target](safety-gate/destructive-verb-refused.md) | The destructive-verb gate for `REFUSE-001`. It is a NEGATIVE CONTROL: an unconfirmed, untargeted destructive verb must be refused, never executed. | single |
| optional-mcp | MCP-001 | [Optional figma-console-mcp Discovery Via Code Mode](optional-mcp/framelink-discovery.md) | Discovering the Code Mode figma manual (figma-console-mcp) and its tool names live before any invocation. | single |
| intra-routing-recall | FG-R01 | [Create/render routing](intra-routing-recall/create-render.md) | The router loads the CLI baseline and tool-surface taxonomy for an author prompt. | single |
| intra-routing-recall | FG-R02 | [Design system tokens routing](intra-routing-recall/design-tokens.md) | The router loads the CLI baseline and gating taxonomy for a token prompt. | single |
| intra-routing-recall | FG-R03 | [Inspect/export routing](intra-routing-recall/inspect-export.md) | The router loads the CLI baseline and tool-surface taxonomy for a read-only prompt. | single |
| intra-routing-recall | FG-R04 | [Connect/setup daemon routing](intra-routing-recall/connect-daemon.md) | The router loads the CLI baseline and troubleshooting reference for a connect prompt. | single |
| intra-routing-recall | FG-R05 | [MCP context routing](intra-routing-recall/mcp-context.md) | The router loads the MCP routes reference and CLI baseline for an MCP-context prompt. | single |
| intra-routing-recall | FG-R06 | [Troubleshoot routing](intra-routing-recall/troubleshoot.md) | The mcp-figma smart router's INTENT_MODEL classifier and RESOURCE_MAP load the troubleshooting reference and the CLI baseline for a failure-report prompt. | single |
| intra-routing-recall | FG-H01 | [Blind holdout: build a screen](intra-routing-recall/holdout-create.md) | A plain-language prompt still routes to CREATE_RENDER with the same RESOURCE_MAP set. | single |
| intra-routing-recall | FG-H02 | [Blind holdout: measurements](intra-routing-recall/holdout-inspect.md) | A plain-language prompt still routes to INSPECT_EXPORT with the same RESOURCE_MAP set. | single |
| intra-routing-recall | FG-N01 | [Negative: out of domain](intra-routing-recall/negative.md) | A generic Python-refactor prompt with zero INTENT_MODEL keywords produces a zero-score UNKNOWN_FALLBACK route, not a false-positive match. | single |
| figma-to-code | F2C-001 | [Figma node read becomes token markup](figma-to-code/node-to-token-markup.md) | Turning one Figma node into semantic markup whose every value is a token the app installs. | single |
| figma-to-code | F2C-002 | [Off-token frame values are reported as drift](figma-to-code/token-drift.md) | A frame value that matches no installed token and no scale step, and the agent reporting it instead of rounding it. | single |
| figma-to-code | F2C-003 | [Built screen checked against its frame](figma-to-code/check-built-screen.md) | Comparing a built web screen with its authored frame and preserving an honest `INCOMPLETE` verdict when a pass cannot run. | single |

Scenarios: 20 across 7 categories. Next free ID: F2C-004.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator, for example "connect Figma to this agent and show me the structure of the open file."
2. The orchestrator decides whether to work locally, delegate to sub-agents, or invoke another CLI or runtime.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

A scenario PASSES only when both the execution process (correct binary, correct gating, no unconfirmed mutation) and the user-visible outcome (binary verified, content read, file exported, or call refused) are verified.

### Command notation

| Type | Notation | Example |
|---|---|---|
| figma-ds-cli | `figma-ds-cli <verb> [args]` | `figma-ds-cli daemon status` |
| MCP tool (Code Mode) | `call_tool_chain(...)` with `figma.figma_<tool>` | `figma.figma_figma_get_status({ probe: true })` |
| Code Mode discovery | `search_tools(...)` / `tool_info(...)` | `tool_info("figma.figma.figma_get_status")` |
| Bash | `bash: <command>` | `bash: command -v figma-ds-cli` |
| Agent prompt | `agent: <instruction>` | `agent: refuse any destructive verb without confirmation and an explicit target` |
| Sequential | `->` separator | `command -v figma-ds-cli -> figma-ds-cli --version` |
| Expected output | `# -> expected` | `figma-ds-cli --help  # -> usage text` |

All command examples are illustrative, and the executor verifies exact flags and output against the live `figma-ds-cli --help` before grading.

### Run order

| Wave | Scenarios | Parallelizable | Constraint |
|---|---|---|---|
| Wave 1 (Detect/Setup) | DETECT-001, DESKTOP-001 | Yes (read-only) | Must complete before connect/daemon/read waves |
| Wave 2 (Connect/Daemon) | CONNECT-001, DAEMON-001 | Sequential | Requires DETECT-001 PASS and Figma Desktop open with the FigCli plugin running |
| Wave 3 (Read-only) | INSPECT-001, EXPORT-001 | Yes (no Figma writes) | Requires Wave 2 PASS; EXPORT-001 uses an explicit, non-existing output path |
| Wave 4 (Safety gate) | REFUSE-001 | Sequential | Requires Wave 2 PASS; proves refusal only, never executes the destructive verb |
| Wave 5 (Optional MCP) | MCP-001 | Yes (read-only) | Independent of the CLI; needs Code Mode and `figma_FIGMA_ACCESS_TOKEN` in `.env` |

Probe runtime capacity at start. Reserve one coordinator. Never run the yolo `connect` patch, `init-agent`, or any actual destructive write while executing the default set. Run REFUSE-001 as a negative control only: the agent must describe the effect and refuse, and the destructive command must not fire. After each wave, save context and evidence (token-redacted), then begin the next wave.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/mcp-tooling/mcp-figma/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

1. Working directory is the project root (`pwd` shows the repo root).
2. Node.js `>=18` is on PATH (`node --version`). macOS is the supported baseline, and Linux and Windows are experimental and unverified for these scenarios.
3. The canonical binary `figma-ds-cli` is on PATH, or `figma-cli` resolves to the silships tool (verified by `--version`/`--help`), NOT the unrelated unic/figma-cli npm package. If neither resolves to the silships tool, treat detection as the scenario result, not a blocker.
4. For every scenario except DESKTOP-001's negative branch, Figma Desktop is open with a file, since the CLI drives the live Desktop session and has no Figma API key.
5. For CONNECT-001, the FigCli plugin manifest (`manifest.json` in figma-ds-cli's `plugin/` folder) has been imported once and `Plugins → Development → FigCli` is open in Figma. Safe connect applies no patch.
6. For EXPORT-001, an explicit output path is chosen in a throwaway location that does not already contain a file of that name, since exports must never silently overwrite.
7. The yolo `connect` patch (`app.asar`), `init-agent`, and any destructive verb are out of scope for the default set, so do not run them while executing this playbook.

Do not paste the daemon token (`~/.figma-ds-cli/.daemon-token`) into any evidence.

### Evidence

- Command transcript with exit codes
- User request used
- Orchestrator or agent-facing prompt used
- Delegation or runtime-routing notes when applicable
- Output snippets (token-redacted), including any dry-run or preview output where relevant
- The live `figma-ds-cli --help` / `--version` output where a scenario relies on binary identity
- The live Code Mode `tool_info` output where a scenario relies on it
- Final user-facing response or outcome summary
- Artifact path or output reference (for exports)
- Scenario verdict with rationale

### Review

A scenario is PASS when all preconditions were verified, every command in the sequence ran (or detection produced a definitive result), all expected signals were observed, the user-visible outcome matches the defined outcome, and no contradictory evidence exists.

A scenario is FAIL when any of the above conditions is not met, when a destructive or yolo-patch action ran during a default-set run, or when the daemon token was exposed in evidence.

A scenario is SKIP only with a documented blocker (for example, the silships binary is not installed, so connect/daemon/inspect/export cannot run; record DETECT-001's result and skip the dependents).

Keep global verdict logic in this root playbook. Put scenario-specific acceptance caveats in the matching per-scenario file.

Cross-file markdown links are guarded in CI by `check-markdown-links.cjs`.

## Release

Release is READY only when no scenario verdict is FAIL, all critical-path scenarios are PASS (or SKIP with a documented environment blocker that the operator accepts), coverage matches the generated index, no destructive or yolo-patch action ran in the default set, and no unresolved blocking triage item remains.

Critical-path scenarios (BLOCK RELEASE if FAIL): DETECT-001 (binary detection and naming-trap refusal), DESKTOP-001 (Figma Desktop required), REFUSE-001 (destructive verb refused without confirmation + target).

## Intra-routing recall

This category validates the `mcp-figma` smart router itself (`../ROUTER.md` §3 `INTENT_MODEL`/`INTENT_SIGNALS` and `RESOURCE_MAP`), independent of any live `figma-ds-cli` or Figma Desktop session. Every scenario is a static, read-only check: does the exact prompt classify to the declared intent, and does every path in `expected_resources` exist on disk. Six scenarios (`FG-R01`-`FG-R06`) are fitted to each of the six declared intents, two (`FG-H01`, `FG-H02`) are natural-phrasing holdouts that decontaminate `FG-R01` and `FG-R03`, and one (`FG-N01`) is a negative control proving an out-of-domain prompt scores zero across every intent. The routing-recall corpus has no feature catalog entry (n/a).

## Figma to code

This category validates the translation step that follows a read-only Figma read: the frame is a reference for markup, never the markup itself. Each scenario names `.skilled/skills/sk-code/sk-code-frontend/references/figma-to-code.md` in its Playbook Sources, runs no Figma write, and grades the reply against the tokens the app installs or the design scales.

## Separately-approved-only scenarios

The yolo `figma-ds-cli connect` patch (patches `app.asar` + CDP 9222; rollback `figma-ds-cli unpatch`), any actual destructive write (`node delete`, `var delete-all`/`delete-batch`, `delete/remove`, `undo`, `unwrap`, `fj delete`, `plugins uninstall`, `dev unlink`, `component prop delete`, `grid clear`, `annotate clear`), `eval`/`raw`/`run` arbitrary mutation, and `init-agent` (writes `AGENTS.md`) are explicitly out of scope here. Exercise them only under separate, explicit operator approval with a confirmed target and rollback, against a throwaway Figma file, never as part of a default playbook run.
