// Bare MCP stdio probe for agent-browser mcp. No AI tool takes part.
// Usage: node mcp-stdio-probe.mjs <server command> [server argument ...]
// It sends initialize, a tools/list request and then closes stdin.
// It prints one evidence line per answer and the server exit code.
import { spawn } from 'node:child_process';

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.log('probe | exit 2 | no server command given');
  process.exit(2);
}

const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
let buffer = '';
let initDone = false;
let listDone = false;
let failed = false;

const timer = setTimeout(() => {
  console.log(`probe | exit timeout | server pid ${child.pid} did not answer in time`);
  failed = true;
  child.kill('SIGTERM');
}, 30000);

function send(value) {
  child.stdin.write(`${JSON.stringify(value)}\n`);
}

function onMessage(message) {
  if (message.id === 1 && message.result) {
    const r = message.result;
    console.log(`initialize | protocol ${r.protocolVersion} | server ${r.serverInfo?.name} ${r.serverInfo?.version} | capabilities ${Object.keys(r.capabilities || {}).join(',')}`);
    initDone = true;
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  } else if (message.id === 2 && message.result) {
    const tools = message.result.tools || [];
    const names = tools.map((t) => t.name);
    console.log(`tools/list | count ${tools.length} | first ${names.slice(0, 6).join(' ')}`);
    listDone = true;
    clearTimeout(timer);
    child.stdin.end();
  } else if (message.error) {
    console.log(`error | id ${message.id} | ${JSON.stringify(message.error).slice(0, 300)}`);
    failed = true;
    clearTimeout(timer);
    child.stdin.end();
  }
}

child.stdout.on('data', (chunk) => {
  buffer += chunk.toString();
  let at;
  while ((at = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, at).trim();
    buffer = buffer.slice(at + 1);
    if (!line) continue;
    try {
      onMessage(JSON.parse(line));
    } catch {
      console.log(`non-json stdout | ${line.slice(0, 200)}`);
    }
  }
});
child.stderr.on('data', (chunk) => {
  const text = chunk.toString().trim();
  if (text) console.log(`stderr | ${text.slice(0, 300)}`);
});
child.on('error', (err) => {
  console.log(`spawn error | ${err.message}`);
  failed = true;
  clearTimeout(timer);
});
child.on('close', (code) => {
  clearTimeout(timer);
  const ok = initDone && listDone && !failed;
  console.log(`server exit | code ${code} | answered ${ok ? 'yes' : 'no'}`);
  process.exit(ok ? 0 : 1);
});

send({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'wayin-probe', version: '1.0.0.0' },
  },
});
