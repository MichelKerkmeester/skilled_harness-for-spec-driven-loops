---
title: "mcp-chrome-devtools: AUTOMATION AND PERFORMANCE"
description: "Feature catalog for the AUTOMATION AND PERFORMANCE category of the mcp-chrome-devtools skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "performance baseline script"
  - "performance regression capture"
  - "bdg performance metrics"
  - "animation performance test"
  - "animation testing script"
  - "layout recalc thresholds"
  - "multi viewport test"
  - "responsive design validation cli"
  - "cross device screenshots"
  - "browser tests in ci"
  - "ci visual regression pipeline"
  - "bdg pipeline integration"
---

# mcp-chrome-devtools: AUTOMATION AND PERFORMANCE

4 features covering the production example scripts and CI/CD integration patterns.

## Performance baseline

examples/performance-baseline.sh — metrics, HAR, screenshot, console, and DOM stats in one capture.

`./performance-baseline.sh [url] [output-dir]` captures a comprehensive baseline: performance metrics (Layout, Script, Task durations), a network HAR trace, a screenshot, console logs, DOM statistics, and a formatted summary — all timestamped for historical comparison.

### How It Works

Built on `bdg cdp Performance.enable` / `Performance.getMetrics` plus HAR export and screenshot capture. Use before/after an optimization and diff the `TaskDuration` metric with `jq`, or run in CI for pre-deployment validation.

The script writes under the temp folder by default, because the HAR file and screenshot can hold session secrets (SKILL.md ALWAYS rule 7). Pass an output folder that the repository ignores to keep the results.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `examples/performance-baseline.sh` | Script | The production baseline workflow |
| `references/cdp-patterns.md` §4, §8 | Reference | Performance domain patterns and monitoring pipeline |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3.1 | Manual playbook | Usage, captured outputs, and use cases |

### Related

- [HAR export](feature-catalog-console-and-network.md#har-export)
- [CI integration](#ci-integration)

## Animation testing

examples/animation-testing.sh — layout/recalc/task-duration assertions with thresholds and exit codes.

`./animation-testing.sh [url] [selector] [trigger-class]` asserts animation performance: layout count (3 or fewer), style recalc count (5 or fewer), task duration (200ms or less), plus before/after visual states and console error checks. Exit `0` means all assertions passed, `1` means one or more failed.

### How It Works

Thresholds are configurable in the script (`MAX_LAYOUT_COUNT`, `MAX_RECALC_COUNT`, `MAX_TASK_DURATION`), and animation wait times are adjustable per animation duration. Suited for pre-deployment animation validation, regression testing, and CI animation checks.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `examples/animation-testing.sh` | Script | The assertion workflow |
| `references/cdp-patterns.md` §4 | Reference | Performance metrics collection under the hood |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3.2, §5 | Manual playbook | Usage, thresholds, exit codes, customization |

### Related

- [Performance baseline](#performance-baseline)
- [Multi-viewport testing](#multi-viewport-testing)

## Multi-viewport testing

examples/multi-viewport-test.sh — desktop/laptop/tablet/mobile rendering with per-viewport captures.

`./multi-viewport-test.sh [url] [selector] [trigger-class]` tests page rendering across desktop (1920x1080), laptop (1366x768), tablet (768x1024), mobile (375x667), and mobile large (414x896), capturing per-viewport screenshots, metrics and console logs. A missing selector exits `1`. Each viewport is set with `bdg cdp Emulation.setDeviceMetricsOverride --params '<json>'`, and a console error read from `bdg console --list --json` fails that viewport (see `examples/README.md` §3.3).

### How It Works

Viewports are driven by `bdg cdp Emulation.setDeviceMetricsOverride` with `mobile: true` for phone sizes, and the `VIEWPORTS` array is extendable in the script. Pairs with ImageMagick `compare` for visual-diff workflows across environments.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `examples/multi-viewport-test.sh` | Script | The viewport matrix workflow |
| `references/cdp-patterns.md` §4 | Reference | Device metrics override pattern |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3.3, §4 | Manual playbook | Viewport list, outputs, visual-diff workflow |

### Related

- [Viewport emulation](feature-catalog-dom-and-screenshot.md#viewport-emulation)
- [Screenshot capture](feature-catalog-dom-and-screenshot.md#screenshot-capture)

## CI integration

Exit-code driven chaining of the example scripts with set -e and trap cleanup for pipelines.

All three example scripts return semantic exit codes, so a CI job chains them under `set -e`: baseline capture, animation assertions, then the viewport matrix — failing the pipeline on the first assertion miss.

The viewport matrix also fails on a console error, read from `bdg console --list --json` (see `examples/README.md` §3.3).

### How It Works

The scripts use configurable thresholds for automated validation and timestamped output for historical comparison. Each script calls `bdg stop` inline rather than through a trap, and inside a container `bdg` adds `--disable-gpu`, `--disable-dev-shm-usage`, `--disable-software-rasterizer` and `--single-process` by itself. `bdg` 0.6.10 reads no `CHROME_FLAGS` variable.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `examples/README.md` §4 | Guide | ci-visual-tests chaining pattern |
| `INSTALL-GUIDE.md` §4 | Guide | CI/CD security flags |
| `references/session-management.md` §9 | Reference | Trap-based cleanup the scripts rely on |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `examples/README.md` §3 | Manual playbook | Per-script exit-code contracts |

### Related

- [Performance baseline](#performance-baseline)
- [Linux sandbox errors](feature-catalog-recovery-and-troubleshooting.md#linux-sandbox-errors)
