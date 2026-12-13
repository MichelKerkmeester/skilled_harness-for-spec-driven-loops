// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Format Tests
// ───────────────────────────────────────────────────────────────────
//
// The ladder walk, the Markdown dialects and the file check, plus Telegram's
// parse mode end to end over a scripted fetch: a Markdown part goes out in the
// HTML parse mode, and a chunk the provider cannot parse goes out once more as
// plain text with a receipt that says so. No test reaches a network.

import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';

import { fileRung, markdownRung, promptRung, renderMarkdown, sendableFile, stripMarkdown } from '../lib/channel-format.js';
import { drainQueue, enqueueChannel, readQueueEntry } from '../lib/channel-queue.js';
import { createTelegramTransport } from '../lib/channel-telegram.js';
import { setSecret } from '../lib/secrets.js';
import { temporaryStateRoot } from './channel-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { FetchLike } from '../lib/channel-telegram.js';
import type { TemporaryStateRoot } from './channel-support.js';

afterEach(cleanupTemp);

/** The tags the Telegram renderer may emit, the only markup the parse mode is handed. */
const TELEGRAM_TAG = /<(\/?)(b|i|s|code|pre|a)(?: href="[^"<>]*")?>/g;

/**
 * Whether one text is HTML the Telegram parse mode accepts: every tag is one
 * the renderer emits and closes in order, and outside the tags no `<` or `>`
 * is left and every `&` starts one of the entities the escape writes.
 */
function wellFormedTelegramHtml(html: string): boolean {
  const open: string[] = [];
  for (const match of html.matchAll(TELEGRAM_TAG)) {
    if (match[1] === '') open.push(match[2]);
    else if (open.pop() !== match[2]) return false;
  }
  if (open.length !== 0) return false;
  const text = html.replace(TELEGRAM_TAG, '');
  if (/[<>]/.test(text)) return false;
  return !/&(?!(amp|lt|gt|quot);)/.test(text);
}

describe('the Telegram dialect', () => {
  it('telegram: renders the Markdown subset as HTML and escapes every reserved character', () => {
    expect(renderMarkdown('**Deploy** to *prod* & check `a<b>` in [the log](https://example.com/a?b=1&c=2)', 'telegram-html'))
      .toBe('<b>Deploy</b> to <i>prod</i> &amp; check <code>a&lt;b&gt;</code> in <a href="https://example.com/a?b=1&amp;c=2">the log</a>');
    expect(renderMarkdown('# Report\n```\nif (a < b) {}\n```\n~~old~~ new', 'telegram-html'))
      .toBe('<b>Report</b>\n<pre>if (a &lt; b) {}</pre>\n<s>old</s> new');
  });

  it('telegram: a text made only of reserved characters renders escaped, with no markup', () => {
    expect(renderMarkdown('<<&>>&<', 'telegram-html')).toBe('&lt;&lt;&amp;&gt;&gt;&amp;&lt;');
  });

  it('telegram: a marker with no partner stays text, and a name with underscores is never emphasis', () => {
    expect(renderMarkdown('**open and run_bot_now', 'telegram-html')).toBe('**open and run_bot_now');
    expect(renderMarkdown('a \\*literal\\* star', 'telegram-html')).toBe('a *literal* star');
  });

  it('telegram property: whatever the input, the rendered text is HTML the parse mode accepts', () => {
    const markup = fc.constantFrom('*', '**', '_', '~~', '`', '```', '[', ']', '(', ')', '<', '>', '&', '"', '\\', '#', '\n', ' ', 'https://a.b/c', 'x', 'é', '😀');
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.array(markup, { maxLength: 40 }).map((pieces) => pieces.join(''))), (text) => {
        expect(wellFormedTelegramHtml(renderMarkdown(text, 'telegram-html'))).toBe(true);
      }),
      { numRuns: 500 },
    );
  });

  it('telegram property: stripping keeps every character that is not markup', () => {
    fc.assert(
      fc.property(fc.string({ unit: fc.constantFrom('a', 'b', ' ', '<', '>', '&', '1', '\n') }), (text) => {
        expect(stripMarkdown(text)).toBe(text);
      }),
      { numRuns: 300 },
    );
  });
});

describe('the other dialects', () => {
  it('slack: renders mrkdwn, escapes the three markup characters and writes a link in angle brackets', () => {
    expect(renderMarkdown('**Done** for _a & b_ <now>, see [run](https://example.com/r)', 'slack-mrkdwn'))
      .toBe('*Done* for _a &amp; b_ &lt;now&gt;, see <https://example.com/r|run>');
  });

  it('discord: passes Markdown through as written, because Discord renders it', () => {
    expect(renderMarkdown('**Done** <now> & _then_', 'discord-md')).toBe('**Done** <now> & _then_');
  });

  it('plain: strips the markup and keeps every word, and a link keeps its address', () => {
    expect(stripMarkdown('# Report\n**Done**, see [the run](https://example.com/r) and `bots status`')).toBe('Report\nDone, see the run (https://example.com/r) and bots status');
  });
});

describe('the ladder walk', () => {
  it('ladder: buttons where the channel draws them, a numbered reply where a chat types back, a text code where nothing comes back', () => {
    expect(promptRung('telegram', ['YES', 'NO'])).toBe('buttons');
    expect(promptRung('signal', ['YES', 'NO'])).toBe('numbered');
    expect(promptRung('ntfy', ['YES', 'NO'])).toBe('code');
  });

  it('ladder: a buttons channel takes the numbered rung for more choices than it draws or a label over its cap', () => {
    expect(promptRung('discord', Array.from({ length: 26 }, (_, at) => `choice ${at}`))).toBe('numbered');
    expect(promptRung('slack', ['x'.repeat(80), 'short'])).toBe('numbered');
  });

  it('ladder: Markdown where the channel has a dialect, else plain; a file uploads where it fits, else its link', () => {
    expect(markdownRung('telegram')).toBe('markdown');
    expect(markdownRung('signal')).toBe('plain');
    expect(fileRung('telegram', 1024)).toBe('upload');
    expect(fileRung('telegram', 50 * 1024 * 1024 + 1)).toBe('link');
    expect(fileRung('signal', 1024)).toBe('link');
    expect(fileRung('slack', null)).toBe('link');
  });
});

describe('the file check', () => {
  it('passes a regular file inside a root and refuses one outside, a link out of the root and a relative path', () => {
    const root = tempDir('bots-format-root-');
    const outside = tempDir('bots-format-out-');
    mkdirSync(join(root, 'files'));
    writeFileSync(join(root, 'files', 'report.txt'), 'report');
    writeFileSync(join(outside, 'secret.txt'), 'secret');
    symlinkSync(join(outside, 'secret.txt'), join(root, 'files', 'escape.txt'));

    const inside = sendableFile(join(root, 'files', 'report.txt'), [root]);
    expect(inside.ok && inside.value.name === 'report.txt' && inside.value.size === 6).toBe(true);
    expect(sendableFile(join(outside, 'secret.txt'), [root])).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(sendableFile(join(root, 'files', 'escape.txt'), [root])).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(sendableFile('files/report.txt', [root])).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(sendableFile(join(root, 'files'), [root])).toMatchObject({ ok: false, reason: 'file-not-regular' });
  });
});

describe('Telegram sends a Markdown part in its parse mode', () => {
  /** One sendMessage call the scripted fetch received. */
  interface Posted {
    text: string;
    parseMode: unknown;
  }

  /** A Telegram transport whose sendMessage answers from a script, so a test reads every payload. */
  function telegramWith(world: TemporaryStateRoot, statuses: number[]): { posted: Posted[]; transport: ReturnType<typeof createTelegramTransport> } {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'telegram', value: 'test-telegram-token-format-1', store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
    const posted: Posted[] = [];
    const fetch: FetchLike = async (_url, init) => {
      const payload = JSON.parse(init.body) as { text: string; parse_mode?: unknown };
      posted.push({ text: payload.text, parseMode: payload.parse_mode });
      const status = statuses.shift() ?? 200;
      const body = status === 200
        ? { ok: true, result: { message_id: 500 + posted.length } }
        : { ok: false, error_code: status, description: "Bad Request: can't parse entities: unsupported start tag" };
      return { status, headers: { get: () => null }, text: async () => JSON.stringify(body) };
    };
    const transport = createTelegramTransport({
      stateRoot: world.stateRoot,
      identity: world.identity,
      checkoutRoot: world.checkoutRoot,
      secretName: 'telegram',
      env: world.env,
      resolveEnv: world.env,
      fetch,
      sleep: async () => {},
      log: () => {},
    });
    return { posted, transport };
  }

  it('telegram: a Markdown part goes out with parse_mode HTML and its receipt says markdown', async () => {
    const world = temporaryStateRoot();
    const { posted, transport } = telegramWith(world, []);
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-format-md-1', channel: 'telegram', conversationId: '81234567', text: '**Done** <3 & more', rich: { kind: 'markdown', fallback: 'Done <3 & more' } });
    expect(queued.ok).toBe(true);
    await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: transport } });
    expect(posted).toEqual([{ text: '<b>Done</b> &lt;3 &amp; more', parseMode: 'HTML' }]);
    const entry = readQueueEntry(world.stateRoot, world.identity, 'send-format-md-1');
    expect(entry.ok && entry.value.state === 'delivered' && entry.value.parts.map((part) => part.form)).toEqual(['markdown']);
  });

  it('telegram: a chunk the provider cannot parse goes out once more as plain text, and its receipt says plain', async () => {
    const world = temporaryStateRoot();
    const { posted, transport } = telegramWith(world, [400, 200]);
    const queued = enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-format-md-2', channel: 'telegram', conversationId: '81234567', text: '**Done** in `prod`', rich: { kind: 'markdown', fallback: 'Done in prod' } });
    expect(queued.ok).toBe(true);
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: transport } });
    expect(report.lines.map((line) => line.state)).toEqual(['delivered']);
    expect(posted).toEqual([
      { text: '<b>Done</b> in <code>prod</code>', parseMode: 'HTML' },
      { text: 'Done in prod', parseMode: undefined },
    ]);
    const entry = readQueueEntry(world.stateRoot, world.identity, 'send-format-md-2');
    expect(entry.ok && entry.value.parts.map((part) => [part.form, part.platformMessageIds])).toEqual([['plain', ['502']]]);
  });
});
