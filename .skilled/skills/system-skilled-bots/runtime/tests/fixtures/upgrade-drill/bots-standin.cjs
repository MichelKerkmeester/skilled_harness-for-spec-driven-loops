#!/usr/bin/env node
// ---------------------------------------------------------------------------
// MODULE: Upgrade Drill Stand-in Bots
// ---------------------------------------------------------------------------
//
// A tiny stand-in for the bots CLI, small enough to bake into a throwaway
// image for the drill image mode. It implements only the verbs the drill
// calls, over the same folder shapes those verbs read in the real state
// root, so the drill cannot tell its output from the real CLI's output on
// the fields it compares. The drill stages this file into the checkout
// volume at the real CLI path.

'use strict';

const { createHash, randomBytes } = require('node:crypto');
const { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const stateRoot = process.env.SKILLED_BOTS_STATE_ROOT ?? '/srv/bots/state';
const TYPES = ['user', 'general', 'feedback', 'reference'];

/** The argument list with known options read out and positionals kept. */
function readArgs(argv) {
  const options = {};
  const positionals = [];
  const valued = new Set(['--repo', '--skilled-tree', '--message', '--conversation', '--key', '--source', '--prompt', '--store']);
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (valued.has(arg)) {
      options[arg.slice(2)] = argv[index + 1] ?? '';
      index += 1;
    } else if (arg.startsWith('--')) {
      options[arg.slice(2)] = true;
    } else {
      positionals.push(arg);
    }
  }
  return { options, positionals };
}

/** One compact timestamp like the real run ids carry. */
function stamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\..*$/, 'Z');
}

/** One random short hex suffix. */
function suffix() {
  return randomBytes(4).toString('hex');
}

/** A fresh run id in the real shape. */
function newRunId() {
  return `${stamp()}-${suffix()}`;
}

/** Ensure one folder exists and return it. */
function ensure(folder) {
  mkdirSync(folder, { recursive: true });
  return folder;
}

/** Write one JSON file with a trailing newline. */
function writeJson(path, value) {
  ensure(join(path, '..'));
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** Read one JSON file, or null when it does not parse. */
function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

/** The memory entry id for one serialized line. */
function memoryId(line) {
  return createHash('sha256').update(line, 'utf8').digest('hex').slice(0, 8);
}

/** Parse the memory file into entries plus a skipped count. */
function readMemory() {
  const path = join(stateRoot, 'memory', 'shared.md');
  if (!existsSync(path)) return { entries: [], skippedLines: 0 };
  const entries = [];
  let skippedLines = 0;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    const parts = line.replace(/^- /, '').split(' | ');
    if (parts.length < 5 || !TYPES.includes(parts[0])) {
      skippedLines += 1;
      continue;
    }
    entries.push({ index: entries.length + 1, id: memoryId(line.trim()), type: parts[0], date: parts[1], actor: parts[2], source: parts[3], text: parts.slice(4).join(' | ') });
  }
  return { entries, skippedLines };
}

/** The secrets index path and its refusal when the schema moved ahead. */
function readSecretIndex() {
  const path = join(stateRoot, 'secrets', 'index.json');
  if (!existsSync(path)) return { path, index: { schemaVersion: 1, entries: {} } };
  const index = readJson(path);
  if (index === null || typeof index.schemaVersion !== 'number') return { path, refused: `index-invalid: not JSON: ${path}` };
  if (index.schemaVersion > 1) return { path, refused: `index schemaVersion ${index.schemaVersion} is newer than this runtime reads: ${path}` };
  return { path, index };
}

/** Write one run record and return the run id. */
function writeRun(botId, exitReason) {
  const runId = newRunId();
  writeJson(join(stateRoot, 'records', `${runId}.json`), {
    schemaVersion: 1,
    identity: { repository: 'acme/tool', repositoryPath: options.repo ?? '/srv/bots/checkout', botId, runId },
    dispatchedAt: new Date().toISOString(),
    exitReason,
  });
  return runId;
}

/** Read the run records, naming the ones left out on stderr like the real list. */
function readRuns() {
  const folder = join(stateRoot, 'records');
  const runs = [];
  const skipped = [];
  if (existsSync(folder)) {
    for (const name of readdirSync(folder).sort()) {
      if (!name.endsWith('.json')) continue;
      const path = join(folder, name);
      const doc = readJson(path);
      if (doc === null || doc.schemaVersion !== 1) {
        skipped.push(path);
        process.stderr.write(`bots: ${path} did not read and was left out\n`);
        continue;
      }
      runs.push({
        identity: doc.identity.repository,
        botId: doc.identity.botId,
        runId: doc.identity.runId,
        dispatchedAt: doc.dispatchedAt,
        exitReason: doc.exitReason,
        exitClass: null,
        durationMinutes: 0,
        costUsd: 0,
        costSource: null,
      });
    }
  }
  return { version: 2, standinVersion: process.env.SW_DRILL_VERSION ?? 'unknown', runs, skipped };
}

/** Read the valid conversation lines of one conversation file. */
function readConversation(id) {
  const path = join(stateRoot, 'conversations', `${id}.jsonl`);
  if (!existsSync(path)) return [];
  const messages = [];
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    let doc = null;
    try {
      doc = JSON.parse(line);
    } catch {
      doc = null;
    }
    if (doc !== null && doc.schemaVersion === 1) messages.push(doc);
  }
  return messages;
}

/** Append one conversation line. */
function appendMessage(conversationId, botId, role, text, runId, by) {
  const folder = ensure(join(stateRoot, 'conversations'));
  const message = {
    schemaVersion: 1,
    id: runId !== null && role === 'bot' ? `msg-${runId}` : `msg-${stamp()}-${suffix()}`,
    conversationId,
    botId,
    role,
    text,
    at: new Date().toISOString(),
    runId,
    by,
  };
  writeFileSync(join(folder, `${conversationId}.jsonl`), `${JSON.stringify(message)}\n`, { flag: 'a' });
  return message;
}

/** Read every needs-you item, naming the unreadable ones on stderr. */
function readItems() {
  const folder = join(stateRoot, 'needs-you');
  const items = [];
  const unreadable = [];
  if (existsSync(folder)) {
    for (const name of readdirSync(folder).sort()) {
      if (!name.endsWith('.json')) continue;
      const id = name.slice(0, -'.json'.length);
      const doc = readJson(join(folder, name));
      if (doc === null || !Array.isArray(doc.options)) {
        unreadable.push(id);
        process.stderr.write(`bots: read failed: item ${id}\n`);
        continue;
      }
      items.push(doc);
    }
  }
  return { items, unreadable };
}

/** The inbox row shape the drill compares. */
function inboxRow(item) {
  return {
    id: item.id,
    botId: item.botId,
    question: item.question,
    options: item.options,
    state: item.answer === null ? 'open' : 'answered',
    answer: item.answer,
    createdAt: item.createdAt,
    expiresAt: item.expiresAt,
  };
}

/** Validate one cron field against its range, allowing stars and lists. */
function cronFieldOk(field, low, high) {
  for (const part of field.split(',')) {
    if (part === '*') continue;
    const range = part.split('/')[0];
    for (const side of range.split('-')) {
      if (side === '*') continue;
      const value = Number(side);
      if (!Number.isInteger(value) || value < low || value > high) return { value: side, low, high };
    }
  }
  return null;
}

const { options, positionals } = readArgs(process.argv.slice(2));
const [verb, subject, extra] = positionals;
let code = 0;

if (verb === 'remember') {
  if (options.list === true) {
    const memory = readMemory();
    const path = join(stateRoot, 'memory', 'shared.md');
    console.log(JSON.stringify({ version: 1, botId: options.bot ?? null, path, entries: memory.entries, entryCount: memory.entries.length, byteCount: existsSync(path) ? readFileSync(path).length : 0, skippedLines: memory.skippedLines }));
  } else {
    const folder = ensure(join(stateRoot, 'memory'));
    const date = new Date().toISOString().slice(0, 10);
    const line = `- general | ${date} | drill | bots remember | ${subject}`;
    writeFileSync(join(folder, 'shared.md'), `${line}\n`, { flag: 'a' });
    const memory = readMemory();
    console.log(`bots: entry 1 in ${join(folder, 'shared.md')} (${memory.entries.length} of 60 entries)`);
  }
} else if (verb === 'secret') {
  const { path, index, refused } = readSecretIndex();
  if (refused !== undefined) {
    process.stderr.write(`bots: secret-store-unreadable: ${refused}\n`);
    code = 4;
  } else if (subject === 'set') {
    const value = readFileSync(0, 'utf8').split('\n')[0] ?? '';
    const now = new Date().toISOString();
    index.entries[extra] = { store: options.store ?? 'file', setAt: index.entries[extra]?.setAt ?? now, updatedAt: now };
    writeJson(path, index);
    ensure(join(stateRoot, 'secrets'));
    writeFileSync(join(stateRoot, 'secrets', extra), value, { mode: 0o600 });
    console.log(`bots: secret ${extra} stored (file)`);
  } else {
    const names = Object.keys(index.entries).sort();
    if (names.length === 0) console.log('bots: no secrets stored');
    for (const name of names) {
      const entry = index.entries[name];
      console.log(`${name} ${entry.store} ${entry.setAt} ${entry.updatedAt}`);
    }
  }
} else if (verb === 'chat') {
  const conversationId = options.conversation ?? subject;
  if (options.list === true) {
    const folder = join(stateRoot, 'conversations');
    const conversations = existsSync(folder)
      ? readdirSync(folder).filter((name) => name.endsWith('.jsonl')).sort().map((name) => {
        const id = name.slice(0, -'.jsonl'.length);
        const messages = readConversation(id);
        return { conversationId: id, lastMessageAt: messages[messages.length - 1]?.at ?? null, title: messages[0]?.text ?? id, titleSource: 'auto' };
      })
      : [];
    console.log(JSON.stringify({ version: 1, botId: subject, conversations }, null, 2));
  } else if (options.transcript === true) {
    console.log(JSON.stringify({ version: 1, conversationId, messages: readConversation(conversationId) }, null, 2));
  } else if (typeof options.message === 'string') {
    appendMessage(conversationId, subject, 'human', options.message, null, 'drill');
    const runId = writeRun(subject, 'converged');
    appendMessage(conversationId, subject, 'bot', 'stub done', runId, 'bot');
    console.log(`${subject} › stub done`);
  }
} else if (verb === 'run') {
  const definition = readFileSync(join(options.repo ?? '/srv/bots/checkout', 'bots', subject, 'BOT.md'), 'utf8');
  const decide = /STUB:decide=(.+)/.exec(definition)?.[1];
  if (decide !== undefined) {
    const runId = writeRun(subject, 'awaiting-decision');
    const now = new Date();
    const ques = {
      id: runId,
      runId,
      botId: subject,
      identity: 'acme/tool',
      question: decide.trim(),
      options: [...definition.matchAll(/STUB:option=(.+)/g)].map((found) => found[1].trim()),
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 7 * 86_400_000).toISOString(),
      answer: null,
    };
    writeJson(join(stateRoot, 'needs-you', `${runId}.json`), ques);
    process.stderr.write(`bots: ${subject} run ${runId} is waiting on a decision: item ${runId}\n`);
    code = 5;
  } else {
    const runId = writeRun(subject, 'converged');
    console.log(`bots: ${subject} run ${runId} completed`);
  }
} else if (verb === 'inbox') {
  const { items } = readItems();
  const shown = options.all === true ? items : items.filter((item) => item.answer === null);
  console.log(JSON.stringify({ version: 1, items: shown.map(inboxRow) }, null, 2));
} else if (verb === 'answer') {
  const path = join(stateRoot, 'needs-you', `${subject}.json`);
  const item = readJson(path);
  if (item === null) {
    process.stderr.write(`bots: item ${subject} missing\n`);
    code = 4;
  } else {
    item.answer = { text: extra, answeredAt: new Date().toISOString(), by: 'drill', scope: 'once', surface: 'terminal' };
    writeJson(path, item);
    const requestId = `rq-${randomBytes(16).toString('hex')}`;
    writeJson(join(stateRoot, 'requests', 'inbox', `${requestId}.json`), {
      schemaVersion: 1, id: requestId, kind: 'run', workflowId: item.botId, prompt: 'resume', source: 'answer', enqueuedAt: new Date().toISOString(),
    });
    console.log(`bots: item ${subject} answered; resume request ${requestId} enqueued`);
  }
} else if (verb === 'enqueue') {
  const requestId = `rq-${randomBytes(16).toString('hex')}`;
  writeJson(join(stateRoot, 'requests', 'inbox', `${requestId}.json`), {
    schemaVersion: 1, id: requestId, kind: 'run', workflowId: subject, prompt: options.prompt ?? '', source: options.source ?? 'manual', enqueuedAt: new Date().toISOString(),
  });
  console.log(`bots: enqueued ${requestId}`);
} else if (verb === 'show') {
  const folder = join(stateRoot, 'requests', 'inbox');
  const entries = [];
  if (existsSync(folder)) {
    for (const name of readdirSync(folder).sort()) {
      const doc = readJson(join(folder, name));
      if (doc !== null && doc.schemaVersion === 1 && doc.workflowId === subject) {
        entries.push({ kind: 'run', at: doc.enqueuedAt, runId: null, state: 'queued' });
      }
    }
  }
  console.log(JSON.stringify({ version: 1, botId: subject, entries }, null, 2));
} else if (verb === 'runs') {
  console.log(JSON.stringify(readRuns(), null, 2));
} else if (verb === 'schedule') {
  const botId = extra;
  const definition = readFileSync(join(options.repo ?? '/srv/bots/checkout', 'bots', botId, 'BOT.md'), 'utf8');
  const expression = /expression:\s*"([^"]+)"/.exec(definition)?.[1] ?? '';
  const fields = expression.trim().split(/\s+/);
  const ranges = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
  const names = ['minute', 'hour', 'day of month', 'month', 'day of week'];
  let refusal = null;
  if (fields.length !== 5) refusal = { reason: 'cron-field-count', detail: `expected 5 fields, got ${fields.length}` };
  else {
    for (let index = 0; index < 5 && refusal === null; index += 1) {
      const bad = cronFieldOk(fields[index], ranges[index][0], ranges[index][1]);
      if (bad !== null) refusal = { reason: 'cron-value-out-of-range', detail: `${names[index]}: ${bad.value} outside ${bad.low}-${bad.high}` };
    }
  }
  if (refusal !== null) {
    console.log(JSON.stringify({ version: 1, reason: refusal.reason, class: null, detail: refusal.detail }));
    code = 4;
  } else {
    const daily = /^\d+$/.test(fields[0]) && /^\d+$/.test(fields[1]);
    const hh = daily ? fields[1].padStart(2, '0') : '00';
    const mm = daily ? fields[0].padStart(2, '0') : '00';
    console.log(JSON.stringify({ version: 1, botId, starts: daily ? `daily ${hh}:${mm}` : 'on a schedule', expression, zone: 'UTC', slots: [] }));
  }
} else if (verb === 'enable') {
  writeJson(join(stateRoot, 'routines', `${subject}.json`), { schemaVersion: 1, enabledAt: new Date().toISOString() });
  console.log(`bots: ${subject} no longer disabled`);
} else {
  process.stderr.write(`bots stand-in: verb not implemented: ${verb ?? '(none)'}\n`);
  code = 2;
}

process.exitCode = code;
