#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Startup Handshake Tests
// ───────────────────────────────────────────────────────────────────
// Runs the built server against a stub tool server. Build first: npm run build.

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const require = createRequire(import.meta.url);
const { resolveNodeInterpreter } = require('../../../../bin/lib/node-engine-resolver.cjs');

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const SERVER_DIRECTORY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER_ENTRYPOINT = path.join(SERVER_DIRECTORY, 'dist', 'index.js');
// Far under the 30 seconds Claude Code allows, and far over a loaded machine's start.
const HANDSHAKE_LIMIT_MS = 5_000;
const ANSWER_LIMIT_MS = 20_000;
const NEVER = -1;

// The stub speaks just enough MCP to be registered. It logs its pid per start and
// ignores a closed stdin, as a hanging server does. With 'stubborn' it also ignores
// SIGTERM, which is set before the log line so that a logged stub already ignores it.
// With 'answering' it answers its calls and logs each one, otherwise a call hangs.
const STUB_SOURCE = `
import fs from 'node:fs';
import { createInterface } from 'node:readline';
const delayMs = Number(process.argv[2]);
if (process.argv[4] === 'stubborn') process.on('SIGTERM', () => {});
fs.appendFileSync(process.argv[3], process.pid + '\\n');
setInterval(() => {}, 1000);
const reply = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\\n');
createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method, params } = JSON.parse(line);
  if (method === 'initialize' && delayMs >= 0) {
    setTimeout(reply, delayMs, id, {
      protocolVersion: params.protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: 'stub', version: '1' },
    });
  }
  if (method === 'tools/list') {
    reply(id, { tools: [{ name: 'ping', description: 'Ping', inputSchema: { type: 'object' } }] });
  }
  if (method === 'tools/call' && process.argv[4] === 'answering') {
    fs.appendFileSync(process.argv[3] + '.calls', '.');
    reply(id, { content: [{ type: 'text', text: 'pong' }] });
  }
});
`;

// A host that owns the pipes of the server, prints its pid and then waits to be killed.
const HOST_SOURCE = `
import { spawn } from 'node:child_process';
const server = spawn(process.execPath, [process.argv[2]], { stdio: ['pipe', 'pipe', 'pipe'] });
server.stdout.resume();
server.stderr.resume();
process.stdout.write(server.pid + '\\n');
`;

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

let nodePath;
let directory;

// One manual per entry in manners, because manuals start side by side.
function stubConfig(name, delayMs, manners = ['polite']) {
  return {
    manual_call_templates: manners.map((manner, index) => {
      const args = [path.join(directory, 'stub.mjs'), String(delayMs), stubLogPath(name), manner];
      return {
        name: index === 0 ? 'stub' : `stub${index}`,
        call_template_type: 'mcp',
        config: { mcpServers: { stub: { transport: 'stdio', command: process.execPath, args } } },
      };
    }),
  };
}

function stubLogPath(name) {
  return path.join(directory, `${name}.log`);
}

function startedStubs(name) {
  if (!fs.existsSync(stubLogPath(name))) return [];
  return fs.readFileSync(stubLogPath(name), 'utf8').trim().split('\n').map(Number);
}

function runningStubs(name) {
  return startedStubs(name).filter(isAlive);
}

function answeredCalls(name) {
  const callsPath = `${stubLogPath(name)}.calls`;
  return fs.existsSync(callsPath) ? fs.statSync(callsPath).size : 0;
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitFor(condition, label) {
  const deadline = Date.now() + ANSWER_LIMIT_MS;
  while (!condition()) {
    assert.ok(Date.now() < deadline, `timed out waiting for ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

function startServer(t, configPath) {
  const child = spawn(nodePath, [SERVER_ENTRYPOINT], {
    cwd: directory,
    env: { ...process.env, UTCP_CONFIG_FILE: configPath },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  // Unread stderr would fill its pipe and stall the server.
  child.stderr.resume();
  t.after(() => child.kill('SIGKILL'));

  const pending = new Map();
  let nextId = 0;
  createInterface({ input: child.stdout }).on('line', (line) => {
    const message = JSON.parse(line);
    pending.get(message.id)?.(message.result);
    pending.delete(message.id);
  });

  const request = (method, params, limitMs = ANSWER_LIMIT_MS) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      reject(new Error(`${method} was not answered within ${limitMs} ms`));
    }, limitMs);
    pending.set(id, (result) => {
      clearTimeout(timer);
      resolve(result);
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });

  return {
    child,
    initialize: (limitMs) => request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'startup-handshake-test', version: '1' },
    }, limitMs),
    listTools: () => request('tools/call', { name: 'list_tools', arguments: {} }),
    // Not awaited by the tests: the server ends before the chain does.
    runChain: (code) => request('tools/call', {
      name: 'call_tool_chain',
      arguments: { code },
    }).catch(() => {}),
  };
}

function writeConfig(name, content) {
  const configPath = path.join(directory, `${name}.json`);
  fs.writeFileSync(configPath, typeof content === 'string' ? content : JSON.stringify(content));
  return configPath;
}

// ───────────────────────────────────────────────────────────────────
// 4. TESTS
// ───────────────────────────────────────────────────────────────────

describe('code mode startup', () => {
  before(() => {
    // A missing build fails here, because a skip would read as a pass.
    assert.ok(fs.existsSync(SERVER_ENTRYPOINT), `${SERVER_ENTRYPOINT} is missing: run npm ci and npm run build`);
    const resolution = resolveNodeInterpreter({ manifestPath: path.join(SERVER_DIRECTORY, 'package.json') });
    assert.ok(resolution.path, `no Node interpreter satisfies ${resolution.range}`);
    nodePath = resolution.path;
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'code-mode-startup-'));
    fs.writeFileSync(path.join(directory, 'stub.mjs'), STUB_SOURCE);
    fs.writeFileSync(path.join(directory, 'host.mjs'), HOST_SOURCE);
  });

  after(() => {
    if (!directory) return;
    // A failed test may leave its stub running, because the stub ignores a closed stdin.
    for (const file of fs.readdirSync(directory).filter((entry) => entry.endsWith('.log'))) {
      for (const pid of runningStubs(path.basename(file, '.log'))) process.kill(pid, 'SIGKILL');
    }
    fs.rmSync(directory, { recursive: true, force: true });
  });

  test('answers the handshake while a tool server hangs', async (t) => {
    const server = startServer(t, writeConfig('hanging', stubConfig('hanging', NEVER)));

    const result = await server.initialize(HANDSHAKE_LIMIT_MS);

    assert.equal(result.serverInfo.name, 'CodeMode-MCP');
  });

  test('shares one start between two early calls', async (t) => {
    const server = startServer(t, writeConfig('shared', stubConfig('shared', 1_000)));
    await server.initialize();

    const answers = await Promise.all([server.listTools(), server.listTools()]);

    for (const answer of answers) {
      assert.deepEqual(JSON.parse(answer.content[0].text), { tools: ['stub.stub.ping'] });
    }
    assert.equal(startedStubs('shared').length, 1);
  });

  test('names a config it cannot start from and accepts the corrected file', async (t) => {
    const configPath = writeConfig('schema', { manual_call_templates: 'not a list' });
    const server = startServer(t, configPath);
    await server.initialize();

    for (const answer of await Promise.all([server.listTools(), server.listTools()])) {
      assert.equal(answer.isError, true);
      assert.ok(answer.content[0].text.includes(configPath), answer.content[0].text);
    }

    writeConfig('schema', { manual_call_templates: [] });
    const answer = await server.listTools();
    assert.deepEqual(JSON.parse(answer.content[0].text), { tools: [] });
  });

  test('starts without tools when the config is broken JSON', async (t) => {
    const server = startServer(t, writeConfig('broken', '{ "manual_call_templates": ['));
    await server.initialize();

    const answer = await server.listTools();

    assert.deepEqual(JSON.parse(answer.content[0].text), { tools: [] });
  });

  test('leaves no tool server behind when the session ends during a start', async (t) => {
    const server = startServer(t, writeConfig('closing', stubConfig('closing', NEVER)));
    await server.initialize();
    await waitFor(() => startedStubs('closing').length > 0, 'the stub to start');

    server.child.stdin.end();
    const [exitCode] = await once(server.child, 'exit', { signal: AbortSignal.timeout(ANSWER_LIMIT_MS) });

    assert.equal(exitCode, 0);
    assert.deepEqual(runningStubs('closing'), []);
  });

  test('leaves no tool server behind when the MCP client closes during a start', async (t) => {
    // The client sends SIGTERM 2 seconds after it closed stdin and SIGKILL 2 seconds later.
    const transport = new StdioClientTransport({
      command: nodePath,
      args: [SERVER_ENTRYPOINT],
      cwd: directory,
      env: { ...process.env, UTCP_CONFIG_FILE: writeConfig('client', stubConfig('client', NEVER, ['stubborn'])) },
      stderr: 'ignore',
    });
    t.after(() => transport.close());
    await new Client({ name: 'startup-handshake-test', version: '1' }).connect(transport);
    const serverPid = transport.pid;
    await waitFor(() => startedStubs('client').length > 0, 'the stub to start');

    await transport.close();
    await waitFor(() => !isAlive(serverPid), 'the server to exit');

    assert.deepEqual(runningStubs('client'), []);
  });

  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
    test(`ends its tool server on ${signal} and ignores a second one`, async (t) => {
      const server = startServer(t, writeConfig(signal, stubConfig(signal, NEVER, ['stubborn'])));
      await server.initialize();
      await waitFor(() => startedStubs(signal).length > 0, 'the stub to start');
      const exited = once(server.child, 'exit', { signal: AbortSignal.timeout(ANSWER_LIMIT_MS) });

      server.child.kill(signal);
      await new Promise((resolve) => setTimeout(resolve, 200));
      server.child.kill(signal);

      assert.deepEqual(await exited, [0, null]);
      assert.deepEqual(runningStubs(signal), []);
    });
  }

  test('ends a tool server that a call opened after the start', async (t) => {
    const server = startServer(t, writeConfig('called', stubConfig('called', 0)));
    await server.initialize();
    await server.listTools();
    server.runChain('return stub.stub_ping({});');
    await waitFor(() => startedStubs('called').length > 1, 'the call to open the stub again');

    server.child.kill('SIGTERM');
    await once(server.child, 'exit', { signal: AbortSignal.timeout(ANSWER_LIMIT_MS) });

    assert.deepEqual(runningStubs('called'), []);
  });

  test('exits while a tool chain keeps calling its tool server', async (t) => {
    const server = startServer(t, writeConfig('looping', stubConfig('looping', 0, ['answering'])));
    await server.initialize();
    await server.listTools();
    // The loop never ends, so the chain is still inside a call however fast the shutdown is.
    server.runChain('while (true) { try { stub.stub_ping({}); } catch {} }');
    await waitFor(() => answeredCalls('looping') >= 5, 'the chain to call the stub');

    server.child.kill('SIGTERM');
    await once(server.child, 'exit', { signal: AbortSignal.timeout(ANSWER_LIMIT_MS) });

    assert.deepEqual(runningStubs('looping'), []);
  });

  test('ends its tool servers when the host is killed during a start', async (t) => {
    // The polite server ends first, and the log line about it meets a broken stderr
    // while the stubborn one still waits for its SIGKILL.
    const configPath = writeConfig('killed', stubConfig('killed', NEVER, ['polite', 'stubborn']));
    const host = spawn(nodePath, [path.join(directory, 'host.mjs'), SERVER_ENTRYPOINT], {
      cwd: directory,
      env: { ...process.env, UTCP_CONFIG_FILE: configPath },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    t.after(() => host.kill('SIGKILL'));
    const serverPid = Number(await once(host.stdout, 'data', { signal: AbortSignal.timeout(ANSWER_LIMIT_MS) }));
    await waitFor(() => startedStubs('killed').length > 1, 'both stubs to start');

    host.kill('SIGKILL');
    await waitFor(() => !isAlive(serverPid), 'the server to exit');

    assert.deepEqual(runningStubs('killed'), []);
  });
});
