// ───────────────────────────────────────────────────────────────────
// MODULE: Run Cost Tests
// ───────────────────────────────────────────────────────────────────
//
// The cost of a run is read from what its executor printed. The fixtures
// hold usage fields only: the DeepSeek Harness stream is a recorded run with
// its text events removed, and the Claude, Codex and OpenCode streams follow
// each CLI's documented event shape. No case starts an executor or reads a
// billing account. The cases cover a reported figure, a priced token count,
// a model the table does not price, output with no usage, a broken stream,
// several usage events in one run, and the time a parse takes.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { costFor, PRICE_TABLE } from '../lib/run-cost.js';

const FIXTURES = resolve(import.meta.dirname, 'fixtures', 'run-cost');

function fixture(name: string): string {
  return readFileSync(resolve(FIXTURES, name), 'utf8');
}

describe('a cost the executor reported', () => {
  it('takes the claude result total as is', () => {
    expect(costFor('cli-claude-code', fixture('claude-stream.jsonl'), 'claude-opus-5-5')).toEqual({ costUsd: 0.0421, costSource: 'executor' });
  });

  it('keeps the last claude result, because its total already covers the session', () => {
    const output = `${fixture('claude-stream.jsonl')}{"type":"result","total_cost_usd":0.05}\n`;
    expect(costFor('cli-claude-code', output, null)).toEqual({ costUsd: 0.05, costSource: 'executor' });
  });

  it('sums the opencode step costs of a run with several steps', () => {
    expect(costFor('cli-opencode', fixture('opencode-steps.jsonl'), 'llmgateway/deepseek-v4.1-flash-1017')).toEqual({ costUsd: 0.0156, costSource: 'executor' });
  });
});

describe('a cost priced from token counts', () => {
  it('prices the codex turn at the dated table rate', () => {
    // 16,000 fresh input at $2, 8,000 cached at $0.20 and 1,200 output at $10 per million tokens.
    const cost = costFor('cli-codex', fixture('codex-exec.jsonl'), 'gpt-6-sol');
    expect(cost).toEqual({ costUsd: 0.0456, costSource: `tokens@${PRICE_TABLE.pricedAt}` });
    expect(cost.costSource).toBe('tokens@2026-12-12');
  });

  it('sums the token counts of several usage events before pricing them', () => {
    const turn = fixture('codex-exec.jsonl');
    expect(costFor('cli-codex', `${turn}${turn}`, 'gpt-6-sol').costUsd).toBe(0.0912);
  });

  it('names the model the table does not price and keeps the cost unknown', () => {
    expect(costFor('cli-deepseek-harness', fixture('dsh-route-llmgateway.jsonl'), 'deepseek-v4.1-flash-1017')).toEqual({ costUsd: null, costSource: 'unpriced:deepseek-v4.1-flash-1017' });
    expect(costFor('cli-codex', fixture('codex-exec.jsonl'), null)).toEqual({ costUsd: null, costSource: 'unpriced:unknown' });
  });

  it('names the page and the date its prices were read from', () => {
    expect(PRICE_TABLE.sourceUrl).toMatch(/^https:\/\//);
    expect(PRICE_TABLE.pricedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('a cost that is not known', () => {
  it('is unreported, never zero, for a kind whose output carries no usage', () => {
    expect(costFor('cli-cursor', 'All tidy.\n', 'composer-2')).toEqual({ costUsd: null, costSource: 'unreported' });
    expect(costFor('native', '', null)).toEqual({ costUsd: null, costSource: 'unreported' });
  });

  it('is unreported for empty output and for plain codex text', () => {
    expect(costFor('cli-claude-code', '', null)).toEqual({ costUsd: null, costSource: 'unreported' });
    // A codex run without its JSON event stream prints only the answer, which may itself be JSON.
    expect(costFor('cli-codex', 'All tidy.\n{"done": true}\n{\n  "nested": 1\n}\n', 'gpt-6-sol')).toEqual({ costUsd: null, costSource: 'unreported' });
  });

  it('is a parse error for a stream with a broken line, and never throws', () => {
    expect(costFor('cli-claude-code', fixture('claude-truncated.jsonl'), null)).toEqual({ costUsd: null, costSource: 'parse-error' });
    expect(costFor('cli-claude-code', '{"type":"result","total_cost_usd":"0.04"}\n', null)).toEqual({ costUsd: null, costSource: 'parse-error' });
    expect(costFor('cli-codex', '{"type":"turn.completed","usage":{"input_tokens":-5}}\n', 'gpt-6-sol')).toEqual({ costUsd: null, costSource: 'parse-error' });
  });
});

describe('parse time', () => {
  it('reads a stream a hundred times the largest fixture in under 50 ms', () => {
    const largest = ['claude-stream.jsonl', 'codex-exec.jsonl', 'opencode-steps.jsonl', 'dsh-route-llmgateway.jsonl']
      .map(fixture)
      .sort((a, b) => b.length - a.length)[0] as string;
    const output = largest.repeat(100);
    // One warm read first, so the timing measures the parse and not the module's first call.
    costFor('cli-opencode', fixture('opencode-steps.jsonl'), null);
    const started = performance.now();
    costFor('cli-opencode', output, null);
    costFor('cli-claude-code', fixture('claude-stream.jsonl'), null);
    expect(performance.now() - started).toBeLessThan(50);
  });
});
