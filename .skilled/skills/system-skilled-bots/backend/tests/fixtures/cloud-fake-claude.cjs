#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Cloud Fake Claude
// ───────────────────────────────────────────────────────────────────
//
// A stand-in for the claude binary with the shapes proven against
// the real one. A start prints backgrounded with the short id, which
// is the first part of the full session id. The agents list prints
// full rows with a numeric startedAt and a pid only while a process
// lives. Attach, logs, stop and rm take the short id only, and
// resume takes the full session id only, so a caller that mixes them
// up fails here instead of passing against a forgiving fake. A
// resume with flags, or while the session has a process, starts a
// copy under a new id, exactly like the real one. A plain start
// without the strict config option stops at once on the project MCP
// approval, with a blocked row that has no pid and a needs line in
// its state file.
//
// Test switches ride the environment. A row delay hides fresh rows
// for that many milliseconds. A row that never shows stays hidden.
// Agents, stop and start failures exit 1. A start without an id line
// begins its session and prints no short id. An untrusted workspace
// mode drops the trust entry on the first start only, so a caller
// that trusts the folder again and retries once succeeds.
//
// With the idle service switch, stop and rm fail like the real one does
// after its background service ended, until `daemon run` starts it.
//
// Usage: copy this file onto PATH as claude. Exit 0 done, 1 failed.

const fs = require('node:fs');
const path = require('node:path');

const home = process.env.HOME || '';
const dir = path.join(home, '.fake-claude');
fs.mkdirSync(dir, { recursive: true });
const eventsFile = path.join(dir, 'events.jsonl');
const logFile = path.join(dir, 'log.jsonl');

function append(file, obj) { fs.appendFileSync(file, `${JSON.stringify(obj)}\n`); }
append(logFile, { args: process.argv.slice(2), cwd: process.cwd() });

function readEvents() {
  try {
    return fs.readFileSync(eventsFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function fullId(n) {
  return `${n.toString(16).padStart(8, '0')}-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

function rowDelayMs() {
  const value = Number(process.env.FAKE_CLAUDE_ROW_DELAY_MS || 0);
  return Number.isInteger(value) && value > 0 ? value : 0;
}

function allSessions() {
  const map = new Map();
  for (const event of readEvents()) {
    if (event.event === 'start') {
      map.set(event.sessionId, {
        id: event.id,
        kind: 'background',
        state: event.blockedNoPid ? 'blocked' : 'working',
        status: event.blockedNoPid ? 'blocked' : 'working',
        waitingFor: event.needs || event.waitingFor || null,
        sessionId: event.sessionId,
        name: event.name,
        cwd: event.cwd,
        startedAt: event.startedAt,
        pid: event.blockedNoPid ? null : 4242,
        hidden: event.hidden === true,
        visibleAt: (typeof event.at === 'number' ? event.at : 0) + rowDelayMs(),
        removed: false,
      });
    } else if (event.event === 'state') {
      const session = map.get(event.sessionId);
      if (session) {
        session.state = event.state;
        if (event.waitingFor !== undefined) session.waitingFor = event.waitingFor;
      }
    } else if (event.event === 'stop') {
      const session = [...map.values()].find((entry) => entry.id === event.ref);
      if (session && !process.env.FAKE_CLAUDE_STOP_NOOP) {
        session.state = 'stopped';
        session.pid = null;
      }
    } else if (event.event === 'resume-blocked') {
      const session = map.get(event.sessionId);
      if (session) {
        session.state = 'blocked';
        session.pid = null;
      }
    } else if (event.event === 'resume') {
      const session = map.get(event.sessionId);
      if (session) {
        session.state = 'working';
        session.waitingFor = null;
        session.pid = 4242;
        session.visibleAt = (typeof event.at === 'number' ? event.at : 0) + rowDelayMs();
      }
    } else if (event.event === 'rm') {
      const session = [...map.values()].find((entry) => entry.id === event.ref);
      if (session) session.removed = true;
    }
  }
  return [...map.values()].filter((session) => !session.removed);
}

function sessions() {
  const now = Date.now();
  return allSessions().filter((session) => !session.hidden && now >= session.visibleAt);
}

function nextStart() {
  const n = readEvents().filter((event) => event.event === 'start').length + 1;
  const sessionId = fullId(n);
  return { id: sessionId.slice(0, 8), sessionId };
}

function encodeProjectFolder(folder) {
  return path.resolve(folder).replace(/[^A-Za-z0-9]/g, '-');
}

function writeConversation(folder, sessionId) {
  const dir = path.join(home, '.claude', 'projects', encodeProjectFolder(folder));
  fs.mkdirSync(dir, { recursive: true });
  const rows = [
    { type: 'user', message: { role: 'user', content: 'the task text' } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'first answer' }] } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'second \x1b[31mred line\x1b[0m' }] } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', name: 'tool', input: {} }] } },
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'third answer' }] } },
  ];
  fs.writeFileSync(path.join(dir, `${sessionId}.jsonl`), `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`);
}

function writeState(shortId, needs) {
  const dir = path.join(home, '.claude', 'jobs', shortId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'state.json'), `${JSON.stringify({ needs })}\n`);
}

function publicRow(session) {
  const row = {
    id: session.id,
    cwd: session.cwd,
    kind: session.kind,
    startedAt: session.startedAt,
    sessionId: session.sessionId,
    name: session.name,
    state: session.state,
  };
  if (session.pid !== null) row.pid = session.pid;
  if (session.status !== null) row.status = session.status;
  if (session.waitingFor !== null) row.waitingFor = session.waitingFor;
  return row;
}

function backgroundedLines(shortId, name) {
  const head = name ? `backgrounded · ${shortId} · ${name}\n` : `backgrounded · ${shortId}\n`;
  return `Starting background service…\n${head}  claude agents             list sessions\n  claude attach ${shortId}    open in this terminal\n  claude logs ${shortId}      show recent output\n  claude stop ${shortId}      stop this session\n`;
}

function trusted(folder) {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(home, '.claude.json'), 'utf8'));
    const projects = parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.projects && typeof parsed.projects === 'object'
      ? parsed.projects
      : {};
    const wanted = path.resolve(folder);
    for (const key of Object.keys(projects)) {
      let candidate = key;
      try { candidate = fs.realpathSync(key); } catch { candidate = path.resolve(key); }
      if (candidate === wanted && projects[key] && projects[key].hasTrustDialogAccepted === true) return true;
    }
  } catch {
    // No readable settings file means no trust.
  }
  return false;
}

function dropTrust(folder) {
  const file = path.join(home, '.claude.json');
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.projects && typeof parsed.projects === 'object') {
      const wanted = path.resolve(folder);
      for (const key of Object.keys(parsed.projects)) {
        let candidate = key;
        try { candidate = fs.realpathSync(key); } catch { candidate = path.resolve(key); }
        if (candidate === wanted) delete parsed.projects[key];
      }
      const temp = `${file}.fake-${process.pid}`;
      fs.writeFileSync(temp, `${JSON.stringify(parsed)}\n`, { mode: 0o600 });
      fs.renameSync(temp, file);
    }
  } catch {
    // The mode only needs the entry gone, and a missing file reads as untrusted.
  }
}

function findByShort(ref) {
  return allSessions().find((session) => session.id === ref) || null;
}

const args = process.argv.slice(2);

if (args[0] === '--bg') {
  if (process.env.FAKE_CLAUDE_FAIL_START) {
    process.stderr.write('Error: start failed\n');
    process.exit(1);
  }
  const folder = process.cwd();
  if (process.env.FAKE_CLAUDE_UNTRUSTED_ONCE) {
    const flag = path.join(dir, 'untrusted-once-done');
    if (!fs.existsSync(flag)) {
      fs.writeFileSync(flag, 'done\n');
      dropTrust(folder);
      process.stderr.write('Error: Workspace not trusted. Run claude in this folder and accept the trust prompt first.\n');
      process.exit(1);
    }
  }
  if (!trusted(folder)) {
    process.stderr.write('Error: Workspace not trusted. Run claude in this folder and accept the trust prompt first.\n');
    process.exit(1);
  }
  const resumeAt = args.indexOf('--resume');
  if (resumeAt >= 0) {
    const resumeId = args[resumeAt + 1];
    const found = allSessions().find((session) => session.sessionId === resumeId) || null;
    if (!found) {
      process.stderr.write('Error: no session with that full id\n');
      process.exit(1);
    }
    const dashAt = args.indexOf('--');
    const flagWords = (dashAt >= 0 ? args.slice(resumeAt + 2, dashAt) : args.slice(resumeAt + 2));
    if (process.env.FAKE_CLAUDE_RESUME_BLOCKED_NO_PID) {
      append(eventsFile, { event: 'resume-blocked', sessionId: resumeId, at: Date.now() });
      const lines = backgroundedLines(found.id, found.name).split('\n');
      process.stdout.write(`Starting background service…\nnote: woke session ${found.id} with its saved options.\n${lines.slice(1).join('\n')}`);
      process.exit(0);
    }
    const forcedCopy = process.env.FAKE_CLAUDE_RESUME_COPY === '1';
    if (forcedCopy || flagWords.length > 0 || found.pid !== null) {
      const next = nextStart();
      append(eventsFile, {
        event: 'start', id: next.id, sessionId: next.sessionId, name: found.name, cwd: folder,
        startedAt: Date.now(), at: Date.now(), hidden: process.env.FAKE_CLAUDE_ROW_NEVER === '1',
      });
      const note = flagWords.length > 0 || forcedCopy
        ? `note: background session ${found.id} keeps its own saved options, so the flags you passed started a copy as ${next.id}.`
        : `note: session ${found.id} is already running in the background, so this started a copy as ${next.id}.`;
      process.stdout.write(`Starting background service…\n${note}\n${backgroundedLines(next.id, null).split('\n').slice(1).join('\n')}`);
    } else {
      append(eventsFile, { event: 'resume', sessionId: resumeId, at: Date.now() });
      const lines = backgroundedLines(found.id, found.name).split('\n');
      process.stdout.write(`Starting background service…\nnote: woke session ${found.id} with its saved options.\n${lines.slice(1).join('\n')}`);
    }
    process.exit(0);
  }
  const nameAt = args.indexOf('--name');
  const created = nextStart();
  const strictMissing = !args.includes('--strict-mcp-config');
  append(eventsFile, {
    event: 'start', id: created.id, sessionId: created.sessionId,
    name: nameAt >= 0 ? args[nameAt + 1] : 'job', cwd: folder,
    startedAt: Date.now(), at: Date.now(), hidden: process.env.FAKE_CLAUDE_ROW_NEVER === '1',
    ...(strictMissing ? { blockedNoPid: true, needs: 'approve 1 new project MCP server' } : {}),
  });
  writeConversation(folder, created.sessionId);
  if (strictMissing) writeState(created.id, 'approve 1 new project MCP server');
  const startDelayMs = Number(process.env.FAKE_CLAUDE_START_DELAY_MS || 0);
  if (Number.isInteger(startDelayMs) && startDelayMs > 0) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, startDelayMs);
  }
  process.stdout.write(process.env.FAKE_CLAUDE_START_NO_ID ? 'Starting background service…\n' : backgroundedLines(created.id, nameAt >= 0 ? args[nameAt + 1] : 'job'));
  process.exit(0);
}

if (args[0] === 'agents') {
  if (process.env.FAKE_CLAUDE_AGENTS_FAIL) {
    process.stderr.write('Error: the session list failed\n');
    process.exit(1);
  }
  process.stdout.write(`${JSON.stringify(sessions().map(publicRow))}\n`);
  process.exit(0);
}

if (args[0] === 'auth') {
  let word = '';
  try { word = fs.readFileSync(path.join(home, '.claude-login'), 'utf8').trim(); } catch { word = ''; }
  if (word === 'full') { process.stdout.write(`${JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' })}\n`); process.exit(0); }
  if (word === 'token') { process.stdout.write(`${JSON.stringify({ loggedIn: true, authMethod: 'setup-token' })}\n`); process.exit(0); }
  process.stderr.write('not logged in\n');
  process.exit(1);
}

if (args[0] === 'logs') {
  if (!findByShort(args[1])) { process.stderr.write('Error: no session with that short id\n'); process.exit(1); }
  process.stdout.write('line one\n\x1b[31mred line\x1b[0m\nline three\n');
  process.exit(0);
}

const serviceFile = path.join(dir, 'service.pid');

function needsService(what) {
  if (!process.env.FAKE_CLAUDE_SERVICE_IDLE || fs.existsSync(serviceFile)) return;
  process.stderr.write(`${what} — the background service may be restarting. Try again in a moment.\n`);
  process.exit(1);
}

if (args[0] === 'daemon' && args[1] === 'run') {
  fs.writeFileSync(serviceFile, String(process.pid));
  process.on('SIGTERM', () => { fs.rmSync(serviceFile, { force: true }); process.exit(0); });
  setTimeout(() => process.exit(1), 20_000);
  return;
}

if (args[0] === 'stop') {
  if (process.env.FAKE_CLAUDE_STOP_FAIL) { process.stderr.write('Error: stop failed\n'); process.exit(1); }
  if (!findByShort(args[1])) { process.stderr.write(`No session matching '${args[1]}'. Run 'claude agents' to list running sessions.\n`); process.exit(1); }
  needsService(`couldn't confirm ${args[1]} was stopped`);
  append(eventsFile, { event: 'stop', ref: args[1] });
  process.stdout.write('stopped\n');
  process.exit(0);
}

if (args[0] === 'rm') {
  if (!findByShort(args[1])) { process.stderr.write(`No session matching '${args[1]}'\n`); process.exit(1); }
  needsService(`couldn't remove ${args[1]}`);
  append(eventsFile, { event: 'rm', ref: args[1] });
  process.stdout.write('removed\n');
  process.exit(0);
}

if (args[0] === 'attach') {
  if (process.env.FAKE_CLAUDE_ATTACH_FAIL) { process.stderr.write('attach failed\n'); process.exit(1); }
  if (!findByShort(args[1])) { process.stderr.write('Error: no session with that short id\n'); process.exit(1); }
  process.stdout.write(`attached ${args[1]}\n`);
  process.exit(0);
}

process.stderr.write('this fake answers only the calls the cloud verbs make\n');
process.exit(1);
