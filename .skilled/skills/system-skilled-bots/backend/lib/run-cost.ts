// ───────────────────────────────────────────────────────────────────
// MODULE: Run Cost
// ───────────────────────────────────────────────────────────────────
//
// Reads what one executor run spent from the output it printed, so a run
// record can show its cost before any executor moves to metered billing.
// A kind that prints a dollar figure is taken at its word, except a zero
// printed beside real token counts: CLIs print 0 for a model they hold no
// price for, so that zero means "not priced", never "free". A kind that
// prints only token counts is priced from a dated table. Anything else is
// unknown, and an unknown cost is null with a named source, never zero.
//
// Every figure is what the tokens cost at API list prices. The source names
// the billing basis beside it, because a subscription-billed run's figure
// is an equivalent, not a charge. Only usage numbers and the model name are
// read: no prompt or answer text leaves this module, and a parse error never
// fails the run, it only names itself as the source.
//
// The deep-loop fan-out salvage reader sums the same Claude and OpenCode cost
// fields for its own summary, with looser rules; a change to either field
// set belongs in both readers.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ExecutorKind } from '../engine/executor-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** What a run cost and where that figure came from. */
export interface RunCost {
  /** US dollars, rounded to six places; null when the cost is not known. */
  costUsd: number | null;
  /**
   * `executor@<basis>` for a figure the executor reported, `tokens@<date>@<basis>`
   * for one priced from its token counts, or why the cost is null: `unreported`,
   * `unpriced:<model>` or `parse-error`.
   */
  costSource: string;
  /** The model id whose table rate priced the figure; present only on a cost priced from token counts. */
  pricingModel?: string;
}

/**
 * Who pays for the tokens. `subscription` is a plan with usage limits, so the
 * figure is an API equivalent and not a charge; `metered` bills per token, so
 * the figure is spend; `unknown` is a kind whose provider decides.
 */
export type BillingBasis = 'subscription' | 'metered' | 'unknown';

/** Token counts summed over a run: fresh input, input read from a cache, and output with reasoning. */
export interface TokenUsage {
  input: number;
  cachedInput: number;
  output: number;
}

/** What one kind's parser found. A token count may carry the model its output named. */
type Usage =
  | { kind: 'usd'; usd: number }
  | { kind: 'tokens'; tokens: TokenUsage; model?: string | null }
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

/** The receipt-folder copy of a Vibe run's outcome record, which carries its usage and cost. */
export const VIBE_EXPORT_FILE = 'vibe-export.json';

// ───────────────────────────────────────────────────────────────────
// 2. PRICE TABLE
// ───────────────────────────────────────────────────────────────────

/**
 * List prices for the models of the kinds that print token counts but no
 * usable cost. Prices drift, so the table names the page it was read from and
 * the date, and every cost priced from it carries that date in its source.
 * The rates were read from that page once by fetch and are not checked
 * against an invoice. Cache writes carry no surcharge on these models, so a
 * written cache token is priced as fresh input.
 */
export const PRICE_TABLE = {
  pricedAt: '2026-12-12',
  sourceUrl: 'https://developers.openai.com/api/docs/pricing',
  // Standard tier, short-context rates; a fast service tier or a long context bills more and is not listed.
  models: {
    'gpt-6-luna': { input: 0.1, cachedInput: 0.01, output: 0.5 },
    'gpt-6-sol': { input: 2, cachedInput: 0.2, output: 10 },
    'gpt-6.1-sol': { input: 2, cachedInput: 0.1, output: 10 },
    'gpt-6.2-sol': { input: 2, cachedInput: 0.1, output: 10 },
    // Read from the same page on 2026-12-17, after the rest of the table was priced.
    'gpt-6.3-astra': { input: 8, cachedInput: 0.4, output: 40 },
    'gpt-6.1-terra': { input: 1, cachedInput: 0.05, output: 5 },
    'gpt-5.6-sol': { input: 5, cachedInput: 0.5, output: 30 },
    'gpt-5.6-terra': { input: 2, cachedInput: 0.2, output: 12 },
    'gpt-5.6-luna': { input: 0.2, cachedInput: 0.02, output: 1.2 },
  } satisfies Record<string, ModelRate>,
} as const;

/** The provider prefix a model id may carry that names the table's own provider. */
const TABLE_PROVIDER_PREFIX = 'openai/';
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
 * carried the cost. The one exception is a last line with no newline after
 * it: a killed child stops mid-line, and that torn tail is the end of the
 * stream rather than a lost event.
 */
function readStream(output: string): StreamEvent[] | 'parse-error' {
  const events: StreamEvent[] = [];
  let broken = false;
  const lines = output.split('\n');
  const tornTail = output.endsWith('\n') ? -1 : lines.length - 1;
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      if (index !== tornTail) broken = true;
      return;
    }
    if (isObject(parsed) && typeof parsed.type === 'string') events.push(parsed as StreamEvent);
  });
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

/** Read several amount fields at once; 'bad' when any is not an amount. */
function amounts(record: Record<string, unknown>, keys: readonly string[]): number[] | 'bad' {
  const values: number[] = [];
  for (const key of keys) {
    const value = optionalAmount(record, key);
    if (value === 'bad') return 'bad';
    values.push(value ?? 0);
  }
  return values;
}

function tokenTotal(tokens: TokenUsage): number {
  return tokens.input + tokens.cachedInput + tokens.output;
}

// ───────────────────────────────────────────────────────────────────
// 4. PARSERS PER KIND
// ───────────────────────────────────────────────────────────────────

/**
 * Claude Code stream-json: the `result` event's `total_cost_usd`. The total is
 * cumulative over the session, so the last result is the run's whole spend
 * and summing them would count it twice. A zero beside non-zero usage is a
 * model Claude Code did not price, so it reads as unreported.
 */
function claudeUsage(output: string): Usage {
  const events = readStream(output);
  if (events === 'parse-error') return { kind: 'parse-error' };
  let last: StreamEvent | null = null;
  for (const event of events) {
    if (event.type === 'result' && 'total_cost_usd' in event) last = event;
  }
  if (last === null) return { kind: 'none' };
  const usd = optionalAmount(last, 'total_cost_usd');
  if (usd === 'bad') return { kind: 'parse-error' };
  if (usd === null) return { kind: 'none' };
  if (usd > 0) return { kind: 'usd', usd };
  // A zero is a known cost only beside a usage record whose every count is zero; with no usage record it says nothing.
  if (!isObject(last.usage)) return { kind: 'none' };
  const usage = amounts(last.usage, ['input_tokens', 'output_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens']);
  if (usage === 'bad') return { kind: 'parse-error' };
  return usage.some((count) => count > 0) ? { kind: 'none' } : { kind: 'usd', usd: 0 };
}

/**
 * OpenCode `--format json`: every `step_finish` event's `part.cost`, summed.
 * OpenCode prints `cost: 0` for a model it holds no price for, so a step with
 * a zero cost and real tokens reports no cost; when any step does, the run is
 * priced from the summed `part.tokens` instead. Its `input` leaves out the
 * cache, which arrives in `cache.read` and `cache.write`, and reasoning is
 * billed as output.
 */
function opencodeUsage(output: string): Usage {
  const events = readStream(output);
  if (events === 'parse-error') return { kind: 'parse-error' };
  let usd = 0;
  let steps = 0;
  let unpriced = false;
  let unknown = false;
  const tokens: TokenUsage = { input: 0, cachedInput: 0, output: 0 };
  for (const event of events) {
    if (event.type !== 'step_finish' || !isObject(event.part)) continue;
    const cost = optionalAmount(event.part, 'cost');
    if (cost === 'bad') return { kind: 'parse-error' };
    const counted = event.part.tokens;
    let step: TokenUsage = { input: 0, cachedInput: 0, output: 0 };
    const hasTokens = counted !== undefined && counted !== null;
    if (hasTokens) {
      if (!isObject(counted)) return { kind: 'parse-error' };
      const main = amounts(counted, ['input', 'output', 'reasoning']);
      const cache = isObject(counted.cache) ? amounts(counted.cache, ['read', 'write']) : [0, 0];
      if (main === 'bad' || cache === 'bad') return { kind: 'parse-error' };
      const [input = 0, out = 0, reasoning = 0] = main;
      const [read = 0, write = 0] = cache;
      step = { input: input + write, cachedInput: read, output: out + reasoning };
    }
    if (cost === null && tokenTotal(step) === 0) continue;
    // A zero with no token record cannot be told from an unpriced step, so the run's cost is not known.
    if (cost === 0 && !hasTokens) unknown = true;
    steps += 1;
    tokens.input += step.input;
    tokens.cachedInput += step.cachedInput;
    tokens.output += step.output;
    if (cost === null || (cost === 0 && tokenTotal(step) > 0)) unpriced = true;
    else usd += cost;
  }
  if (steps === 0 || unknown) return { kind: 'none' };
  return unpriced ? { kind: 'tokens', tokens } : { kind: 'usd', usd };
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
    cachedInInput: true,
  });
}

/** Sum the token counts of every event that carries a usage object, read through the kind's own key names. */
function summedTokens(
  output: string,
  usageOf: (event: StreamEvent) => unknown,
  keys: { input: string; cachedInput: string; output: string; cachedInInput: boolean },
): Usage {
  const events = readStream(output);
  if (events === 'parse-error') return { kind: 'parse-error' };
  const tokens: TokenUsage = { input: 0, cachedInput: 0, output: 0 };
  let seen = false;
  for (const event of events) {
    const usage = usageOf(event);
    if (usage === undefined) continue;
    if (!isObject(usage)) return { kind: 'parse-error' };
    const counts = amounts(usage, [keys.input, keys.cachedInput, keys.output]);
    if (counts === 'bad') return { kind: 'parse-error' };
    const [input = 0, cached = 0, out = 0] = counts;
    if (usage[keys.input] === undefined && usage[keys.output] === undefined) continue;
    tokens.input += keys.cachedInInput ? Math.max(input - cached, 0) : input;
    tokens.cachedInput += keys.cachedInInput ? Math.min(cached, input) : cached;
    tokens.output += out;
    seen = true;
  }
  return seen ? { kind: 'tokens', tokens } : { kind: 'none' };
}

/**
 * Mistral Vibe's outcome record: `cost_usd`, or its `usage` when the cost is
 * zero beside real tokens, which Vibe prints for a model it does not price.
 * Its `input_tokens` already holds the cached share, and the record names
 * the model it ran.
 */
function vibeUsage(exportText: string): Usage {
  if (exportText.trim() === '') return { kind: 'none' };
  let record: unknown;
  try {
    record = JSON.parse(exportText);
  } catch {
    return { kind: 'parse-error' };
  }
  if (!isObject(record)) return { kind: 'parse-error' };
  const usd = optionalAmount(record, 'cost_usd');
  if (usd === 'bad') return { kind: 'parse-error' };
  if (usd !== null && usd > 0) return { kind: 'usd', usd };
  let tokens: TokenUsage = { input: 0, cachedInput: 0, output: 0 };
  if (record.usage !== undefined && record.usage !== null) {
    if (!isObject(record.usage)) return { kind: 'parse-error' };
    const counts = amounts(record.usage, ['input_tokens', 'cached_input_tokens', 'output_tokens']);
    if (counts === 'bad') return { kind: 'parse-error' };
    const [input = 0, cached = 0, out = 0] = counts;
    tokens = { input: Math.max(input - cached, 0), cachedInput: Math.min(cached, input), output: out };
  }
  if (tokenTotal(tokens) > 0) {
    const named = isObject(record.config) && typeof record.config.active_model === 'string' ? record.config.active_model : null;
    return { kind: 'tokens', tokens, model: named };
  }
  // A zero is a known cost only beside a usage record; with none it says nothing.
  return usd === null || record.usage === undefined || record.usage === null ? { kind: 'none' } : { kind: 'usd', usd: 0 };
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
  'cli-mistral-vibe': vibeUsage,
};

// ───────────────────────────────────────────────────────────────────
// 5. COST
// ───────────────────────────────────────────────────────────────────

function roundUsd(value: number): number {
  return Math.round(value * MILLION) / MILLION;
}

/** Price token counts at a model's rate; the cached share is billed at the cached rate. */
function priceTokens(tokens: TokenUsage, rate: ModelRate): number {
  return roundUsd((tokens.input * rate.input + tokens.cachedInput * rate.cachedInput + tokens.output * rate.output) / MILLION);
}

/** The table row for a model id, read past an effort suffix and the table's own provider prefix. */
function rateFor(model: string): ModelRate | null {
  const rates: Record<string, ModelRate> = PRICE_TABLE.models;
  let name = model.split('#')[0] ?? model;
  if (name.startsWith(TABLE_PROVIDER_PREFIX)) name = name.slice(TABLE_PROVIDER_PREFIX.length);
  return Object.hasOwn(rates, name) ? (rates[name] as ModelRate) : null;
}

/** The name a model is priced and reported under: its trimmed id, or `unknown` when none is known. */
function modelName(model: string | null | undefined): string {
  return model === null || model === undefined || model.trim() === '' ? 'unknown' : model.trim();
}

/**
 * Why a model cannot be priced, in the words a cost source uses, or null when the table prices it.
 * The credential gateway and the definition checker read this one rule, so a model the post-run
 * capture would name `unpriced:<model>` is the model a spend cap refuses.
 *
 * @param model - The model id, possibly with an effort suffix or the table's provider prefix; null when none is known.
 * @returns `unpriced:<model>`, `unpriced:unknown` for no model, or null when the model has a price.
 */
export function unpricedSource(model: string | null | undefined): string | null {
  const name = modelName(model);
  return rateFor(name) === null ? `unpriced:${name}` : null;
}

/**
 * What a model's token counts cost at its table rate.
 *
 * @param model - The model id the counts were produced by.
 * @param tokens - Fresh input, cached input and output counts.
 * @returns US dollars rounded to six places, or null when the model has no price.
 */
export function priceUsage(model: string | null | undefined, tokens: TokenUsage): number | null {
  const rate = rateFor(modelName(model));
  return rate === null ? null : priceTokens(tokens, rate);
}

/**
 * What one run cost, read from its executor's output.
 *
 * @param kind - The executor kind that printed the output.
 * @param output - The child's captured stdout, or for Vibe its outcome record.
 * @param model - The model the run used, for pricing token counts; null when no model is known.
 * @param basis - Who pays for the tokens, written into the source of a known figure.
 * @returns The cost and its source. The cost is null whenever it is not known.
 */
export function costFor(kind: ExecutorKind, output: string, model: string | null, basis: BillingBasis = 'unknown'): RunCost {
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
      return { costUsd: roundUsd(usage.usd), costSource: `executor@${basis}` };
    case 'tokens': {
      const given = usage.model ?? model;
      const usd = priceUsage(given, usage.tokens);
      if (usd === null) return { costUsd: null, costSource: unpricedSource(given) as string };
      return { costUsd: usd, costSource: `tokens@${PRICE_TABLE.pricedAt}@${basis}`, pricingModel: modelName(given) };
    }
    case 'parse-error':
      return { costUsd: null, costSource: 'parse-error' };
    case 'none':
      return { costUsd: null, costSource: 'unreported' };
  }
}

/** The billing basis a `costSource` names, or `gateway` for the credential gateway's own figure. */
export type CostSourceBasis = BillingBasis | 'gateway';

/**
 * Name the billing basis of one `costSource` string, beside the producer that writes its forms.
 * A figure the executor reported reads `executor@<basis>`, one priced from tokens reads
 * `tokens@<date>@<basis>`, and the gateway's settled figure reads `gateway`. A source naming
 * why the cost is null has no basis.
 *
 * @param source - The record's `costSource`, or null when the run started no child.
 * @returns The basis, or null for a null-cost source or an unrecognised form.
 */
export function costSourceBasis(source: string | null | undefined): CostSourceBasis | null {
  if (typeof source !== 'string') return null;
  if (source === 'gateway') return 'gateway';
  const isBasis = (value: string | undefined): value is BillingBasis => value === 'subscription' || value === 'metered' || value === 'unknown';
  const parts = source.split('@');
  if (parts.length === 2 && parts[0] === 'executor' && isBasis(parts[1])) return parts[1];
  if (parts.length === 3 && parts[0] === 'tokens' && /^\d{4}-\d{2}-\d{2}$/.test(parts[1] ?? '') && isBasis(parts[2])) return parts[2];
  return null;
}

/**
 * The keys whose presence moves a kind off its subscription onto per-token
 * billing: an API key, or a switch or endpoint for a cloud that bills the
 * tokens itself (Bedrock, Vertex, Azure OpenAI or another OpenAI base URL).
 * Only presence is read; a value is never read past a non-blank check.
 */
const METERED_KEYS: Partial<Record<ExecutorKind, readonly string[]>> = {
  'cli-claude-code': [
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
    'CLAUDE_CODE_USE_BEDROCK',
    'CLAUDE_CODE_USE_VERTEX',
    'ANTHROPIC_BEDROCK_BASE_URL',
    'ANTHROPIC_VERTEX_PROJECT_ID',
  ],
  'cli-codex': ['OPENAI_API_KEY', 'CODEX_API_KEY', 'AZURE_OPENAI_API_KEY', 'OPENAI_BASE_URL'],
};

/**
 * The most of the stdout file the audited runner hands back, kept from its end.
 * A kind whose cost is a sum over the whole stream cannot be summed from that
 * tail, so a longer stream reads as unreported rather than as a smaller sum. A
 * kind whose last event carries the run's total reads it from the tail.
 */
export const STDOUT_READ_BYTES = 20 * 1024 * 1024;
const SUMMED_KINDS: ReadonlySet<ExecutorKind> = new Set(['cli-opencode', 'cli-codex']);

/**
 * Who pays for one kind's tokens. Claude Code and Codex sign in to a
 * subscription unless an API key in the environment takes over, which in
 * print mode it always does. Vibe off macOS runs on the plan sign-in in its
 * home unless it holds a key, which bills the API budget; on macOS the
 * keychain decides, which this read does not open. Every other kind's
 * provider decides.
 *
 * @param kind - The executor kind.
 * @param env - The environment the run's child inherits from.
 * @param platform - The host platform.
 * @returns The billing basis the run's figure is written against.
 */
export function billingBasis(kind: ExecutorKind, env: NodeJS.ProcessEnv, platform: NodeJS.Platform = process.platform): BillingBasis {
  const keys = METERED_KEYS[kind];
  if (keys !== undefined) return keys.some((key) => (env[key] ?? '').trim() !== '') ? 'metered' : 'subscription';
  if (kind === 'cli-mistral-vibe') {
    if (platform === 'darwin') return 'unknown';
    return (env.MISTRAL_API_KEY ?? '').trim() !== '' ? 'metered' : 'subscription';
  }
  return 'unknown';
}

/**
 * The cost of one finished run: its stdout for every kind but Vibe, whose
 * outcome record the dispatch copied into the receipt folder.
 *
 * @param input - The kind, the captured stdout and its whole size, the model, the receipt folder and the environment.
 * @returns The run's cost and source.
 */
export function readRunCost(input: {
  kind: ExecutorKind;
  stdout: string;
  model: string | null;
  receiptDir: string | null;
  env: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  /** The size of the whole stdout file; null when unknown. */
  stdoutBytes?: number | null;
}): RunCost {
  if (SUMMED_KINDS.has(input.kind) && (input.stdoutBytes ?? 0) > STDOUT_READ_BYTES) return { costUsd: null, costSource: 'unreported' };
  let output = input.stdout;
  if (input.kind === 'cli-mistral-vibe') {
    if (input.receiptDir === null) return { costUsd: null, costSource: 'unreported' };
    try {
      output = readFileSync(join(input.receiptDir, VIBE_EXPORT_FILE), 'utf8');
    } catch {
      // A run whose record was not kept has no usage to read.
      return { costUsd: null, costSource: 'unreported' };
    }
  }
  return costFor(input.kind, output, input.model, billingBasis(input.kind, input.env, input.platform));
}
