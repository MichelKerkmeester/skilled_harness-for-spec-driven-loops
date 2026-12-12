// ───────────────────────────────────────────────────────────────────
// MODULE: Run Cost
// ───────────────────────────────────────────────────────────────────
//
// Reads what one executor run spent from the output it printed, so a run
// record can show its cost before any executor moves to metered billing.
// A kind that prints a dollar figure is taken at its word. A kind that
// prints only token counts is priced from a dated table. Anything else is
// unknown, and an unknown cost is null with a named source, never zero,
// because a zero would read as a free run. Only usage numbers are read: no
// prompt or answer text leaves this module, and a parse error never fails
// the run, it only names itself as the source.

import type { ExecutorKind } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** What a run cost and where that figure came from. */
export interface RunCost {
  /** US dollars, rounded to six places; null when the cost is not known. */
  costUsd: number | null;
  /**
   * `executor` for a figure the executor reported, `tokens@<date>` for one
   * priced from its token counts, or why the cost is null: `unreported`,
   * `unpriced:<model>` or `parse-error`.
   */
  costSource: string;
}

/** Token counts summed over a run. `cachedInput` is the part of `input` read from a cache. */
interface TokenUsage {
  input: number;
  cachedInput: number;
  output: number;
}

/** What one kind's parser found in an output. */
type Usage =
  | { kind: 'usd'; usd: number }
  | { kind: 'tokens'; tokens: TokenUsage }
  | { kind: 'none' }
  | { kind: 'parse-error' };

/** US dollars per million tokens for one model. */
interface ModelRate {
  input: number;
  cachedInput: number;
  output: number;
}

/** One JSON event of a stream, read only for its type and the usage keys. */
type StreamEvent = Record<string, unknown> & { type: string };

// ───────────────────────────────────────────────────────────────────
// 2. PRICE TABLE
// ───────────────────────────────────────────────────────────────────

/**
 * List prices for the models of the kinds that print token counts but no
 * cost. Prices drift, so the table names the page it was read from and the
 * date, and every cost priced from it carries that date in its source. A
 * subscription-billed run priced here reads as what the same tokens would
 * cost on the API, which is the figure that matters once billing is metered.
 */
export const PRICE_TABLE = {
  pricedAt: '2026-12-12',
  sourceUrl: 'https://developers.openai.com/api/docs/pricing',
  // Standard tier, short-context rates; a fast service tier or a long context bills more than this.
  models: {
    'gpt-6-luna': { input: 0.1, cachedInput: 0.01, output: 0.5 },
    'gpt-6-sol': { input: 2, cachedInput: 0.2, output: 10 },
    'gpt-6.1-sol': { input: 2, cachedInput: 0.1, output: 10 },
    'gpt-6.2-sol': { input: 2, cachedInput: 0.1, output: 10 },
    'gpt-6.1-terra': { input: 1, cachedInput: 0.05, output: 5 },
  } satisfies Record<string, ModelRate>,
} as const;

const TOKENS_SOURCE = `tokens@${PRICE_TABLE.pricedAt}`;
const MILLION = 1_000_000;

// ───────────────────────────────────────────────────────────────────
// 3. STREAM READING
// ───────────────────────────────────────────────────────────────────

/**
 * The JSON events of a line-per-event stream. Output that holds no typed
 * event is not a stream, so plain text, or an answer that happens to be
 * JSON, reads as no usage rather than as a broken stream. Once the output is
 * a stream, a line that opens like an event and does not parse makes the
 * whole reading unsafe, because the line it lost may be the one that
 * carried the cost.
 */
function readStream(output: string): StreamEvent[] | 'parse-error' {
  const events: StreamEvent[] = [];
  let broken = false;
  for (const line of output.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      broken = true;
      continue;
    }
    if (isObject(parsed) && typeof parsed.type === 'string') events.push(parsed as StreamEvent);
  }
  if (events.length === 0) return [];
  return broken ? 'parse-error' : events;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** A count or a dollar figure: finite and not negative. */
function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/** A field that is either absent or an amount; anything else is a broken record. */
function optionalAmount(record: Record<string, unknown>, key: string): number | null | 'bad' {
  const value = record[key];
  if (value === undefined || value === null) return null;
  return isAmount(value) ? value : 'bad';
}

// ───────────────────────────────────────────────────────────────────
// 4. PARSERS PER KIND
// ───────────────────────────────────────────────────────────────────

/**
 * Claude Code stream-json: the `result` event's `total_cost_usd`. The total is
 * cumulative over the session, so the last result is the run's whole spend
 * and summing them would count it twice.
 */
function claudeUsage(output: string): Usage {
  const events = readStream(output);
  if (events === 'parse-error') return { kind: 'parse-error' };
  let usd: number | null = null;
  for (const event of events) {
    if (event.type !== 'result' || !('total_cost_usd' in event)) continue;
    const value = optionalAmount(event, 'total_cost_usd');
    if (value === 'bad') return { kind: 'parse-error' };
    if (value !== null) usd = value;
  }
  return usd === null ? { kind: 'none' } : { kind: 'usd', usd };
}

/** OpenCode `--format json`: the sum of every `step_finish` event's `part.cost`. */
function opencodeUsage(output: string): Usage {
  const events = readStream(output);
  if (events === 'parse-error') return { kind: 'parse-error' };
  let usd = 0;
  let seen = false;
  for (const event of events) {
    if (event.type !== 'step_finish' || !isObject(event.part)) continue;
    const value = optionalAmount(event.part, 'cost');
    if (value === 'bad') return { kind: 'parse-error' };
    if (value === null) continue;
    usd += value;
    seen = true;
  }
  return seen ? { kind: 'usd', usd } : { kind: 'none' };
}

/**
 * Codex `exec --json`: the `usage` of every `turn.completed` event, summed.
 * Its `input_tokens` already holds the cached share.
 */
function codexUsage(output: string): Usage {
  return summedTokens(output, (event) => (event.type === 'turn.completed' ? event.usage : undefined), {
    input: 'input_tokens',
    cachedInput: 'cached_input_tokens',
    output: 'output_tokens',
  });
}

/** DeepSeek Harness `--json`: the `usage` of every `status` event that closes a step, summed. */
function dshUsage(output: string): Usage {
  return summedTokens(output, (event) => (event.type === 'status' ? event.usage : undefined), {
    input: 'inputTokens',
    cachedInput: null,
    output: 'outputTokens',
  });
}

/** Sum the token counts of every event that carries a usage object, read through the kind's own key names. */
function summedTokens(
  output: string,
  usageOf: (event: StreamEvent) => unknown,
  keys: { input: string; cachedInput: string | null; output: string },
): Usage {
  const events = readStream(output);
  if (events === 'parse-error') return { kind: 'parse-error' };
  const tokens: TokenUsage = { input: 0, cachedInput: 0, output: 0 };
  let seen = false;
  for (const event of events) {
    const usage = usageOf(event);
    if (usage === undefined) continue;
    if (!isObject(usage)) return { kind: 'parse-error' };
    const input = optionalAmount(usage, keys.input);
    const cached = keys.cachedInput === null ? null : optionalAmount(usage, keys.cachedInput);
    const out = optionalAmount(usage, keys.output);
    if (input === 'bad' || cached === 'bad' || out === 'bad') return { kind: 'parse-error' };
    if (input === null && out === null) continue;
    tokens.input += input ?? 0;
    tokens.cachedInput += cached ?? 0;
    tokens.output += out ?? 0;
    seen = true;
  }
  return seen ? { kind: 'tokens', tokens } : { kind: 'none' };
}

/**
 * The parser for each kind whose machine-readable output carries usage. A
 * kind left out prints plain text with no usage figure, so its cost is
 * unreported until its output format gives one.
 */
const PARSERS: Partial<Record<ExecutorKind, (output: string) => Usage>> = {
  'cli-claude-code': claudeUsage,
  'cli-opencode': opencodeUsage,
  'cli-codex': codexUsage,
  'cli-deepseek-harness': dshUsage,
};

// ───────────────────────────────────────────────────────────────────
// 5. COST
// ───────────────────────────────────────────────────────────────────

function roundUsd(value: number): number {
  return Math.round(value * MILLION) / MILLION;
}

/** Price token counts at a model's rate; the cached share is billed at the cached rate. */
function priceTokens(tokens: TokenUsage, rate: ModelRate): number {
  const cached = Math.min(tokens.cachedInput, tokens.input);
  const fresh = tokens.input - cached;
  return roundUsd((fresh * rate.input + cached * rate.cachedInput + tokens.output * rate.output) / MILLION);
}

function rateFor(model: string): ModelRate | null {
  const rates: Record<string, ModelRate> = PRICE_TABLE.models;
  return Object.hasOwn(rates, model) ? (rates[model] as ModelRate) : null;
}

/**
 * What one run cost, read from its executor's output.
 *
 * @param kind - The executor kind that printed the output.
 * @param output - The child's captured stdout.
 * @param model - The model the run used, for pricing token counts; null when no model is known.
 * @returns The cost and its source. The cost is null whenever it is not known.
 */
export function costFor(kind: ExecutorKind, output: string, model: string | null): RunCost {
  const parser = PARSERS[kind];
  if (parser === undefined) return { costUsd: null, costSource: 'unreported' };
  let usage: Usage;
  try {
    usage = parser(output);
  } catch {
    // A parser fault costs the record its cost figure and never the run.
    return { costUsd: null, costSource: 'parse-error' };
  }
  switch (usage.kind) {
    case 'usd':
      return { costUsd: roundUsd(usage.usd), costSource: 'executor' };
    case 'tokens': {
      const name = model === null || model.trim() === '' ? 'unknown' : model.trim();
      const rate = rateFor(name);
      if (rate === null) return { costUsd: null, costSource: `unpriced:${name}` };
      return { costUsd: priceTokens(usage.tokens, rate), costSource: TOKENS_SOURCE };
    }
    case 'parse-error':
      return { costUsd: null, costSource: 'parse-error' };
    case 'none':
      return { costUsd: null, costSource: 'unreported' };
  }
}
