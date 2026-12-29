// ───────────────────────────────────────────────────────────────────
// MODULE: Run Cost Tests
// ───────────────────────────────────────────────────────────────────
//
// The cost of a run is read from what its executor printed. The fixtures
// hold usage fields only. Two are trimmed from recorded runs: an OpenCode
// stream that printed `cost: 0` for a model it held no price for, and a Vibe
// outcome record. The Claude, Codex and smaller OpenCode streams follow each
// CLI's documented event shape. No case starts an executor or reads a billing
// account. The cases cover a reported figure, a zero printed beside real
// tokens, a priced token count, a model the table does not price, output
// with no usage, a broken stream, a torn last line, several usage events in
// one run, the billing basis and the time a parse takes.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { billingBasis, costFor, costSourceBasis, PRICE_TABLE, priceUsage, readRunCost, STDOUT_READ_BYTES, unpricedSource, VIBE_EXPORT_FILE } from '../lib/run-cost.js';
import { stressIt } from './stress-support.js';
import { cleanupTemp, tempDir } from './support.js';

afterEach(cleanupTemp);

const FIXTURES = resolve(import.meta.dirname, 'fixtures', 'run-cost');
const TOKENS = `tokens@${PRICE_TABLE.pricedAt}`;

function fixture(name: string): string {
  return readFileSync(resolve(FIXTURES, name), 'utf8');
}

describe('a cost the executor reported', () => {
  it('takes the claude result total as is and names the billing basis', () => {
    expect(costFor('cli-claude-code', fixture('claude-stream.jsonl'), 'claude-opus-5-5', 'subscription')).toEqual({ costUsd: 0.0421, costSource: 'executor@subscription' });
  });

  it('keeps the last claude result, because its total already covers the session', () => {
    const output = `${fixture('claude-stream.jsonl')}{"type":"result","total_cost_usd":0.05}\n`;
    expect(costFor('cli-claude-code', output, null)).toEqual({ costUsd: 0.05, costSource: 'executor@unknown' });
  });

  it('sums the opencode step costs of a run with several steps', () => {
    expect(costFor('cli-opencode', fixture('opencode-steps.jsonl'), 'opencode-go/deepseek-v4.1-flash')).toEqual({ costUsd: 0.0156, costSource: 'executor@unknown' });
  });

  it('keeps a genuine zero only when no token was used', () => {
    expect(costFor('cli-claude-code', '{"type":"result","total_cost_usd":0,"usage":{"input_tokens":0,"output_tokens":0}}\n', null).costUsd).toBe(0);
  });
});

describe('a zero printed beside real tokens is not a known cost', () => {
  it('reads a recorded opencode run that printed cost 0 for an unpriced model as unpriced, never as free', () => {
    expect(costFor('cli-opencode', fixture('opencode-real-unpriced.jsonl'), 'openai/gpt-5.6-sol-fast')).toEqual({ costUsd: null, costSource: 'unpriced:openai/gpt-5.6-sol-fast' });
  });

  it('prices that run from its tokens when the table holds the model', () => {
    // 115,473 fresh input at $5, 212,992 cache reads at $0.50 and 1,163 output plus 357 reasoning at $30 per million tokens.
    expect(costFor('cli-opencode', fixture('opencode-real-unpriced.jsonl'), 'openai/gpt-5.6-sol#high')).toEqual({ costUsd: 0.729461, costSource: `${TOKENS}@unknown`, pricingModel: 'openai/gpt-5.6-sol#high' });
  });

  it('reads a claude zero beside real usage as unreported', () => {
    const output = '{"type":"result","total_cost_usd":0,"usage":{"input_tokens":4210,"output_tokens":512}}\n';
    expect(costFor('cli-claude-code', output, null)).toEqual({ costUsd: null, costSource: 'unreported' });
  });

  it('reads a recorded vibe record with cost 0 and real tokens as unpriced at the model it names', () => {
    expect(costFor('cli-mistral-vibe', fixture('vibe-export.json'), null)).toEqual({ costUsd: null, costSource: 'unpriced:deepseek-flash' });
  });

  it('takes a vibe cost the record reported', () => {
    expect(costFor('cli-mistral-vibe', '{"cost_usd":0.0123,"usage":{"input_tokens":10,"output_tokens":2}}', null, 'metered')).toEqual({ costUsd: 0.0123, costSource: 'executor@metered' });
  });
});

describe('basis of a cost source', () => {
  it('names metered, subscription, unknown or gateway from every producer form and null for a missing figure', () => {
    expect(costSourceBasis('executor@metered')).toBe('metered');
    expect(costSourceBasis('executor@subscription')).toBe('subscription');
    expect(costSourceBasis('executor@unknown')).toBe('unknown');
    expect(costSourceBasis(`tokens@${PRICE_TABLE.pricedAt}@metered`)).toBe('metered');
    expect(costSourceBasis(`tokens@${PRICE_TABLE.pricedAt}@subscription`)).toBe('subscription');
    expect(costSourceBasis(`tokens@${PRICE_TABLE.pricedAt}@unknown`)).toBe('unknown');
    expect(costSourceBasis('gateway')).toBe('gateway');
    expect(costSourceBasis('unreported')).toBeNull();
    expect(costSourceBasis('unpriced:claude-test-model')).toBeNull();
    expect(costSourceBasis('parse-error')).toBeNull();
    expect(costSourceBasis(null)).toBeNull();
    expect(costSourceBasis(undefined)).toBeNull();
    expect(costSourceBasis('')).toBeNull();
    expect(costSourceBasis('executor@other')).toBeNull();
    expect(costSourceBasis('tokens@not-a-date@metered')).toBeNull();
    expect(costSourceBasis('executor')).toBeNull();
  });
});

describe('a cost priced from token counts', () => {
  it('prices the codex turn at the dated table rate', () => {
    // 16,000 fresh input at $2, 8,000 cached at $0.20 and 1,200 output at $10 per million tokens.
    const cost = costFor('cli-codex', fixture('codex-exec.jsonl'), 'gpt-6-sol', 'subscription');
    expect(cost).toEqual({ costUsd: 0.0456, costSource: 'tokens@2026-12-12@subscription', pricingModel: 'gpt-6-sol' });
  });

  it('names the model a parser read from the output over the model the run was given', () => {
    // The vibe record names the model it ran, so that model's rate prices the counts and is the one recorded.
    const record = '{"cost_usd":0,"usage":{"input_tokens":24000,"cached_input_tokens":8000,"output_tokens":1200},"config":{"active_model":"gpt-6-sol"}}';
    expect(costFor('cli-mistral-vibe', record, 'gpt-6-luna', 'metered')).toEqual({ costUsd: 0.0456, costSource: 'tokens@2026-12-12@metered', pricingModel: 'gpt-6-sol' });
  });

  it('sums the token counts of several usage events before pricing them', () => {
    const turn = fixture('codex-exec.jsonl');
    expect(costFor('cli-codex', `${turn}${turn}`, 'gpt-6-sol').costUsd).toBe(0.0912);
  });

  it('names the model the table does not price and keeps the cost unknown', () => {
    expect(costFor('cli-codex', fixture('codex-exec.jsonl'), null)).toEqual({ costUsd: null, costSource: 'unpriced:unknown' });
  });

  it('names the page and the date its prices were read from', () => {
    expect(PRICE_TABLE.sourceUrl).toMatch(/^https:\/\//);
    expect(PRICE_TABLE.pricedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('the one price lookup the gateway and the checker share', () => {
  it('prices a table model past its effort suffix and provider prefix, and names any other model unpriced', () => {
    expect(unpricedSource('gpt-6-sol')).toBeNull();
    expect(unpricedSource('openai/gpt-6-sol#high')).toBeNull();
    expect(priceUsage('gpt-6-sol', { input: 2_000, cachedInput: 1_000, output: 500 })).toBe(0.0092);
    expect(unpricedSource('claude-test-model')).toBe('unpriced:claude-test-model');
    expect(priceUsage('claude-test-model', { input: 1, cachedInput: 0, output: 1 })).toBeNull();
    // No model at all reads as unknown, the same word the post-run capture writes.
    expect(unpricedSource(null)).toBe('unpriced:unknown');
    expect(unpricedSource('  ')).toBe('unpriced:unknown');
  });
});

describe('a cost that is not known', () => {
  it('is unreported, never zero, for a kind whose output carries no usage', () => {
    expect(costFor('cli-pi', 'All tidy.\n', 'gpt-6-sol')).toEqual({ costUsd: null, costSource: 'unreported' });
    expect(costFor('native', '', null)).toEqual({ costUsd: null, costSource: 'unreported' });
  });

  it('is unreported for empty output and for plain codex text', () => {
    expect(costFor('cli-claude-code', '', null)).toEqual({ costUsd: null, costSource: 'unreported' });
    // A codex run without its JSON event stream prints only the answer, which may itself be JSON.
    expect(costFor('cli-codex', 'All tidy.\n{"done": true}\n{\n  "nested": 1\n}\n', 'gpt-6-sol')).toEqual({ costUsd: null, costSource: 'unreported' });
  });

  it('is a parse error for a stream with a broken line inside it, and never throws', () => {
    const broken = `${fixture('claude-truncated.jsonl')}{"type":"system"}\n`;
    expect(costFor('cli-claude-code', broken, null)).toEqual({ costUsd: null, costSource: 'parse-error' });
    expect(costFor('cli-claude-code', '{"type":"result","total_cost_usd":"0.04"}\n', null)).toEqual({ costUsd: null, costSource: 'parse-error' });
    expect(costFor('cli-codex', '{"type":"turn.completed","usage":{"input_tokens":-5}}\n', 'gpt-6-sol')).toEqual({ costUsd: null, costSource: 'parse-error' });
    expect(costFor('cli-mistral-vibe', '{"cost_usd":', null)).toEqual({ costUsd: null, costSource: 'parse-error' });
  });

  it('reads a torn last line as the end of a killed stream, keeping the steps before it', () => {
    expect(costFor('cli-claude-code', fixture('claude-truncated.jsonl').trimEnd(), null)).toEqual({ costUsd: null, costSource: 'unreported' });
    const steps = fixture('opencode-steps.jsonl');
    expect(costFor('cli-opencode', `${steps}{"type":"step_finish","part":{"cost":0.9`, null)).toEqual({ costUsd: 0.0156, costSource: 'executor@unknown' });
  });
});

describe('a zero with no usage record', () => {
  it('is unreported, never a known zero, for each kind that prints one', () => {
    expect(costFor('cli-opencode', '{"type":"step_finish","part":{"type":"step-finish","cost":0}}\n', null)).toEqual({ costUsd: null, costSource: 'unreported' });
    expect(costFor('cli-claude-code', '{"type":"result","total_cost_usd":0}\n', null)).toEqual({ costUsd: null, costSource: 'unreported' });
    expect(costFor('cli-mistral-vibe', '{"cost_usd":0}', null)).toEqual({ costUsd: null, costSource: 'unreported' });
    expect(costFor('cli-mistral-vibe', '{"cost_usd":0,"usage":{"input_tokens":0,"output_tokens":0}}', null).costUsd).toBe(0);
  });
});

describe('a stream longer than the runner reads', () => {
  it('is unreported for a summed kind rather than a smaller sum, and read from its tail for a total', () => {
    const over = STDOUT_READ_BYTES + 1;
    const steps = fixture('opencode-steps.jsonl');
    expect(readRunCost({ kind: 'cli-opencode', stdout: steps, stdoutBytes: over, model: null, receiptDir: null, env: {} })).toEqual({ costUsd: null, costSource: 'unreported' });
    expect(readRunCost({ kind: 'cli-opencode', stdout: steps, stdoutBytes: steps.length, model: null, receiptDir: null, env: {} }).costUsd).toBe(0.0156);
    expect(readRunCost({ kind: 'cli-claude-code', stdout: fixture('claude-stream.jsonl'), stdoutBytes: over, model: null, receiptDir: null, env: {} }).costUsd).toBe(0.0421);
  });
});

describe('billing basis and the vibe record', () => {
  it('reads a subscription unless the kind finds its API key', () => {
    expect(billingBasis('cli-claude-code', {})).toBe('subscription');
    expect(billingBasis('cli-claude-code', { ANTHROPIC_API_KEY: 'x' })).toBe('metered');
    expect(billingBasis('cli-codex', { OPENAI_API_KEY: 'x' })).toBe('metered');
    expect(billingBasis('cli-claude-code', { ANTHROPIC_API_KEY: '  ' })).toBe('subscription');
    for (const key of ['CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'ANTHROPIC_BEDROCK_BASE_URL', 'ANTHROPIC_VERTEX_PROJECT_ID']) {
      expect(billingBasis('cli-claude-code', { [key]: '1' })).toBe('metered');
    }
    expect(billingBasis('cli-codex', { AZURE_OPENAI_API_KEY: 'x' })).toBe('metered');
    expect(billingBasis('cli-codex', { OPENAI_BASE_URL: 'x' })).toBe('metered');
    expect(billingBasis('cli-mistral-vibe', {}, 'linux')).toBe('subscription');
    expect(billingBasis('cli-mistral-vibe', { MISTRAL_API_KEY: ' ' }, 'linux')).toBe('subscription');
    expect(billingBasis('cli-mistral-vibe', { MISTRAL_API_KEY: 'x' }, 'linux')).toBe('metered');
    expect(billingBasis('cli-mistral-vibe', {}, 'darwin')).toBe('unknown');
    expect(billingBasis('cli-opencode', {})).toBe('unknown');
  });

  it('reads a vibe run from the record its dispatch kept in the receipt folder', () => {
    const receiptDir = tempDir('run-cost-receipts-');
    mkdirSync(receiptDir, { recursive: true });
    expect(readRunCost({ kind: 'cli-mistral-vibe', stdout: '', model: null, receiptDir, env: {}, platform: 'linux' })).toEqual({ costUsd: null, costSource: 'unreported' });
    writeFileSync(join(receiptDir, VIBE_EXPORT_FILE), '{"cost_usd":0.25,"usage":{"input_tokens":900,"output_tokens":40}}');
    expect(readRunCost({ kind: 'cli-mistral-vibe', stdout: '', model: null, receiptDir, env: { MISTRAL_API_KEY: 'x' }, platform: 'linux' })).toEqual({ costUsd: 0.25, costSource: 'executor@metered' });
    expect(readRunCost({ kind: 'cli-mistral-vibe', stdout: '', model: null, receiptDir, env: {}, platform: 'linux' })).toEqual({ costUsd: 0.25, costSource: 'executor@subscription' });
  });
});

describe('parse time', () => {
  stressIt('reads a stream a hundred times the largest fixture in under 50 ms', () => {
    const largest = ['claude-stream.jsonl', 'codex-exec.jsonl', 'opencode-steps.jsonl', 'opencode-real-unpriced.jsonl']
      .map(fixture)
      .sort((a, b) => b.length - a.length)[0] as string;
    const output = largest.repeat(100);
    // One warm read first, so the timing measures the parse and not the module's first call.
    costFor('cli-opencode', fixture('opencode-steps.jsonl'), null);
    const started = performance.now();
    costFor('cli-opencode', output, 'openai/gpt-5.6-sol');
    costFor('cli-claude-code', fixture('claude-stream.jsonl'), null);
    expect(performance.now() - started).toBeLessThan(50);
  });
});
