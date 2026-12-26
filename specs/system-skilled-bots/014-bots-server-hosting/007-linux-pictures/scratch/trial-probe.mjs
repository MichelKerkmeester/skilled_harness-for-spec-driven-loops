import { spawn } from 'node:child_process';

const chrome = process.argv[2];
const child = spawn(chrome, ['--headless', '--remote-debugging-pipe', '--user-data-dir=/tmp/trialbox/profile2', '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'] });
let id = 0;
const waiting = new Map();
let rest = [];
child.stdio[4].on('data', (chunk) => {
  let from = 0;
  for (let end = chunk.indexOf(0); end !== -1; end = chunk.indexOf(0, from)) {
    const msg = JSON.parse(Buffer.concat([...rest, chunk.subarray(from, end)]).toString('utf8'));
    rest = [];
    from = end + 1;
    if (msg.id !== undefined && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  }
  rest.push(chunk.subarray(from));
});
child.stderr.on('data', () => {});
const send = (method, params = {}, sessionId) => new Promise((resolve) => {
  id += 1;
  waiting.set(id, (msg) => { console.log('<<', method, JSON.stringify(msg.result ?? msg.error)); resolve(msg); });
  child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  setTimeout(() => resolve({ timeout: method }), 15000);
});
const fail = setTimeout(() => { console.log('probe-timeout'); child.kill('SIGKILL'); process.exit(2); }, 55000);
const { browserContextId } = (await send('Target.createBrowserContext')).result;
const { targetId } = (await send('Target.createTarget', { url: 'about:blank', browserContextId })).result;
const { sessionId } = (await send('Target.attachToTarget', { targetId, flatten: true })).result;
for (const d of ['Page', 'DOM', 'CSS']) await send(d + '.enable', {}, sessionId);
await send('Page.navigate', { url: 'data:text/html,<body><p style="font-family: Helvetica">hello</p></body>' }, sessionId);
await new Promise((r) => setTimeout(r, 2000));
const doc = await send('DOM.getDocument', { depth: 0 }, sessionId);
const nodeId = doc.result?.root?.nodeId;
const queried = await send('DOM.querySelector', { nodeId, selector: 'p' }, sessionId);
const fonts = await send('CSS.getPlatformFontsForNode', { nodeId: queried.result?.nodeId }, sessionId);
console.log('platform-fonts:', JSON.stringify(fonts.result?.fonts ?? fonts));
clearTimeout(fail);
child.kill('SIGKILL');
process.exit(0);
