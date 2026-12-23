// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Ticket Bot Tests
// ───────────────────────────────────────────────────────────────────
//
// What each last line of the shipped ticket bot does to its item, and whether
// its longest prompt still fits after a person answered twice. The body is the
// one the recipe ships, so a longer body is noticed here and not in a resume
// that is refused. No bot runs.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ticketRule } from '../factory/rules/ticket.js';
import { buildBotPrompt, checkPromptBudget, PROMPT_BUDGET_CHARS } from '../lib/dispatch.js';
import { buildResumedPrompt, earlierOf } from '../lib/needs-you.js';

import type { FactoryProfile } from '../factory/profile.js';
import type { WorkItem } from '../factory/records.js';
import type { Ending, RuleContext } from '../factory/rules/ticket.js';
import type { Ticket, TicketComment, TrackerAdapter } from '../factory/tracker.js';
import type { NeedsYouItem } from '../lib/needs-you.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const AT = '2026-12-22T10:00:00.000Z';
const COMMIT = 'a'.repeat(40);
const RECIPE = resolve(import.meta.dirname, '..', '..', 'assets', 'recipes', 'factory-ticket', 'bot.txt');
const HUGE = 'x'.repeat(100_000);
/** The longest answer to a plan the prompt has to hold. */
const ANSWER = `change ${'y'.repeat(1_993)}`;

const ITEM: WorkItem = {
  version: 1, id: 'github-12', kind: 'ticket', source: 'github', title: 'Add a feature', url: null, state: 'working', attempt: 1,
  packetNumber: '001', packetPath: 'specs/factory/001-tickets/001-github-12', requestId: 'rq-1', runId: 'run-1', questionId: 'run-0',
  parkedDigest: null, planDigest: null, claim: { botId: 'factory-ticket', workCommit: null }, pullRequest: null, branch: null,
  headCommit: null, fixAttempts: 0, lastEnding: null, history: [],
};

/** A tracker with one ticket whose every part is far too long. */
const TRACKER = {
  kind: 'github',
  listTriggered: async () => ({ ok: true, value: [{ id: '12', title: HUGE, body: HUGE, url: 'https://tracker.test/12', author: 'alice', isTriggered: true } satisfies Ticket] }),
  listComments: async () => ({ ok: true, value: Array.from({ length: 9 }, (): TicketComment => ({ body: HUGE, fromSelf: false, authorAllowed: true })) }),
  startAllowed: async () => ({ ok: true, value: true }),
} as unknown as TrackerAdapter;

const CONTEXT = {
  profile: { bots: { 'factory-ticket': { rule: 'ticket', stops: ['plan'], chores: [] } } } as unknown as FactoryProfile,
  trackers: [TRACKER],
  items: [{ ...ITEM, state: 'failed', claim: null, lastEnding: { word: 'blocked', reason: HUGE, runId: 'run-1', at: AT, tracker: 'written' } }],
  openPullRequests: { ok: true, value: [] },
} as unknown as RuleContext;

const endOf = (last: string, item: WorkItem = ITEM): Ending => ticketRule.onResult(CONTEXT, {
  kind: 'answer', item, runId: 'run-1', workFolder: '/factory/clone', baseCommit: COMMIT, answer: `What I did.\n${last}`,
});

/** The body as the recipe makes it for a factory with long paths. */
function recipeBody(): string {
  const body = readFileSync(RECIPE, 'utf8').split('\n---\n').slice(1).join('\n---\n');
  return body.replaceAll('{{job_file}}', `/${'folder/'.repeat(28)}job/current.json`);
}

/** The plan question of the first run with a person's answer, and the one of the run after it when `before` is given. */
function answeredPlan(basePrompt: string, before?: NeedsYouItem): NeedsYouItem {
  return {
    prompt: basePrompt, basePrompt, question: 'Plan 001 is ready. Do you approve it?', options: ['approve', 'change', 'reject'], asks: 'answer',
    answer: { text: ANSWER, answeredAt: AT, by: 'person' }, ...(before === undefined ? {} : { earlier: earlierOf(before) }),
  } as unknown as NeedsYouItem;
}

/** The prompt of the run that goes on after an answer. */
function resumed(item: NeedsYouItem): string {
  const built = buildResumedPrompt(item);
  if (!built.ok) throw new Error(built.reason);
  return built.value;
}

// ───────────────────────────────────────────────────────────────────
// 2. RESULT WORDS
// ───────────────────────────────────────────────────────────────────

describe('ticket bot result words', () => {
  it.each([
    ['no-change', 'FACTORY-RESULT: no-change: src/app.ts does it', 'review', 'no-change'],
    ['blocked', 'FACTORY-RESULT: blocked: needs a secret', 'waiting', 'blocked'],
    ['red-base', 'FACTORY-RESULT: red-base: app.test.ts', 'waiting', 'red-base'],
    ['rejected', 'FACTORY-RESULT: rejected: not now', 'failed', 'rejected'],
    ['gave-up', 'FACTORY-RESULT: gave-up: lint fails', 'failed', 'gave-up'],
    ['result-word-not-allowed', 'FACTORY-RESULT: flaky: passed the second time', 'failed', 'result-word-not-allowed'],
    ['unknown-result-word', 'FACTORY-RESULT: finished: all of it', 'failed', 'unknown-result-word'],
    ['no-result-line', 'All commands passed.', 'failed', 'no-result-line'],
  ] as const)('%s ends the item without a publish job', (_name, last, state, word) => {
    const ending = endOf(last);

    expect(ending).toMatchObject({ state, word });
    expect(ending).not.toHaveProperty('job');
  });

  it.each(['run-0', null])('done asks for a publish job that names the question %s, so the publisher can refuse a plan nobody saw', (questionId) => {
    expect(endOf('FACTORY-RESULT: done: feature added', { ...ITEM, questionId })).toMatchObject({ state: 'working', job: { mode: 'open', questionId } });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. PROMPT
// ───────────────────────────────────────────────────────────────────

describe('ticket bot prompt', () => {
  it('stays under the limit of the runtime with the longest ticket and two plan answers', async () => {
    const [start] = await ticketRule.propose(CONTEXT);
    if (start?.kind !== 'start') throw new Error(`no start: ${JSON.stringify(start)}`);
    const body = recipeBody();
    expect(body).toContain('FIND YOUR STEP');
    const first = buildBotPrompt({ body, specFolder: 'specs/factory/001-tickets', requestPrompt: start.prompt });
    if (!first.ok) throw new Error(first.reason);

    const asked = answeredPlan(first.value);
    const last = resumed(answeredPlan(first.value, asked));

    const below = (prompt: string): string[] => prompt.slice(first.value.length).split('\n');
    // The recipe tells a second change from a first one by these line starts.
    expect(below(resumed(asked)).filter((line) => line.startsWith('Earlier question:'))).toEqual([]);
    expect(below(last).filter((line) => line.startsWith('Answer:'))).toEqual([`Answer: ${ANSWER}`]);
    expect(below(last).filter((line) => line.startsWith('Earlier question:'))).toEqual([expect.stringContaining(` Answer: ${ANSWER}`)]);
    expect(body.split('\n').find((line) => line.includes('one revision is the limit'))).toMatch(/starts with "Earlier question:" and holds "Answer: change"/);
    expect(checkPromptBudget(last)).toEqual({ ok: true, value: last });
    // The runner adds its own lines about the working place, the end time and the pinned skills.
    expect(PROMPT_BUDGET_CHARS - last.length).toBeGreaterThan(2_000);
  });

  it.each(['factory-ticket', 'factory-fix'])('%s asks with options and says that no arguments go with them', (name) => {
    const recipe = readFileSync(resolve(RECIPE, '..', '..', name, 'bot.txt'), 'utf8');
    expect(recipe.split('\n').find((line) => line.includes('[OPTION] approve'))).toContain('Print the [OPTION] lines and no [ARGS] line.');
  });
});

describe('the question each shipped factory bot asks', () => {
  it.each([
    ['factory-ticket', /\[NEEDS-DECISION\] (Plan <packet number> is ready\. .*?\?)"/, '<packet number>', '014'],
    ['factory-fix', /\[NEEDS-DECISION\] (May I change .*?\?)"/, '<path>', '.github/dependabot.yml'],
  ])('is settled by an approve in %s', (recipe, sentence, blank, name) => {
    const body = readFileSync(resolve(RECIPE, '..', '..', recipe, 'bot.txt'), 'utf8');
    const question = sentence.exec(body)?.[1]?.replace(blank, name);
    if (question === undefined) throw new Error(`no fixed question in ${recipe}`);
    expect(resumed({ ...answeredPlan('base'), question, answer: { text: 'approve', answeredAt: AT } })).toContain('This settles the question above');
  });
});
