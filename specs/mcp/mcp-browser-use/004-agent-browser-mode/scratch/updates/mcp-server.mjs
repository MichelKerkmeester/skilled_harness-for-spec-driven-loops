// Holds an old mcp server open, updates under it and then uses the server.
import { spawn, spawnSync } from 'node:child_process';
const [script, updater] = process.argv.slice(2);
const server = spawn('bash', [script, 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
let buffer = ''; const waiting = new Map(); let id = 0;
server.stdout.on('data', (chunk) => { buffer += chunk; let at;
  while ((at = buffer.indexOf('\n')) >= 0) { const line = buffer.slice(0, at); buffer = buffer.slice(at + 1);
    try { const m = JSON.parse(line); waiting.get(m.id)?.(m); } catch {} } });
const ask = (method, params) => new Promise((done, bad) => { const n = ++id; waiting.set(n, done);
  setTimeout(() => bad(new Error(`no answer to ${method}`)), 45000).unref();
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const short = (m) => JSON.stringify(m.result ?? m.error).slice(0, 220);
let code = 0;
try {
  const hello = await ask('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'trial', version: '1' } });
  console.log('server', JSON.stringify(hello.result.serverInfo));
  server.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  const tools = (await ask('tools/list', {})).result.tools.map((t) => t.name);
  const run = spawnSync('bash', [updater, 'update'], { encoding: 'utf8' });
  console.log('$ update with the server open\n' + (run.stdout + run.stderr).trim() + `\n  exit ${run.status}`);
  const pick = (part) => tools.find((t) => t.endsWith(part));
  for (const [tool, args] of [[pick('open') ?? pick('navigate'), { url: 'data:text/html,<title>after-swap</title>x' }], [pick('get_title') ?? pick('snapshot'), {}], [pick('close'), {}]]) {
    const answer = await ask('tools/call', { name: tool, arguments: args });
    console.log(tool, short(answer)); if (answer.error || answer.result?.isError) code = 1;
  }
} catch (error) { console.log(String(error)); code = 1; }
server.kill(); process.exit(code);
