---
title: "mcp-bladebro: Manual Testing Playbook"
description: "Operator playbook for the mcp-bladebro mode: install and pin checks, the MCP and Code Mode lane, the agent-browser probe, the real-browser probe and teardown, following the 14-step macOS plan."
version: 1.1.6.0
---

# mcp-bladebro: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real, never mocked or stubbed. Operators run the actual commands, read the real output and record it. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

This playbook holds the manual validation contract for the `mcp-bladebro` mode of the `mcp-browser-use` hub. The root file is the operator directory and review guide, and each scenario file carries its own execution truth. The scenarios follow the 14-step macOS plan for Bladebro v4.8.2, from preflight to teardown.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| preflight-and-install | BB-001 | [Host preflight before install](preflight-and-install/host-preflight.md) | Bladebro being absent and Node and a Chromium-family browser being present. | single |
| preflight-and-install | BB-002 | [Pinned npm install](preflight-and-install/npm-install.md) | The global package and its native darwin package arriving without a postinstall script. | single |
| preflight-and-install | BB-003 | [Native binary digest against the release sidecar](preflight-and-install/native-binary-digest.md) | The SHA-256 of the installed binary matching the release sidecar before the binary first runs. | single |
| preflight-and-install | BB-004 | [Version and doctor health check](preflight-and-install/version-and-doctor.md) | v4.8.2, the data root and the browser being found. | single |
| mcp-lane | BB-005 | [MCP tools and a Code Mode call](mcp-lane/mcp-tools-and-code-mode.md) | The five tools over stdio, their Code Mode names and one live synchronous call. | single |
| agent-browser | BB-006 | [Read page content](agent-browser/see-content.md) | Page text returned in the ok, is_error and text shape. | single |
| agent-browser | BB-007 | [Page model and a click by text](agent-browser/see-model-and-click.md) | Refs in the page model and one click dispatched by its visible text. | single |
| agent-browser | BB-008 | [Marked screenshot](agent-browser/vision-marks.md) | A PNG with an image path and interactive marks. | single |
| agent-browser | BB-009 | [Tab list and a step plan](agent-browser/tabs-and-run-plan.md) | The tab list and a two-step plan that returns status completed. | single |
| real-browser | BB-010 | [Real-browser lane status and selection](real-browser/lane-status-and-selection.md) | The lane showing the operator-chosen browser, profile and clone mode. | single |
| real-browser | BB-011 | [Real-browser lane on in clone mode](real-browser/lane-on-clone.md) | The profile import and the lane reporting ON and ACTIVE. | single |
| real-browser | BB-012 | [Reads and actions in the real-browser lane](real-browser/real-mode-reads.md) | See content, see model and act eval working without the injection layer. | single |
| real-browser | BB-015 | [Reads in the real-browser lane by attaching to a running browser](real-browser/attach-mode-reads.md) | Reaching a signed-in site without copying the profile. | single |
| real-browser | BB-016 | [No-window clone run](real-browser/no-window-clone-run.md) | A signed-in read that opens no window and on putting the lane back afterwards. | single |
| teardown | BB-013 | [Lane off, clone wiped and daemon stopped](teardown/lane-off-and-stop.md) | The lane off, the clone wiped, the overrides reset and the daemon stopped. | single |
| teardown | BB-014 | [Uninstall and data root removal](teardown/uninstall-and-data-root.md) | The package and its data root being gone after operator approval. | single |

Scenarios: 16 across 5 categories. Next free ID: BB-017.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. An operator asks for a Bladebro task in plain words, such as reading a page in the stealth browser.
2. The orchestrator runs the Bladebro CLI or its MCP tools against `https://example.com` only.
3. The operator records each command, its output and its exit status.
4. The scenario passes only when the output matches the expected signals and would satisfy a real user.

### Command notation

- CLI steps are shown as `bladebro <command> [args]`.
- Code Mode calls are shown as the `call_tool_chain` code string, for example `return bladebro.bladebro_see({...})`.
- Shell steps are shown as plain commands.

### Run order

- Wave 1, in order: BB-001 to BB-004. Each step gates the next.
- Wave 2: BB-005, the MCP and Code Mode lane.
- Wave 3, one browser at a time: BB-006 to BB-009 on the isolated agent browser.
- Wave 4, after the operator gates: BB-010 to BB-012 on the real-browser lane, then BB-015 by attaching to the running browser and BB-016 on the clone lane with `rb visible off`.
- Wave 5: BB-013, then BB-014 once the operator approves the uninstall.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/mcp-browser-use/mcp-bladebro/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. A run never edits this corpus. The latest recorded run is `2026-11-22--manual-testing-playbook--clickup-real-browser`, the real-browser scenarios and BB-015 against a signed-in site. The latest full run is `2026-11-21--manual-testing-playbook--macos-live`.

## Rules

### Preconditions

- macOS on arm64 or x64, with the working directory at the repository root.
- The operator has said yes to the install and its rollback before scenario BB-002 runs.
- Node 14 or later and a Chromium-family browser are present.
- Every page action targets `https://example.com`. No sign-in, no form submit and no other site.

### Evidence

- The exact command, its full output and its exit status for every step.
- The SHA-256 of the native binary and the release sidecar value, captured before the binary first runs.
- Captures stay outside the repository. Cookie names, cookie values and saved passwords are never quoted.
- The final verdict per scenario: `PASS`, `FAIL` or `SKIP` with its blocker.

### Review

- A scenario passes only when the prompt, commands, expected signals and evidence agree.
- A failed run is recorded as a finding and rolled back. It is never retried into a pass and never rerouted to another mode.
- A version other than 4.8.2 sends every quoted flag back for a re-check against the installed binary.

## Release

- Critical path: BB-003 (digest pin) and BB-004 (version and doctor). A digest mismatch stops the run and triggers the uninstall.

## Preflight and install

Plan steps 1 to 5. These scenarios gate every later one.

## MCP lane

Plan step 6, through the stdio server and through Code Mode.

## Agent browser

Plan steps 7 to 10 on the isolated agent browser.

## Real browser

Plan steps 11 to 13. The real-browser scenarios BB-010 to BB-012, BB-015 and BB-016 run only after the operator picks the browser and profile and confirms the target site. `profile` mode is never used on a live branded Chrome 136 or later.

## Teardown

Plan step 14, split into the lane reset and the uninstall that waits for operator approval.

## Feature catalog cross-reference

Each scenario maps to the feature-catalog entry that describes the behavior it validates. The catalog root is [../references/feature-catalog/feature-catalog.md](../references/feature-catalog/feature-catalog.md), and each scenario file names its catalog entry in its implementation anchors.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BB-001 | Host preflight before install | Preflight and Install | [BB-001](preflight-and-install/host-preflight.md) | [Pinned install and digest check](../references/feature-catalog/features--install-and-safety.md#pinned-install-and-digest-check) |
| BB-002 | Pinned npm install | Preflight and Install | [BB-002](preflight-and-install/npm-install.md) | [Pinned install and digest check](../references/feature-catalog/features--install-and-safety.md#pinned-install-and-digest-check) |
| BB-003 | Native binary digest against the release sidecar | Preflight and Install | [BB-003](preflight-and-install/native-binary-digest.md) | [Pinned install and digest check](../references/feature-catalog/features--install-and-safety.md#pinned-install-and-digest-check) |
| BB-004 | Version and doctor health check | Preflight and Install | [BB-004](preflight-and-install/version-and-doctor.md) | [Health diagnostics](../references/feature-catalog/features--install-and-safety.md#health-diagnostics) |
| BB-005 | MCP tools and a Code Mode call | MCP Lane | [BB-005](mcp-lane/mcp-tools-and-code-mode.md) | [MCP lane through Code Mode](../references/feature-catalog/features--browsers-and-transport.md#mcp-lane-through-code-mode) |
| BB-006 | Read page content | Agent Browser | [BB-006](agent-browser/see-content.md) | [Page reads](../references/feature-catalog/features--browsers-and-transport.md#page-reads) |
| BB-007 | Page model and a click by text | Agent Browser | [BB-007](agent-browser/see-model-and-click.md) | [Page actions](../references/feature-catalog/features--browsers-and-transport.md#page-actions) |
| BB-008 | Marked screenshot | Agent Browser | [BB-008](agent-browser/vision-marks.md) | [Marked screenshots](../references/feature-catalog/features--browsers-and-transport.md#marked-screenshots) |
| BB-009 | Tab list and a step plan | Agent Browser | [BB-009](agent-browser/tabs-and-run-plan.md) | [Step plans](../references/feature-catalog/features--browsers-and-transport.md#step-plans) |
| BB-010 | Real-browser lane status and selection | Real Browser | [BB-010](real-browser/lane-status-and-selection.md) | [Lane selection and status](../references/feature-catalog/features--browsers-and-transport.md#lane-selection-and-status) |
| BB-011 | Real-browser lane on in clone mode | Real Browser | [BB-011](real-browser/lane-on-clone.md) | [Clone mode](../references/feature-catalog/features--browsers-and-transport.md#clone-mode) |
| BB-012 | Reads and actions in the real-browser lane | Real Browser | [BB-012](real-browser/real-mode-reads.md) | [Clone mode](../references/feature-catalog/features--browsers-and-transport.md#clone-mode) |
| BB-015 | Reads by attaching to a running browser | Real Browser | [BB-015](real-browser/attach-mode-reads.md) | [Attach mode](../references/feature-catalog/features--browsers-and-transport.md#attach-mode) |
| BB-016 | No-window clone run | Real Browser | [BB-016](real-browser/no-window-clone-run.md) | [Clone mode](../references/feature-catalog/features--browsers-and-transport.md#clone-mode) |
| BB-013 | Lane off, clone wiped and daemon stopped | Teardown | [BB-013](teardown/lane-off-and-stop.md) | [Teardown and rollback](../references/feature-catalog/features--install-and-safety.md#teardown-and-rollback) |
| BB-014 | Uninstall and data root removal | Teardown | [BB-014](teardown/uninstall-and-data-root.md) | [Teardown and rollback](../references/feature-catalog/features--install-and-safety.md#teardown-and-rollback) |

Catalog entries with no scenario yet: [CLI lane and output envelope](../references/feature-catalog/features--browsers-and-transport.md#cli-lane-and-output-envelope), [Agent-browser isolation](../references/feature-catalog/features--browsers-and-transport.md#agent-browser-isolation), [Tabs, cookies and sessions](../references/feature-catalog/features--browsers-and-transport.md#tabs-cookies-and-sessions), [Pause, resume and switch back](../references/feature-catalog/features--browsers-and-transport.md#pause-resume-and-switch-back), [Capability gaps and handoffs](../references/feature-catalog/features--install-and-safety.md#capability-gaps-and-handoffs) and [Consent gates and blocked verdicts](../references/feature-catalog/features--install-and-safety.md#consent-gates-and-blocked-verdicts). The first three are exercised along the way by BB-006 and BB-009. The pause and resume pair has no live run.
