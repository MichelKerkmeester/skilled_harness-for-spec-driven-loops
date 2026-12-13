'use strict';

// Answers one question before the smoke is written: on this host, which
// network-off mechanism actually refuses a loopback connect? Each mode is
// measured against a listener the script owns, and the same connect without
// the mode is the control.

import { spawn } from 'node:child_process';

const LISTENER = `
const net = require('node:net');
const server = net.createServer((socket) => {
  socket.on('error', () => {});
  socket.end('ping');
});
server.on('error', (error) => process.stderr.write(String(error) + '\\n'));
server.listen(0, '127.0.0.1', () => {
  process.stdout.write('PORT ' + server.address().port + '\\n');
});
`;

const CONNECT = `
const net = require('node:net');
const host = process.env.PROBE_HOST;
const port = Number(process.env.PROBE_PORT);
const timeoutMs = Number(process.env.PROBE_TIMEOUT_MS || '1500');
let finished = false;
let socket = null;
function report(line) {
  if (finished) return;
  finished = true;
  if (socket) { try { socket.destroy(); } catch {} }
  process.stdout.write(line + '\\n');
  process.exit(0);
}
try {
  socket = net.connect({ host, port });
} catch (error) {
  report('refused ' + (error.code || error.message));
}
if (socket) {
  socket.on('connect', () => report('connected'));
  socket.on('error', (error) => report('refused ' + (error.code || error.message)));
  setTimeout(() => report('timeout'), timeoutMs);
}
`;

const NON_LOOPBACK_HOST = '192.0.2.1'; // RFC 5737 documentation range, never a real host
const NON_LOOPBACK_PORT = 81;

function run(command, args, env, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish({ stdout: stdout.trim(), stderr: stderr.trim(), code: null, timedOut: true });
    }, timeoutMs);
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => {
      clearTimeout(timer);
      finish({ stdout: '', stderr: String(error.message), code: null, spawnError: error.code });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      finish({ stdout: stdout.trim(), stderr: stderr.trim(), code });
    });
  });
}

async function connectUnder(command, args, host, port, extraEnv = {}) {
  const result = await run(command, args, {
    PROBE_HOST: host,
    PROBE_PORT: String(port),
    PROBE_TIMEOUT_MS: '1500',
    ...extraEnv,
  });
  const line = result.stdout.split('\n').filter(Boolean).pop() || '';
  if (result.spawnError) return `unavailable (${result.spawnError})`;
  if (result.timedOut) return 'timeout';
  if (line) return line;
  const err = result.stderr.split('\n').filter(Boolean).pop() || `exit ${result.code}`;
  return `error (${err})`;
}

const SANDBOX_PROFILE = '(version 1)(allow default)(deny network-outbound (remote ip))';
const GUARD = new URL('./deny-net-guard.cjs', import.meta.url).pathname;

async function main() {
  const listener = spawn(process.execPath, ['-e', LISTENER], { stdio: ['ignore', 'pipe', 'pipe'] });
  const port = await new Promise((resolve, reject) => {
    let buffered = '';
    const timer = setTimeout(() => reject(new Error('listener did not report a port')), 5000);
    listener.stdout.on('data', (chunk) => {
      buffered += chunk;
      const match = buffered.match(/PORT (\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve(Number(match[1]));
      }
    });
    listener.on('error', reject);
  });

  const modes = [
    { name: 'sandbox-exec', command: 'sandbox-exec', args: ['-p', SANDBOX_PROFILE, process.execPath, '-e', CONNECT] },
    { name: 'unshare', command: 'unshare', args: ['-rn', process.execPath, '-e', CONNECT] },
    { name: 'node-guard', command: process.execPath, args: ['--require', GUARD, '-e', CONNECT] },
  ];

  const control = await connectUnder(process.execPath, ['-e', CONNECT], '127.0.0.1', port);
  process.stdout.write(`control (no mode): loopback ${control}\n`);

  const results = [];
  for (const mode of modes) {
    const loopback = await connectUnder(mode.command, mode.args, '127.0.0.1', port);
    const remote = await connectUnder(mode.command, mode.args, NON_LOOPBACK_HOST, NON_LOOPBACK_PORT);
    results.push({ mode: mode.name, loopback, remote });
    process.stdout.write(`mode ${mode.name}: loopback ${loopback} | non-loopback ${remote}\n`);
  }

  process.stdout.write(`probe-port ${port}\n`);
  process.stdout.write(JSON.stringify({ control, results }, null, 2) + '\n');
  listener.kill('SIGKILL');
}

main().catch((error) => {
  process.stderr.write(String(error && error.stack ? error.stack : error) + '\n');
  process.exit(1);
});
