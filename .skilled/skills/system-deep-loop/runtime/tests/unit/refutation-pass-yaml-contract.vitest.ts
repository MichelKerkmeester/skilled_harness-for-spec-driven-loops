// ───────────────────────────────────────────────────────────────────
// MODULE: Refutation Pass YAML Contract
// ───────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

// A provisional PASS or CONDITIONAL is the verdict a missed blocking finding can
// still flip, so the pass must keep its place between the self-check and the
// verdict, dispatch at most one iteration, and record why it did not run. A skip
// that leaves no row would read as a clean challenge that never happened.
const ASSETS = resolve(__dirname, '..', '..', '..', '..', '..', 'commands', 'deep', 'assets');

// js-yaml is a dependency of the shared package the runtime declares, so the
// require is anchored there rather than at a package this runtime never names.
const sharedRequire = createRequire(resolve(__dirname, '..', '..', '..', '..', 'system-spec-kit', 'shared', 'package.json'));
const { load: parseYaml } = sharedRequire('js-yaml') as { load: (source: string) => unknown };

const yamlText = readFileSync(resolve(ASSETS, 'deep-review.yaml'), 'utf8');
// The workflow shape is checked key by key below, so the parsed tree stays loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const doc = parseYaml(yamlText) as any;
const steps = doc.workflow.phase_synthesis.steps;
const step = steps.step_refutation_pass;
const singleExecutor = step?.if_absent;
const enabled = singleExecutor?.if_enabled;
const verdictBranch = enabled?.if_iterations;

describe('refutation pass placement', () => {
  // Order is the contract: the pass reads the registry the self-check refreshed,
  // and the findings it raises must be in the registry the verdict reads.
  it('sits between the self-check and the verdict', () => {
    const order = Object.keys(steps);
    expect(order.indexOf('step_refutation_pass')).toBe(order.indexOf('step_adversarial_selfcheck') + 1);
    expect(order.indexOf('step_derive_verdict')).toBe(order.indexOf('step_refutation_pass') + 1);
  });

  it('never reaches the step on a dry run', () => {
    expect(step.dry_run_boundary).toBeUndefined();
    expect(String(step.note)).toContain('dry run');
    expect(String(step.note)).toContain('step_adversarial_selfcheck');
  });
});

describe('provisional verdict', () => {
  it('refreshes the reducer and runs review-verdict.cjs before it branches', () => {
    expect(String(singleExecutor.refresh.command)).toContain('runtime/scripts/reduce-state.cjs');
    expect(String(singleExecutor.provisional_verdict.command)).toContain('runtime/scripts/review-verdict.cjs');
    expect(singleExecutor.provisional_verdict.bind_from_output.refutation_provisional_verdict).toBe('verdict');
  });
});

describe('clean provisional verdict', () => {
  it('branches on PASS and CONDITIONAL and dispatches exactly one refutation iteration', () => {
    expect(verdictBranch.branch_on).toBe('refutation_provisional_verdict');
    expect(verdictBranch.if_clean.verdict_in).toEqual(['PASS', 'CONDITIONAL']);
    expect(verdictBranch.if_clean.dispatch).toBe('exactly one refutation iteration');
    expect(verdictBranch.if_clean.iteration_kind).toBe('refutation');
    expect(verdictBranch.if_clean.timeout_seconds).toBe('{config.executor.timeoutSeconds}');
  });

  it('hunts one dimension and re-checks any raised finding before the verdict', () => {
    const instructions = String(verdictBranch.if_clean.instructions);
    expect(instructions).toContain('kind: refutation');
    expect(instructions).toContain('prompt-pack-iteration.md.tmpl');
    expect(instructions).toContain('step_post_iteration_claim_adjudication');
    expect(instructions).toContain('step_adversarial_selfcheck');
    expect(instructions).toContain('{refutation_dimension}');
  });

  // The yield names the dimension whose checks went least convincingly, so it
  // leads the pick. The canonical order only decides an empty or tied yield.
  it('reads the refutation dimension from the registry yield, with the canonical order as fallback', () => {
    const extraction = singleExecutor.extract as Array<Record<string, string>>;
    const dimension = String(extraction.find((entry) => 'refutation_dimension' in entry)?.refutation_dimension);
    expect(dimension).toContain('dimensionYield.refutationFocus');
    expect(dimension).toContain('{state_paths.findings_registry}');
    expect(dimension).toContain('correctness, security, traceability, maintainability');
  });

  it('appends the pass event through the gateway with its dimension and outcome', () => {
    const command = String(verdictBranch.if_clean.after_dispatch.command);
    expect(command).toContain('append-mode-event.cjs');
    expect(command).toContain('"stem":"deep_review.refutation_pass"');
    expect(command).toContain('"dimension":"{refutation_dimension}"');
    expect(command).toContain('"outcome":"{refutation_outcome}"');
    expect(command).toContain('"findingIds":{refutation_finding_ids}');
    expect(command).toContain('"reason":null');
  });
});

describe('skipped pass', () => {
  const skipCommand = String(step.append_skipped_event.command);

  it('records a skipped event through the gateway and dispatches nothing', () => {
    expect(skipCommand).toContain('append-mode-event.cjs');
    expect(skipCommand).toContain('"stem":"deep_review.refutation_pass"');
    expect(skipCommand).toContain('"dimension":null');
    expect(skipCommand).toContain('"outcome":"skipped"');
    expect(skipCommand).toContain('"findingIds":[]');
    expect(skipCommand).toContain('"reason":"{refutation_skip_reason}"');
  });

  it('skips on a provisional FAIL', () => {
    expect(verdictBranch.if_fail.verdict_in).toEqual(['FAIL']);
    expect(verdictBranch.if_fail.dispatch).toBe('none');
    expect(String(verdictBranch.if_fail.bind.refutation_skip_reason)).toContain('FAIL');
  });

  it('skips a zero-iteration stop without dispatching anything', () => {
    expect(enabled.branch_on).toBe('refutation_iteration_count == 0');
    expect(enabled.if_zero_iterations.dispatch).toBe('none');
    expect(String(enabled.if_zero_iterations.bind.refutation_skip_reason)).toContain('zero-iteration');
    expect(JSON.stringify(enabled.if_zero_iterations)).not.toContain('dispatch-iteration.cjs');
  });

  it('skips a run that passed --no-refutation without dispatching anything', () => {
    expect(singleExecutor.branch_on).toBe('refutation_enabled == false');
    expect(singleExecutor.if_disabled.dispatch).toBe('none');
    expect(String(singleExecutor.if_disabled.bind.refutation_skip_reason)).toContain('--no-refutation');
    expect(JSON.stringify(singleExecutor.if_disabled)).not.toContain('dispatch-iteration.cjs');
  });
});

describe('fan-out root', () => {
  it('skips in the report only, with no event and no dispatch', () => {
    expect(step.branch_on).toBe('config.fanout');
    expect(step.if_present.dispatch).toBe('none');
    expect(step.if_present.report_only).toBe(true);
    expect(String(step.if_present.bind.refutation_report_line)).toContain('fan-out root');
    expect(step.if_present.append_skipped_event).toBeUndefined();
    expect(JSON.stringify(step.if_present)).not.toContain('append-mode-event.cjs');
  });
});

describe('review report', () => {
  const instructions = String(steps.step_compile_review_report.instructions);

  // A refutation row is an iteration row, so a zero-iteration check that counts
  // every row would report a review that never ran as one that did.
  it('counts only non-refutation iteration rows for the zero-iteration check', () => {
    expect(instructions).toContain('no line with type "iteration" whose kind is not "refutation"');
  });

  it('renders the pass outcome or its skip reason in the Executive Summary', () => {
    expect(instructions).toContain('Refutation pass: {refutation_report_line}');
  });
});
