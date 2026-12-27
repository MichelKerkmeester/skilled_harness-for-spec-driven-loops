// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Timeline Tests
// ───────────────────────────────────────────────────────────────────
//
// One bot's timeline joins its messages, runs, questions and schedule. A
// question a chat run parked is both a transcript line and an item, so the
// join must draw it once; a source that does not read must mark the page and
// leave the rest of it. The CLI cases pin `bots show` and the answered read
// the screen's combined read now allows.

import { afterEach, describe, expect, it } from 'vitest';

import { needsYouText } from '../lib/conversation.js';
import { buildTimeline, formatTimeline, TIMELINE_MAX_RUNS } from '../lib/timeline.js';
import { writeItem } from './queue-support.js';
import { botWorld, IDENTITY, runCli } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { ActivityPayload, ActivityRow } from '../lib/activity.js';
import type { ConversationMessage } from '../lib/conversation.js';
import type { QuestionPayload } from '../lib/question-facts.js';
import type { TimelineItem, TimelinePayload, TimelineSources } from '../lib/timeline.js';

afterEach(cleanupTemp);

function message(id: string, role: ConversationMessage['role'], text: string, at: string): ConversationMessage {
  return { schemaVersion: 1, id, conversationId: 'digest', botId: 'digest', role, text, at, runId: null, by: role === 'human' ? 'ada' : 'digest' };
}

function item(id: string, state: string, at: string, answer: unknown = null): TimelineItem {
  return { id, botId: 'digest', kind: null, question: 'Merge or open a PR?', state, options: ['merge', 'open a PR'], createdAt: at, expiresAt: '2099-01-01T00:00:00.000Z', answer, grants: null };
}

function run(state: ActivityRow['state'], at: string, runId: string | null): ActivityRow {
  return { botId: 'digest', identity: IDENTITY, state, at, actor: null, runId, schedule: null, reason: null, detail: null, progress: null };
}

function sources(extra: Partial<TimelineSources>): TimelineSources {
  return { botId: 'digest', identity: IDENTITY, messages: [], activity: { version: 1, groups: [] }, items: [], routine: null, answered: false, ...extra };
}

describe('buildTimeline', () => {
  it('draws a chat-origin question once, as its item, between the turns around it', () => {
    const timeline = buildTimeline(
      sources({
        messages: [
          message('m1', 'human', 'ship it?', '2026-12-12T09:00:00.000Z'),
          message('m2', 'bot', needsYouText('Merge or open a PR?', 'item-1'), '2026-12-12T09:01:00.000Z'),
          message('m3', 'human', 'merge', '2026-12-12T09:05:00.000Z'),
        ],
        items: [item('item-1', 'open', '2026-12-12T09:01:00.000Z')],
      }),
    );
    expect(timeline.entries.map((entry) => [entry.kind, 'id' in entry ? entry.id : null])).toEqual([
      ['message', 'm1'],
      ['item', 'item-1'],
      ['message', 'm3'],
    ]);
  });

  it('keeps the parked line when its item is not shown, and adds answered items only on request', () => {
    const answer = { text: 'merge', answeredAt: '2026-12-12T09:05:00.000Z', by: 'ada', scope: 'once' };
    const input = sources({
      messages: [message('m2', 'bot', needsYouText('Merge or open a PR?', 'item-1'), '2026-12-12T09:01:00.000Z')],
      items: [item('item-1', 'answered', '2026-12-12T09:01:00.000Z', answer)],
    });
    expect(buildTimeline(input).entries.map((entry) => entry.kind)).toEqual(['message']);
    const answered = buildTimeline({ ...input, answered: true }).entries;
    expect(answered).toHaveLength(1);
    expect(answered[0]).toMatchObject({ kind: 'item', id: 'item-1', answer });
  });

  it('passes on what the inbox read says about a question and where its answer came from', () => {
    const answer = { text: 'approve', answeredAt: '2026-12-12T09:05:00.000Z', by: 'anna', scope: 'once', surface: 'channel:telegram' };
    const asked: TimelineItem = { ...item('item-1', 'answered', '2026-12-12T09:01:00.000Z', answer), args: { command: 'rm -r dist' }, asks: 'approval', asked: 'Delete the build?', kindShown: 'delete' };
    const [answered] = buildTimeline(sources({ items: [asked], answered: true })).entries;
    expect(answered).toMatchObject({ args: { command: 'rm -r dist' }, asked: 'Delete the build?', asks: 'approval', kindShown: 'delete', surface: 'channel:telegram' });
    // A read that lacks a field says null, and an open question has no surface.
    const [open] = buildTimeline(sources({ items: [item('item-2', 'open', '2026-12-12T09:01:00.000Z')] })).entries;
    expect(open).toMatchObject({ asks: null, where: null, clash: null });
    expect(open).not.toHaveProperty('surface');
  });

  it('passes the questions of a batch and the answers inside its answer on', () => {
    const questions: QuestionPayload[] = [
      { id: 'q1', text: 'Which channel should hold the notes?', required: true, asks: 'answer', options: [{ label: 'email', description: null }], facts: { asks: 'answer', asked: 'Which channel should hold the notes?', yesNo: false, masked: false, commandKinds: null, kindShown: null, clash: null, where: null } },
      { id: 'q2', text: 'When should the notes go out?', required: true, asks: 'answer', options: null, facts: { asks: 'answer', asked: 'When should the notes go out?', yesNo: false, masked: false, commandKinds: null, kindShown: null, clash: null, where: null } },
    ];
    const answers = [
      { questionId: 'q1', text: 'email', selected: ['email'], note: null },
      { questionId: 'q2', text: 'Tuesday', selected: [], note: 'weekly' },
    ];
    const answer = { text: 'q1: email\nq2: Tuesday', answeredAt: '2026-12-12T09:05:00.000Z', by: 'ada', scope: 'once', answers };
    const batch: TimelineItem = { ...item('item-9', 'answered', '2026-12-12T09:01:00.000Z', answer), questions };
    const [entry] = buildTimeline(sources({ items: [batch], answered: true })).entries;
    expect(entry).toMatchObject({ kind: 'item', id: 'item-9', questions, answer: { answers } });
    const [single] = buildTimeline(sources({ items: [item('item-2', 'open', '2026-12-12T09:01:00.000Z')] })).entries;
    expect(single).not.toHaveProperty('questions');
  });

  it('puts the schedule first, folds a fire into it, and keeps queued and finished runs', () => {
    const activity: ActivityPayload = {
      version: 1,
      groups: [
        { id: 'scheduled', title: 'Scheduled', rows: [{ ...run('scheduled', '2026-12-13T09:00:00.000Z', null), schedule: 'every day' }, run('scheduled', '2026-12-12T08:00:00.000Z', null)] },
        { id: 'recurring', title: 'Recurring', rows: [{ ...run('recurring', '2026-12-13T09:00:00.000Z', null), schedule: 'every day' }] },
        { id: 'done', title: 'Done', rows: [{ ...run('done', '2026-12-12T07:00:00.000Z', 'r1'), trigger: 'schedule', durationMs: 12000 }, { ...run('done', '2026-12-12T07:30:00.000Z', 'r9'), botId: 'other' }] },
      ],
    };
    const timeline = buildTimeline(sources({ activity }));
    expect(timeline.entries).toEqual([
      { kind: 'schedule', summary: 'every day', nextFireAt: '2026-12-13T09:00:00.000Z' },
      expect.objectContaining({ kind: 'run', state: 'done', runId: 'r1', trigger: 'schedule', durationMs: 12000 }),
      expect.objectContaining({ kind: 'run', state: 'queued', runId: null, durationMs: null }),
    ]);
  });

  it('marks a transcript that did not read and still lists the runs and items', () => {
    const activity: ActivityPayload = { version: 1, groups: [{ id: 'failed', title: 'Failed', rows: [run('failed', '2026-12-12T07:00:00.000Z', 'r1')] }] };
    const timeline = buildTimeline(sources({ messages: null, activity, items: [item('item-1', 'open', '2026-12-12T08:00:00.000Z')] }));
    expect(timeline).toMatchObject({ transcript: 'error', runs: 'ok', items: 'ok' });
    expect(timeline.entries.map((entry) => entry.kind)).toEqual(['run', 'item']);
  });

  it('carries the current step of a working run and never prints it', () => {
    const progress = { outputBytes: 0, lastOutputAt: null, lastEvent: null };
    const step = { kind: 'command', title: 'STEP-TITLE-91c', since: '2026-12-12T07:00:05.000Z' };
    const timelineOf = (value: NonNullable<ActivityRow['progress']>) =>
      buildTimeline(sources({ activity: { version: 1, groups: [{ id: 'working', title: 'Working', rows: [{ ...run('working', '2026-12-12T07:00:00.000Z', 'r1'), progress: value }] }] } }));
    const stepped = timelineOf({ ...progress, step });
    expect(stepped.entries[0]).toMatchObject({ kind: 'run', progress: { step } });
    expect(formatTimeline(stepped)).toEqual(formatTimeline(timelineOf(progress)));
  });

  it('keeps the newest runs when there are more than it holds', () => {
    const rows = Array.from({ length: TIMELINE_MAX_RUNS + 5 }, (_, index) => run('done', new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(), `r${index}`));
    const timeline = buildTimeline(sources({ activity: { version: 1, groups: [{ id: 'done', title: 'Done', rows }] } }));
    expect(timeline.truncated).toBe(true);
    expect(timeline.entries).toHaveLength(TIMELINE_MAX_RUNS);
    expect(timeline.entries[0]).toMatchObject({ runId: 'r5' });
  });
});

describe('bots show', () => {
  it('prints one bot timeline, refuses an unknown bot and reads answered items back', () => {
    const world = botWorld();
    const open = writeItem(world, 'manual-ok');
    const closed = writeItem(world, 'manual-ok', { answer: 'merge' });

    const shown = runCli(world, ['show', 'manual-ok', '--json']);
    expect(shown.status, shown.stderr).toBe(0);
    const timeline = JSON.parse(shown.stdout) as TimelinePayload;
    expect(timeline).toMatchObject({ version: 1, botId: 'manual-ok', transcript: 'ok', runs: 'ok', items: 'ok', truncated: false });
    expect(timeline.entries.map((entry) => ('id' in entry ? entry.id : null))).toEqual([open.id]);

    const withAnswered = JSON.parse(runCli(world, ['show', 'manual-ok', '--json', '--answered']).stdout) as TimelinePayload;
    expect(withAnswered.entries.find((entry) => 'id' in entry && entry.id === closed.id)).toMatchObject({ kind: 'item', state: 'answered', answer: { text: 'merge' } });

    // Under --json an unknown bot is a usage error: the usage object on stdout, the typed id masked, no prose.
    const unknown = runCli(world, ['show', 'tok_ghp_SECRETVALUE123', '--json']);
    expect(unknown.status).toBe(2);
    expect(JSON.parse(unknown.stdout)).toEqual({ version: 1, ok: false, refusal: 'usage', detail: 'no bot named <value>' });
    expect(unknown.stderr).toBe('');
    const plain = runCli(world, ['show', 'nobody']);
    expect(plain.status).toBe(2);
    expect(plain.stderr).toBe('bots: no bot named nobody\n');
    expect(runCli(world, ['show']).status).toBe(2);
  }, 60_000);

  it('lets the combined read take --all, so answered items carry their answer', () => {
    const world = botWorld();
    writeItem(world, 'manual-ok', { answer: 'merge' });
    const refresh = runCli(world, ['inbox', '--json', '--all', '--with', 'status']);
    expect(refresh.status, refresh.stderr).toBe(0);
    const parts = (JSON.parse(refresh.stdout) as { parts: Record<string, { code: number; stdout: string }> }).parts;
    expect(parts.status.code).toBe(0);
    const items = (JSON.parse(parts.inbox.stdout) as { items: Array<{ state: string; answer: { text: string } | null }> }).items;
    expect(items.find((entry) => entry.state === 'answered')?.answer?.text).toBe('merge');
    // The status part is the plain status read: --all would mean hidden identities there.
    expect(parts.status.stdout).toBe(runCli(world, ['status', '--json']).stdout);
  }, 60_000);
});
