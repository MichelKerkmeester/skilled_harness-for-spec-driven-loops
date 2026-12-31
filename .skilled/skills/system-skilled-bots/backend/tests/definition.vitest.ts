// ───────────────────────────────────────────────────────────────────
// MODULE: BOT.md Definition Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that a BOT.md definition parses from its worked shapes and
// that a rejected definition names each defect. They also prove that isolation
// resolves, that the author template parses once its placeholder id is filled,
// that executor bounds are checked and that the memory key and the skills list
// are carried.

import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';

import { executorConfigSchema } from '../engine/executor-config.js';
import { DEFAULT_BUDGET, DEFAULT_RUNTIME, EVENT_SOURCES, TRIGGER_KINDS, checkBrowser, checkCostCap, checkExecutorBounds, checkSpecFolder, collectDefinition, parseDefinition, parseTrigger, readDefinition, readDefinitionCollecting, resolveIsolation } from '../lib/definition.js';
import { validatePosture } from '../lib/posture.js';
import { defaultRepoConfig } from '../lib/repo-config.js';
import { cleanupTemp, tempDir } from './support.js';

const FIXTURES = join(import.meta.dirname, 'fixtures');
const TEMPLATE = join(import.meta.dirname, '..', '..', 'assets', 'bot-template.txt');

function fixture(name: string) {
  return readDefinition(join(FIXTURES, name));
}

describe('worked shapes', () => {
  it('parses the scheduled deep review', () => {
    const result = fixture('scheduled-deep-review.md');
    if (!result.ok) throw new Error(result.reason);
    expect(result.value.trigger).toEqual({ kind: 'cron', expression: '0 9 * * 1-5' });
    expect(result.value.runtime).toEqual({ kind: 'cli-opencode', model: 'deepseek-v4-flash' });
    expect(result.value.budget).toEqual({ ...DEFAULT_BUDGET, maxIterations: 6 });
    expect(result.value.enabled).toBe(true);
    expect(result.value.delivery).toEqual({ mode: 'targets', targets: [], onFailure: null });
  });

  it('parses the queued event with its precheck', () => {
    const result = fixture('queued-event.md');
    if (!result.ok) throw new Error(result.reason);
    expect(result.value.trigger).toEqual({ kind: 'queue', name: 'review' });
    expect(result.value.precheck).toBe('git diff --quiet HEAD~1 || echo changed');
  });

  it('parses the manual bot with every default', () => {
    const result = fixture('manual.md');
    if (!result.ok) throw new Error(result.reason);
    expect(result.value).toEqual({
      id: 'tidy-notes',
      alias: null,
      trigger: { kind: 'manual' },
      routine: null,
      runtime: { kind: 'native' },
      budget: DEFAULT_BUDGET,
      enabled: true,
      memory: true,
      cursor: false,
      recovery: false,
      metered: false,
      gateway: false,
      retryTimeout: false,
      liveSteps: true,
      skills: [],
      skillReferences: [],
      delivery: { mode: 'targets', targets: [], onFailure: null },
      posture: { isolation: null, sandbox: null, secrets: null, apps: null },
      precheck: null,
      postcheck: null,
      stallMinutes: null,
      catchUp: 'run',
      pollCatchUp: null,
      stuckRepeats: null,
      maxOutputMib: null,
      secretMaxAgeDays: null,
      specFolder: null,
      specValidate: false,
      lockedStart: true,
      runtimeUndeclared: true,
      body: 'Tidy the notes folder when asked.',
    });
  });

  it('carries the routine block and derives the trigger', () => {
    const text = [
      '---',
      'id: nightly-report',
      'routine:',
      '  what: the nightly report',
      '  starts:',
      '    - {kind: cron, expression: "0 2 * * *"}',
      '  does: act',
      '  until: the report is filed',
      '  until_check: test -f reports/nightly.md',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      '---',
      'Write the nightly report.',
    ].join('\n');

    const result = parseDefinition(text);
    if (!result.ok) throw new Error(result.reason);
    expect(result.value.trigger).toEqual({ kind: 'cron', expression: '0 2 * * *' });
    expect(result.value.routine).toEqual({
      what: 'the nightly report',
      starts: [{ kind: 'cron', expression: '0 2 * * *' }],
      does: 'act',
      until: 'the report is filed',
      untilCheck: 'test -f reports/nightly.md',
    });
    expect(result.value.delivery).toEqual({ mode: 'targets', targets: [], onFailure: null });

    const conflicted = text.replace('id: nightly-report', 'id: nightly-report\ntrigger: {kind: manual}');
    expect(parseDefinition(conflicted)).toMatchObject({ ok: false, reason: 'routine-trigger-conflict' });

    const told = parseDefinition(text.replace('does: act', 'does: tell'));
    if (!told.ok) throw new Error(told.reason);
    expect(told.value.delivery).toEqual({ mode: 'local-only' });
  });
});

describe('rejected definitions', () => {
  it('names each defect', () => {
    expect(fixture('missing-id.md')).toMatchObject({ ok: false, reason: 'missing-id' });
    expect(fixture('missing-trigger.md')).toMatchObject({ ok: false, reason: 'missing-trigger' });
    expect(fixture('empty-body.md')).toMatchObject({ ok: false, reason: 'empty-body' });
    expect(fixture('unknown-key.md')).toMatchObject({ ok: false, reason: 'unknown-key', detail: 'isolaton; did you mean isolation?' });
  });

  it('checks each trigger kind against its own fields', () => {
    const bot = (trigger: string) => `---\nid: b\ntrigger: ${trigger}\n---\nbody\n`;
    expect(parseDefinition(bot('{kind: webhook}'))).toMatchObject({ reason: 'trigger-kind-invalid' });
    expect(parseDefinition(bot('{kind: cron}'))).toMatchObject({ reason: 'trigger-expression-missing' });
    expect(parseDefinition(bot('{kind: queue, name: "../x"}'))).toMatchObject({ reason: 'trigger-name-invalid' });
    expect(parseDefinition(bot('{kind: manual, expression: "* * * * *"}'))).toMatchObject({
      reason: 'unknown-key',
      detail: 'trigger.expression',
    });
    expect(parseDefinition(bot('{kind: git-hook}'))).toMatchObject({ ok: true });
  });

  it('never throws on bad input', () => {
    expect(parseDefinition('no frontmatter')).toMatchObject({ ok: false, reason: 'missing-frontmatter' });
    expect(parseDefinition('---\nid: [unclosed\n---\nbody')).toMatchObject({ ok: false, reason: 'frontmatter-invalid' });
    expect(parseDefinition('---\n- a list\n---\nbody')).toMatchObject({ ok: false, reason: 'frontmatter-invalid' });
    expect(readDefinition(join(FIXTURES, 'absent.md'))).toMatchObject({ ok: false, reason: 'definition-missing', detail: 'ENOENT' });
    expect(readDefinition(FIXTURES)).toMatchObject({ ok: false, reason: 'definition-unreadable', detail: 'EISDIR' });
  });

  it('validates delivery, budget and posture values', () => {
    const bot = (extra: string) => `---\nid: b\ntrigger: {kind: manual}\n${extra}\n---\nbody\n`;
    expect(parseDefinition(bot('delivery: local-only'))).toMatchObject({ ok: true, value: { delivery: { mode: 'local-only' } } });
    expect(parseDefinition(bot('delivery: {targets: [desktop], onFailure: [desktop, slack]}'))).toMatchObject({
      ok: true,
      value: { delivery: { mode: 'targets', targets: ['desktop'], onFailure: ['desktop', 'slack'] } },
    });
    expect(parseDefinition(bot('delivery: {to: [desktop]}'))).toMatchObject({ reason: 'unknown-key', detail: 'delivery.to' });
    expect(parseDefinition(bot('budget: {maxIterations: 0}'))).toMatchObject({ reason: 'budget.maxIterations-invalid' });
    expect(parseDefinition(bot('isolation: sometimes'))).toMatchObject({ reason: 'isolation-invalid' });
    expect(parseDefinition(bot('enabled: "no"'))).toMatchObject({ reason: 'enabled-invalid' });
    expect(parseDefinition(bot('version: 1.0.0.0'))).toMatchObject({ ok: true });
    expect(parseDefinition(bot('version: 2'))).toMatchObject({ reason: 'version-invalid' });
  });

  it('takes a spend cap in dollars only on a metered bot routed through the gateway', () => {
    const bot = (extra: string) => `---\nid: b\ntrigger: {kind: manual}\n${extra}\n---\nbody\n`;
    const routed = 'runtime: {kind: cli-codex, model: gpt-6-sol}\nmetered: true\ngateway: true';
    expect(parseDefinition(bot(`${routed}\nbudget: {maxCostUsd: 0.25}`))).toMatchObject({ ok: true, value: { gateway: true, budget: { ...DEFAULT_BUDGET, maxCostUsd: 0.25 } } });
    expect(parseDefinition(bot(`${routed}\nbudget: {maxCostUsd: 0}`))).toMatchObject({ reason: 'budget.maxCostUsd-invalid' });
    expect(parseDefinition(bot(`${routed}\nbudget: {maxCostUsd: "5"}`))).toMatchObject({ reason: 'budget.maxCostUsd-invalid' });
    // The cap is counted at the gateway, so a bot that bypasses it cannot declare one.
    expect(parseDefinition(bot('runtime: {kind: cli-codex}\nbudget: {maxCostUsd: 1}'))).toMatchObject({ reason: 'max-cost-needs-gateway' });
    expect(parseDefinition(bot('runtime: {kind: cli-codex}\ngateway: true'))).toMatchObject({ reason: 'gateway-needs-metered' });
    expect(parseDefinition(bot('runtime: {kind: cli-opencode}\nmetered: true\ngateway: true'))).toMatchObject({ reason: 'gateway-kind-unsupported' });
    expect(parseDefinition(bot('gateway: "yes"'))).toMatchObject({ reason: 'gateway-invalid' });
  });

  it('refuses a gateway key named as a gateway bot\'s secret', () => {
    const bot = (extra: string) => `---\nid: b\ntrigger: {kind: manual}\n${extra}\n---\nbody\n`;
    const routed = 'runtime: {kind: cli-codex, model: gpt-6-sol}\nmetered: true\ngateway: true';
    // A gateway bot already reaches its provider through the key the gateway fronts, so holding that key itself would bypass the cap.
    expect(parseDefinition(bot(`${routed}\nsecrets: openai-api-key`))).toMatchObject({ reason: 'gateway-secret-conflict' });
    expect(parseDefinition(bot(`${routed}\nsecrets: anthropic-api-key`))).toMatchObject({ reason: 'gateway-secret-conflict' });
    expect(parseDefinition(bot(`${routed}\nsecrets: my-token`))).toMatchObject({ ok: true, value: { gateway: true, posture: { secrets: 'my-token' } } });
    // Without the gateway the same name is an ordinary vault secret.
    expect(parseDefinition(bot('secrets: openai-api-key'))).toMatchObject({ ok: true });
  });

  it('spend window: parses maxWindowCostUsd with a 24 hour default and a windowHours choice', () => {
    const bot = (budget: string) => `---\nid: b\ntrigger: {kind: manual}\nbudget: ${budget}\n---\nbody\n`;
    expect(parseDefinition(bot('{maxWindowCostUsd: 5}'))).toMatchObject({
      ok: true,
      value: { budget: { ...DEFAULT_BUDGET, maxWindowCostUsd: 5, windowHours: 24 } },
    });
    expect(parseDefinition(bot('{maxWindowCostUsd: 5, windowHours: 1}'))).toMatchObject({
      ok: true,
      value: { budget: { maxWindowCostUsd: 5, windowHours: 1 } },
    });
    expect(parseDefinition(bot('{maxWindowCostUsd: 0.25, windowHours: 720}'))).toMatchObject({
      ok: true,
      value: { budget: { maxWindowCostUsd: 0.25, windowHours: 720 } },
    });
    // A bot with neither key parses as it always did, with no extra budget fields.
    const plain = parseDefinition(bot('{maxIterations: 2}'));
    if (!plain.ok) throw new Error(plain.reason);
    expect(plain.value.budget).toEqual({ ...DEFAULT_BUDGET, maxIterations: 2 });
    expect('windowHours' in plain.value.budget).toBe(false);
  });

  it('spend window: refuses bad maxWindowCostUsd, bad windowHours and windowHours without a window', () => {
    const bot = (budget: string) => `---\nid: b\ntrigger: {kind: manual}\nbudget: ${budget}\n---\nbody\n`;
    for (const value of ['0', '-1', '"5"', '.inf', '.nan', 'null']) {
      expect(parseDefinition(bot(`{maxWindowCostUsd: ${value}}`)), value).toMatchObject({
        ok: false,
        reason: 'budget.maxWindowCostUsd-invalid',
      });
    }
    for (const value of ['0', '721', '1.5', '"24"', 'null']) {
      expect(parseDefinition(bot(`{maxWindowCostUsd: 5, windowHours: ${value}}`)), value).toMatchObject({
        ok: false,
        reason: 'budget.windowHours-invalid',
      });
    }
    expect(parseDefinition(bot('{windowHours: 24}'))).toMatchObject({ ok: false, reason: 'budget.windowHours-without-window' });
    expect(parseDefinition(bot('{windowHours: 0}'))).toMatchObject({ ok: false, reason: 'budget.windowHours-invalid' });
  });

  it('refuses a cap the price table cannot count, in the words the run ends on', () => {
    const capped = (model: string | null) => ({ runtime: { kind: 'cli-codex', ...(model === null ? {} : { model }) }, budget: { ...DEFAULT_BUDGET, maxCostUsd: 1 } });
    expect(checkCostCap(capped('gpt-6-sol'))).toEqual({ ok: true, value: null });
    expect(checkCostCap(capped('claude-test-model'))).toEqual({ ok: false, reason: 'cost-capped', detail: 'unpriced:claude-test-model' });
    expect(checkCostCap(capped(null))).toEqual({ ok: false, reason: 'cost-capped', detail: 'unpriced:unknown' });
    // With no cap an unpriced model runs as it always has.
    expect(checkCostCap({ runtime: { kind: 'cli-codex', model: 'claude-test-model' }, budget: DEFAULT_BUDGET })).toEqual({ ok: true, value: null });
  });
});

describe('the collecting parse', () => {
  const threeDefects = ['---', 'id: b', 'trigger: {kind: manual}', 'budget: {maxIterations: 0}', 'isolaton: shared', 'enabled: "no"', '---', 'body', ''].join('\n');

  it('collect: names every defect of one file in the order the runtime meets them', () => {
    const checked = collectDefinition(threeDefects);
    expect(checked.definition).toBeNull();
    expect(checked.refusals.map((refusal) => refusal.reason)).toEqual(['unknown-key', 'budget.maxIterations-invalid', 'enabled-invalid']);
    expect(checked.refusals[0]).toEqual(parseDefinition(threeDefects));
  });

  it('collect: takes the runtime first refusal and the clean definition from the same check list', () => {
    for (const name of ['manual.md', 'missing-id.md', 'missing-trigger.md', 'empty-body.md', 'unknown-key.md', 'queued-event.md', 'scheduled-deep-review.md']) {
      const checked = readDefinitionCollecting(join(FIXTURES, name));
      const parsed = fixture(name);
      if (parsed.ok) expect(checked, name).toEqual({ definition: parsed.value, refusals: [] });
      else expect(checked.refusals[0], name).toEqual(parsed);
    }
    expect(readDefinitionCollecting(join(FIXTURES, 'absent.md')).refusals).toEqual([{ ok: false, reason: 'definition-missing', detail: 'ENOENT' }]);
  });

  it('collect: agrees with the runtime parse on generated definitions, valid and broken', () => {
    // Each key takes a valid value, a wrong one or is left out, so a later check often meets a field an earlier one refused.
    const field = (key: string, good: string[], bad: string[]) =>
      fc.option(fc.constantFrom(...good.map((value) => `${key}: ${value}`), ...bad.map((value) => `${key}: ${value}`)), { nil: null });
    const lines = fc.tuple(
      field('id', ['b', 'nightly-digest'], ['""', 'Bad_ID', '7']),
      field('alias', ['ada'], ['"A B"', '[x]']),
      field('trigger', ['{kind: manual}', '{kind: cron, expression: "0 9 * * *"}', '{kind: queue, name: ci}'], ['{kind: webhook}', '{kind: cron}', 'nope']),
      field('routine', ['{what: x, starts: [{kind: manual}], does: act}', '{what: x, starts: [{kind: manual}], does: tell}'], ['{what: x, starts: [], does: act}', '7']),
      field('runtime', ['{kind: cli-codex}', '{kind: cli-pi}', '{kind: native}'], ['{kind: cli-codex, modle: x}', '{}', 'cli-codex']),
      field('budget', ['{maxIterations: 4}'], ['{maxIterations: 0}', '{steps: 1}', '[]']),
      field('delivery', ['local-only', '{targets: [desktop]}'], ['{to: [x]}', '{targets: [1]}', '7']),
      field('enabled', ['true', 'false'], ['"no"']),
      field('cursor', ['true', 'false'], ['1']),
      field('isolation', ['shared', 'worktree'], ['sometimes']),
      field('secrets', ['github-token'], ['"Bad Name"', '""']),
      field('stall_minutes', ['5'], ['0', '"x"']),
      field('spec_folder', ['specs/a/001-b'], ['/abs', '../up']),
      field('skills', ['[system-skilled-bots]'], ['[1]', 'x']),
      field('deliver', ['pull-request'], ['push']),
      field('base', ['main'], ['-main']),
      field('isolaton', ['shared'], []),
      fc.constantFrom('body', ''),
    );
    fc.assert(
      fc.property(lines, (generated) => {
        const body = generated[generated.length - 1] as string;
        const frontmatter = (generated.slice(0, -1) as (string | null)[]).filter((line): line is string => line !== null);
        const text = ['---', ...frontmatter, '---', body, ''].join('\n');
        const parsed = parseDefinition(text);
        const checked = collectDefinition(text);
        if (parsed.ok) expect(checked).toEqual({ definition: parsed.value, refusals: [] });
        else expect(checked.refusals[0]).toEqual(parsed);
      }),
      { seed: 42, numRuns: 2_000 },
    );
  });

  it('collect: stops at once when the frontmatter does not read, and skips a check whose field was refused', () => {
    expect(collectDefinition('---\n- a list\n---\nbody').refusals).toHaveLength(1);
    // A cron-only key beside a refused trigger names the trigger alone, never a second reason for the same line.
    const reasons = collectDefinition('---\nid: b\ntrigger: {kind: webhook}\ncursor: true\n---\nbody\n').refusals.map((refusal) => refusal.reason);
    expect(reasons).toEqual(['trigger-kind-invalid']);
  });

  it('near key: hints the allowed top-level key a misspelt one is closest to, and names a far key bare', () => {
    expect(collectDefinition(threeDefects).refusals[0]).toEqual({ ok: false, reason: 'unknown-key', detail: 'isolaton; did you mean isolation?' });
    const far = ['---', 'id: b', 'trigger: {kind: manual}', 'temperature: 0', '---', 'body', ''].join('\n');
    expect(parseDefinition(far)).toEqual({ ok: false, reason: 'unknown-key', detail: 'temperature' });
  });
});

describe('runtime-undeclared', () => {
  const config = { ...defaultRepoConfig(), defaultIsolation: 'shared' as const };
  const bot = (...lines: string[]) => ['---', 'id: b', 'trigger: {kind: manual}', ...lines, '---', 'body', ''].join('\n');

  it('runtime-undeclared: refuses a definition with no runtime block by that name, not by the kind it was filled with', () => {
    const parsed = parseDefinition(bot());
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.value.runtimeUndeclared).toBe(true);
    expect(validatePosture(parsed.value, config)).toMatchObject({ ok: false, reason: 'runtime-undeclared' });
  });

  it('runtime-undeclared: comes before the executor flag check, which needs a declared kind to compare', () => {
    const parsed = parseDefinition(['---', 'id: b', 'trigger: {kind: manual}', '---', 'Run /deep:review with --executor=cli-codex.', ''].join('\n'));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(validatePosture(parsed.value, config)).toMatchObject({ ok: false, reason: 'runtime-undeclared' });
    const declared = parseDefinition(['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-claude-code}', '---', 'Run /deep:review with --executor=cli-codex.', ''].join('\n'));
    if (!declared.ok) throw new Error(declared.reason);
    expect(validatePosture(declared.value, config)).toMatchObject({ ok: false, reason: 'executor-runtime-mismatch' });
  });

  it('runtime-undeclared: leaves a declared native kind refused as executor-kind-native', () => {
    const parsed = parseDefinition(bot('runtime: {kind: native}'));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(Object.keys(parsed.value)).not.toContain('runtimeUndeclared');
    expect(validatePosture(parsed.value, config)).toMatchObject({ ok: false, reason: 'executor-kind-native' });
  });
});

describe('delivery escalateAfter', () => {
  const bot = (delivery: string) => `---\nid: b\ntrigger: {kind: manual}\ndelivery: ${delivery}\n---\nbody\n`;

  it('escalateAfter reads minutes or hours as milliseconds, and its absence leaves the delivery as it always was', () => {
    expect(parseDefinition(bot('{targets: [telegram:1, slack:C1], escalateAfter: 10m}'))).toMatchObject({
      ok: true,
      value: { delivery: { mode: 'targets', targets: ['telegram:1', 'slack:C1'], onFailure: null, escalateAfterMs: 600_000 } },
    });
    expect(parseDefinition(bot('{targets: [telegram:1], escalateAfter: 2h}'))).toMatchObject({ ok: true, value: { delivery: { escalateAfterMs: 7_200_000 } } });
    const plain = parseDefinition(bot('{targets: [telegram:1]}'));
    if (!plain.ok) throw new Error(plain.reason);
    expect(plain.value.delivery).toEqual({ mode: 'targets', targets: ['telegram:1'], onFailure: null });
    expect(parseDefinition(bot('{targets: [telegram:1], escalateAfter: null}'))).toMatchObject({ ok: true, value: { delivery: { mode: 'targets', targets: ['telegram:1'], onFailure: null } } });
  });

  it('escalateAfter refuses a bare number, a zero, seconds and anything past a day', () => {
    for (const value of ['10', '0m', '30s', '25h', '1441m', '"ten minutes"', '[10m]']) {
      expect(parseDefinition(bot(`{targets: [telegram:1], escalateAfter: ${value}}`)), value).toMatchObject({ ok: false, reason: 'delivery.escalateAfter-invalid' });
    }
    expect(parseDefinition(bot('{targets: [telegram:1], escalateAfter: 24h}'))).toMatchObject({ ok: true, value: { delivery: { escalateAfterMs: 86_400_000 } } });
  });
});

describe('delivery quiet hours and repeat window', () => {
  const bot = (delivery: string) => `---\nid: b\ntrigger: {kind: manual}\ndelivery: ${delivery}\n---\nbody\n`;

  it('reads both windows and leaves their keys out when they are absent', () => {
    const parsed = parseDefinition(bot('{targets: [desktop], quietHours: {from: "22:00", to: "07:00", timeZone: Europe/Amsterdam}, repeatWindow: 2h}'));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.value.delivery).toEqual({
      mode: 'targets',
      targets: ['desktop'],
      onFailure: null,
      quietHours: { from: '22:00', to: '07:00', timeZone: 'Europe/Amsterdam' },
      repeatWindowMs: 7_200_000,
    });

    const hostZone = parseDefinition(bot('{targets: [desktop], quietHours: {from: "01:05", to: "02:10"}}'));
    if (!hostZone.ok) throw new Error(hostZone.reason);
    expect(hostZone.value.delivery).toEqual({
      mode: 'targets',
      targets: ['desktop'],
      onFailure: null,
      quietHours: { from: '01:05', to: '02:10' },
    });
    const plain = parseDefinition(bot('{targets: [desktop]}'));
    if (!plain.ok) throw new Error(plain.reason);
    expect(plain.value.delivery).toEqual({ mode: 'targets', targets: ['desktop'], onFailure: null });
  });

  it('refuses a quiet window that is not a pair of different clock minutes', () => {
    const values = [
      'null',
      '[]',
      '"22:00"',
      '{from: "22:00"}',
      '{to: "07:00"}',
      '{from: "22:00", to: "22:00"}',
      '{from: "24:00", to: "07:00"}',
      '{from: "22:60", to: "07:00"}',
      '{from: "2:00", to: "07:00"}',
      '{from: "22:00:00", to: "07:00"}',
      '{from: 22, to: "07:00"}',
      '{from: "22:00", to: "07:00", zone: UTC}',
    ];
    for (const value of values) {
      expect(parseDefinition(bot(`{targets: [desktop], quietHours: ${value}}`)), value).toMatchObject({ ok: false, reason: 'delivery.quietHours-invalid' });
    }
  });

  it('refuses a zone the host cannot resolve', () => {
    for (const zone of ['Mars/Olympus', '""', 'null', '7']) {
      expect(parseDefinition(bot(`{targets: [desktop], quietHours: {from: "22:00", to: "07:00", timeZone: ${zone}}}`)), zone).toMatchObject({ ok: false, reason: 'delivery.timeZone-invalid' });
    }
  });

  it('refuses a bad repeat window and accepts the same one-minute to one-day range as escalation', () => {
    for (const value of ['null', '10', '0m', '30s', '25h', '1441m', '"ten minutes"', '[2h]', '{}']) {
      expect(parseDefinition(bot(`{targets: [desktop], repeatWindow: ${value}}`)), value).toMatchObject({ ok: false, reason: 'delivery.repeatWindow-invalid' });
    }
    expect(parseDefinition(bot('{targets: [desktop], repeatWindow: 1m}'))).toMatchObject({ ok: true, value: { delivery: { repeatWindowMs: 60_000 } } });
    expect(parseDefinition(bot('{targets: [desktop], repeatWindow: 24h}'))).toMatchObject({ ok: true, value: { delivery: { repeatWindowMs: 86_400_000 } } });
  });
});

describe('runtime keys and spec_folder', () => {
  const bot = (lines: string[]) => ['---', 'id: b', 'trigger: {kind: manual}', ...lines, '---', 'body', ''].join('\n');

  it('unknown-key: refuses a runtime key the executor never gets, with the near allowed key as a hint', () => {
    expect(parseDefinition(bot(['runtime: {kind: cli-codex, reasoning_effort: high}']))).toEqual({
      ok: false,
      reason: 'unknown-key',
      detail: 'runtime.reasoning_effort; did you mean reasoningEffort?',
    });
    expect(parseDefinition(bot(['runtime: {kind: cli-codex, modle: gpt-5.5}']))).toMatchObject({
      reason: 'unknown-key',
      detail: 'runtime.modle; did you mean model?',
    });
  });

  it('unknown-key: names a far key bare, with no hint', () => {
    expect(parseDefinition(bot(['runtime: {kind: cli-codex, temperature: 0}']))).toEqual({
      ok: false,
      reason: 'unknown-key',
      detail: 'runtime.temperature',
    });
  });

  it('keeps the three forwarded runtime keys', () => {
    const result = parseDefinition(bot(['runtime: {kind: cli-codex, model: gpt-5.5, reasoningEffort: high, serviceTier: fast}']));
    expect(result).toMatchObject({ ok: true, value: { runtime: { kind: 'cli-codex', model: 'gpt-5.5', reasoningEffort: 'high', serviceTier: 'fast' } } });
  });

  it('spec-folder: keeps a relative path inside the checkout', () => {
    expect(parseDefinition(bot(['spec_folder: specs/demo/001-tidy']))).toMatchObject({ ok: true, value: { specFolder: 'specs/demo/001-tidy' } });
  });

  it('spec-folder: refuses an absolute path, a .. segment and a control character', () => {
    // The YAML escapes put a real BEL and a real newline into the parsed value.
    for (const value of ['/etc', "'C:\\specs\\x'", '../x', 'specs/../../x', '"specs/a\\u0007b"', '"specs/a\\nb"', '"specs/a\\u2028b"', '"specs/a\\u202eb"', '"specs/a\\u2066b"']) {
      expect(parseDefinition(bot([`spec_folder: ${value}`])), value).toMatchObject({ ok: false, reason: 'spec_folder-invalid' });
    }
  });
});

describe('checkSpecFolder', () => {
  afterEach(cleanupTemp);

  it('spec-folder: passes a folder under specs/ that holds spec.md', () => {
    const checkout = tempDir();
    mkdirSync(join(checkout, 'specs', 'demo', '001-tidy'), { recursive: true });
    writeFileSync(join(checkout, 'specs', 'demo', '001-tidy', 'spec.md'), '# Spec\n');
    expect(checkSpecFolder(checkout, 'specs/demo/001-tidy')).toEqual({ ok: true, value: null });
  });

  it('spec-folder: refuses a link under specs/ that leads out of the checkout, even to a spec.md', () => {
    const checkout = tempDir();
    const outside = tempDir();
    writeFileSync(join(outside, 'spec.md'), '# Spec\n');
    mkdirSync(join(checkout, 'specs'));
    symlinkSync(outside, join(checkout, 'specs', 'escape'));
    expect(checkSpecFolder(checkout, 'specs/escape')).toEqual({
      ok: false,
      reason: 'spec-folder-missing',
      detail: 'specs/escape leads outside specs/ through a link',
    });
  });
});

describe('resolveIsolation', () => {
  const manual = () => {
    const result = fixture('manual.md');
    if (!result.ok) throw new Error(result.reason);
    return result.value;
  };

  it('refuses when neither the definition nor the config declares isolation', () => {
    expect(resolveIsolation(manual(), defaultRepoConfig())).toEqual({ ok: false, reason: 'isolation-undeclared' });
  });

  it('takes the repository default, and the definition over it', () => {
    const config = { ...defaultRepoConfig(), defaultIsolation: 'shared' as const };
    expect(resolveIsolation(manual(), config)).toEqual({ ok: true, value: 'shared' });
    const declared = { ...manual(), posture: { isolation: 'worktree' as const, sandbox: null, secrets: null, apps: null } };
    expect(resolveIsolation(declared, config)).toEqual({ ok: true, value: 'worktree' });
  });
});

describe('author template', () => {
  it('parses once its placeholder id is filled', () => {
    const text = readFileSync(TEMPLATE, 'utf8').replace('id: <your-bot-id>', 'id: example-bot');
    const result = parseDefinition(text);
    if (!result.ok) throw new Error(`${result.reason} ${result.detail ?? ''}`);
    expect(result.value.id).toBe('example-bot');
  });

  it('fails as written, so an unfilled template never runs', () => {
    expect(parseDefinition(readFileSync(TEMPLATE, 'utf8'))).toMatchObject({ ok: false, reason: 'id-invalid' });
  });

  it('names the three shapes a routine start list takes', () => {
    const text = readFileSync(TEMPLATE, 'utf8').replace(/\n# ?/g, ' ');
    expect(text).toContain('one start, several cron starts or one cron start beside one event start');
    expect(text).not.toContain('its one start');
  });
});

describe('retry_timeout key', () => {
  const bot = (...lines: string[]) => ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');

  it('reads true and is false when absent', () => {
    const on = parseDefinition(bot('retry_timeout: true'));
    if (!on.ok) throw new Error(on.reason);
    expect(on.value.retryTimeout).toBe(true);
    const absent = parseDefinition(bot());
    if (!absent.ok) throw new Error(absent.reason);
    expect(absent.value.retryTimeout).toBe(false);
  });

  it('refuses a value other than true or false', () => {
    expect(parseDefinition(bot('retry_timeout: yes please'))).toMatchObject({ ok: false, reason: 'retry_timeout-invalid' });
  });

  it('is documented in the template, commented out so the default stays off', () => {
    const text = readFileSync(TEMPLATE, 'utf8');
    expect(text).toContain('# retry_timeout: true');
    const filled = parseDefinition(text.replace('id: <your-bot-id>', 'id: example-bot').replace('# retry_timeout: true', 'retry_timeout: true'));
    if (!filled.ok) throw new Error(filled.reason);
    expect(filled.value.retryTimeout).toBe(true);
  });
});

describe('locked_start key', () => {
  const bot = (...lines: string[]) => ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');

  it('is true when absent and reads true or false', () => {
    for (const [lines, expected] of [[[], true], [['locked_start: true'], true], [['locked_start: false'], false]] as const) {
      const parsed = parseDefinition(bot(...lines));
      if (!parsed.ok) throw new Error(parsed.reason);
      expect(parsed.value.lockedStart, lines.join()).toBe(expected);
    }
  });

  it('refuses any other value, so a typo never opens a start', () => {
    for (const value of ["'false'", '0', 'null', '[]']) {
      expect(parseDefinition(bot(`locked_start: ${value}`)), value).toMatchObject({ ok: false, reason: 'locked_start-invalid' });
    }
  });

  it('is documented in the template, commented out so the default stays locked', () => {
    const text = readFileSync(TEMPLATE, 'utf8').replace('id: <your-bot-id>', 'id: example-bot');
    expect(text).toContain('# locked_start: false');
    expect(parseDefinition(text)).toMatchObject({ ok: true, value: { lockedStart: true } });
    expect(parseDefinition(text.replace('# locked_start: false', 'locked_start: false'))).toMatchObject({ ok: true, value: { lockedStart: false } });
  });
});

describe('secret_max_age key', () => {
  const bot = (line: string) => `---\nid: b\ntrigger: {kind: manual}\n${line}\n---\nbody\n`;

  it('reads off, the year default, a day count and both bounds, and refuses every other value', () => {
    const cases: Array<[string, number | null | 'refused']> = [
      ['', null],
      ['secret_max_age: null', null],
      ['secret_max_age: false', null],
      ['secret_max_age: true', 365],
      ['secret_max_age: 30', 30],
      ['secret_max_age: 1', 1],
      ['secret_max_age: 3650', 3650],
      ['secret_max_age: 0', 'refused'],
      ['secret_max_age: -1', 'refused'],
      ['secret_max_age: 1.5', 'refused'],
      ['secret_max_age: "30d"', 'refused'],
    ];
    for (const [line, expected] of cases) {
      const parsed = parseDefinition(bot(line));
      if (expected === 'refused') {
        expect(parsed, line).toMatchObject({ ok: false, reason: 'secret_max_age-invalid' });
      } else {
        if (!parsed.ok) throw new Error(`${line}: ${parsed.reason}`);
        expect(parsed.value.secretMaxAgeDays, line).toBe(expected);
      }
    }
  });
});

describe('live steps', () => {
  const bot = (...lines: string[]) => ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');

  it('is on when the key is absent and off when it says false', () => {
    expect(parseDefinition(bot())).toMatchObject({ ok: true, value: { liveSteps: true } });
    expect(parseDefinition(bot('live_steps: true'))).toMatchObject({ ok: true, value: { liveSteps: true } });
    expect(parseDefinition(bot('live_steps: false'))).toMatchObject({ ok: true, value: { liveSteps: false } });
  });

  it('refuses a text value by name', () => {
    expect(parseDefinition(bot('live_steps: sometimes'))).toMatchObject({ ok: false, reason: 'live_steps-invalid' });
    expect(parseDefinition(bot('live_steps: "false"'))).toMatchObject({ ok: false, reason: 'live_steps-invalid' });
  });
});

describe('checkExecutorBounds', () => {
  // Read from the executor schema so the test follows the executor's own bound.
  const ceiling = (executorConfigSchema.shape.timeoutSeconds.unwrap() as unknown as { maxValue: number }).maxValue;

  it('accepts the default runtime and budget', () => {
    expect(checkExecutorBounds({ runtime: { ...DEFAULT_RUNTIME }, budget: { ...DEFAULT_BUDGET } })).toEqual({ ok: true, value: null });
  });

  it('refuses an unknown executor kind and a timeout one past the executor ceiling', () => {
    expect(checkExecutorBounds({ runtime: { kind: 'cli-unknown' }, budget: { ...DEFAULT_BUDGET } }))
      .toMatchObject({ ok: false, reason: 'runtime-kind-unknown' });
    expect(Number.isInteger(ceiling)).toBe(true);
    expect(checkExecutorBounds({ runtime: { ...DEFAULT_RUNTIME }, budget: { ...DEFAULT_BUDGET, timeoutSeconds: ceiling } }).ok).toBe(true);
    expect(checkExecutorBounds({ runtime: { ...DEFAULT_RUNTIME }, budget: { ...DEFAULT_BUDGET, timeoutSeconds: ceiling + 1 } }))
      .toMatchObject({ ok: false, reason: 'budget.timeoutSeconds-out-of-bounds' });
  });
});

describe('memory key', () => {
  it('boolean', () => {
    // A cli runtime keeps the memory key the only thing the definition varies.
    const bot = (...lines: string[]) =>
      ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');

    const absent = parseDefinition(bot());
    if (!absent.ok) throw new Error(absent.reason);
    expect(absent.value.memory).toBe(true);

    const off = parseDefinition(bot('memory: false'));
    if (!off.ok) throw new Error(off.reason);
    expect(off.value.memory).toBe(false);

    const on = parseDefinition(bot('memory: true'));
    if (!on.ok) throw new Error(on.reason);
    expect(on.value.memory).toBe(true);

    expect(parseDefinition(bot('memory: maybe'))).toMatchObject({ ok: false, reason: 'memory-invalid' });
    expect(parseDefinition(bot('memory: 1'))).toMatchObject({ reason: 'memory-invalid' });
  });
});

describe('parseDefinition', () => {
  // A cli runtime keeps the skills key the only thing the definition varies.
  const bot = (...lines: string[]) =>
    ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');

  it('carries the skills list', () => {
    const one = parseDefinition(bot('skills: [sk-code]'));
    if (!one.ok) throw new Error(one.reason);
    expect(one.value.skills).toEqual(['sk-code']);

    const two = parseDefinition(bot('skills: [sk-code, sk-doc]'));
    if (!two.ok) throw new Error(two.reason);
    expect(two.value.skills).toEqual(['sk-code', 'sk-doc']);
  });

  it('defaults skills to an empty list', () => {
    const absent = parseDefinition(bot());
    if (!absent.ok) throw new Error(absent.reason);
    expect(absent.value.skills).toEqual([]);

    const empty = parseDefinition(bot('skills: []'));
    if (!empty.ok) throw new Error(empty.reason);
    expect(empty.value.skills).toEqual([]);
  });

  it('refuses a skills value that is not a list', () => {
    expect(parseDefinition(bot('skills: sk-code'))).toMatchObject({
      ok: false,
      reason: 'skills-name-invalid',
      detail: 'not a list',
    });
    expect(parseDefinition(bot('skills: [sk-code, sk-code]'))).toMatchObject({ ok: false, reason: 'skills-duplicate' });
    expect(parseDefinition(bot('skills: [Sk-Code]'))).toMatchObject({ ok: false, reason: 'skills-name-invalid' });
  });

  it('keeps reference entries apart from the inline names, and refuses one outside .skilled/skills', () => {
    const mixed = parseDefinition(bot('skills: [sk-doc, {ref: sk-code/sk-code-review}]'));
    if (!mixed.ok) throw new Error(mixed.reason);
    expect(mixed.value.skills).toEqual(['sk-doc']);
    expect(mixed.value.skillReferences).toEqual(['sk-code/sk-code-review']);
    expect(parseDefinition(bot('skills: [{ref: ../outside}]'))).toMatchObject({ ok: false, reason: 'skills-ref-outside', detail: '../outside' });
  });
});

describe('WF-07 event start', () => {
  const START = '{kind: event, source: clickup, events: [taskStatusUpdated], field: {path: history_items.0.after.status, equals: "code review"}}';

  function eventBot(start: string): string {
    return [
      '---',
      'id: review-on-status',
      'routine:',
      '  what: review a task once it moves to code review',
      '  starts:',
      `    - ${start}`,
      '  does: act',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      '---',
      'Review the task the event names.',
    ].join('\n');
  }

  it('parses a ClickUp taskStatusUpdated start on the after status', () => {
    const result = parseDefinition(eventBot(START));
    if (!result.ok) throw new Error(result.reason);
    const start = { kind: 'event', source: 'clickup', events: ['taskStatusUpdated'], field: { path: 'history_items.0.after.status', equals: 'code review' } };
    expect(result.value.trigger).toEqual(start);
    expect(result.value.routine?.starts).toEqual([start]);
  });

  it('refuses an unknown source by name', () => {
    expect(parseDefinition(eventBot(START.replace('clickup', 'jira')))).toMatchObject({ ok: false, reason: 'routine-event-source-unknown' });
    expect(parseTrigger({ kind: 'event', events: ['taskStatusUpdated'] })).toMatchObject({ ok: false, reason: 'routine-event-source-unknown' });
  });

  it('parses an event start declared as the top-level trigger', () => {
    const result = parseDefinition([
      '---',
      'id: review-on-status',
      'trigger: {kind: event, source: clickup, events: [taskStatusUpdated]}',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      '---',
      'Review the task the event names.',
    ].join('\n'));
    if (!result.ok) throw new Error(result.reason);
    expect(result.value.trigger).toEqual({ kind: 'event', source: 'clickup', events: ['taskStatusUpdated'], field: null });
    expect(result.value.routine).toBeNull();
  });

  it('checks the event types and the one field', () => {
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: [] })).toMatchObject({ ok: false, reason: 'trigger-events-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: [''] })).toMatchObject({ ok: false, reason: 'trigger-events-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a\tb'] })).toMatchObject({ ok: false, reason: 'trigger-events-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a\nb'] })).toMatchObject({ ok: false, reason: 'trigger-events-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['taskStatusUpdated '] })).toMatchObject({ ok: false, reason: 'trigger-events-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'], field: { path: 'a..b', equals: 'x' } })).toMatchObject({ ok: false, reason: 'trigger-field-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'], field: { path: 'a', equals: '' } })).toMatchObject({ ok: false, reason: 'trigger-field-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'], field: { path: 'a', equals: 'x', extra: 1 } })).toEqual({ ok: false, reason: 'unknown-key', detail: 'trigger.field.extra' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'], name: 'x' })).toEqual({ ok: false, reason: 'unknown-key', detail: 'trigger.name' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: Array.from({ length: 21 }, (_, index) => `e${index}`) })).toMatchObject({ ok: false, reason: 'trigger-events-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: Array.from({ length: 20 }, (_, index) => `e${index}`) })).toMatchObject({ ok: true });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'.repeat(129)] })).toMatchObject({ ok: false, reason: 'trigger-events-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'.repeat(128)] })).toMatchObject({ ok: true });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'], field: { path: 'a', equals: 'x'.repeat(257) } })).toMatchObject({ ok: false, reason: 'trigger-field-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'], field: { path: 'a', equals: 'x'.repeat(256) } })).toMatchObject({ ok: true });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'], field: { path: 'a.b.c.d.e.f.g.h.i', equals: 'x' } })).toMatchObject({ ok: false, reason: 'trigger-field-invalid' });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'], field: { path: 'a.b.c.d.e.f.g.h', equals: 'x' } })).toMatchObject({ ok: true });
    expect(parseTrigger({ kind: 'event', source: 'clickup', events: ['a'] })).toEqual({ ok: true, value: { kind: 'event', source: 'clickup', events: ['a'], field: null } });
  });

  it('lists event among the trigger kinds and clickup as the one source', () => {
    expect(TRIGGER_KINDS).toContain('event');
    expect(EVENT_SOURCES).toEqual(['clickup']);
  });
});

describe('WF-15 cursor key', () => {
  const bot = (trigger: string, ...lines: string[]) =>
    ['---', 'id: b', trigger, 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');

  it('reads true or false and is false when absent', () => {
    const absent = parseDefinition(bot('trigger: {kind: cron, expression: "0 9 * * *"}'));
    if (!absent.ok) throw new Error(absent.reason);
    expect(absent.value.cursor).toBe(false);

    const on = parseDefinition(bot('trigger: {kind: cron, expression: "0 9 * * *"}', 'cursor: true'));
    if (!on.ok) throw new Error(on.reason);
    expect(on.value.cursor).toBe(true);

    const off = parseDefinition(bot('trigger: {kind: cron, expression: "0 9 * * *"}', 'cursor: false'));
    if (!off.ok) throw new Error(off.reason);
    expect(off.value.cursor).toBe(false);

    expect(parseDefinition(bot('trigger: {kind: cron, expression: "0 9 * * *"}', 'cursor: maybe'))).toMatchObject({ ok: false, reason: 'cursor-invalid' });
    expect(parseDefinition(bot('trigger: {kind: cron, expression: "0 9 * * *"}', 'cursor: 1'))).toMatchObject({ ok: false, reason: 'cursor-invalid' });
  });

  it('refuses a cursor on a bot whose trigger is not cron', () => {
    expect(parseDefinition(bot('trigger: {kind: manual}', 'cursor: true'))).toMatchObject({ ok: false, reason: 'cursor-needs-cron' });
    expect(parseDefinition(bot('trigger: {kind: manual}', 'cursor: false'))).toMatchObject({ ok: true });

    // The event start is the trigger, so the cron start beside it does not earn a cursor.
    const polled = parseDefinition([
      '---',
      'id: b',
      'routine:',
      '  what: the review',
      '  starts:',
      '    - {kind: cron, expression: "*/30 * * * *"}',
      '    - {kind: event, source: clickup, events: [taskStatusUpdated]}',
      '  does: tell',
      'cursor: true',
      'runtime: {kind: cli-codex}',
      '---',
      'body',
      '',
    ].join('\n'));
    expect(polled).toMatchObject({ ok: false, reason: 'cursor-needs-cron' });
  });
});

describe('catch_up key', () => {
  const bot = (trigger: string, ...lines: string[]) =>
    ['---', 'id: b', trigger, 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');
  const CRON = 'trigger: {kind: cron, expression: "0 9 * * *"}';

  it('reads catch_up as run, skip or minutes, and run when absent', () => {
    for (const [line, expected] of [[null, 'run'], ['catch_up: run', 'run'], ['catch_up: skip', 'skip'], ['catch_up: 90', 90]] as const) {
      const parsed = parseDefinition(line === null ? bot(CRON) : bot(CRON, line));
      if (!parsed.ok) throw new Error(parsed.reason);
      expect(parsed.value.catchUp).toBe(expected);
    }
    for (const value of ['later', '0', '1.5', '10081']) {
      expect(parseDefinition(bot(CRON, `catch_up: ${value}`))).toMatchObject({ ok: false, reason: 'catch_up-invalid' });
    }
  });

  it('refuses catch_up on a bot whose trigger is not cron, except the default run', () => {
    expect(parseDefinition(bot('trigger: {kind: manual}', 'catch_up: skip'))).toMatchObject({ ok: false, reason: 'catch_up-needs-cron' });
    expect(parseDefinition(bot('trigger: {kind: manual}', 'catch_up: run'))).toMatchObject({ ok: true });
  });
});

describe('deliver key', () => {
  const bot = (...lines: string[]) => ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');

  it('reads deliver: pull-request with its base, and leaves a bot that does not opt in without the field', () => {
    const on = parseDefinition(bot('isolation: worktree', 'deliver: pull-request', 'base: release/2026'));
    if (!on.ok) throw new Error(on.reason);
    expect(on.value.pullRequest).toEqual({ base: 'release/2026' });
    const absent = parseDefinition(bot('isolation: worktree'));
    if (!absent.ok) throw new Error(absent.reason);
    expect(Object.keys(absent.value)).not.toContain('pullRequest');
  });

  it('refuses another value, a missing or unsafe base, a base on its own and a shared run', () => {
    expect(parseDefinition(bot('deliver: push', 'base: main'))).toMatchObject({ ok: false, reason: 'deliver-invalid' });
    expect(parseDefinition(bot('deliver: pull-request'))).toMatchObject({ ok: false, reason: 'base-missing' });
    for (const base of ['-main', '../main', 'main/', 'a..b', 'main.lock', 'has space', '7']) {
      expect(parseDefinition(bot('deliver: pull-request', `base: ${base}`)), base).toMatchObject({ ok: false, reason: 'base-invalid' });
    }
    expect(parseDefinition(bot('base: main'))).toMatchObject({ ok: false, reason: 'base-needs-deliver' });
    expect(parseDefinition(bot('isolation: shared', 'deliver: pull-request', 'base: main'))).toMatchObject({ ok: false, reason: 'deliver-needs-worktree' });
  });
});

describe('max_output_mib', () => {
  const bot = (...lines: string[]) => ['---', 'id: b', 'trigger: {kind: manual}', ...lines, '---', 'body', ''].join('\n');

  it('max_output_mib: keeps a whole number from 1 to 1024 and reads absent as no ceiling', () => {
    const absent = parseDefinition(bot('runtime: {kind: cli-codex}'));
    if (!absent.ok) throw new Error(absent.reason);
    expect(absent.value.maxOutputMib).toBeNull();
    for (const [value, kept] of [['1', 1], ['1024', 1024]] as const) {
      const parsed = parseDefinition(bot('runtime: {kind: cli-codex}', `max_output_mib: ${value}`));
      if (!parsed.ok) throw new Error(parsed.reason);
      expect(parsed.value.maxOutputMib, value).toBe(kept);
    }
  });

  it('max_output_mib: refuses a value outside the range or not a whole number', () => {
    for (const value of ['0', '1025', '1.5', '"big"']) {
      expect(parseDefinition(bot('runtime: {kind: cli-codex}', `max_output_mib: ${value}`)), value)
        .toMatchObject({ ok: false, reason: 'max_output_mib-invalid' });
    }
  });

  it('max_output_mib: refuses the key on a kind that writes nothing until it ends', () => {
    expect(parseDefinition(bot('runtime: {kind: cli-pi}', 'max_output_mib: 8')))
      .toMatchObject({ ok: false, reason: 'max_output_mib-unsupported' });
  });
});

describe('limits on the kinds that show no steps on stdout', () => {
  const limited = (kind: string, line: string) => parseDefinition(
    ['---', 'id: b', 'trigger: {kind: manual}', `runtime: {kind: ${kind}}`, 'sandbox: read-only', line, '---', 'body', ''].join('\n'),
  );

  it('limits: takes a stall bound for Pi and Vibe and an output ceiling for Vibe', () => {
    expect(limited('cli-pi', 'stall_minutes: 5')).toMatchObject({ ok: true, value: { stallMinutes: 5 } });
    expect(limited('cli-mistral-vibe', 'stall_minutes: 5')).toMatchObject({ ok: true, value: { stallMinutes: 5 } });
    expect(limited('cli-mistral-vibe', 'max_output_mib: 8')).toMatchObject({ ok: true, value: { maxOutputMib: 8 } });
  });

  it('limits: refuses what cannot be seen while the kind works', () => {
    expect(limited('cli-pi', 'max_output_mib: 8')).toMatchObject({ ok: false, reason: 'max_output_mib-unsupported' });
    for (const kind of ['cli-pi', 'cli-mistral-vibe']) {
      expect(limited(kind, 'stuck_repeats: 5'), kind).toMatchObject({ ok: false, reason: 'stuck_repeats-unsupported' });
    }
    for (const [line, reason] of [['stall_minutes: 5', 'stall_minutes-unsupported'], ['stuck_repeats: 5', 'stuck_repeats-unsupported'], ['max_output_mib: 8', 'max_output_mib-unsupported']] as const) {
      expect(limited('native', line), line).toMatchObject({ ok: false, reason });
    }
  });
});

describe('delegate declarations', () => {
  const bot = (runtime: string, ...lines: string[]) => parseDefinition(
    ['---', 'id: b', 'trigger: {kind: manual}', `runtime: ${runtime}`, ...lines, '---', 'body', ''].join('\n'),
  );

  it('refuses an executor block with no delegate or a null delegate', () => {
    expect(bot('{kind: cli-claude-code}', 'executor: {}')).toMatchObject({ ok: false, reason: 'executor-invalid' });
    expect(bot('{kind: cli-claude-code}', 'executor: {delegate: null}')).toMatchObject({ ok: false, reason: 'executor-invalid' });
  });

  it('accepts one delegate value across every key and refuses disagreeing declarations', () => {
    expect(bot('{kind: cli-codex, delegate: codex-cloud}', 'delegate: codex-cloud', 'executor: {delegate: codex-cloud}'))
      .toMatchObject({ ok: true, value: { delegate: 'codex-cloud' } });

    const conflicts = [
      bot('{kind: cli-claude-code, delegate: claude-cloud}', 'delegate: codex-cloud'),
      bot('{kind: cli-claude-code}', 'delegate: claude-cloud', 'executor: {delegate: codex-cloud}'),
      bot('{kind: cli-claude-code, delegate: claude-cloud}', 'executor: {delegate: codex-cloud}'),
    ];
    for (const conflict of conflicts) {
      expect(conflict).toMatchObject({ ok: false, reason: 'delegate-invalid' });
    }
  });

  it('refuses gateway: true and metered: true beside a delegate', () => {
    expect(bot('{kind: cli-claude-code}', 'delegate: claude-cloud', 'gateway: true'))
      .toMatchObject({ ok: false, reason: 'delegate-gateway-conflict' });
    expect(bot('{kind: cli-claude-code}', 'delegate: claude-cloud', 'metered: true'))
      .toMatchObject({ ok: false, reason: 'delegate-metered-conflict' });
  });
});

describe('browser key', () => {
  const bot = (...lines: string[]) => ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', ...lines, '---', 'body', ''].join('\n');

  it('browser: is off and leaves no field when the key is absent or false', () => {
    for (const lines of [[], ['browser: false']] as const) {
      const parsed = parseDefinition(bot(...lines));
      if (!parsed.ok) throw new Error(parsed.reason);
      expect(parsed.value.browser, lines.join()).toBeUndefined();
      expect('browser' in parsed.value, lines.join()).toBe(false);
    }
  });

  it('browser: true carries the field and keeps the sites beside it', () => {
    const parsed = parseDefinition(bot('browser: true', 'egress: {allow: [example.com]}'));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.value.browser).toBe(true);
    expect(parsed.value.egress).toEqual({ allow: ['example.com'] });
  });

  it('browser: true needs sites in the egress list of the bot', () => {
    expect(parseDefinition(bot('browser: true'))).toMatchObject({ ok: false, reason: 'browser-needs-sites' });
    expect(parseDefinition(bot('browser: true', 'egress: {allow: []}'))).toMatchObject({ ok: false, reason: 'browser-needs-sites' });
    expect(parseDefinition(bot('browser: true', 'egress: {}'))).toMatchObject({ ok: false, reason: 'browser-needs-sites' });
    // A bot that does not ask for the browser owes no sites.
    expect(parseDefinition(bot('browser: false'))).toMatchObject({ ok: true });
    expect(parseDefinition(bot())).toMatchObject({ ok: true });
  });

  it('browser: refuses a value that is not a boolean', () => {
    for (const value of ['', 'null', 'yes please', '1', '"true"', '[true]', '{on: true}']) {
      expect(parseDefinition(bot(`browser: ${value}`)), value).toMatchObject({ ok: false, reason: 'browser-invalid' });
    }
  });

  it('collect: names a browser defect once beside the other defects of the file', () => {
    const text = ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'budget: {maxIterations: 0}', 'enabled: "no"', 'browser: true', '---', 'body', ''].join('\n');
    expect(collectDefinition(text).refusals.map((refusal) => refusal.reason)).toEqual([
      'budget.maxIterations-invalid',
      'enabled-invalid',
      'browser-needs-sites',
    ]);
    // A refused browser value names that defect alone and never a second one about sites.
    const refused = collectDefinition(bot('browser: "yes"')).refusals.map((refusal) => refusal.reason);
    expect(refused).toEqual(['browser-invalid']);
    // A refused egress list names that defect alone and never a second one about sites.
    const badEgress = collectDefinition(bot('browser: true', 'egress: {allow: [7]}')).refusals.map((refusal) => refusal.reason);
    expect(badEgress).toEqual(['egress-invalid']);
  });

  it('checkBrowser: passes a bot that asks for no browser on any host', () => {
    expect(checkBrowser({}, defaultRepoConfig(), 'darwin')).toEqual({ ok: true, value: null });
    expect(checkBrowser({ browser: undefined }, defaultRepoConfig(), 'darwin')).toEqual({ ok: true, value: null });
  });

  it('checkBrowser: refuses a browser bot when egress enforcement is off', () => {
    expect(checkBrowser({ browser: true }, defaultRepoConfig(), 'linux')).toMatchObject({ ok: false, reason: 'browser-needs-egress' });
    const off = { ...defaultRepoConfig(), egress: { enforce: false, allow: ['example.com'] } };
    expect(checkBrowser({ browser: true }, off, 'linux')).toMatchObject({ ok: false, reason: 'browser-needs-egress' });
    // Egress is named first when the host is wrong as well because the proxy is the only way out.
    expect(checkBrowser({ browser: true }, off, 'darwin')).toMatchObject({ ok: false, reason: 'browser-needs-egress' });
  });

  it('checkBrowser: refuses a browser bot off Linux and passes one on Linux with enforcement on', () => {
    const on = { ...defaultRepoConfig(), egress: { enforce: true, allow: ['example.com'] } };
    expect(checkBrowser({ browser: true }, on, 'darwin')).toMatchObject({ ok: false, reason: 'browser-needs-linux', detail: expect.stringContaining('darwin') });
    expect(checkBrowser({ browser: true }, on, 'linux')).toEqual({ ok: true, value: null });
  });
});

describe('the poll_catch_up key', () => {
  /** A bot whose cron start beside its clickup event start polls the intake, with an optional extra frontmatter line. */
  const pollBot = (extra = '') =>
    [
      '---',
      'id: b',
      'routine:',
      '  what: review a task that reached code review',
      '  starts:',
      '    - {kind: event, source: clickup, events: [taskStatusUpdated]}',
      '    - {kind: cron, expression: "*/30 * * * *"}',
      '  does: act',
      ...(extra === '' ? [] : [extra]),
      '---',
      'body',
      '',
    ].join('\n');

  it('poll_catch_up: parses the limits in range and reads the key absent as off', () => {
    const rows: Array<[string, { maxAgeDays: number; maxTasks: number }]> = [
      ['poll_catch_up: {max_age_days: 1, max_tasks: 1}', { maxAgeDays: 1, maxTasks: 1 }],
      ['poll_catch_up: {max_age_days: 365, max_tasks: 5000}', { maxAgeDays: 365, maxTasks: 5000 }],
      ['poll_catch_up: {max_age_days: 30, max_tasks: 100}', { maxAgeDays: 30, maxTasks: 100 }],
    ];
    for (const [line, expected] of rows) {
      const result = parseDefinition(pollBot(line));
      if (!result.ok) throw new Error(result.reason);
      expect(result.value.pollCatchUp).toEqual(expected);
    }
    const absent = parseDefinition(pollBot());
    if (!absent.ok) throw new Error(absent.reason);
    expect(absent.value.pollCatchUp).toBeNull();
  });

  it('refuses a bad poll_catch_up with a fixed reason', () => {
    const rows: Array<[string, string]> = [
      ['poll_catch_up: {max_age_days: 30}', 'poll_catch_up-invalid'],
      ['poll_catch_up: {max_tasks: 100}', 'poll_catch_up-invalid'],
      ['poll_catch_up: {max_age_days: 0, max_tasks: 100}', 'poll_catch_up-invalid'],
      ['poll_catch_up: {max_age_days: 366, max_tasks: 100}', 'poll_catch_up-invalid'],
      ['poll_catch_up: {max_age_days: 30, max_tasks: 0}', 'poll_catch_up-invalid'],
      ['poll_catch_up: {max_age_days: 30, max_tasks: 5001}', 'poll_catch_up-invalid'],
      ['poll_catch_up: {max_age_days: 1.5, max_tasks: 100}', 'poll_catch_up-invalid'],
      ['poll_catch_up: {max_age_days: 30, max_tasks: 100, extra: 1}', 'poll_catch_up-invalid'],
      ['poll_catch_up: true', 'poll_catch_up-invalid'],
      ['poll_catch_up: {max_age_days: 30, max_tasks: 100}', 'poll_catch_up-needs-poll'],
    ];
    for (const [line, reason] of rows) {
      // The last row names the key on a bot that holds no poll start.
      const text = reason === 'poll_catch_up-needs-poll' ? `---\nid: b\ntrigger: {kind: manual}\n${line}\n---\nbody\n` : pollBot(line);
      expect(parseDefinition(text)).toMatchObject({ ok: false, reason });
    }
    // A clickup event bot without a cron start beside it polls nothing, so the key is refused there too.
    const noCron = parseDefinition(
      ['---', 'id: b', 'trigger: {kind: event, source: clickup, events: [taskStatusUpdated]}', 'poll_catch_up: {max_age_days: 30, max_tasks: 100}', '---', 'body', ''].join('\n'),
    );
    expect(noCron).toMatchObject({ ok: false, reason: 'poll_catch_up-needs-poll' });
  });
});
