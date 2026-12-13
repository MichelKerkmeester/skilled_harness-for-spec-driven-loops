// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Format Tests
// ───────────────────────────────────────────────────────────────────
//
// The ladder walk, the Markdown dialects and the file check, plus Telegram's
// parse mode end to end over a scripted fetch: a Markdown part goes out in the
// HTML parse mode, and a chunk the provider cannot parse goes out once more as
// plain text with a receipt that says so. No test reaches a network.

import { linkSync, mkdirSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';

import { attachmentsFolder, fileRung, markdownRung, promptFallbackRung, promptRung, readSendableFile, renderMarkdown, sendableFile, stripMarkdown, uploadTimeoutMs } from '../lib/channel-format.js';
import { drainQueue, enqueueChannel, readQueueEntry } from '../lib/channel-queue.js';
import { createTelegramTransport, splitUtf8Bytes, TELEGRAM_CHUNK_BYTES } from '../lib/channel-telegram.js';
import { setSecret } from '../lib/secrets.js';
import { identityStatePaths } from '../lib/state-root.js';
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

/**
 * Whether one rendered text keeps Telegram's nesting rules: code and pre sit
 * inside no other entity, and a link holds no other link.
 */
function telegramNesting(html: string): boolean {
  const open: string[] = [];
  for (const match of html.matchAll(TELEGRAM_TAG)) {
    if (match[1] !== '') {
      open.pop();
      continue;
    }
    if ((match[2] === 'code' || match[2] === 'pre') && open.length > 0) return false;
    if (match[2] === 'a' && open.includes('a')) return false;
    open.push(match[2]);
  }
  return true;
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

  it('telegram property: each chunk the transport cuts renders on its own as HTML the parse mode accepts, nested as Telegram allows', () => {
    const piece = fc.constantFrom('**', '*', '_', '~~', '`', '```', '[a](https://a.b/c)', '[', '](', '<b>', '&amp;', '&lt;', '&', '<', '"', '#', '# ', '\n', ' ', 'word', 'é', '😀');
    const line = fc.array(piece, { maxLength: 60 }).map((pieces) => pieces.join(''));
    // Long lines and many of them, so a cut lands inside spans, entities and multi-byte characters.
    const text = fc.tuple(fc.array(line, { maxLength: 30 }), fc.integer({ min: 0, max: 600 })).map(([lines, pad]) => `${'x'.repeat(pad)}${lines.join('\n')}${'é'.repeat(pad)}`);
    fc.assert(
      fc.property(text, fc.integer({ min: 16, max: 400 }), (source, chunkBytes) => {
        for (const chunk of splitUtf8Bytes(source, chunkBytes)) {
          const html = renderMarkdown(chunk, 'telegram-html');
          expect(wellFormedTelegramHtml(html)).toBe(true);
          expect(telegramNesting(html)).toBe(true);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('telegram: code inside a heading, bold or a link stays text, and a link inside a link stays text', () => {
    expect(renderMarkdown('# Run `x`', 'telegram-html')).toBe('<b>Run x</b>');
    expect(renderMarkdown('**a `b` c**', 'telegram-html')).toBe('<b>a b c</b>');
    expect(renderMarkdown('[run `x`](https://a.b/c)', 'telegram-html')).toBe('<a href="https://a.b/c">run x</a>');
    expect(renderMarkdown('an &amp; stays & text', 'telegram-html')).toBe('an &amp;amp; stays &amp; text');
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
    // ntfy draws buttons but takes no typed reply, so a prompt whose buttons it refuses falls to the text code.
    expect(promptRung('ntfy', ['YES', 'NO'])).toBe('buttons');
    expect(promptFallbackRung('ntfy')).toBe('code');
    expect(promptFallbackRung('signal')).toBe('numbered');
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
    const policy = { stateRoot: tempDir('bots-format-state-'), identity: 'format', extraRoots: [root] };
    mkdirSync(join(root, 'files'));
    writeFileSync(join(root, 'files', 'report.txt'), 'report');
    writeFileSync(join(root, 'files', '..notes.txt'), 'notes');
    writeFileSync(join(outside, 'secret.txt'), 'secret');
    symlinkSync(join(outside, 'secret.txt'), join(root, 'files', 'escape.txt'));
    symlinkSync(join(root, 'files', 'report.txt'), join(root, 'files', 'alias.txt'));

    const inside = sendableFile(join(root, 'files', 'report.txt'), policy);
    expect(inside.ok && inside.value.name === 'report.txt' && inside.value.size === 6).toBe(true);
    // A name that starts with two dots is a file inside the root, not a step out of it.
    expect(sendableFile(join(root, 'files', '..notes.txt'), policy).ok).toBe(true);
    expect(sendableFile(join(outside, 'secret.txt'), policy)).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(sendableFile(join(root, 'files', 'escape.txt'), policy)).toMatchObject({ ok: false, reason: 'file-path-refused' });
    // A link is refused even when it points inside the root.
    expect(sendableFile(join(root, 'files', 'alias.txt'), policy)).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(sendableFile('files/report.txt', policy)).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(sendableFile(join(root, 'files'), policy)).toMatchObject({ ok: false, reason: 'file-not-regular' });
  });

  it('passes a file in the attachments folder and refuses the secret vault and the rest of the state root, even as a named root', () => {
    const world = temporaryStateRoot();
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'telegram', value: 'test-telegram-token-vault-1', store: 'file', setBy: null });
    expect(stored.ok).toBe(true);
    const secret = join(identityStatePaths(world.stateRoot, world.identity).secrets, 'telegram.value');
    const attachments = attachmentsFolder(world.stateRoot, world.identity);
    mkdirSync(attachments, { recursive: true });
    writeFileSync(join(attachments, 'report.txt'), 'report');

    const policy = { stateRoot: world.stateRoot, identity: world.identity };
    expect(sendableFile(join(attachments, 'report.txt'), policy).ok).toBe(true);
    expect(sendableFile(secret, policy)).toMatchObject({ ok: false, reason: 'file-path-refused' });
    // Naming the state root, or the vault itself, as a root opens neither.
    expect(sendableFile(secret, { ...policy, extraRoots: [world.stateRoot] })).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(sendableFile(secret, { ...policy, extraRoots: [identityStatePaths(world.stateRoot, world.identity).secrets] })).toMatchObject({ ok: false, reason: 'file-path-refused' });
    // A link in the attachments folder that points at the vault is refused too.
    symlinkSync(secret, join(attachments, 'token.txt'));
    expect(sendableFile(join(attachments, 'token.txt'), policy)).toMatchObject({ ok: false, reason: 'file-path-refused' });
  });

  it('refuses the vault when the attachments folder itself is a link to it, and a file with a second hard link', () => {
    const world = temporaryStateRoot();
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'telegram', value: 'test-telegram-token-vault-2', store: 'file', setBy: null });
    expect(stored.ok).toBe(true);
    const vault = identityStatePaths(world.stateRoot, world.identity).secrets;
    const attachments = attachmentsFolder(world.stateRoot, world.identity);
    mkdirSync(join(attachments, '..'), { recursive: true });
    symlinkSync(vault, attachments);
    const policy = { stateRoot: world.stateRoot, identity: world.identity };

    expect(sendableFile(join(attachments, 'telegram.value'), policy)).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(sendableFile(join(vault, 'telegram.value'), policy)).toMatchObject({ ok: false, reason: 'file-path-refused' });
    expect(readSendableFile(join(attachments, 'telegram.value'), policy, 1024)).toMatchObject({ ok: false, reason: 'file-path-refused' });

    const other = temporaryStateRoot();
    const real = attachmentsFolder(other.stateRoot, other.identity);
    mkdirSync(real, { recursive: true });
    writeFileSync(join(real, 'report.txt'), 'report');
    linkSync(join(real, 'report.txt'), join(real, 'second.txt'));
    expect(sendableFile(join(real, 'report.txt'), { stateRoot: other.stateRoot, identity: other.identity })).toMatchObject({ ok: false, reason: 'file-path-refused' });
  });

  it('reads through one descriptor and refuses a file over the cap from its own size, not an earlier one', () => {
    const world = temporaryStateRoot();
    const attachments = attachmentsFolder(world.stateRoot, world.identity);
    mkdirSync(attachments, { recursive: true });
    const path = join(attachments, 'grows.bin');
    writeFileSync(path, 'twelve bytes');
    const policy = { stateRoot: world.stateRoot, identity: world.identity };

    const read = readSendableFile(path, policy, 12);
    expect(read.ok && [read.value.name, Buffer.from(read.value.bytes).toString('utf8')]).toEqual(['grows.bin', 'twelve bytes']);
    truncateSync(path, 13);
    expect(readSendableFile(path, policy, 12)).toMatchObject({ ok: false, reason: 'file-too-large' });
  });

  it('gives an upload time scaled to its size on top of the send timeout', () => {
    expect(uploadTimeoutMs(0, 30_000)).toBe(30_000);
    expect(uploadTimeoutMs(256 * 1024, 30_000)).toBe(31_000);
    expect(uploadTimeoutMs(50 * 1024 * 1024, 30_000)).toBe(230_000);
  });
});

describe('Telegram sends a Markdown part in its parse mode', () => {
  /** One sendMessage call the scripted fetch received. */
  interface Posted {
    text: string;
    parseMode: unknown;
  }

  /** One scripted answer: a status, with the 400 description Telegram gives a markup it cannot parse unless one is named. */
  type Scripted = number | { status: number; description: string };

  /** A Telegram transport whose sendMessage answers from a script, so a test reads every payload. */
  function telegramWith(world: TemporaryStateRoot, statuses: Scripted[]): { posted: Posted[]; transport: ReturnType<typeof createTelegramTransport> } {
    const stored = setSecret({ stateRoot: world.stateRoot, identity: world.identity, name: 'telegram', value: 'test-telegram-token-format-1', store: 'file', setBy: null });
    if (!stored.ok) throw new Error(stored.reason);
    const posted: Posted[] = [];
    const fetch: FetchLike = async (_url, init) => {
      const payload = JSON.parse(init.body) as { text: string; parse_mode?: unknown };
      posted.push({ text: payload.text, parseMode: payload.parse_mode });
      const next = statuses.shift() ?? 200;
      const status = typeof next === 'number' ? next : next.status;
      const description = typeof next === 'number' ? "Bad Request: can't parse entities: unsupported start tag" : next.description;
      const body = status === 200
        ? { ok: true, result: { message_id: 500 + posted.length } }
        : { ok: false, error_code: status, description };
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

  /** A Markdown text the transport cuts into three chunks, each with markup of its own. */
  function threeChunks(): string {
    const block = (label: string): string => `**${label}** ${'w'.repeat(TELEGRAM_CHUNK_BYTES - label.length - 6)}`;
    return [block('one'), block('two'), block('three')].join('\n');
  }

  it('telegram: when a later chunk of a long Markdown part cannot be parsed, only that chunk goes out again, as plain text', async () => {
    const world = temporaryStateRoot();
    const { posted, transport } = telegramWith(world, [200, 400, 200, 200]);
    enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-format-md-3', channel: 'telegram', conversationId: '81234567', text: threeChunks(), rich: { kind: 'markdown', fallback: 'three parts' } });
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: transport } });
    expect(report.lines.map((line) => line.state)).toEqual(['delivered']);
    expect(posted.map((post) => [post.text.split(' ')[0], post.parseMode])).toEqual([
      ['<b>one</b>', 'HTML'],
      ['<b>two</b>', 'HTML'],
      ['two', undefined],
      ['<b>three</b>', 'HTML'],
    ]);
    const entry = readQueueEntry(world.stateRoot, world.identity, 'send-format-md-3');
    expect(entry.ok && entry.value.parts.map((part) => [part.form, part.platformMessageIds])).toEqual([['markdown', ['501']], ['plain', ['503']], ['markdown', ['504']]]);
  });

  it('telegram: a 400 that is not a parse error is never retried as plain, and once a chunk landed the part never falls to its fallback', async () => {
    const world = temporaryStateRoot();
    const { posted, transport } = telegramWith(world, [200, { status: 400, description: 'Bad Request: chat not found' }]);
    enqueueChannel({ stateRoot: world.stateRoot, identity: world.identity, key: 'send-format-md-4', channel: 'telegram', conversationId: '81234567', text: threeChunks(), rich: { kind: 'markdown', fallback: 'three parts' } });
    const report = await drainQueue({ stateRoot: world.stateRoot, identity: world.identity, transports: { telegram: transport } });
    expect(report.lines.map((line) => line.state)).toEqual(['failed']);
    expect(posted).toHaveLength(2);
    const entry = readQueueEntry(world.stateRoot, world.identity, 'send-format-md-4');
    expect(entry.ok && entry.value.state).toBe('failed');
    expect(entry.ok && entry.value.parts.map((part) => [part.form, part.state])).toEqual([['markdown', 'delivered'], ['markdown', 'queued'], ['markdown', 'queued']]);
  });
});
